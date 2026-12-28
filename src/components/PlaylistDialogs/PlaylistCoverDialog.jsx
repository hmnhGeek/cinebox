import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Image, X } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import {
  getGalleryImages,
  resolveGalleryImageUrl,
} from "../../service/galleryApi";
import { getPlaylist, setPlaylistCover } from "../../service/playlistApi";
import "./PlaylistDialogs.css";

// How many gallery pictures a title shows before "Show all".
const FIRST_PICTURES = 8;
const MOST_PICTURES = 100;

// A card has room for this many.
const SLOTS = 4;

const keyOf = (pick) => `${pick.mediaItemId}:${pick.imageId ?? ""}`;

function Choice({ url, label, order, full, onSelect }) {
  return (
    <button
      type="button"
      className="playlistdialog-cover"
      aria-pressed={order > 0}
      aria-label={label}
      title={label}
      disabled={full && !order}
      draggable={!full && !order}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", "add")}
      onClick={onSelect}
    >
      <img src={url} alt="" loading="lazy" draggable="false" />
      {order > 0 && <span>{order}</span>}
    </button>
  );
}

/* The chosen pictures, in the order the card shows them. Drag one, or use its arrows. */
function Order({ picks, urlOf, nameOf, onMove, onRemove, onDropNew }) {
  const [held, setHeld] = useState(null);

  const drop = (event, index) => {
    event.preventDefault();
    if (held !== null) onMove(held, Math.min(index, picks.length - 1));
    else onDropNew(index);
    setHeld(null);
  };

  return (
    <ol className="playlistdialog-order" aria-label="Pictures on the card, in order">
      {Array.from({ length: SLOTS }, (_, index) => {
        const pick = picks[index];
        const name = pick && nameOf(pick);
        return (
          <li
            key={pick ? keyOf(pick) : `empty-${index}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => drop(event, index)}
          >
            <div
              className={`playlistdialog-slot${pick ? "" : " is-empty"}`}
              draggable={Boolean(pick)}
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", "move");
                setHeld(index);
              }}
              onDragEnd={() => setHeld(null)}
            >
              {pick ? <img src={urlOf(pick)} alt={name} draggable="false" /> : index + 1}
              {pick && (
                <button type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(pick)}>
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            {pick && (
              <div className="playlistdialog-moves">
                <button
                  type="button"
                  aria-label={`Move ${name} earlier`}
                  disabled={index === 0}
                  onClick={() => onMove(index, index - 1)}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                </button>
                <span>{index + 1}</span>
                <button
                  type="button"
                  aria-label={`Move ${name} later`}
                  disabled={index === picks.length - 1}
                  onClick={() => onMove(index, index + 1)}
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* Picks up to four posters or gallery pictures for a playlist's card, in order. */
function PlaylistCoverDialog({ playlist, onSaved, onClose }) {
  const [titles, setTitles] = useState(null);
  const [galleries, setGalleries] = useState([]);
  const [opened, setOpened] = useState([]);
  const [error, setError] = useState("");
  const [picks, setPicks] = useState(playlist.coverPicks);
  const [dragged, setDragged] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      const { items } = await getPlaylist(playlist.id, { signal });
      setTitles(items);

      // One title at a time, so a long playlist does not flood the server.
      for (const item of items.filter((entry) => !entry.video)) {
        const data = await getGalleryImages(
          item.collectionId,
          item.mediaItemId,
          0,
          MOST_PICTURES,
          signal,
        ).catch(() => null);
        if (signal.aborted) return;
        if (data?.images.length) {
          setGalleries((current) => [...current, { ...item, images: data.images }]);
        }
      }
    }

    load().catch((failure) => {
      if (!signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [playlist.id]);

  const orderOf = (pick) => picks.findIndex((entry) => keyOf(entry) === keyOf(pick)) + 1;
  const full = picks.length >= SLOTS;

  const titleOf = (pick) => titles?.find((item) => item.mediaItemId === pick.mediaItemId);
  const nameOf = (pick) =>
    `${titleOf(pick)?.title ?? "title"}${pick.imageId ? ", gallery picture" : ""}`;
  const urlOf = (pick) => {
    const item = titleOf(pick);
    if (!item) return undefined;
    return pick.imageId
      ? resolveGalleryImageUrl(
          `/api/v1/collections/${item.collectionId}/videos/${item.mediaItemId}/gallery/${pick.imageId}`,
        )
      : item.posterUrl;
  };

  const remove = (pick) =>
    setPicks((current) => current.filter((entry) => keyOf(entry) !== keyOf(pick)));

  const toggle = (pick) =>
    orderOf(pick) ? remove(pick) : setPicks((current) => [...current, pick]);

  const move = (from, to) =>
    setPicks((current) => {
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  const choiceProps = (pick) => ({
    order: orderOf(pick),
    full,
    onSelect: () => toggle(pick),
  });

  async function save(chosen) {
    await setPlaylistCover(playlist.id, chosen);
    onSaved();
    onClose();
  }

  return (
    <CineDialog
      icon={Image}
      title="Choose card pictures"
      note={`${playlist.name} · up to ${SLOTS}, drag to set the order`}
      submitLabel="Save pictures"
      extra={{
        label: "Use random picks",
        tone: "secondary",
        onClick: () => save([]),
      }}
      submitDisabled={picks.length === 0}
      onSubmit={() => save(picks)}
      onClose={onClose}
    >
      {titles && (
        <Order
          picks={picks}
          urlOf={urlOf}
          nameOf={nameOf}
          onMove={move}
          onRemove={remove}
          onDropNew={(index) => {
            if (dragged && !full && !orderOf(dragged)) {
              setPicks((current) => [
                ...current.slice(0, index),
                dragged,
                ...current.slice(index),
              ]);
            }
            setDragged(null);
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {!error && !titles && <p role="status">Loading...</p>}

      {titles && (
        <section className="playlistdialog-covers">
          <h3>Posters</h3>
          <div>
            {titles.map((item) => {
              const pick = { mediaItemId: item.mediaItemId, imageId: null };
              return (
                <span key={item.mediaItemId} onDragStart={() => setDragged(pick)}>
                  <Choice url={item.posterUrl} label={item.title} {...choiceProps(pick)} />
                </span>
              );
            })}
          </div>
        </section>
      )}

      {galleries.map((title) => {
        const all = opened.includes(title.mediaItemId);
        return (
          <section className="playlistdialog-covers" key={title.mediaItemId}>
            <h3>From the gallery of {title.title}</h3>
            <div>
              {title.images
                .slice(0, all ? undefined : FIRST_PICTURES)
                .map((image, index) => {
                  const pick = { mediaItemId: title.mediaItemId, imageId: image.id };
                  return (
                    <span key={image.id} onDragStart={() => setDragged(pick)}>
                      <Choice
                        url={resolveGalleryImageUrl(image.thumbnailUrl ?? image.url)}
                        label={`${title.title}, picture ${index + 1}`}
                        {...choiceProps(pick)}
                      />
                    </span>
                  );
                })}
            </div>
            {!all && title.images.length > FIRST_PICTURES && (
              <button
                type="button"
                className="playlistdialog-covers-more"
                onClick={() =>
                  setOpened((current) => [...current, title.mediaItemId])
                }
              >
                Show all {title.images.length}
              </button>
            )}
          </section>
        );
      })}
    </CineDialog>
  );
}

export default PlaylistCoverDialog;
