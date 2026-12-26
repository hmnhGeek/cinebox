import { useEffect, useState } from "react";
import { Check, Gem } from "lucide-react";
import {
  ensureFavoriteIds,
  toggleFavorite,
  useFavoriteIds,
} from "../../service/favoritesStore";
import PreviewBadge from "../PreviewBadge/PreviewBadge";
import WatchedBadge from "../WatchedBadge/WatchedBadge";
import "./VideoCard.css";

function VideoCard({
  video,
  thumbnailUrl,
  fallbackThumbnailUrl,
  previewUrl,
  collectionId,
  handleClick,
  // Videos collections can pick several cards to edit together.
  selecting = false,
  selected = false,
  onToggle,
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const favoriteIds = useFavoriteIds();
  const isFavorite = favoriteIds.has(video.id);

  useEffect(() => {
    ensureFavoriteIds();
  }, []);

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setPreviewReady(false);
  };

  const handleThumbnailError = (event) => {
    const image = event.currentTarget;

    // Prevent repeated attempts if the fallback image also fails.
    image.onerror = null;

    if (image.src !== fallbackThumbnailUrl) {
      image.src = fallbackThumbnailUrl;
    }
  };

  const activate = () => (selecting ? onToggle(video.id) : handleClick(video));
  // A videos card shows its folder where a movie card shows its plot.
  const subtitle = video.plot || video.folder;

  return (
    <div
      className={`video-card${selected ? " is-selected" : ""}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={activate}
      {...(selecting
        ? {
            role: "button",
            tabIndex: 0,
            "aria-pressed": selected,
            onKeyDown: (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                activate();
              }
            },
          }
        : {})}
    >
      <div className="video-thumbnail-container">
        <img
          className={`video-thumbnail ${previewReady ? "hidden" : ""}`}
          src={thumbnailUrl}
          alt={video.title}
          onError={handleThumbnailError}
        />

        <PreviewBadge collectionId={collectionId} mediaItemId={video.id} />
        <WatchedBadge mediaItemId={video.id} />

        {selecting && (
          <span className="video-card__check" aria-hidden="true">
            {selected && <Check size={16} strokeWidth={2.4} />}
          </span>
        )}

        {isHovered && !selecting && (
          <video
            className={`video-preview ${previewReady ? "visible" : ""}`}
            src={previewUrl}
            muted
            playsInline
            autoPlay
            loop
            preload="metadata"
            onCanPlay={() => setPreviewReady(true)}
          />
        )}
      </div>

      <div className="video-info">
        <div className="video-info__row">
          <h3>{video.title}</h3>

          {!selecting && (
          <button
            type="button"
            className={`video-card__favorite${isFavorite ? " is-on" : ""}`}
            aria-pressed={isFavorite}
            aria-label={
              isFavorite
                ? `Remove ${video.title} from Favourites`
                : `Add ${video.title} to Favourites`
            }
            title={isFavorite ? "Remove from Favourites" : "Add to Favourites"}
            onClick={(event) => {
              event.stopPropagation();
              toggleFavorite(video.id, video.title);
            }}
          >
            <Gem size={16} strokeWidth={1.6} aria-hidden="true" />
          </button>
          )}
        </div>

        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}

export default VideoCard;
