import { useState } from "react";
import { Link } from "react-router-dom";
import { Images, Pencil } from "lucide-react";
import { photoCoverUrl } from "../../service/photoApi";
import "../CollectionCover/CollectionCover.css";
import "./PhotoCollectionCard.css";

// Same fan as the movie cards, so both kinds of collection read as one family.
const FAN = {
  1: [{ x: 0, y: 0, r: 0, s: 1, xh: 0, rh: 0 }],
  2: [
    { x: -14, y: 0, r: -3, s: 1, xh: -22, rh: -5 },
    { x: 46, y: 3, r: 6, s: 0.92, xh: 58, rh: 9 },
  ],
  3: [
    { x: 0, y: 0, r: 0, s: 1, xh: 0, rh: 0 },
    { x: -54, y: 4, r: -8, s: 0.9, xh: -66, rh: -11 },
    { x: 54, y: 4, r: 8, s: 0.9, xh: 66, rh: 11 },
  ],
};

const count = (value, word) =>
  `${value.toLocaleString()} ${value === 1 ? word : `${word}s`}`;

function Tile({ url, pose, index, onFail }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={`collection-cover-poster${loaded ? " is-loaded" : ""}`}
      style={{
        "--x0": `${pose.x}%`,
        "--y": `${pose.y}%`,
        "--r0": `${pose.r}deg`,
        "--s": pose.s,
        "--xh": `${pose.xh}%`,
        "--rh": `${pose.rh}deg`,
        "--delay": `${index * 110}ms`,
        zIndex: 10 - index,
      }}
    >
      <img
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        draggable="false"
        onLoad={() => setLoaded(true)}
        onError={onFail}
      />
    </span>
  );
}

/**
 * A photo collection, drawn like a movie collection card: a fan of up to three
 * photos over a blurred glow of the lead photo, with the caption over the art.
 * Rename and delete sit where sync and delete sit on a movie card.
 */
function PhotoCollectionCard({ collection, onRename, onDelete }) {
  const [failed, setFailed] = useState(() => new Set());

  const covers = (collection.covers || [])
    .map((cover) => ({ key: `${cover.path}/${cover.imageId}`, url: photoCoverUrl(cover, 640) }))
    .filter((cover) => cover.url && !failed.has(cover.key))
    .slice(0, 3);
  const poses = FAN[covers.length] || [];

  const summary =
    collection.albumCount > 0 || collection.photoCount > 0
      ? [
          collection.albumCount > 0 && count(collection.albumCount, "album"),
          collection.photoCount > 0 && count(collection.photoCount, "photo"),
        ]
          .filter(Boolean)
          .join(" · ")
      : "No albums yet";

  return (
    <article className="collection-card photocollection-card">
      <Link
        className="collection-card-link"
        to={`/photos/${collection.id}`}
        aria-label={`Open photo collection ${collection.name}`}
      >
        <div
          className={`collection-cover${covers.length ? "" : " is-empty"}`}
          aria-hidden="true"
        >
          {covers.length ? (
            <>
              <img
                key={covers[0].key}
                className="collection-cover-ambient is-loaded"
                src={covers[0].url}
                alt=""
                loading="lazy"
                draggable="false"
              />

              <div className="collection-cover-fan">
                {covers.map((cover, index) => (
                  <Tile
                    key={cover.key}
                    url={cover.url}
                    pose={poses[index]}
                    index={index}
                    onFail={() =>
                      setFailed((current) => new Set(current).add(cover.key))
                    }
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="collection-cover-placeholder">
              <div className="collection-card-icon">
                <Images size={22} strokeWidth={1.5} />
              </div>
            </div>
          )}
        </div>

        <div className="collection-cover-caption">
          <span className="collection-cover-count photocollection-count">
            <Images size={12} strokeWidth={1.8} aria-hidden="true" />
            <span>{summary}</span>
          </span>

          <h3 title={collection.name}>{collection.name}</h3>

          {collection.description && (
            <p className="collection-tagline" title={collection.description}>
              {collection.description}
            </p>
          )}
        </div>
      </Link>

      {onRename && (
        <button
          type="button"
          className="synchronize-collection-button photocollection-rename"
          aria-label={`Edit ${collection.name}`}
          title="Edit collection"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRename(collection);
          }}
        >
          <Pencil size={16} strokeWidth={1.7} aria-hidden="true" />
        </button>
      )}

      {onDelete && (
        <button
          type="button"
          className="delete-collection-button"
          aria-label={`Delete ${collection.name}`}
          title="Delete collection"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onDelete(collection);
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M10 11v6m4-6v6M5.5 7l1 13h11l1-13M9 7V4h6v3" />
          </svg>
        </button>
      )}
    </article>
  );
}

export default PhotoCollectionCard;
