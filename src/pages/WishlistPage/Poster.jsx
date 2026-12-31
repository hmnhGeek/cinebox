import { useState } from "react";

/* The poster, or the title's first letter when there is none to show. */
function Poster({ src, title }) {
  const [failed, setFailed] = useState(null);

  return (
    <span className="wishlist-poster">
      {src && failed !== src ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
      ) : (
        <span className="wishlist-initial" aria-hidden="true">
          {[...title][0]?.toUpperCase()}
        </span>
      )}
    </span>
  );
}

export default Poster;
