import { useEffect, useRef, useState } from "react";
import { getCollectionVideos } from "../../service/collectionApi";
import "./CollectionCover.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

// The fan shows at most three posters; the lead movie also lights the
// blurred backdrop behind them.
const MAX_POSTERS = 3;

// Where each poster sits in the fan, lead movie first. x and y are
// percentages of the poster itself; r is degrees. "h" is the hover pose.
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

function absoluteUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;

  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function posterUrl(video) {
  if (!video.id) return "";

  return absoluteUrl(
    `/api/v1/collections/poster?mediaItemId=${encodeURIComponent(video.id)}`,
  );
}

function backdropUrl(video) {
  return video.thumbnailUrl ? absoluteUrl(video.thumbnailUrl) : "";
}

/** Best image first; empty entries are skipped. */
function sourcesFor(video, order) {
  return order.map((pick) => pick(video)).filter(Boolean);
}

const POSTER_FIRST = [posterUrl, backdropUrl];
const BACKDROP_FIRST = [backdropUrl, posterUrl];

/**
 * One poster in the fan. A missing image falls back to the next source;
 * when none work the cover drops this poster, so a broken file never shows
 * a broken-image icon.
 */
function Poster({ sources, pose, index, onExhausted }) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const source = sources[sourceIndex];

  if (!source) return null;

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
        key={source}
        src={source}
        alt=""
        loading="eager"
        draggable="false"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(false);

          if (sourceIndex + 1 >= sources.length) {
            onExhausted();
          } else {
            setSourceIndex(sourceIndex + 1);
          }
        }}
      />
    </span>
  );
}

/** The lead movie, blurred and dimmed, glowing behind the fan. */
function Ambient({ sources }) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const source = sources[sourceIndex];

  if (!source) return null;

  return (
    <img
      key={source}
      className={`collection-cover-ambient${loaded ? " is-loaded" : ""}`}
      src={source}
      alt=""
      loading="eager"
      draggable="false"
      onLoad={() => setLoaded(true)}
      onError={() => {
        setLoaded(false);
        setSourceIndex(sourceIndex + 1);
      }}
    />
  );
}

/**
 * The artwork of a collection card: a fan of up to three of the
 * collection's posters over a blurred glow of the lead movie, with a
 * caption (title, tagline) laid over the lower part of the art.
 *
 * The artwork is decorative; the card's link carries the accessible name.
 * `children` (the collection icon) is shown while loading, and when the
 * collection has no movies or its movies cannot be listed.
 */
function CollectionCover({
  collectionId,
  isSyncing = false,
  caption = null,
  children,
  // Videos have only a landscape picture each, and are counted as videos.
  landscape = false,
  noun = ["movie", "movies"],
}) {
  const [cover, setCover] = useState({ videos: [], total: 0 });
  const [failedIds, setFailedIds] = useState(() => new Set());

  // A library can hold hundreds of collections, so nothing is asked of the server until a
  // card is nearly in view: a few cards along its row, or a little below the screen in a grid.
  const box = useRef(null);
  const [near, setNear] = useState(
    () => typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    if (near) return undefined;

    const rail = box.current.closest(".scrollrail-track");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      rail ? { root: rail, rootMargin: "0px 900px" } : { rootMargin: "400px" },
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [near]);

  // Load when first nearly in view and again after a sync finishes, because a sync can
  // add or remove movies.
  useEffect(() => {
    if (!collectionId || isSyncing || !near) return undefined;

    let cancelled = false;

    getCollectionVideos(collectionId, { page: 0, size: MAX_POSTERS })
      .then((page) => {
        if (cancelled) return;

        const videos = Array.isArray(page?.content)
          ? page.content.slice(0, MAX_POSTERS)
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
  }, [collectionId, isSyncing, near]);

  const { total } = cover;

  const order = landscape ? [backdropUrl] : POSTER_FIRST;

  // Movies whose artwork cannot be loaded are left out of the fan.
  const videos = cover.videos.filter(
    (video) =>
      !failedIds.has(video.id) && sourcesFor(video, order).length > 0,
  );
  const hasMovies = videos.length > 0;
  const poses = FAN[videos.length] || [];

  return (
    <>
      <div
        ref={box}
        className={`collection-cover${hasMovies ? "" : " is-empty"}${
          landscape ? " is-landscape" : ""
        }`}
        aria-hidden="true"
      >
        {hasMovies ? (
          <>
            <Ambient
              key={videos[0].id}
              sources={sourcesFor(videos[0], BACKDROP_FIRST)}
            />

            <div className="collection-cover-fan">
              {videos.map((video, index) => (
                <Poster
                      key={video.id}
                  index={index}
                  pose={poses[index]}
                  sources={sourcesFor(video, order)}
                  onExhausted={() =>
                    setFailedIds((current) => new Set(current).add(video.id))
                  }
                />
              ))}
            </div>
          </>
        ) : (
          <div className="collection-cover-placeholder">{children}</div>
        )}
      </div>

      <div className="collection-cover-caption">
        {total > 0 && (
          <span className="collection-cover-count">
            {total} {total === 1 ? noun[0] : noun[1]}
          </span>
        )}

        {caption}
      </div>
    </>
  );
}

export default CollectionCover;
