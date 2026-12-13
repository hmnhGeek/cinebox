import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  cancelPreviewGeneration,
  getPreviewStatus,
  startPreviewGeneration,
} from "../service/previewApi";
import cineToast from "../components/CineToast/CineToast";

const POLL_INTERVAL_MS = 1000;

const PreviewContext = createContext(null);

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Keeps the preview status of every collection that is being watched.
 *
 * The server owns the job, so progress survives navigation and reloads.
 * This provider polls while a job is active and announces when it ends,
 * even if the user has moved to another page.
 */
export function PreviewProvider({ children }) {
  const [statusById, setStatusById] = useState({});
  const [errorById, setErrorById] = useState({});

  const timersRef = useRef(new Map());
  const wasActiveRef = useRef(new Map());
  const titlesRef = useRef(new Map());
  const pollRef = useRef(() => {});

  const announceFinish = useCallback((id, status) => {
    const title = titlesRef.current.get(id);
    const name = title ? ` for “${title}”` : "";
    const created = plural(status.created, "preview");

    if (status.state === "CANCELLED") {
      cineToast.info(
        status.created > 0
          ? `Stopped. ${created} created${name} so far.`
          : `Preview creation stopped${name}.`,
        { title: "Previews stopped" },
      );
    } else if (status.state === "FAILED") {
      cineToast.error(
        status.message || `No previews could be created${name}.`,
        { title: "Previews failed" },
      );
    } else if (status.failed > 0) {
      cineToast.warning(
        `${created} created${name}. ${plural(status.failed, "movie")} could not be processed.`,
        { title: "Previews partly done" },
      );
    } else {
      cineToast.success(`${created} created${name}.`, {
        title: "Previews ready",
      });
    }
  }, []);

  const applyStatus = useCallback(
    (id, status) => {
      setStatusById((previous) => ({ ...previous, [id]: status }));
      setErrorById((previous) =>
        previous[id] ? { ...previous, [id]: null } : previous,
      );

      const wasActive = wasActiveRef.current.get(id) === true;
      wasActiveRef.current.set(id, Boolean(status.active));

      if (status.active) {
        pollRef.current(id);
      } else if (wasActive) {
        announceFinish(id, status);
      }
    },
    [announceFinish],
  );

  const poll = useCallback(
    (id) => {
      if (timersRef.current.has(id)) return;

      const tick = async () => {
        let keepGoing = true;

        // This timer has fired; a new one is scheduled below if needed.
        timersRef.current.delete(id);

        try {
          const status = await getPreviewStatus(id);
          keepGoing = Boolean(status.active);
          applyStatus(id, status);
        } catch {
          // A short network problem should not stop the progress display.
        }

        if (keepGoing && !timersRef.current.has(id)) {
          timersRef.current.set(id, window.setTimeout(tick, POLL_INTERVAL_MS));
        }
      };

      timersRef.current.set(id, window.setTimeout(tick, POLL_INTERVAL_MS));
    },
    [applyStatus],
  );

  useEffect(() => {
    pollRef.current = poll;
  }, [poll]);

  useEffect(() => {
    const timers = timersRef.current;

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const refresh = useCallback(
    async (collectionId) => {
      const id = String(collectionId);

      try {
        const status = await getPreviewStatus(id);
        applyStatus(id, status);
        return status;
      } catch (error) {
        setErrorById((previous) => ({
          ...previous,
          [id]: error.message || "Preview status is unavailable.",
        }));
        return null;
      }
    },
    [applyStatus],
  );

  const start = useCallback(
    async (collectionId, title) => {
      const id = String(collectionId);
      if (title) titlesRef.current.set(id, title);

      try {
        const status = await startPreviewGeneration(id);

        if (!status.active && status.toCreate === 0) {
          cineToast.info("Every movie already has a preview.", {
            title: "Nothing to create",
          });
        }

        applyStatus(id, status);
        return status;
      } catch (error) {
        if (error.body?.state) {
          applyStatus(id, error.body);
        } else {
          cineToast.error(error.message, { title: "Previews not started" });
        }
        return null;
      }
    },
    [applyStatus],
  );

  const cancel = useCallback(
    async (collectionId) => {
      const id = String(collectionId);

      try {
        const status = await cancelPreviewGeneration(id);
        applyStatus(id, status);
        pollRef.current(id);
        return status;
      } catch (error) {
        cineToast.error(error.message, { title: "Could not stop previews" });
        return null;
      }
    },
    [applyStatus],
  );

  const value = useMemo(
    () => ({ statusById, errorById, refresh, start, cancel }),
    [statusById, errorById, refresh, start, cancel],
  );

  return (
    <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreviews(collectionId) {
  const context = useContext(PreviewContext);

  if (!context) {
    throw new Error("usePreviews must be used inside PreviewProvider.");
  }

  const { statusById, errorById, refresh, start, cancel } = context;
  const id = collectionId ? String(collectionId) : null;

  useEffect(() => {
    if (!id) return undefined;

    refresh(id);

    // Come back to a fresh picture after the tab was in the background.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh(id);
    };

    document.addEventListener("visibilitychange", onVisible);

    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [id, refresh]);

  return {
    status: id ? (statusById[id] ?? null) : null,
    error: id ? (errorById[id] ?? null) : null,
    refresh: () => id && refresh(id),
    start: (title) => id && start(id, title),
    cancel: () => id && cancel(id),
  };
}
