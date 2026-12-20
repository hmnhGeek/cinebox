import { useState } from "react";
import { ImageOff } from "lucide-react";
import { photoCoverUrl } from "../../service/photoApi";
import "./PhotoCovers.css";

function CoverTile({ url, className }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`photocovers-tile ${className}`}>
      {url && !failed ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageOff size={22} strokeWidth={1.4} aria-hidden="true" />
      )}
    </div>
  );
}

/** One large photo with two smaller ones beside it, like a printed contact sheet. */
function PhotoCovers({ covers }) {
  const list = covers || [];
  const url = (index) => (list[index] ? photoCoverUrl(list[index], 640) : null);

  return (
    <div
      className={`photocovers ${list.length < 2 ? "is-single" : ""}`}
      aria-hidden="true"
    >
      <CoverTile url={url(0)} className="photocovers-lead" />
      {list.length >= 2 && (
        <CoverTile url={url(1)} className="photocovers-side-top" />
      )}
      {list.length >= 3 && (
        <CoverTile url={url(2)} className="photocovers-side-bottom" />
      )}
    </div>
  );
}

export default PhotoCovers;
