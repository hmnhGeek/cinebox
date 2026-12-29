import { useEffect, useState } from "react";
import { Check, FolderOpen, Images, Link2, Unlink } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import Picker from "../Picker/Picker";
import {
  getPhotoAlbums,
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
// The folders an album sits in, for telling apart albums of the same name.
const above = (path) => path.split("/").slice(0, -1).join(" / ");
// How soon to ask again while the folders are still being read.
const AGAIN_MS = 2000;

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
  const [collectionId, setCollectionId] = useState("");
  // Kept with its collection, so another one's albums are never offered.
  const [found, setFound] = useState(null);
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getLinkedAlbums(mediaItemId, controller.signal),
      getPhotoCollections(controller.signal),
    ])
      .then(([albums, all]) => {
        setLinked(albums);
        setCollections(all);
        setCollectionId(all[0]?.id ?? "");
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [mediaItemId]);

  useEffect(() => {
    if (!collectionId) return undefined;
    const controller = new AbortController();
    let again;

    const ask = () =>
      getPhotoAlbums(collectionId, controller.signal)
        .then((list) => {
          setFound({ collectionId, ...list });
          if (list.reading) again = setTimeout(ask, AGAIN_MS);
        })
        .catch((err) => {
          if (err.name !== "AbortError") setError(err.message);
        });

    ask();
    return () => {
      controller.abort();
      clearTimeout(again);
    };
  }, [collectionId]);

  const isLinked = (collectionId, path) =>
    linked?.some((album) => album.collectionId === collectionId && album.path === path);

  const toggle = async (collectionId, path) => {
    setBusy(keyOf(collectionId, path));
    setError("");

    try {
      const change = isLinked(collectionId, path) ? unlinkAlbum : linkAlbum;
      await change(mediaItemId, collectionId, path);
      setLinked(await getLinkedAlbums(mediaItemId));
      // A new link now shows in the list above, so the choice is cleared for the next one.
      if (change === linkAlbum) setPath("");
      onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const list = found?.collectionId === collectionId ? found : null;
  const album = list?.albums.find((item) => item.path === path);

  const collectionOptions = collections?.map((item) => ({
    id: item.id,
    title: item.name,
    hint: `${item.albumCount} ${item.albumCount === 1 ? "album" : "albums"}`,
    image: item.covers[0] ? photoCoverUrl(item.covers[0], 320) : null,
  }));
  const albumOptions = list?.albums.map((item) => ({
    id: item.path,
    title: item.name,
    hint: [above(item.path), count(item.photoCount), isLinked(collectionId, item.path) && "Linked"]
      .filter(Boolean)
      .join(" \u00b7 "),
    image: item.cover ? photoCoverUrl(item.cover, 320) : null,
  }));

  const toggleButton = (collectionId, path, name) => {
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
        {on ? "Linked" : "Link"}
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
                    {[album.collectionName, above(album.path), count(album.photoCount)]
                      .filter(Boolean)
                      .join(" \u00b7 ")}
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
        <section className="linkalbums-section" aria-label="Add an album">
          <h3>Add an album</h3>

          <Picker
            label="Photo collection"
            icon={FolderOpen}
            searchable
            options={collectionOptions}
            chosen={collectionId}
            onChoose={(chosen) => {
              setError("");
              setPath("");
              setCollectionId(chosen);
            }}
          />
          <Picker
            label="Album"
            icon={Images}
            searchable
            options={albumOptions ?? null}
            chosen={path}
            onChoose={(chosen) => {
              setError("");
              setPath(chosen);
            }}
            emptyText={
              list?.albums.length
                ? "Choose an album"
                : list?.reading
                  ? "Reading folders..."
                  : "No albums in this collection"
            }
          />

          {album && (
            <ul className="linkalbums-list">
              <li>
                <Cover cover={album.cover} />
                <span className="linkalbums-text">
                  <strong title={album.path}>{album.name}</strong>
                  <span>{[above(album.path), count(album.photoCount)].filter(Boolean).join(" \u00b7 ")}</span>
                </span>
                {toggleButton(collectionId, album.path, album.name)}
              </li>
            </ul>
          )}

          <p className="linkalbums-note">
            {list?.reading
              ? "Still reading folders; more albums will appear."
              : "A linked album brings its sub-albums with it."}
          </p>
        </section>
      )}
    </CineDialog>
  );
}

export default LinkAlbumsDialog;
