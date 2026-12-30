import { useEffect, useState } from "react";
import { Check, Images, Link2, Unlink } from "lucide-react";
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
  // The albums of every collection, so one search finds any of them.
  const [found, setFound] = useState(null);
  const [chosen, setChosen] = useState("");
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
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [mediaItemId]);

  useEffect(() => {
    if (!collections?.length) return undefined;
    const controller = new AbortController();
    let again;

    const ask = () =>
      Promise.allSettled(
        collections.map((item) => getPhotoAlbums(item.id, controller.signal)),
      ).then((answers) => {
        if (controller.signal.aborted) return;
        // A collection that cannot be read is left out; the others stay searchable.
        const lists = answers.filter((a) => a.status === "fulfilled").map((a) => a.value);
        if (!lists.length) {
          setError(answers[0].reason.message);
          return;
        }
        const reading = lists.some((list) => list.reading);
        setFound({ albums: lists.flatMap((list) => list.albums), reading });
        if (reading) again = setTimeout(ask, AGAIN_MS);
      });

    ask();
    return () => {
      controller.abort();
      clearTimeout(again);
    };
  }, [collections]);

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
      if (change === linkAlbum) setChosen("");
      onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const album = found?.albums.find((item) => keyOf(item.collectionId, item.path) === chosen);
  // The collection and the folders above are searched too, and tell apart equal names.
  const whereAndCount = (item) =>
    [item.collectionName, above(item.path), count(item.photoCount)].filter(Boolean).join(" \u00b7 ");
  const albumOptions = found?.albums.map((item) => ({
    id: keyOf(item.collectionId, item.path),
    title: item.name,
    hint: [whereAndCount(item), isLinked(item.collectionId, item.path) && "Linked"]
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
                  <span>{whereAndCount(album)}</span>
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
            label="Album"
            icon={Images}
            searchable
            options={albumOptions ?? null}
            chosen={chosen}
            onChoose={(key) => {
              setError("");
              setChosen(key);
            }}
            emptyText={
              found?.albums.length
                ? "Choose an album"
                : found?.reading
                  ? "Reading folders..."
                  : "No albums in your collections"
            }
          />

          {album && (
            <ul className="linkalbums-list">
              <li>
                <Cover cover={album.cover} />
                <span className="linkalbums-text">
                  <strong title={album.path}>{album.name}</strong>
                  <span>{whereAndCount(album)}</span>
                </span>
                {toggleButton(album.collectionId, album.path, album.name)}
              </li>
            </ul>
          )}

          <p className="linkalbums-note">
            {found?.reading
              ? "Still reading folders; more albums will appear."
              : "A linked album brings its sub-albums with it."}
          </p>
        </section>
      )}
    </CineDialog>
  );
}

export default LinkAlbumsDialog;
