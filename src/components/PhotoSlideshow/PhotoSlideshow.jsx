import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { enterScreenFullscreen, leaveScreenFullscreen } from "../../service/fullscreen";
import { photoImageUrl } from "../../service/photoApi";
import { savePhotoPrefs, savePhotoPrefsLater } from "../../service/photoPrefs";
import { MUSIC_TRACKS, startMusic } from "../../service/slideshowMusic";
import "./PhotoSlideshow.css";

const SPEEDS = [3, 5, 8];
const FX_MS = 1300;
const DECODE_TIMEOUT_MS = 2500;
// Each change picks one of these at random, never the same one twice in a row.
const EFFECTS = [
  "fade",
  "push-left",
  "push-right",
  "push-up",
  "push-down",
  "zoom-in",
  "zoom-out",
  "wipe",
  "iris",
  "drift",
];
const DRIFTS = 4;
const HIDE_CONTROLS_MS = 3200;

function readSetting(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function saveSetting(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage may be unavailable; the choice then lasts for this visit only.
  }
}

const MUSIC_MOODS = [...new Set(MUSIC_TRACKS.map((track) => track.mood))];

/** A surprise each time: any theme except the one heard last. */
function randomTrack() {
  const last = readSetting("cinebox.slideshowLastTrack", "");
  const options = MUSIC_TRACKS.filter((track) => track.id !== last);

  return options[Math.floor(Math.random() * options.length)].id;
}

function initialSpeed() {
  const saved = Number(readSetting("cinebox.slideshowSeconds", 5));

  return SPEEDS.includes(saved) ? saved : 5;
}

function initialVolume() {
  const saved = Number(readSetting("cinebox.slideshowVolume", 0.6));

  return Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : 0.6;
}

function pickEffect(previous) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "fade";

  const options = EFFECTS.filter((effect) => effect !== previous);

  return options[Math.floor(Math.random() * options.length)];
}

function pickDrift() {
  return Math.floor(Math.random() * DRIFTS);
}

/** Resolves once the picture is decoded, so it never pops in half drawn. */
function whenReady(url, cache) {
  let entry = cache.get(url);

  if (!entry) {
    const image = new Image();
    image.src = url;
    entry = image;
    cache.set(url, image);
  }

  const decoded = entry.decode ? entry.decode() : Promise.resolve();

  return Promise.race([
    decoded.catch(() => {}),
    new Promise((resolve) => window.setTimeout(resolve, DECODE_TIMEOUT_MS)),
  ]);
}

