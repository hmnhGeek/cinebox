import { useState } from "react";
import { Play } from "lucide-react";
import { formatTime } from "./sceneTime";
import "./FilmScenes.css";

// Longer lists are folded, so they do not push the rest of the page away.
const FIRST_SCENES = 12;

function Scene({ seconds, name, onPlay }) {
  return (
    <li className="scenes-item">
      <button
        type="button"
        className="scenes-play"
        onClick={() => onPlay(seconds)}
        aria-label={`Play from ${formatTime(seconds)}: ${name}`}
      >
        <span className="scenes-time">
          <Play size={11} aria-hidden="true" />
          {formatTime(seconds)}
        </span>
        <span className="scenes-name">{name}</span>
      </button>
    </li>
  );
}

// The film page's list of chapters. Renders nothing when there are none.
export default function FilmScenes({ scenes, onPlay }) {
  const { chapters } = scenes;
  const [allChapters, setAllChapters] = useState(false);

  if (!chapters.length) return null;

  const shown = allChapters ? chapters : chapters.slice(0, FIRST_SCENES);

  return (
    <>
      {chapters.length > 0 && (
        <div className="detail-section scenes">
          <h2>Chapters</h2>
          <ul className="scenes-list">
            {shown.map((chapter) => (
              <Scene
                key={chapter.startSeconds}
                seconds={chapter.startSeconds}
                name={chapter.title}
                onPlay={onPlay}
              />
            ))}
          </ul>
          {chapters.length > FIRST_SCENES && (
            <button
              type="button"
              className="scenes-more"
              onClick={() => setAllChapters((all) => !all)}
            >
              {allChapters ? "Show fewer" : `Show all ${chapters.length} chapters`}
            </button>
          )}
        </div>
      )}

    </>
  );
}
