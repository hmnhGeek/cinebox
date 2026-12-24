import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  cancelPreviewGeneration,
  getAllPreviewStatuses,
  startAllPreviewGeneration,
  startPreviewGeneration,
} from "../service/previewApi";
import { getAllCollections } from "../service/collectionApi";
import cineToast from "../components/CineToast/CineToast";

const POLL_INTERVAL_MS = 1000;

const PreviewContext = createContext(null);

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Keeps the preview status of every collection.
 *
 * The server owns the jobs, so progress survives navigation and reloads.
 * One request refreshes all collections; it repeats every second only while
 * a job is active, and announces when a job ends on any page.
 */
export function PreviewProvider({ children }) {
  const { isAdmin } = useAuth();
  const [statusById, setStatusById] = useState({});
  const [titleById, setTitleById] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [unreachable, setUnreachable] = useState(false);

  const timerRef = useRef(null);
  const wasActiveRef = useRef(new Map());
  const titlesRef = useRef({});
  const refreshRef = useRef(() => {});

  const announceFinish = useCallback((id, status) => {
    const title = titlesRef.current[id];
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
        `${created} created${name}. ${plural(status.failed, "title")} could not be processed.`,
        { title: "Previews partly done" },
      );
    } else {
      cineToast.success(`${created} created${name}.`, {
        title: "Previews ready",
      });
    }
  }, []);

  const loadTitles = useCallback(async () => {
    try {
      const collections = await getAllCollections();
      const next = {};

      (Array.isArray(collections) ? collections : []).forEach((item) => {
        next[String(item.id)] = item.title;
      });

      titlesRef.current = next;
      setTitleById(next);
    } catch {
      // Titles are cosmetic; the menu falls back to a generic name.
    }
  }, []);

  const applyAll = useCallback(
    (list) => {
      const next = {};
      let anyActive = false;

      list.forEach((status) => {
        const id = String(status.collectionId);
        next[id] = status;

        const wasActive = wasActiveRef.current.get(id) === true;
        wasActiveRef.current.set(id, Boolean(status.active));

        if (status.active) {
          anyActive = true;
        } else if (wasActive) {
          announceFinish(id, status);
        }
      });

      setStatusById(next);
      setLoaded(true);
      setUnreachable(false);

      window.clearTimeout(timerRef.current);
      timerRef.current = anyActive
        ? window.setTimeout(() => refreshRef.current(), POLL_INTERVAL_MS)
        : null;
    },
    [announceFinish],
  );

  const refresh = useCallback(async () => {
    if (!isAdmin) return;

    try {
      const list = await getAllPreviewStatuses();
      applyAll(Array.isArray(list) ? list : []);
    } catch {
      setUnreachable(true);

      // Keep trying quietly while a job was running.
      if ([...wasActiveRef.current.values()].some(Boolean)) {
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(
          () => refreshRef.current(),
          POLL_INTERVAL_MS * 3,
        );
      }
    }
  }, [applyAll, isAdmin]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshRef.current();
    };

    // Initial load: the server may already be working on previews.
    const first = window.setTimeout(() => {
      loadTitles();
      refreshRef.current();
    }, 0);

    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadTitles]);

  const start = useCallback(async (collectionId) => {
    const id = String(collectionId);

    try {
      const status = await startPreviewGeneration(id);

      if (!status.active && status.toCreate === 0) {
        cineToast.info("Nothing needs a preview. Clips under 30 seconds don't get one.", {
          title: "Nothing to create",
        });
      }
    } catch (error) {
      cineToast.error(error.message, { title: "Previews not started" });
    }

    await refreshRef.current();
  }, []);

  const startAll = useCallback(async () => {
    try {
      const started = await startAllPreviewGeneration();

      if (started.length === 0) {
        cineToast.info("Every movie already has a preview.", {
          title: "Nothing to create",
        });
      }
    } catch (error) {
      cineToast.error(error.message, { title: "Previews not started" });
    }

    await refreshRef.current();
  }, []);

  const cancel = useCallback(async (collectionId) => {
    try {
      await cancelPreviewGeneration(String(collectionId));
    } catch (error) {
      cineToast.error(error.message, { title: "Could not stop previews" });
    }

    await refreshRef.current();
  }, []);

  const value = useMemo(
    () => ({
      statusById,
      titleById,
      loaded,
      unreachable,
      refresh,
      loadTitles,
      start,
      startAll,
      cancel,
    }),
    [
      statusById,
      titleById,
      loaded,
      unreachable,
      refresh,
      loadTitles,
      start,
      startAll,
      cancel,
    ],
  );

  return (
    <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>
  );
}

function usePreviewContext() {
  const context = useContext(PreviewContext);

  if (!context) {
    throw new Error("Preview hooks must be used inside PreviewProvider.");
  }

  return context;
}

/** Everything the Tasks menu needs. */
// eslint-disable-next-line react-refresh/only-export-components
export function usePreviewTasks() {
  const context = usePreviewContext();
  const { statusById, titleById } = context;

  return useMemo(() => {
    const tasks = Object.values(statusById)
      .map((status) => ({
        ...status,
        title: titleById[String(status.collectionId)] || "Collection",
      }))
      .filter(
        (task) =>
          task.state !== "UNAVAILABLE" &&
          (task.active || task.missing > 0 || task.failed > 0),
      )
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.title.localeCompare(b.title);
      });

    const activeCount = tasks.filter((task) => task.active).length;
    const needsAttention = tasks.filter(
      (task) =>
        !task.active && task.state !== "UNAVAILABLE" && task.missing > 0,
    ).length;

    return {
      tasks,
      activeCount,
      needsAttention,
      loaded: context.loaded,
      unreachable: context.unreachable,
      refresh: context.refresh,
      loadTitles: context.loadTitles,
      start: context.start,
      startAll: context.startAll,
      cancel: context.cancel,
    };
  }, [statusById, titleById, context]);
}

/**
 * What is happening to one movie: "creating" with a percentage, "queued",
 * or null. Movies that are not part of a running job report null.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function usePreviewItem(collectionId, mediaItemId) {
  const { statusById } = usePreviewContext();
  const status = collectionId ? statusById[String(collectionId)] : null;

  if (!status || !status.active || !mediaItemId) return null;

  const running = status.running.find(
    (item) => String(item.mediaItemId) === String(mediaItemId),
  );

  if (running) return { phase: "creating", percent: running.percent };

  if (status.queuedIds.includes(String(mediaItemId))) {
    return { phase: "queued", percent: 0 };
  }

  return null;
}
