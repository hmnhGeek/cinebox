import { useState } from "react";
import { ArrowRight } from "lucide-react";
import "./ExploreSlide.css";

/*
 * One studio or actor. It shows a wide picture, or else up to three movie
 * thumbnails, or else just the name. A banner stands alone: the name is then
 * only for screen readers, as on the studio's own page.
 */
function ExploreSlide({
  name,
  titleCount,
  imageUrl,
  position,
  thumbnailUrls = [],
  bare = false,
  onOpen,
}) {
  const [failed, setFailed] = useState([]);
  const usable = (url) => url && !failed.includes(url);
  const fail = (url) => () => setFailed((current) => [...current, url]);

  const picture = usable(imageUrl) ? imageUrl : null;
  const thumbnails = picture ? [] : thumbnailUrls.filter(usable);
  const plain = !picture && thumbnails.length === 0;
  const titles = `${titleCount.toLocaleString()} ${titleCount === 1 ? "title" : "titles"}`;

  return (
    <div className={`explore-slide ${plain ? "explore-slide-plain" : ""}`}>
      {picture && (
        <img
          className="explore-slide-art"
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
            <img key={url} src={url} alt="" loading="lazy" onError={fail(url)} />
          ))}
        </div>
      )}

      {!plain && <div className="explore-slide-shade" />}

      <div className="explore-slide-copy">
        <h3 className={bare && picture ? "explore-hidden-text" : ""}>{name}</h3>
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
      </div>
    </div>
  );
}

export default ExploreSlide;
