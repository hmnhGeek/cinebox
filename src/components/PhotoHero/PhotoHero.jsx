import { useState } from "react";
import { Images } from "lucide-react";
import { photoCoverUrl } from "../../service/photoApi";
import "./PhotoHero.css";

// How the little fan of photos sits on the right of the banner. x and r are the
// resting pose; xh and rh are the pose when the banner is hovered.
const FAN = {
  1: [{ x: 0, y: 0, r: -3 }],
  2: [
    { x: -30, y: 6, r: -6 },
    { x: 30, y: 0, r: 5 },
  ],
  3: [
    { x: -50, y: 10, r: -8 },
    { x: 50, y: 8, r: 7 },
    { x: 0, y: 0, r: -1 },
  ],
};

function FanTile({ url, pose, index, onFail }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={`photohero-tile${loaded ? " is-loaded" : ""}`}
      style={{
        "--x": `${pose.x}%`,
        "--y": `${pose.y}%`,
        "--r": `${pose.r}deg`,
        "--delay": `${200 + index * 120}ms`,
        zIndex: 1 + index,
      }}
    >
      <img
        src={url}
        alt=""
        decoding="async"
        draggable="false"
        onLoad={() => setLoaded(true)}
        onError={onFail}
      />
    </span>
  );
}

/**
 * The top of a collection or album: the page's own photos as a soft glow, with a
 * small fan of them on the right. The breadcrumb sits on the banner, the title and
 * counts at the bottom left, and the main action under them.
 *
 * `loading` shows a skeleton, and with no `title` the banner shrinks to just the
 * breadcrumb (used while an error is shown beneath it).
 */
function PhotoHero({
  crumbs,
  eyebrow,
  title,
  stats,
  description = "",
  covers = [],
  loading = false,
  children,
}) {
  const [failed, setFailed] = useState(() => new Set());

  const usable = covers
    .map((cover) => ({
      key: `${cover.path}/${cover.imageId}`,
      glow: photoCoverUrl(cover, 640),
      tile: photoCoverUrl(cover, 640),
    }))
    .filter((cover) => !failed.has(cover.key))
    .slice(0, 3);
  const poses = FAN[usable.length] || [];
  const compact = !loading && !title;

  return (
    <section
      className={`photohero${compact ? " is-compact" : ""}${loading ? " is-loading" : ""}`}
    >
      {!compact && (
        <div className="photohero-art" aria-hidden="true">
          {usable.length > 0 && (
            <img
              key={usable[0].key}
              className="photohero-glow"
              src={usable[0].glow}
              alt=""
              draggable="false"
            />
          )}
          <div className="photohero-fallback" />
        </div>
      )}

      <div className="photohero-crumbs">{crumbs}</div>

      {loading && (
        <div className="photohero-skeleton" role="status">
          <span className="photohero-sr">Loading</span>
          <span className="photohero-bar is-eyebrow" aria-hidden="true" />
          <span className="photohero-bar is-title" aria-hidden="true" />
          <span className="photohero-bar is-line" aria-hidden="true" />
        </div>
      )}

      {!loading && title && (
        <>
          <div className="photohero-content">
            <span className="photohero-eyebrow">{eyebrow}</span>

            <h1
              title={title}
              className={title.length > 42 ? "is-long" : undefined}
            >
              {title}
            </h1>

            <div className="photohero-divider" />

            {stats && (
              <p className="photohero-stats">
                <Images size={14} strokeWidth={1.7} aria-hidden="true" />
                <span>{stats}</span>
              </p>
            )}

            {description && (
              <p className="photohero-description">
                {description}
              </p>
            )}

            {children && <div className="photohero-actions">{children}</div>}
          </div>

          {usable.length > 0 && (
            <div className="photohero-fan" aria-hidden="true">
              {usable.map((cover, index) => (
                <FanTile
                  key={cover.key}
                  url={cover.tile}
                  pose={poses[index]}
                  index={index}
                  onFail={() =>
                    setFailed((current) => new Set(current).add(cover.key))
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default PhotoHero;
