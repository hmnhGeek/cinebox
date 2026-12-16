import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import cineToast from "../components/CineToast/CineToast";
import {
  getAllCollectionVideos,
  getAllCollections,
  getSyncStatus,
  syncCollection,
} from "../service/collectionApi";
import {
  getMediaTechnicalInfo,
  requestMediaTechnicalInfo,
} from "../service/mediaTechnicalInfoApi";

const POLL_MS = 1500;
const TECHNICAL_INFO_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_STATUS_ERRORS = 5;
const ACTIVE = ["QUEUED", "IN_PROGRESS"];

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
const normalize = (status) =>
  typeof status === "string" ? status.toUpperCase() : null;

async function pollUntil(read, isDone, timeoutMs = Infinity) {
  const startedAt = Date.now();
  let errors = 0;

  while (Date.now() - startedAt < timeoutMs) {
    await wait(POLL_MS);

    try {
      const result = await read();
      errors = 0;
      if (isDone(result)) return result;
    } catch (error) {
      if (++errors >= MAX_STATUS_ERRORS) throw error;
    }
  }

  throw new Error("Timed out.");
}

async function scanCatalog(id) {
  const current = await getSyncStatus(id);
  if (!ACTIVE.includes(current?.status)) await syncCollection(id);

  const result = await pollUntil(
    () => getSyncStatus(id),
    (value) => !ACTIVE.includes(value?.status),
  );

  if (result.status === "FAILED") throw new Error("Catalog sync failed.");
}

async function readTechnicalInfo(mediaItemId) {
  const finished = (value) =>
    ["COMPLETED", "FAILED"].includes(normalize(value?.status));

  let result = await requestMediaTechnicalInfo(mediaItemId);

  if (!finished(result)) {
    result = await pollUntil(
      () => getMediaTechnicalInfo(mediaItemId),
      finished,
      TECHNICAL_INFO_TIMEOUT_MS,
    );
  }

  if (normalize(result.status) === "FAILED") {
    throw new Error("Technical information extraction failed.");
  }
}

const SyncAllContext = createContext(null);

/**
 * Syncs every available collection, one after another: first the catalog,
 * then each movie's technical information. It lives above the router so it
 * keeps going when the user leaves the dashboard.
 */
export function SyncAllProvider({ children }) {
  const [job, setJob] = useState(null);
  const runningRef = useRef(false);

  const syncAll = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setJob({ title: null, label: "Starting", percent: 0 });

    const failures = [];

    try {
      const collections = await getAllCollections();

      for (const { id, title } of collections) {
        try {
          setJob({ title, label: "Scanning for movies", percent: 0 });
          await scanCatalog(id);

          const videos = await getAllCollectionVideos(id);
          let failedMovies = 0;

          for (let index = 0; index < videos.length; index++) {
            setJob({
              title,
              label: `Reading file details, ${index + 1} of ${videos.length}`,
              percent: Math.round((index / videos.length) * 100),
            });

            try {
              await readTechnicalInfo(videos[index].id);
            } catch {
              failedMovies++;
            }
          }

          if (failedMovies > 0) failures.push(title);
        } catch {
          failures.push(title);
        }
      }

      if (failures.length > 0) {
        cineToast.warning(`Finished with problems in: ${failures.join(", ")}.`, {
          title: "Sync partly done",
        });
      } else {
        cineToast.success("All collections are up to date.", {
          title: "Sync complete",
        });
      }
    } catch {
      cineToast.error("Couldn't load your collections. Try again.", {
        title: "Sync not started",
      });
    } finally {
      runningRef.current = false;
      setJob(null);
    }
  }, []);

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
