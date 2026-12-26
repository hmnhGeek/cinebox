import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gem, Play } from "lucide-react";
import PhotoCard from "../PhotoCard/PhotoCard";
import PhotoViewer from "../PhotoViewer/PhotoViewer";
import PhotoSlideshow from "../PhotoSlideshow/PhotoSlideshow";
import PhotoFavoriteButton from "../PhotoFavoriteButton/PhotoFavoriteButton";
import { photoImageUrl } from "../../service/photoApi";
import { enterScreenFullscreen } from "../../service/fullscreen";
import { pluralize } from "../../service/photoFormat";
import "../PhotoShared/PhotoShared.css";
import "./FavoritePhotos.css";

const noop = () => {};

/* Photos come from different albums, so each one carries its own. */
function toViewerImage(photo) {
  return {
    ...photo,
    id: [photo.collectionId, photo.path, photo.imageId].join("|"),
    albumId: photo.collectionId,
  };
}

export default function FavoritePhotos({ data, error, onRetry }) {
  const navigate = useNavigate();
  // A snapshot, so un-favouriting inside the viewer does not shift the photos.
  const [viewer, setViewer] = useState(null);
  const [slideshow, setSlideshow] = useState(null);

  if (!data) {
    return (
      <div className="favphotos-state" role={error ? "alert" : "status"}>
        <Gem size={28} strokeWidth={1.4} aria-hidden="true" />
        <p>{error || "Gathering your photos…"}</p>
        {error && (
          <button type="button" className="favphotos-button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }

  const images = data.photos.map(toViewerImage);

  if (data.albums.length === 0 && images.length === 0) {
    return (
      <div className="favphotos-state">
        <Gem size={28} strokeWidth={1.4} aria-hidden="true" />
        <h2>No favourite photos yet</h2>
        <p>Tap the Gem on an album or a photo and it will be waiting here.</p>
        <button type="button" className="favphotos-button" onClick={() => navigate("/")}>
          Browse your photos
        </button>
      </div>
    );
  }

  function play(list, index) {
    enterScreenFullscreen();
    setViewer(null);
    setSlideshow({ images: list, index });
  }

  return (
    <>
      {data.albums.length > 0 && (
        <section aria-label="Favourite albums" className="favphotos-section">
          <h2 className="favphotos-label">ALBUMS</h2>
          <div className="photos-grid">
            {data.albums.map((album, index) => (
              <PhotoCard
                key={`${album.collectionId}|${album.path}`}
                index={index}
                title={album.name}
                subtitle={[
                  album.path ? album.collectionName : null,
                  album.photoCount > 0 ? pluralize(album.photoCount, "photo") : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                covers={album.covers}
                favorite={{ collectionId: album.collectionId, path: album.path }}
                onOpen={() =>
                  navigate(
                    `/photos/${album.collectionId}${album.path ? `?path=${encodeURIComponent(album.path)}` : ""}`,
                    // The album page then leads back here.
                    { state: { from: { type: "favorites" } } },
                  )
                }
              />
            ))}
          </div>
        </section>
      )}

      {images.length > 0 && (
        <section aria-label="Favourite photos" className="favphotos-section">
          <div className="favphotos-head">
            <h2 className="favphotos-label">PHOTOS</h2>
            <button type="button" className="favphotos-button" onClick={() => play(images, 0)}>
              <Play size={14} aria-hidden="true" />
              Slideshow
            </button>
          </div>

          <div className="favphotos-grid">
            {images.map((image, index) => {
              const ratio = image.width > 0 && image.height > 0 ? image.width / image.height : 1.5;

              return (
                <div key={image.id} className="favphotos-tile" style={{ "--ratio": ratio }}>
                  <button
                    type="button"
                    className="favphotos-photo"
                    aria-label={`Open ${image.name}`}
                    onClick={() => setViewer({ images, index })}
                  >
                    <img
                      src={photoImageUrl(image.collectionId, image.path, image.imageId, 640)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                  <PhotoFavoriteButton
                    item={{
                      collectionId: image.collectionId,
                      path: image.path,
                      imageId: image.imageId,
                    }}
                    name={image.name}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {viewer && (
        <PhotoViewer
          images={viewer.images}
          index={viewer.index}
          total={viewer.images.length}
          hasMore={false}
          onNeedMore={noop}
          onIndexChange={(index) => setViewer((current) => ({ ...current, index }))}
          onSlideshow={(index) => play(viewer.images, index)}
          onClose={() => setViewer(null)}
        />
      )}

      {slideshow && (
        <PhotoSlideshow
          images={slideshow.images}
          startIndex={slideshow.index}
          hasMore={false}
          onNeedMore={noop}
          onClose={() => setSlideshow(null)}
        />
      )}
    </>
  );
}
