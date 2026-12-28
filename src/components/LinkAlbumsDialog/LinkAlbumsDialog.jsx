import { useEffect, useState } from "react";
import { Check, ChevronRight, Images, Link2, Unlink } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import {
  getPhotoBrowse,
  getPhotoCollections,
  photoCoverUrl,
} from "../../service/photoApi";
import {
  getLinkedAlbums,
  linkAlbum,
  unlinkAlbum,
} from "../../service/linkedAlbumApi";
import "./LinkAlbumsDialog.css";

const keyOf = (collectionId, path) => `${collectionId}|${path}`;
const count = (n) => `${n} ${n === 1 ? "photo" : "photos"}`;

function Cover({ cover }) {
  return (
    <span className="linkalbums-cover" aria-hidden="true">
      {cover ? (
        <img src={photoCoverUrl(cover, 320)} alt="" loading="lazy" />
      ) : (
        <Images size={20} />
      )}
    </span>
  );
}

/* Chooses the photo albums shown in a title's gallery. Each choice is saved at once. */
function LinkAlbumsDialog({ mediaItemId, title, onChange, onClose }) {
  const [linked, setLinked] = useState(null);
  const [collections, setCollections] = useState(null);
  const [place, setPlace] = useState({ collectionId: "", path: "" });
  const [folder, setFolder] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getLinkedAlbums(mediaItemId, controller.signal),
      getPhotoCollections(controller.signal),
    ])
      .then(([albums, found]) => {
        setLinked(albums);
        setCollections(found);
        setPlace({ collectionId: found[0]?.id ?? "", path: "" });
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [mediaItemId]);

  useEffect(() => {
    if (!place.collectionId) return undefined;
    const controller = new AbortController();

    getPhotoBrowse(place.collectionId, place.path, controller.signal)
      .then(setFolder)
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [place]);

  const open = (collectionId, path) => {
    setError("");
    setPlace({ collectionId, path });
  };

  const isLinked = (collectionId, path) =>
    linked?.some((album) => album.collectionId === collectionId && album.path === path);

  const toggle = async (collectionId, path) => {
    setBusy(keyOf(collectionId, path));
    setError("");

    try {
      const change = isLinked(collectionId, path) ? unlinkAlbum : linkAlbum;
      await change(mediaItemId, collectionId, path);
      setLinked(await getLinkedAlbums(mediaItemId));
      onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  // The folder on screen, unless what was last loaded belongs to another place.
  const shown =
    folder && folder.collectionId === place.collectionId && folder.path === place.path
      ? folder
      : null;

  const toggleButton = (collectionId, path, name, label = "Link") => {
    const on = isLinked(collectionId, path);
    // Already shown because a folder above it is linked.
    const included =
      !on &&
      linked?.some(
        (album) =>
          album.collectionId === collectionId &&
          path !== album.path &&
          (album.path === "" || path.startsWith(`${album.path}/`)),
      );

    if (included) {
      return <span className="linkalbums-included">Included</span>;
    }

    return (
      <button
        type="button"
        className={`linkalbums-toggle${on ? " is-on" : ""}`}
        disabled={Boolean(busy)}
        aria-pressed={on}
        aria-label={on ? `Unlink ${name}` : `Link ${name}`}
        onClick={() => toggle(collectionId, path)}
      >
        {on ? <Check size={15} aria-hidden="true" /> : <Link2 size={15} aria-hidden="true" />}
        {on ? "Linked" : label}
      </button>
    );
  };

  return (
    <CineDialog
      icon={Images}
      title="Link photo albums"
      note={`Anyone who can open ${title} will see the photos of linked albums there. Nothing is copied or moved.`}
      submitLabel="Done"
      cancellable={false}
      onSubmit={onClose}
      onClose={onClose}
    >
      {error && (
        <p className="linkalbums-note is-error" role="alert">
          {error}
        </p>
      )}

      {!error && (!linked || !collections) && (
        <p className="linkalbums-note" role="status">
          Loading albums...
        </p>
      )}

      {linked?.length > 0 && (
        <section className="linkalbums-section" aria-label="Linked albums">
          <h3>Linked</h3>
          <ul className="linkalbums-list">
            {linked.map((album) => (
              <li key={keyOf(album.collectionId, album.path)}>
                <Cover cover={album.cover} />
                <span className="linkalbums-text">
                  <strong title={album.name}>{album.name}</strong>
                  <span>
                    {album.collectionName} · {count(album.photoCount)}
                  </span>
                </span>
                <button
                  type="button"
                  className="linkalbums-unlink"
                  disabled={Boolean(busy)}
                  aria-label={`Unlink ${album.name}`}
                  title="Unlink"
                  onClick={() => toggle(album.collectionId, album.path)}
                >
                  <Unlink size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {collections?.length === 0 && (
        <p className="linkalbums-note">
          There are no photo collections yet. Create one first, then link its albums here.
        </p>
      )}

      {collections?.length > 0 && (
        <section className="linkalbums-section" aria-label="Photo albums">
          <h3>Albums</h3>
          <p className="linkalbums-note">A linked album brings its sub-albums with it.</p>

          {collections.length > 1 && (
            <div className="linkalbums-collections" role="group" aria-label="Photo collections">
              {collections.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={item.id === place.collectionId ? "is-selected" : ""}
                  aria-pressed={item.id === place.collectionId}
                  onClick={() => open(item.id, "")}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}

          {!shown && !error && (
            <p className="linkalbums-note" role="status">
              Opening folder...
            </p>
          )}

          {shown && (
            <>
              <div className="linkalbums-here">
                <nav aria-label="Folder">
                  <button type="button" onClick={() => open(place.collectionId, "")}>
                    {shown.collectionName}
                  </button>
                  {shown.breadcrumb.map((crumb) => (
                    <span key={crumb.path}>
                      <ChevronRight size={13} aria-hidden="true" />
                      <button type="button" onClick={() => open(place.collectionId, crumb.path)}>
                        {crumb.name}
                      </button>
                    </span>
                  ))}
                </nav>
                {/* The whole collection cannot be linked: it would share every album. */}
                {place.path &&
                  toggleButton(place.collectionId, place.path, shown.name, "Link this folder")}
              </div>

              {shown.albums.length === 0 ? (
                <p className="linkalbums-note">
                  No albums inside this folder. It holds {count(shown.photoCount)}.
                </p>
              ) : (
                <ul className="linkalbums-list">
                  {shown.albums.map((album) => (
                    <li key={album.path}>
                      <button
                        type="button"
                        className="linkalbums-open"
                        onClick={() => open(place.collectionId, album.path)}
                      >
                        <Cover cover={album.covers[0]} />
                        <span className="linkalbums-text">
                          <strong title={album.name}>{album.name}</strong>
                          <span>
                            {count(album.photoCount)}
                            {album.subAlbumCount > 0 &&
                              ` · ${album.subAlbumCount} ${album.subAlbumCount === 1 ? "sub-album" : "sub-albums"}`}
                          </span>
                        </span>
                      </button>
                      {toggleButton(place.collectionId, album.path, album.name)}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}
    </CineDialog>
  );
}

export default LinkAlbumsDialog;
