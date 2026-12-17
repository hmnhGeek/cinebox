import { useCallback, useEffect, useRef, useState } from "react";
import cineToast from "../CineToast/CineToast";
import { MUSIC_TRACKS } from "../../service/slideshowMusic";
import { savePhotoPrefs, syncPhotoPrefs } from "../../service/photoPrefs";
import usePhotoThumbnails, {
  describeJob,
} from "../PhotoTasks/usePhotoThumbnails";
import "./PhotoSettings.css";

const SECONDS = [3, 5, 8];
const SIZES = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" },
];

function Row({ title, description, children }) {
  return (
    <div className="settings-row photosettings-row">
      <div className="settings-row-content">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <div className="photosettings-control">{children}</div>
    </div>
  );
}

function Choice({ label, value, options, disabled, onChange }) {
  return (
    <div className="photosettings-choice" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={value === option.id ? "is-active" : ""}
          aria-pressed={value === option.id}
          disabled={disabled}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default function PhotoSettings() {
  const [prefs, setPrefs] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const tasks = usePhotoThumbnails();
  const volumeTimer = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    syncPhotoPrefs(controller.signal).then((loaded) => {
      if (controller.signal.aborted) return;
      if (loaded) {
        setPrefs(loaded);
        setFailed(false);
      } else {
        setFailed(true);
      }
    });

    return () => controller.abort();
  }, [attempt]);

  useEffect(() => () => window.clearTimeout(volumeTimer.current), []);

  const save = useCallback(async (changes) => {
    setSaving(true);

    try {
      setPrefs(await savePhotoPrefs(changes));
    } catch (error) {
      cineToast.error(
        error?.message || "Couldn't save this setting. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }, []);

  const changeVolume = (value) => {
    setPrefs((current) => ({ ...current, slideshowVolume: value }));
    window.clearTimeout(volumeTimer.current);
    volumeTimer.current = window.setTimeout(
      () => save({ slideshowVolume: value }),
      350,
    );
  };

  if (failed) {
    return (
      <div className="photosettings-failed" role="alert">
        <p>Photo settings are temporarily unavailable.</p>
        <button
          type="button"
          className="settings-retry-button"
          onClick={() => setAttempt((value) => value + 1)}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!prefs) {
    return (
      <div className="settings-loading" role="status">
        <span className="settings-loading-spinner" />
        <span>Loading photo settings...</span>
      </div>
    );
  }

  const waiting = tasks.jobs.filter(
    (job) => job.state !== "QUEUED" && job.state !== "RUNNING",
  );
  const music = [
    { id: "off", name: "No music" },
    ...MUSIC_TRACKS.map(({ id, name }) => ({ id, name })),
  ];

  return (
    <>
      <div className="settings-row">
        <div className="settings-row-content">
          <h3>Show Photos on the home page</h3>
          <p>
            Turn this off to keep photo collections out of the home page. They
            stay available from search.
          </p>
        </div>
        <button
          type="button"
          className={`settings-switch${prefs.showOnHome ? " is-enabled" : ""}`}
          role="switch"
          aria-checked={prefs.showOnHome}
          aria-label="Show Photos on the home page"
          disabled={saving}
          onClick={() => save({ showOnHome: !prefs.showOnHome })}
        >
          <span className="settings-switch-thumb" />
        </button>
      </div>

      <Row
        title="Photo size"
        description="How large photos are in an album when you first open it."
      >
        <Choice
          label="Photo size"
          value={prefs.density}
          options={SIZES}
          disabled={saving}
          onChange={(density) => save({ density })}
        />
      </Row>

      <Row
        title="Slideshow speed"
        description="How long each photo stays on screen."
      >
        <Choice
          label="Seconds per photo"
          value={prefs.slideshowSeconds}
          options={SECONDS.map((value) => ({
            id: value,
            label: `${value} s`,
          }))}
          disabled={saving}
          onChange={(slideshowSeconds) => save({ slideshowSeconds })}
        />
      </Row>

      <Row
        title="Slideshow music"
        description="The theme that plays by default. You can change it any time during a slideshow."
      >
        <select
          className="photosettings-select"
          aria-label="Slideshow music"
          value={prefs.slideshowMusic}
          disabled={saving}
          onChange={(event) => save({ slideshowMusic: event.target.value })}
        >
          {music.map((track) => (
            <option key={track.id} value={track.id}>
              {track.name}
            </option>
          ))}
        </select>
      </Row>

      <Row
        title="Music volume"
        description="The starting volume for slideshow music."
      >
        <input
          type="range"
          className="photosettings-range"
          aria-label="Music volume"
          min="0"
          max="100"
          step="5"
          value={prefs.slideshowVolume}
          disabled={prefs.slideshowMusic === "off"}
          onChange={(event) => changeVolume(Number(event.target.value))}
        />
      </Row>

      <div className="settings-row">
        <div className="settings-row-content">
          <h3>Prepare photo thumbnails</h3>
          <p>
            {tasks.jobs.length === 0
              ? "Add a photo collection and its thumbnails can be prepared here, so big albums open quickly. They are saved in a hidden folder next to your photos."
              : tasks.activeCount > 0
                ? `${tasks.activeCount === 1 ? "A collection is" : `${tasks.activeCount} collections are`} being prepared. Follow or stop it from the Tasks menu in the navigation bar.`
                : waiting.length === 1
                  ? describeJob(waiting[0])
                  : "Thumbnails are made when an album is first opened. Prepare them now so big albums open quickly. They are saved in a hidden folder next to your photos; your photos are never changed."}
          </p>
        </div>
        <button
          type="button"
          className="settings-action-button"
          onClick={tasks.startAll}
          disabled={tasks.activeCount > 0 || waiting.length === 0}
        >
          {tasks.activeCount > 0 ? "In progress" : "Prepare all"}
        </button>
      </div>
    </>
  );
}
