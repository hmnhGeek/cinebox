import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Film, Gem } from "lucide-react";
import {
  ensureFavoriteIds,
  toggleFavorite,
  useFavoriteIds,
} from "../../service/favoritesStore";
import "./ClipGrid.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const formatLength = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(Math.floor(seconds % 60)).padStart(2, "0");

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
};

function ClipCard({ video, collectionId, isFavorite }) {
  const [broken, setBroken] = useState(false);
  const source = video.thumbnailUrl
    ? `${API_BASE_URL}${video.thumbnailUrl}`
    : "";
  // The exact length arrives with technical details; before that, whole minutes.
  const length = formatLength(
    video.durationSeconds ?? (video.runtime ? video.runtime * 60 : 0),
  );

  return (
    <li className="clipgrid-item">
      <Link
        className="clipgrid-link"
        to={`/videos/${encodeURIComponent(collectionId)}/${encodeURIComponent(video.id)}`}
      >
        <span className="clipgrid-frame">
          {broken || !source ? (
            <span className="clipgrid-placeholder" aria-hidden="true">
              <Film size={30} strokeWidth={1.3} />
            </span>
          ) : (
            <>
              {/* A blurred copy fills the sides of an upright phone video. */}
              <img
                className="clipgrid-backdrop"
                src={source}
                alt=""
                loading="lazy"
              />
              <img
                className="clipgrid-picture"
                src={source}
                alt=""
                loading="lazy"
                onError={() => setBroken(true)}
              />
            </>
          )}

          {length && <span className="clipgrid-length">{length}</span>}
        </span>

        <span className="clipgrid-title" title={video.title}>
          {video.title}
        </span>

        {/* Kept when empty, so the favourite button never overlaps the picture. */}
        <span className="clipgrid-folder" title={video.folder || undefined}>
          {video.folder || "\u00a0"}
        </span>
      </Link>

      <button
        type="button"
        className={`clipgrid-favorite${isFavorite ? " is-on" : ""}`}
        aria-pressed={isFavorite}
        aria-label={
          isFavorite
            ? `Remove ${video.title} from Favourites`
            : `Add ${video.title} to Favourites`
        }
        title={isFavorite ? "Remove from Favourites" : "Add to Favourites"}
        onClick={() => toggleFavorite(video.id, video.title)}
      >
        <Gem size={16} strokeWidth={1.6} aria-hidden="true" />
      </button>
    </li>
  );
}

/** The videos of a videos collection, as landscape cards. */
function ClipGrid({ videos, collectionId }) {
  const favoriteIds = useFavoriteIds();

  useEffect(() => {
    ensureFavoriteIds();
  }, []);

  return (
    <ul className="clipgrid">
      {videos.map((video) => (
        <ClipCard
          key={video.id}
          video={video}
          collectionId={collectionId}
          isFavorite={favoriteIds.has(video.id)}
        />
      ))}
    </ul>
  );
}

export default ClipGrid;
