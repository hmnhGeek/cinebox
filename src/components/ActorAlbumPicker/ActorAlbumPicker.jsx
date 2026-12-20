import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  getPersonPhotoAlbums,
  getPhotoImages,
  photoImageUrl,
} from "../../service/photoApi";
import "./ActorAlbumPicker.css";

const PAGE = 60;
const key = (album) => `${album.collectionId}|${album.path}`;

/** The photos of one album, a page at a time. */
function Photos({ album, onPick }) {
  const [state, setState] = useState({ images: [], page: 0, hasNext: false });
  const [wanted, setWanted] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getPhotoImages(album.collectionId, album.path, wanted, PAGE, controller.signal)
      .then((data) =>
        setState((current) => ({
          images: wanted === 0 ? data.images : [...current.images, ...data.images],
          page: wanted,
          hasNext: data.hasNext,
          ready: true,
        })),
      )
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [album, wanted]);

  if (error) return <p className="actorpicker-note" role="alert">{error}</p>;
  if (!state.ready) return <p className="actorpicker-note" role="status">Loading photos...</p>;

  return (
    <>
      <div className="actorpicker-grid">
        {state.images.map((image) => (
          <button
            type="button"
            key={image.id}
            aria-label={`Use ${image.name}`}
            onClick={() =>
              onPick({
                collectionId: album.collectionId,
                path: album.path,
                imageId: image.id,
                name: image.name,
                previewUrl: photoImageUrl(album.collectionId, album.path, image.id, 640),
              })
            }
          >
            <img
              src={photoImageUrl(album.collectionId, album.path, image.id, 320)}
              alt=""
              loading="lazy"
            />
          </button>
        ))}
      </div>
      {state.hasNext && (
        <button
          type="button"
          className="actorpicker-more"
          disabled={wanted !== state.page}
          onClick={() => setWanted(state.page + 1)}
        >
          Show more
        </button>
      )}
    </>
  );
}

/** Chooses one photo from the albums an actor is on. */
function ActorAlbumPicker({ personId, title, onPick, onClose }) {
  const [albums, setAlbums] = useState(null);
  const [chosen, setChosen] = useState(0);
  const [error, setError] = useState("");
  const closeButton = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const controller = new AbortController();

    getPersonPhotoAlbums(personId, controller.signal)
      .then(setAlbums)
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [personId]);

  useEffect(() => {
    const before = document.activeElement;
    closeButton.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      before?.focus?.();
    };
  }, []);

  const album = albums?.[chosen];

  return createPortal(
    <div
      className="actorpicker-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="actorpicker" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {error && <p className="actorpicker-note" role="alert">{error}</p>}
        {!error && !albums && (
          <p className="actorpicker-note" role="status">Loading albums...</p>
        )}
        {albums?.length === 0 && (
          <p className="actorpicker-note">
            No photo albums are tagged with this actor yet.
          </p>
        )}

        {albums?.length > 1 && (
          <div className="actorpicker-albums" role="group" aria-label="Albums">
            {albums.map((item, index) => (
              <button
                type="button"
                key={key(item)}
                className={index === chosen ? "is-selected" : ""}
                aria-pressed={index === chosen}
                title={item.name}
                onClick={() => setChosen(index)}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}

        {album && (
          <div className="actorpicker-body">
            <Photos key={key(album)} album={album} onPick={onPick} />
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}

export default ActorAlbumPicker;
