import { useState } from "react";
import PreviewBadge from "../PreviewBadge/PreviewBadge";
import "./VideoCard.css";

function VideoCard({
  video,
  thumbnailUrl,
  fallbackThumbnailUrl,
  previewUrl,
  collectionId,
  handleClick,
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);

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

  return (
    <div
      className="video-card"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={() => handleClick(video)}
    >
      <div className="video-thumbnail-container">
        <img
          className={`video-thumbnail ${previewReady ? "hidden" : ""}`}
          src={thumbnailUrl}
          alt={video.title}
          onError={handleThumbnailError}
        />

        <PreviewBadge collectionId={collectionId} mediaItemId={video.id} />

        {isHovered && (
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
        <h3>{video.title}</h3>
        {video.plot && <p>{video.plot}</p>}
      </div>
    </div>
  );
}

export default VideoCard;
