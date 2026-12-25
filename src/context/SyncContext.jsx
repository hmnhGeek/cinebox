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
import cineToast from "../components/CineToast/CineToast";
import { getSyncJobs, syncCollection } from "../service/collectionApi";

const POLL_MS = 1000;
const RETRY_MS = 5000;

const SyncContext = createContext(null);

const isRunning = (job) =>
  job.status === "QUEUED" || job.status === "IN_PROGRESS";

function announce(job) {
  if (job.status === "FAILED") {
    cineToast.error(`Failed to synchronize "${job.title}". Please try again.`, {
      title: "Synchronization failed",
      duration: 6000,
    });
  } else if (job.failed > 0) {
    cineToast.error(
      `Technical information synchronization completed with ${job.failed} failed out of ${job.total} in "${job.title}".`,
      { title: "Synchronization completed with errors", duration: 6000 },
    );
  }
}

/**
 * Follows the server's per-collection sync jobs. The server does the work, so a
 * reload picks running jobs up again; polling only happens while one runs.
 */
export function SyncProvider({ children }) {
  // Synchronizing is the administrator's job; a member is told nothing about it.
  const { isAdmin } = useAuth();
  const [jobs, setJobs] = useState({});

  const timerRef = useRef(null);
  // Runs seen running, so each one's outcome is announced once.
  const watchedRef = useRef(new Map());
  const refreshRef = useRef(() => {});

  const schedule = useCallback((delay) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => refreshRef.current(), delay);
  }, []);

  const apply = useCallback(
    (list) => {
      const watched = watchedRef.current;
      const running = {};

      for (const job of list) {
        if (isRunning(job)) {
          running[job.collectionId] = job;
          watched.set(job.collectionId, job.runId);
        } else if (watched.get(job.collectionId) === job.runId) {
          watched.delete(job.collectionId);
          announce(job);
        }
      }

      // A watched run that is gone means the server restarted in the middle of it.
      for (const id of watched.keys()) {
        if (!list.some((job) => job.collectionId === id)) {
          watched.delete(id);
          cineToast.warning("The sync was interrupted. Run it again to finish.", {
            title: "Sync interrupted",
          });
        }
      }

      setJobs(running);
      window.clearTimeout(timerRef.current);
      if (Object.keys(running).length > 0) schedule(POLL_MS);
    },
    [schedule],
  );

  const refresh = useCallback(async () => {
    if (!isAdmin) return;

    try {
      apply(await getSyncJobs());
    } catch {
      if (watchedRef.current.size > 0) schedule(RETRY_MS);
    }
  }, [apply, schedule, isAdmin]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshRef.current();
    };

    // The server may already be syncing, for example after a reload.
    const first = window.setTimeout(() => refreshRef.current(), 0);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const startSynchronization = useCallback(
    async (collectionId) => {
      // Shown at once, so the button cannot be pressed twice.
      setJobs((current) => ({
        ...current,
        [collectionId]: { status: "QUEUED", stage: "CATALOG", percentage: 0 },
      }));

      try {
        const job = await syncCollection(collectionId);
        watchedRef.current.set(job.collectionId, job.runId);
        setJobs((current) => ({ ...current, [job.collectionId]: job }));
        schedule(0);
      } catch {
        setJobs((current) => {
          const next = { ...current };
          delete next[collectionId];
          return next;
        });
        cineToast.error("Failed to start synchronization. Please try again.", {
          title: "Synchronization failed",
          duration: 5000,
        });
      }
    },
    [schedule],
  );

  const checkSyncInProgress = useCallback(
    async (collectionId) => {
      if (!isAdmin) return false;

      try {
        const list = await getSyncJobs();
        return list.some(
          (job) => job.collectionId === collectionId && isRunning(job),
        );
      } catch {
        // Fail safely if status cannot be verified.
        return true;
      }
    },
    [isAdmin],
  );

  const value = useMemo(
    () => ({ jobs, startSynchronization, checkSyncInProgress }),
    [jobs, startSynchronization, checkSyncInProgress],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSync() {
  const context = useContext(SyncContext);

  if (!context) {
    throw new Error("useSync must be used within a SyncProvider");
  }

  return context;
}
