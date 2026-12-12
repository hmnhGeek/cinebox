import { useEffect, useState } from "react";
import { getCollectionVideos } from "../../service/collectionApi";
import "./CollectionCover.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const MAX_TILES = 4;

function absoluteUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;

  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

/**
 * Image sources for one movie, best first: its backdrop, then its poster.
 */
function sourcesFor(video) {
  const sources = [];

  if (video.thumbnailUrl) {
    sources.push(absoluteUrl(video.thumbnailUrl));
  }

  if (video.id) {
    sources.push(
      absoluteUrl(
        `/api/v1/collections/poster?mediaItemId=${encodeURIComponent(video.id)}`,
      ),
    );
  }

  return sources;
}

function CoverTile({ sources, onExhausted }) {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  // A missing image falls back to the next source. When none work, the
  // cover drops this tile, so a broken file never shows a broken-image icon.
  const source = sources[index];

  if (!source) return null;

  return (
    <span className="collection-cover-tile">
      <img
        key={source}
        className={loaded ? "is-loaded" : ""}
        src={source}
        alt=""
        loading="lazy"
        draggable="false"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(false);

          if (index + 1 >= sources.length) {
            onExhausted();
          } else {
            setIndex(index + 1);
          }
        }}
      />
    </span>
  );
}

/**
 * A collage of up to four of a collection's movies, used as the cover of
 * its card. Decorative: the card's link carries the accessible name.
 *
 * Shows `children` (the collection icon) while loading, and when the
 * collection has no movies or its movies cannot be listed.
 */
function CollectionCover({ collectionId, isSyncing = false, children }) {
  const [cover, setCover] = useState({ videos: [], total: 0 });
  const [failedIds, setFailedIds] = useState(() => new Set());

  // Load when mounted and again after a sync finishes, because a sync can
  // add or remove movies.
  useEffect(() => {
    if (!collectionId || isSyncing) return undefined;

    let cancelled = false;

    getCollectionVideos(collectionId, { page: 0, size: MAX_TILES })
      .then((page) => {
        if (cancelled) return;

        const videos = Array.isArray(page?.content)
          ? page.content.slice(0, MAX_TILES)
          : [];

        setFailedIds(new Set());
        setCover({
          videos,
          total:
            typeof page?.totalElements === "number"
              ? page.totalElements
              : videos.length,
        });
      })
      .catch(() => {
        // Keep the icon: an unavailable collection must still look right.
        if (!cancelled) setCover({ videos: [], total: 0 });
      });

    return () => {
      cancelled = true;
    };
  }, [collectionId, isSyncing]);

  const { total } = cover;

  // Movies whose artwork cannot be loaded are left out of the mosaic.
  const videos = cover.videos.filter(
    (video) => !failedIds.has(video.id) && sourcesFor(video).length > 0,
  );
  const hasMovies = videos.length > 0;

  return (
    <div
      className={`collection-cover${hasMovies ? ` has-${videos.length}` : ""}`}
      aria-hidden="true"
    >
      {hasMovies ? (
        <div className="collection-cover-grid">
          {videos.map((video) => (
            <CoverTile
              key={video.id}
              sources={sourcesFor(video)}
              onExhausted={() =>
                setFailedIds((current) => new Set(current).add(video.id))
              }
            />
          ))}
        </div>
      ) : (
        <div className="collection-cover-placeholder">{children}</div>
      )}

      {total > 0 && (
        <span className="collection-cover-count">
          {total} {total === 1 ? "movie" : "movies"}
        </span>
      )}
    </div>
  );
}

export default CollectionCover;
