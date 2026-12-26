import { useEffect } from "react";
import { Check } from "lucide-react";
import { ensureWatchedIds, useWatchedIds } from "../../service/watchedStore";
import "./WatchedBadge.css";

/** "Watched", on a card's picture or in the film page's facts. Nothing otherwise. */
function WatchedBadge({ mediaItemId, onPage = false }) {
  const watched = useWatchedIds().has(mediaItemId);

  useEffect(() => {
    ensureWatchedIds();
  }, [mediaItemId]);

  if (!watched) return null;

  return (
    <span className={`watchedbadge${onPage ? "" : " watchedbadge--card"}`}>
      <Check size={12} strokeWidth={2.4} aria-hidden="true" />
      Watched
    </span>
  );
}

export default WatchedBadge;
