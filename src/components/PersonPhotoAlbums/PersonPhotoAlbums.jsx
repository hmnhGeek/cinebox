import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getPersonPhotoAlbums, photoCoverUrl } from "../../service/photoApi";
import { pluralize } from "../../service/photoFormat";
import "./PersonPhotoAlbums.css";

/** The photo albums an actor is on. Shows nothing at all when there are none. */
function PersonPhotoAlbums({ personId, onCount }) {
  const [state, setState] = useState({ id: null, albums: [] });
  // The page passes a new function on every render; only the latest one matters.
  const reportRef = useRef(onCount);
  useEffect(() => {
    reportRef.current = onCount;
  });

  useEffect(() => {
    const controller = new AbortController();

    getPersonPhotoAlbums(personId, controller.signal)
      .then((albums) => {
        setState({ id: personId, albums });
        reportRef.current?.(albums.length);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [personId]);

  if (state.id !== personId || state.albums.length === 0) return null;

  return (
    <section className="personphotos" aria-label="Photo albums">
      <h2>Photo albums</h2>
      <div className="personphotos-grid">
        {state.albums.map((album) => (
          <Link
            key={`${album.collectionId}|${album.path}`}
            to={`/photos/${encodeURIComponent(album.collectionId)}${
              album.path ? `?path=${encodeURIComponent(album.path)}` : ""
            }`}
            className="personphotos-card"
            title={album.name}
          >
            <img src={photoCoverUrl(album.cover, 640)} alt="" loading="lazy" />
            <span className="personphotos-name">{album.name}</span>
            <span className="personphotos-meta">
              {pluralize(album.photoCount, "photo")}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default PersonPhotoAlbums;
