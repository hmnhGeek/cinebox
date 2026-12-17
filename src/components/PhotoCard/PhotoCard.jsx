import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import PhotoCovers from "../PhotoCovers/PhotoCovers";
import "../../pages/PhotosPage/PhotosPage.css";
import "./PhotoCard.css";

/**
 * A card with a cover collage and a caption. Rename and remove are quiet buttons that
 * appear on hover or focus, and are always visible on touch screens.
 */
function PhotoCard({
  title,
  subtitle,
  covers,
  available = true,
  unavailableText = "Folder not found",
  index = 0,
  onOpen,
  onRename,
  onRemove,
  removeLabel = "Remove",
  confirmText,
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <article
      className="photocard"
      style={{ "--photocard-delay": `${Math.min(index, 8) * 50}ms` }}
    >
      <button
        type="button"
        className="photocard-open"
        onClick={onOpen}
        aria-label={`Open ${title}`}
        disabled={!available}
      >
        {available ? (
          <PhotoCovers covers={covers} />
        ) : (
          <div className="photocard-missing">{unavailableText}</div>
        )}

        <span className="photocard-caption">
          <strong title={title}>{title}</strong>
          <span>{subtitle}</span>
        </span>
      </button>

      {confirming ? (
        <div className="photocard-confirm" role="alertdialog" aria-label={`${removeLabel} ${title}`}>
          <p>{confirmText}</p>
          <div>
            <button
              type="button"
              className="photos-secondary-button"
              onClick={() => setConfirming(false)}
              autoFocus
            >
              Keep
            </button>
            <button
              type="button"
              className="photos-danger-button"
              onClick={() => {
                setConfirming(false);
                onRemove();
              }}
            >
              {removeLabel}
            </button>
          </div>
        </div>
      ) : (
        (onRename || onRemove) && (
          <div className="photocard-actions">
            {onRename && (
              <button
                type="button"
                className="photocard-action"
                onClick={onRename}
                aria-label={`Rename ${title}`}
                title="Rename"
              >
                <Pencil size={15} aria-hidden="true" />
              </button>
            )}
            {onRemove && (
              <button
                type="button"
                className="photocard-action photocard-action-danger"
                onClick={() => setConfirming(true)}
                aria-label={`${removeLabel} ${title}`}
                title={removeLabel}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        )
      )}
    </article>
  );
}

export default PhotoCard;
