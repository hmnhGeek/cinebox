import { Clock3 } from "lucide-react";
import { usePreviewItem } from "../../context/PreviewContext";
import "./PreviewBadge.css";

const RING_RADIUS = 7;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function Ring({ percent }) {
  return (
    <svg
      className="previewbadge-ring"
      viewBox="0 0 18 18"
      width="16"
      height="16"
      aria-hidden="true"
    >
      <circle
        className="previewbadge-ring-track"
        cx="9"
        cy="9"
        r={RING_RADIUS}
      />
      <circle
        className="previewbadge-ring-fill"
        cx="9"
        cy="9"
        r={RING_RADIUS}
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={RING_LENGTH * (1 - percent / 100)}
      />
    </svg>
  );
}

/**
 * Shows that a movie's hover preview is being created or is waiting.
 * Renders nothing for every other movie.
 *
 * variant "card": a small frosted chip over the thumbnail.
 * variant "page": a sentence-style chip for the movie details page.
 */
function PreviewBadge({ collectionId, mediaItemId, variant = "card" }) {
  const item = usePreviewItem(collectionId, mediaItemId);

  if (!item) return null;

  const creating = item.phase === "creating";
  const percent = Math.max(0, Math.min(100, Math.round(item.percent)));

  if (variant === "page") {
    return (
      <div
        className={`previewbadge previewbadge--page ${creating ? "is-creating" : ""}`}
        role="status"
      >
        {creating ? (
          <Ring percent={percent} />
        ) : (
          <Clock3 size={15} strokeWidth={1.7} aria-hidden="true" />
        )}

        <span className="previewbadge-text">
          {creating
            ? `Creating hover preview · ${percent}%`
            : "Hover preview queued"}
        </span>

        <span className="previewbadge-hint">You can keep watching.</span>
      </div>
    );
  }

  return (
    <div
      className={`previewbadge previewbadge--card ${creating ? "is-creating" : ""}`}
      role="status"
      aria-label={
        creating ? `Creating preview, ${percent} percent` : "Preview queued"
      }
    >
      {creating ? (
        <>
          <Ring percent={percent} />
          <span>{percent}%</span>
        </>
      ) : (
        <>
          <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
          <span>Queued</span>
        </>
      )}
    </div>
  );
}

export default PreviewBadge;
