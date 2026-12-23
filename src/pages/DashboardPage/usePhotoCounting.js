import { useEffect } from "react";
import { getPhotoStatistics } from "../../service/photoApi";

const ASK_AGAIN_MS = 1500;

/** While CineBox is still counting photos, asks again so the figures update by themselves. */
export default function usePhotoCounting(stats, setStats) {
  useEffect(() => {
    if (!stats?.counting) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      getPhotoStatistics(controller.signal)
        .then(setStats)
        .catch(() => {});
    }, ASK_AGAIN_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [stats, setStats]);
}
