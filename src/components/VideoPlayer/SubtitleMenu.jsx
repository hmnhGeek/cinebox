import { Minus, Plus } from "lucide-react";
import { DELAY_STEP, describeDelay } from "./useSubtitles";

const SIZES = [
  ["small", "Small"],
  ["medium", "Medium"],
  ["large", "Large"],
];

export default function SubtitleMenu({ subtitles, onShift }) {
  const { tracks, selected, choose, delay, status, preferences, change } = subtitles;

  const option = (id, label) => (
    <button
      type="button"
      key={id || "off"}
      className={selected === id ? "is-selected" : ""}
      aria-pressed={selected === id}
      onClick={() => choose(id)}
    >
      {label}
    </button>
  );

  return (
    <div
      className="cine-player__subtitle-menu"
      role="group"
      aria-label="Subtitles"
      onClick={(event) => event.stopPropagation()}
    >
      <span className="cine-player__scenes-heading">Subtitles</span>
      {option(null, "Off")}
      {tracks.map((track) => option(track.id, track.label))}
      {status && (
        <span className="cine-player__subtitle-status" role="status">
          {status}
        </span>
      )}

      {selected && (
        <>
          <span className="cine-player__scenes-heading">Timing</span>
          <div className="cine-player__subtitle-row">
            <button type="button" onClick={() => onShift(-DELAY_STEP)} title="Show earlier (G)" aria-label="Show subtitles earlier">
              <Minus size={16} aria-hidden="true" />
            </button>
            <span className="cine-player__subtitle-delay">{describeDelay(delay)}</span>
            <button type="button" onClick={() => onShift(DELAY_STEP)} title="Show later (H)" aria-label="Show subtitles later">
              <Plus size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onShift(0)} disabled={delay === 0}>
              Reset
            </button>
          </div>
        </>
      )}

      <span className="cine-player__scenes-heading">Size</span>
      <div className="cine-player__subtitle-row">
        {SIZES.map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={preferences.size === value ? "is-selected" : ""}
            aria-pressed={preferences.size === value}
            onClick={() => change({ size: value })}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={preferences.background}
        className="cine-player__subtitle-switch"
        onClick={() => change({ background: !preferences.background })}
      >
        Background
        <span>{preferences.background ? "On" : "Off"}</span>
      </button>
    </div>
  );
}
