import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  ZoomIn,
  ZoomOut,
  X,
} from "lucide-react";
import { photoItemUrl } from "../../service/photoApi";
import PhotoFavoriteButton from "../PhotoFavoriteButton/PhotoFavoriteButton";
import { togglePhotoFavorite } from "../../service/photoFavorites";
import "./PhotoViewer.css";

function formatSize(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDate(ms) {
  if (!ms) return "";
  return new Date(ms).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function PhotoViewer({
  albumId,
  path,
  images,
  index,
  total,
  hasMore,
  onNeedMore,
  onIndexChange,
  onSlideshow,
  onClose,
}) {
  const image = images[index];
  // Zoom, loading and failure belong to one photo, so they are keyed by it.
  const [zoomFor, setZoomFor] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);
  const [failedKey, setFailedKey] = useState(null);
  const [showInfo, setShowInfo] = useState(false);
  const zoomed = zoomFor === image.id;
  const imageKey = `${image.id}-${zoomed}`;
  const loaded = loadedKey === imageKey;
  const failed = failedKey === imageKey;
  const toggleZoom = useCallback(
    () => setZoomFor((current) => (current === image.id ? null : image.id)),
    [image.id],
  );
  const touchRef = useRef(null);
  const closeRef = useRef(null);
  const stripRef = useRef(null);

  const canPrevious = index > 0;
  const canNext = index < images.length - 1;

  const go = useCallback(
    (step) => {
      const next = index + step;
      if (next < 0 || next >= images.length) return;
      onIndexChange(next);
    },
    [index, images.length, onIndexChange],
  );

  // Fetch more photos when the viewer gets close to the end of what is loaded.
  useEffect(() => {
    if (hasMore && index >= images.length - 4) onNeedMore();
  }, [index, images.length, hasMore, onNeedMore]);

  // Warm the next and previous photos so arrow keys feel instant.
  useEffect(() => {
    [images[index + 1], images[index - 1]].forEach((neighbour) => {
      if (neighbour) {
        const preload = new Image();
        preload.src = photoItemUrl(neighbour, albumId, path, 1600);
      }
    });
  }, [index, images, albumId, path]);

  useEffect(() => {
    closeRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft") go(-1);
      else if (event.key === "ArrowRight") go(1);
      else if (event.key === "i") setShowInfo((value) => !value);
      else if (event.key === "z") toggleZoom();
      else if (event.key === "f" && !event.repeat) {
        const current = images[index];
        togglePhotoFavorite(
          {
            collectionId: current.albumId ?? albumId,
            path: current.path ?? path,
            imageId: current.imageId ?? current.id,
          },
          current.name,
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [go, onClose, toggleZoom, images, index, albumId, path]);

  // Keep the current thumbnail centred in the strip.
  useEffect(() => {
    stripRef.current
      ?.querySelector(".is-current")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [index]);

  const onTouchStart = (event) => {
    const touch = event.touches[0];
    touchRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event) => {
    if (!touchRef.current || zoomed) return;

    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchRef.current.x;
    const dy = touch.clientY - touchRef.current.y;
    touchRef.current = null;

    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      go(dx < 0 ? 1 : -1);
    } else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) {
      onClose();
    }
  };

  const stripStart = Math.max(0, Math.min(index - 5, images.length - 11));
  const strip = images.slice(stripStart, stripStart + 11);

  return createPortal(
    <div
      className="photoviewer"
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <header className="photoviewer-bar">
        <button
          ref={closeRef}
          type="button"
          className="photoviewer-button"
          onClick={onClose}
          aria-label="Close viewer"
        >
          <X size={20} aria-hidden="true" />
        </button>

        <span className="photoviewer-name" title={image.name}>
          {image.name}
        </span>

        <span className="photoviewer-count" role="status">
          {index + 1} / {Math.max(total, images.length)}
        </span>

        <PhotoFavoriteButton
          variant="viewer"
          className="photoviewer-button"
          name={image.name}
          item={{
            collectionId: image.albumId ?? albumId,
            path: image.path ?? path,
            imageId: image.imageId ?? image.id,
          }}
        />

        <button
          type="button"
          className="photoviewer-button"
          onClick={toggleZoom}
          aria-label={zoomed ? "Fit to screen" : "View full size"}
          aria-pressed={zoomed}
          title={zoomed ? "Fit to screen (Z)" : "Full size (Z)"}
        >
          {zoomed ? (
            <ZoomOut size={19} aria-hidden="true" />
          ) : (
            <ZoomIn size={19} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="photoviewer-button"
          onClick={() => onSlideshow(index)}
          aria-label="Start slideshow from this photo"
          title="Slideshow"
        >
          <Play size={19} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`photoviewer-button ${showInfo ? "is-on" : ""}`}
          onClick={() => setShowInfo((value) => !value)}
          aria-label="Photo details"
          aria-pressed={showInfo}
          title="Details (I)"
        >
          <Info size={19} aria-hidden="true" />
        </button>
      </header>

      <div
        className={`photoviewer-stage ${zoomed ? "is-zoomed" : ""}`}
        onClick={(event) => {
          if (event.target === event.currentTarget && !zoomed) onClose();
        }}
      >
        {!loaded && !failed && (
          <span className="photoviewer-loader" aria-hidden="true" />
        )}

        {failed ? (
          <p className="photoviewer-error" role="alert">
            This photo cannot be shown.
          </p>
        ) : (
          <img
            key={imageKey}
            className={`photoviewer-image ${loaded ? "is-loaded" : ""}`}
            src={photoItemUrl(image, albumId, path, zoomed ? 0 : 1600)}
            alt={image.name}
            draggable="false"
            onLoad={() => setLoadedKey(imageKey)}
            onError={() => setFailedKey(imageKey)}
            onDoubleClick={toggleZoom}
          />
        )}

        <button
          type="button"
          className="photoviewer-arrow photoviewer-arrow-previous"
          onClick={() => go(-1)}
          disabled={!canPrevious}
          aria-label="Previous photo"
        >
          <ChevronLeft size={28} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="photoviewer-arrow photoviewer-arrow-next"
          onClick={() => go(1)}
          disabled={!canNext}
          aria-label="Next photo"
        >
          <ChevronRight size={28} aria-hidden="true" />
        </button>

        {showInfo && (
          <aside className="photoviewer-info" aria-label="Photo details">
            <h2>{image.name}</h2>
            <dl>
              {image.width > 0 && (
                <>
                  <dt>Size</dt>
                  <dd>
                    {image.width} x {image.height}
                  </dd>
                </>
              )}
              <dt>File</dt>
              <dd>{formatSize(image.sizeBytes)}</dd>
              <dt>Modified</dt>
              <dd>{formatDate(image.modifiedAt)}</dd>
            </dl>
          </aside>
        )}
      </div>

      <div className="photoviewer-strip" ref={stripRef}>
        {strip.map((item, offset) => {
          const itemIndex = stripStart + offset;

          return (
            <button
              type="button"
              key={item.id}
              className={`photoviewer-strip-item ${itemIndex === index ? "is-current" : ""}`}
              onClick={() => onIndexChange(itemIndex)}
              aria-label={`Show ${item.name}`}
              aria-current={itemIndex === index ? "true" : undefined}
            >
              <img
                src={photoItemUrl(item, albumId, path, 320)}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </button>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}

export default PhotoViewer;