/** A full-screen slideshow with random transitions, a slow drift and optional music. */
function PhotoSlideshow({
  albumId,
  path,
  images,
  startIndex,
  initialMusic,
  initialSeconds,
  hasMore,
  onNeedMore,
  onClose,
}) {
  const [slide, setSlide] = useState({
    current: startIndex,
    previous: null,
    effect: "fade",
    drift: 0,
    previousDrift: 0,
  });
  const [isFullscreen, setIsFullscreen] = useState(
    () => !!document.fullscreenElement,
  );
  const [playing, setPlaying] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  // A choice asked for in words applies to this showing only; it is not saved.
  const [trackId, setTrackId] = useState(() =>
    initialMusic === "off" ||
    MUSIC_TRACKS.some((track) => track.id === initialMusic)
      ? initialMusic
      : randomTrack(),
  );
  const [seconds, setSeconds] = useState(() =>
    SPEEDS.includes(initialSeconds) ? initialSeconds : initialSpeed(),
  );
  const [volume, setVolume] = useState(initialVolume);
  const [muted, setMuted] = useState(false);

  const rootRef = useRef(null);
  const hideTimerRef = useRef(null);
  const musicRef = useRef(null);
  const closedRef = useRef(false);
  const slideRef = useRef(startIndex);
  const busyRef = useRef(false);
  const cacheRef = useRef(new Map());

  const total = images.length;

  useEffect(() => {
    slideRef.current = slide.current;
  }, [slide]);

  // Wait for the next photo to be decoded, then switch: this is what keeps changes smooth.
  const goTo = useCallback(
    async (target) => {
      if (busyRef.current || target === slideRef.current) return;

      busyRef.current = true;

      try {
        await whenReady(photoImageUrl(albumId, path, images[target].id, 1600), cacheRef.current);
        slideRef.current = target;
        setSlide((state) => ({
          current: target,
          previous: state.current,
          effect: pickEffect(state.effect),
          drift: pickDrift(),
          previousDrift: state.drift,
        }));
      } finally {
        busyRef.current = false;
      }
    },
    [albumId, path, images],
  );

  const step = useCallback(
    (direction) => {
      const next = slideRef.current + direction;
      let target = null;

      if (next >= 0 && next < total) target = next;
      else if (direction > 0 && !hasMore) target = 0;
      else if (direction < 0) target = total - 1;

      if (target !== null) goTo(target);
    },
    [total, hasMore, goTo],
  );

  // The parent passes a new onClose every render. Keeping it in a ref keeps `close`
  // stable, so the whole-screen effect below runs once and is not torn down (which would
  // leave whole-screen mode) every time the page behind the slideshow re-renders.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const close = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    onCloseRef.current();
  }, []);

  // Remove the outgoing photo once the cross-fade has finished.
  useEffect(() => {
    if (slide.previous === null) return undefined;

    const timer = window.setTimeout(
      () => setSlide((state) => ({ ...state, previous: null })),
      FX_MS + 200,
    );

    return () => window.clearTimeout(timer);
  }, [slide]);

  // Advance on a timer. At the end of what is loaded, wait for more or start over.
  useEffect(() => {
    if (!playing) return undefined;

    const atEnd = slide.current >= total - 1;

    if (atEnd && hasMore) {
      onNeedMore();
      return undefined;
    }

    const timer = window.setTimeout(() => step(1), seconds * 1000);

    return () => window.clearTimeout(timer);
  }, [playing, slide, seconds, total, hasMore, onNeedMore, step]);

  // Load ahead so a slide never appears half-drawn.
  useEffect(() => {
    [images[slide.current + 1], images[slide.current + 2]].forEach((image) => {
      if (image) {
        whenReady(photoImageUrl(albumId, path, image.id, 1600), cacheRef.current);
      }
    });

    if (hasMore && slide.current >= total - 4) onNeedMore();
  }, [slide, images, albumId, path, hasMore, total, onNeedMore]);

  // Music. A change of track fades the old one out as the new one fades in.
  useEffect(() => {
    if (trackId === "off") return undefined;

    saveSetting("cinebox.slideshowLastTrack", trackId);
    const music = startMusic(trackId, 0);
    musicRef.current = music;

    return () => {
      music.stop();
      if (musicRef.current === music) musicRef.current = null;
    };
  }, [trackId]);

  useEffect(() => {
    musicRef.current?.setVolume(muted ? 0 : volume);
  }, [volume, muted, trackId]);

  // Whole-screen mode. The click that opened the slideshow asks for it; if that was not
  // possible, ask again here, and fall back to filling the window.
  useEffect(() => {
    let wasFullscreen = !!document.fullscreenElement;

    if (!wasFullscreen) enterScreenFullscreen();

    const onFullscreenChange = () => {
      const active = !!document.fullscreenElement;

      setIsFullscreen(active);

      // Leaving whole-screen mode (Esc) also ends the slideshow.
      if (wasFullscreen && !active) close();
      wasFullscreen = active;
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.body.style.overflow = previousOverflow;
      wasFullscreen = false;
      leaveScreenFullscreen();
    };
  }, [close]);

  // Show the controls on any movement, hide them after a quiet moment.
  const wake = useCallback(() => {
    setControlsVisible(true);
    window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(
      () => setControlsVisible(false),
      HIDE_CONTROLS_MS,
    );
  }, []);

  useEffect(() => {
    hideTimerRef.current = window.setTimeout(
      () => setControlsVisible(false),
      HIDE_CONTROLS_MS,
    );

    return () => window.clearTimeout(hideTimerRef.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      wake();

      if (event.key === "Escape") {
        if (panelOpen) setPanelOpen(false);
        else close();
      } else if (event.key === " ") {
        event.preventDefault();
        setPlaying((value) => !value);
      } else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "m") setMuted((value) => !value);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [wake, step, close, panelOpen]);

  const chooseSpeed = (value) => {
    setSeconds(value);
    saveSetting("cinebox.slideshowSeconds", value);
    savePhotoPrefs({ slideshowSeconds: value }).catch(() => {});
  };

  const changeVolume = (value) => {
    setVolume(value);
    setMuted(false);
    saveSetting("cinebox.slideshowVolume", value);
    savePhotoPrefsLater({ slideshowVolume: Math.round(value * 100) });
  };

  const current = images[slide.current];
  const previous = slide.previous === null ? null : images[slide.previous];

  if (!current) return null;

  const layer = (image, role, index, drift) => (
    <div
      key={`layer-${index}`}
      className={`photoslideshow-layer is-${role} fx-${slide.effect}`}
      style={{ "--photoslideshow-seconds": `${seconds + 3}s` }}
      aria-hidden={role === "previous" ? "true" : undefined}
    >
      <div
        className="photoslideshow-backdrop"
        style={{
          backgroundImage: `url("${photoImageUrl(albumId, path, image.id, 320)}")`,
        }}
      />
      <div className={`photoslideshow-frame drift-${drift}`}>
        <img
          src={photoImageUrl(albumId, path, image.id, 1600)}
          alt={role === "current" ? image.name : ""}
          draggable="false"
        />
      </div>
    </div>
  );

  return createPortal(
    <div
      ref={rootRef}
      className={`photoslideshow ${controlsVisible || panelOpen ? "" : "is-idle"}`}
      role="dialog"
      aria-modal="true"
      aria-label="Photo slideshow"
      onMouseMove={wake}
      onTouchStart={wake}
    >
      {previous && layer(previous, "previous", slide.previous, slide.previousDrift)}
      {layer(current, "current", slide.current, slide.drift)}

      <div className="photoslideshow-vignette" aria-hidden="true" />

      <header className="photoslideshow-top">
        <span className="photoslideshow-count" role="status">
          {slide.current + 1} / {total}
          {hasMore ? "+" : ""}
        </span>

        <div className="photoslideshow-tools">
          {!isFullscreen && (
            <button
              type="button"
              className="photoslideshow-button"
              onClick={enterScreenFullscreen}
              aria-label="Fill the whole screen"
              title="Fill the whole screen"
            >
              <Maximize size={19} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            className="photoslideshow-button"
            onClick={close}
            aria-label="Exit slideshow"
            autoFocus
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <footer className="photoslideshow-bottom">
        <div className="photoslideshow-transport">
          <button
            type="button"
            className="photoslideshow-button"
            onClick={() => step(-1)}
            aria-label="Previous photo"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="photoslideshow-button photoslideshow-play"
            onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
          >
            {playing ? (
              <Pause size={22} aria-hidden="true" />
            ) : (
              <Play size={22} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="photoslideshow-button"
            onClick={() => step(1)}
            aria-label="Next photo"
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>

        <div className="photoslideshow-tools">
          <button
            type="button"
            className="photoslideshow-button"
            onClick={() => setMuted((value) => !value)}
            aria-label={muted || trackId === "off" ? "Unmute" : "Mute"}
            aria-pressed={muted}
            disabled={trackId === "off"}
          >
            {muted || trackId === "off" ? (
              <VolumeX size={19} aria-hidden="true" />
            ) : (
              <Volume2 size={19} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className={`photoslideshow-button photoslideshow-music-button ${panelOpen ? "is-on" : ""}`}
            onClick={() => setPanelOpen((value) => !value)}
            aria-label="Music and speed"
            aria-expanded={panelOpen}
          >
            <Music size={19} aria-hidden="true" />
            <span>
              {trackId === "off"
                ? "Music off"
                : MUSIC_TRACKS.find((track) => track.id === trackId)?.name}
            </span>
          </button>
        </div>
      </footer>

      {panelOpen && (
        <section className="photoslideshow-panel" aria-label="Music and speed">
          <h2>Music</h2>
          <div className="photoslideshow-tracks" role="radiogroup" aria-label="Music">
            {MUSIC_MOODS.map((mood) => (
              <Fragment key={mood}>
                <h3>{mood}</h3>
                {MUSIC_TRACKS.filter((track) => track.mood === mood).map((track) => (
                  <button
                    type="button"
                    key={track.id}
                    role="radio"
                    aria-checked={trackId === track.id}
                    className={trackId === track.id ? "is-selected" : ""}
                    onClick={() => setTrackId(track.id)}
                  >
                    <strong>{track.name}</strong>
                    <span>{track.description}</span>
                  </button>
                ))}
              </Fragment>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={trackId === "off"}
              className={trackId === "off" ? "is-selected" : ""}
              onClick={() => setTrackId("off")}
            >
              <strong>No music</strong>
              <span>Photos only</span>
            </button>
          </div>

          <label className="photoslideshow-volume">
            <span>Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={muted ? 0 : volume}
              onChange={(event) => changeVolume(Number(event.target.value))}
              disabled={trackId === "off"}
              aria-label="Music volume"
            />
          </label>

          <h2>Time per photo</h2>
          <div className="photoslideshow-speeds" role="radiogroup" aria-label="Time per photo">
            {SPEEDS.map((value) => (
              <button
                type="button"
                key={value}
                role="radio"
                aria-checked={seconds === value}
                className={seconds === value ? "is-selected" : ""}
                onClick={() => chooseSpeed(value)}
              >
                {value} seconds
              </button>
            ))}
          </div>

          <p className="photoslideshow-note">
            Music is created live in your browser. Nothing is downloaded.
          </p>
        </section>
      )}

      <div className="photoslideshow-progress" aria-hidden="true">
        <span
          key={`${slide.current}-${seconds}`}
          className={playing ? "is-running" : "is-paused"}
          style={{ animationDuration: `${seconds}s` }}
        />
      </div>
    </div>,
    document.body,
  );
}

export default PhotoSlideshow;
