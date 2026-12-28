import { useState } from "react";
import { ArrowRight } from "lucide-react";
import "./ExploreSlide.css";

/*
 * One studio or actor. It shows a wide picture, or else up to three movie
 * thumbnails, or else just the name. The name is shown over all of them.
 */
function ExploreSlide({
  name,
  titleCount,
  imageUrl,
  position,
  thumbnailUrls = [],
  tagline,
  drift = false,
  onOpen,
  // On the studio's own page only the name is shown, as its main heading.
  bare = false,
}) {
  const Heading = bare ? "h1" : "h3";
  const [failed, setFailed] = useState([]);
  const [loaded, setLoaded] = useState([]);
  const usable = (url) => url && !failed.includes(url);
  const fail = (url) => () => setFailed((current) => [...current, url]);

  // A picture fades in once it has arrived, including one already in the cache.
  const arrive = (url) =>
    setLoaded((current) => (current.includes(url) ? current : [...current, url]));
  const fade = (url) => ({
    className: loaded.includes(url) ? "is-loaded" : "",
    onLoad: () => arrive(url),
    ref: (image) => {
      if (image?.complete && image.naturalWidth > 0) arrive(url);
    },
  });

  const picture = usable(imageUrl) ? imageUrl : null;
  const thumbnails = picture ? [] : thumbnailUrls.filter(usable);
  const plain = !picture && thumbnails.length === 0;
  const titles = bare
    ? ""
    : `${titleCount.toLocaleString()} ${titleCount === 1 ? "title" : "titles"}`;

  return (
    <div
      className={`explore-slide ${plain ? "explore-slide-plain" : ""} ${drift ? "is-drifting" : ""}`}
    >
      {picture && (
        <img
          {...fade(picture)}
          className={`explore-slide-art ${loaded.includes(picture) ? "is-loaded" : ""}`}
          src={picture}
          alt=""
          loading="lazy"
          decoding="async"
          style={
            position ? { objectPosition: `${position.x}% ${position.y}%` } : undefined
          }
          onError={fail(picture)}
        />
      )}

      {thumbnails.length > 0 && (
        <div className="explore-slide-art explore-slide-thumbnails">
          {thumbnails.map((url) => (
            <img key={url} {...fade(url)} src={url} alt="" loading="lazy" onError={fail(url)} />
          ))}
        </div>
      )}

      {!plain && <div className="explore-slide-shade" />}

      <div className="explore-slide-copy">
        <Heading>{name}</Heading>
        {tagline && <p className="explore-slide-tagline">{tagline}</p>}
        {!bare && (
          <>
            <p>{titles}</p>
            <button
              type="button"
              className="explore-slide-open"
              onClick={onOpen}
              aria-label={`Show everything from ${name}`}
            >
              Show Everything
              <ArrowRight size={15} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default ExploreSlide;
