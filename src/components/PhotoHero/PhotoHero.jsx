import { useState } from "react";
import { Images } from "lucide-react";
import { photoCoverUrl } from "../../service/photoApi";
import "./PhotoHero.css";

function HeroPrint({ url, index, onFail }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={`photohero-tile${loaded ? " is-loaded" : ""}`}
      style={{ "--delay": `${200 + index * 130}ms` }}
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
 * gallery of up to three portraits on the right, each shown whole. The breadcrumb sits on the banner, the title and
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
  details = null,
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

            {details}

            {children && <div className="photohero-actions">{children}</div>}
          </div>

          {usable.length > 0 && (
            <div
              className={`photohero-gallery has-${usable.length}`}
              aria-hidden="true"
            >
              {usable.map((cover, index) => (
                <HeroPrint
                  key={cover.key}
                  url={cover.tile}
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
