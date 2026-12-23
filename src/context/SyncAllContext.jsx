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
import { getSyncAllStatus, startSyncAll } from "../service/dashboardApi";

const POLL_MS = 1500;
const RETRY_MS = 5000;

const SyncAllContext = createContext(null);

/**
 * Follows the server's "sync all" job. The server does the work, so a reload
 * picks the running job up again; polling only happens while it runs. It lives
 * above the router so the finish message appears on any page.
 */
export function SyncAllProvider({ children }) {
  const { isAdmin } = useAuth();
  const [job, setJob] = useState(null);

  const timerRef = useRef(null);
  const watchedRunRef = useRef(null);
  const refreshRef = useRef(() => {});

  const apply = useCallback((status) => {
    window.clearTimeout(timerRef.current);

    if (status.running) {
      watchedRunRef.current = status.runId;
      setJob({
        title: status.collectionTitle,
        label: status.label,
        percent: status.percent,
      });
      timerRef.current = window.setTimeout(() => refreshRef.current(), POLL_MS);
      return;
    }

    setJob(null);

    if (watchedRunRef.current !== status.runId) {
      // Either nothing was being watched, or the server restarted mid-run.
      if (watchedRunRef.current !== null) {
        cineToast.warning("The sync was interrupted. Run it again to finish.", {
          title: "Sync interrupted",
        });
      }
      watchedRunRef.current = null;
      return;
    }

    watchedRunRef.current = null;

    if (status.problems?.length > 0) {
      cineToast.warning(
        `Finished with problems in: ${status.problems.join(", ")}.`,
        { title: "Sync partly done" },
      );
    } else {
      cineToast.success("All collections are up to date.", {
        title: "Sync complete",
      });
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!isAdmin) return;

    try {
      apply(await getSyncAllStatus());
    } catch {
      window.clearTimeout(timerRef.current);
      if (watchedRunRef.current !== null) {
        timerRef.current = window.setTimeout(
          () => refreshRef.current(),
          RETRY_MS,
        );
      }
    }
  }, [apply, isAdmin]);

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

  const syncAll = useCallback(async () => {
    try {
      apply(await startSyncAll());
    } catch {
      cineToast.error("Couldn't start the sync. Try again.", {
        title: "Sync not started",
      });
    }
  }, [apply]);

  const value = useMemo(() => ({ job, syncAll }), [job, syncAll]);

  return (
    <SyncAllContext.Provider value={value}>{children}</SyncAllContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSyncAll() {
  const context = useContext(SyncAllContext);

  if (!context) {
    throw new Error("useSyncAll must be used inside SyncAllProvider.");
  }

  return context;
}
