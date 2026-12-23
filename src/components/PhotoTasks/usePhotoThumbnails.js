import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getPhotoThumbnailJobs,
  startPhotoThumbnails,
  stopPhotoThumbnails,
} from "../../service/photoApi";

const ACTIVE = ["QUEUED", "RUNNING"];
const BUSY_MS = 1500;
const IDLE_MS = 20000;

/**
 * Progress of the "prepare thumbnails" task of every reachable photo collection.
 * Polls quickly while something runs and slowly otherwise; a failed poll keeps the last answer.
 */
export default function usePhotoThumbnails() {
  const { isAdmin } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const aliveRef = useRef(true);

  const refresh = useCallback(async () => {
    if (!isAdmin) return;

    try {
      const next = await getPhotoThumbnailJobs();
      if (aliveRef.current) {
        setJobs(next);
        setLoaded(true);
      }
    } catch {
      // Keep what we had; the next poll tries again.
    }
  }, [isAdmin]);

  const busy = jobs.some((job) => ACTIVE.includes(job.state));

  useEffect(() => {
    aliveRef.current = true;
    const first = window.setTimeout(refresh, 0);
    const interval = window.setInterval(
      () => {
        if (document.visibilityState === "visible") refresh();
      },
      busy ? BUSY_MS : IDLE_MS,
    );

    return () => {
      aliveRef.current = false;
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [busy, refresh]);

  const start = useCallback(
    async (collectionId) => {
      try {
        await startPhotoThumbnails(collectionId);
      } finally {
        await refresh();
      }
    },
    [refresh],
  );

  const stop = useCallback(
    async (collectionId) => {
      try {
        await stopPhotoThumbnails(collectionId);
      } finally {
        await refresh();
      }
    },
    [refresh],
  );

  const startAll = useCallback(async () => {
    const waiting = jobs.filter((job) => !ACTIVE.includes(job.state));
    await Promise.allSettled(
      waiting.map((job) => startPhotoThumbnails(job.collectionId)),
    );
    await refresh();
  }, [jobs, refresh]);

  return {
    jobs,
    loaded,
    busy,
    activeCount: jobs.filter((job) => ACTIVE.includes(job.state)).length,
    start,
    stop,
    startAll,
  };
}

export function describeJob(job) {
  const total = job.total.toLocaleString();
  const done = job.done.toLocaleString();

  switch (job.state) {
    case "QUEUED":
      return "Waiting for its turn…";
    case "RUNNING":
      return job.total === 0 ? "Counting photos…" : `${done} of ${total} photos`;
    case "DONE":
      return job.failed > 0
        ? `${total} photos checked. ${job.failed.toLocaleString()} could not be read.`
        : `All ${total} photos are ready.`;
    case "CANCELLED":
      return `Stopped at ${done} of ${total}. Thumbnails made so far are kept.`;
    case "FAILED":
      return "Couldn't finish. Try again.";
    default:
      return "Thumbnails are made when an album is first opened.";
  }
}
