import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import studioBannerApi from "../../service/studioBannerApi";

const STARTED = "cinebox:studio-import";
const BUSY_MS = 1000;
const IDLE_MS = 20000;

export const isImporting = (job) =>
  job?.state === "QUEUED" || job?.state === "RUNNING";

/** Tells every list of imports that one has just begun. */
export const announceImport = (job) =>
  window.dispatchEvent(new CustomEvent(STARTED, { detail: job }));

export function describeImport(job) {
  const total = job.total.toLocaleString();
  const done = job.done.toLocaleString();
  const skipped = job.skipped
    ? ` ${job.skipped.toLocaleString()} could not be read.`
    : "";

  switch (job.state) {
    case "QUEUED":
      return "Waiting for its turn…";
    case "RUNNING":
      return `Importing ${done} of ${total}`;
    case "DONE":
      return `${(job.done - job.skipped).toLocaleString()} pictures imported.${skipped}`;
    case "CANCELLED":
      return `Stopped at ${done} of ${total}. Imported pictures are kept.`;
    default:
      return "Couldn't finish the import. Try the folder again.";
  }
}

/**
 * The banner imports of this run of CineBox. Polls quickly while one runs and
 * slowly otherwise; a failed poll keeps the last answer. `onFinished` is called
 * once for each import seen to end.
 */
export default function useStudioImports(onFinished) {
  const { isAdmin } = useAuth();
  const [jobs, setJobs] = useState([]);
  const running = useRef(new Set());
  const finished = useRef(onFinished);

  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  const show = useCallback((next) => {
    next.forEach((job) => {
      if (isImporting(job)) {
        running.current.add(job.studioId);
      } else if (running.current.delete(job.studioId)) {
        finished.current?.(job);
      }
    });
    setJobs(next);
  }, []);

  const refresh = useCallback(async () => {
    if (!isAdmin) return;
    try {
      show(await studioBannerApi.getImports());
    } catch {
      // The next poll tries again.
    }
  }, [isAdmin, show]);

  const busy = jobs.some(isImporting);

  useEffect(() => {
    const first = window.setTimeout(refresh, 0);
    const interval = window.setInterval(refresh, busy ? BUSY_MS : IDLE_MS);

    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [busy, refresh]);

  useEffect(() => {
    const onStarted = (event) => {
      running.current.add(event.detail.studioId);
      setJobs((all) => [
        ...all.filter((job) => job.studioId !== event.detail.studioId),
        event.detail,
      ]);
    };

    window.addEventListener(STARTED, onStarted);
    return () => window.removeEventListener(STARTED, onStarted);
  }, []);

  const dismiss = useCallback(
    async (studioId) => {
      try {
        await studioBannerApi.dismissImport(studioId);
      } finally {
        await refresh();
      }
    },
    [refresh],
  );

  return { jobs, activeCount: jobs.filter(isImporting).length, dismiss };
}
