import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Music, X } from "lucide-react";
import { getGalleryImages, resolveGalleryImageUrl } from "../../service/galleryApi";
import { getBackdropUrl } from "../../service/playlistApi";
import { STORY_MOODS } from "./storyMoods";
import { arrangePictures, MOST, shuffled, toPassages } from "./storyPictures";
import { playChime, startMusic, stopChime, stopMusic } from "./storyAudio";
import "./StoryReader.css";

// The wall behind the story: eight reels of six posters, each listed twice so the loop has no seam.
const REELS = 8;
const PER_REEL = 6;
// How many films are asked for gallery pictures, and how many each may give.
const GALLERIES = 12;
const PER_GALLERY = 8;
// Gallery pictures are loaded a few at a time, only until there are enough of each shape.
const BATCH = 8;
// The longest the title card holds the book closed for pictures that are slow to arrive.
const PATIENCE = 10000;
// How long the story takes to fade into the playlist; the same as in the stylesheet.
const FAREWELL = 1500;
const SMALLEST = 16;
const LARGEST = 28;
const SIZE_KEY = "cinebox.storyTextSize";
const FOCUSABLE = "button:not([disabled]):not([hidden]), [tabindex='0']";

const reels = (posters) =>
  Array.from({ length: REELS }, (_, reel) => {
    const six = Array.from(
      { length: PER_REEL },
      (_, n) => posters[(reel * (PER_REEL - 1) + n) % posters.length],
    );
    return [...six, ...six];
  });

/**
 * A picture once it is loaded and decoded, so it can be painted at once, with whether it is
 * landscape; null when it cannot be loaded.
 */
async function measured(picture) {
  const image = new Image();
  image.src = picture.src;
  try {
    await image.decode();
  } catch {
    return null;
  }
  // The element is kept with the picture so that the browser does not drop it before it is shown.
  return { ...picture, image, wide: image.naturalWidth > image.naturalHeight };
}

/**
 * Loaded pictures from the films' galleries, up to about `need` of each shape, and one landscape
 * picture to open the story with: from a gallery when one is landscape, otherwise a film's
 * backdrop or a video's thumbnail.
 */
async function scenes(items, need, signal) {
  const films = shuffled(items.filter((item) => !item.video)).slice(0, GALLERIES);
  const scene = (item, src) => ({ src, title: item.title, scene: true });
  const [listed, backdrops] = await Promise.all([
    Promise.all(
      films.map(async (item) => {
        try {
          const page = await getGalleryImages(item.collectionId, item.mediaItemId, 0, 20, signal);
          return shuffled(page.images)
            .slice(0, PER_GALLERY)
            .map((image) => scene(item, resolveGalleryImageUrl(image.url)));
        } catch {
          return [];
        }
      }),
    ),
    Promise.all(
      films.map((item) => measured(scene(item, getBackdropUrl(item.mediaItemId)))),
    ),
  ]);

  const candidates = shuffled(listed.flat());
  const stills = [];
  const enough = () =>
    stills.filter((picture) => picture.wide).length >= need &&
    stills.filter((picture) => !picture.wide).length >= need;
  for (let at = 0; at < candidates.length && !signal.aborted && !enough(); at += BATCH) {
    const loaded = await Promise.all(candidates.slice(at, at + BATCH).map(measured));
    stills.push(...loaded.filter(Boolean));
  }

  const thumbnails = items
    .filter((item) => item.video)
    .map((item) => ({ src: item.posterUrl, title: item.title, scene: true, wide: true }));
  const landscape = stills.filter((picture) => picture.wide);
  const others = [...backdrops, ...thumbnails].filter((picture) => picture?.wide);
  const [opening] = shuffled(landscape.length ? landscape : others);

  const notOpening = (picture) => picture.src !== opening?.src;
  return { opening, stills: stills.filter(notOpening), others: others.filter(notOpening) };
}

function Plate({ picture, onLoad }) {
  if (!picture) return null;

  return (
    <figure className={`storyreader-plate is-${picture.shape}`}>
      <div className="storyreader-frame">
        {/* The picture's own colours, spilling softly around it. */}
        <span
          className="storyreader-halo"
          style={{ backgroundImage: `url("${picture.src}")` }}
          aria-hidden="true"
        />
        <img
          src={picture.src}
          alt={picture.title}
          onLoad={onLoad}
          onError={(event) => {
            event.currentTarget.closest("figure").hidden = true;
          }}
        />
      </div>
      <figcaption>
        {picture.scene ? `A scene from ${picture.title}` : picture.title}
      </figcaption>
    </figure>
  );
}

/**
 * A playlist's story, full screen: a title card that chimes until reading starts, then one column
 * in which only the part being read is lit, over a slow wall of the playlist's posters.
 */
function StoryReader({ playlist, onClose }) {
  // The book opens once the reader has asked for it and its pictures are loaded.
  const [asked, setAsked] = useState(false);
  const [ready, setReady] = useState(false);
  const reading = asked && ready;
  const [music, setMusic] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // For this reading only; the writer's choice is changed under "Edit story".
  const [mood, setMood] = useState(playlist.storyMood);
  const [{ opening, placed }, setPictures] = useState(() => ({
    opening: null,
    placed: new Map(),
  }));
  const [size, setSize] = useState(() => {
    const kept = Number(window.localStorage.getItem(SIZE_KEY));
    return kept >= SMALLEST && kept <= LARGEST ? kept : 20;
  });
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const progressRef = useRef(null);
  const startRef = useRef(null);
  const closeRef = useRef(onClose);

  // The story as it was when the reader opened; nothing edits it while it is open.
  const [{ paragraphs, posters, wall, items, minutes }] = useState(() => {
    const text = toPassages(playlist.story);
    const art = playlist.items.map((item) => ({
      src: item.posterUrl,
      title: item.title,
      wide: item.video,
      scene: item.video,
    }));
    return {
      paragraphs: text,
      posters: art,
      wall: art.length ? reels(art.map((picture) => picture.src)) : [],
      items: playlist.items,
      minutes: Math.max(1, Math.round(playlist.story.split(/\s+/).length / 200)),
    };
  });

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const controller = new AbortController();
    const patience = window.setTimeout(() => setReady(true), PATIENCE);
    const need = Math.min(paragraphs.length, MOST) + 1;
    scenes(items, need, controller.signal).then(async ({ opening, stills, others }) => {
      if (controller.signal.aborted) return;
      // Gallery pictures come first. Backdrops make up landscapes and posters portraits only
      // where the galleries have too few of that shape.
      const fallback = [...others, ...posters.filter((picture) => !picture.wide)].filter(
        (picture) => picture.src !== opening?.src,
      );
      const placed = arrangePictures(paragraphs.length, stills, fallback);
      // Posters and thumbnails chosen for the book have not been loaded yet.
      await Promise.all(
        [...placed.values()]
          .flatMap((place) => [place.beside, place.after])
          .filter((picture) => picture && !picture.image)
          .concat(opening && !opening.image ? [opening] : [])
          .map(measured),
      );
      if (controller.signal.aborted) return;
      setPictures({ opening: opening && { ...opening, shape: "still" }, placed });
      setReady(true);
    });
    return () => {
      window.clearTimeout(patience);
      controller.abort();
    };
  }, [items, paragraphs, posters]);

  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    startRef.current?.focus();
    playChime();

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      stopChime();
      stopMusic();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  /** Lights the paragraph being read and the pictures on screen. */
  function light() {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const height = scroller.clientHeight;
    const middle = height / 2;

    scroller.querySelectorAll("[data-passage]").forEach((passage) => {
      const box = passage.getBoundingClientRect();
      passage.toggleAttribute("data-lit", box.top < middle + 90 && box.bottom > middle - 100);
    });
    scroller.querySelectorAll("figure").forEach((figure) => {
      const box = figure.getBoundingClientRect();
      figure.toggleAttribute("data-lit", box.top < height * 0.8 && box.bottom > height * 0.12);
    });

    const travel = scroller.scrollHeight - height;
    progressRef.current.style.width = `${travel > 0 ? (scroller.scrollTop / travel) * 100 : 0}%`;
  }

  useEffect(() => {
    if (!reading) return undefined;
    light();
    window.addEventListener("resize", light);
    return () => window.removeEventListener("resize", light);
  }, [reading, placed, size]);

  // Once the column is visible it can take the arrow keys.
  useEffect(() => {
    if (!reading) return undefined;
    const timer = window.setTimeout(
      () => scrollRef.current?.focus({ preventScroll: true }),
      80,
    );
    return () => window.clearTimeout(timer);
  }, [reading]);

  // Music starts with the click itself; browsers do not allow it to start later on its own.
  function start(withMusic) {
    if (asked) return;
    stopChime();
    setAsked(true);
    if (withMusic) {
      startMusic(mood);
      setMusic(true);
    }
  }

  // The farewell ends here; closing any other way meanwhile cancels the wait.
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = window.setTimeout(() => closeRef.current(), FAREWELL);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  /** From the last page to the playlist: the music and the story fade away together. */
  function leave() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    stopMusic();
    setLeaving(true);
  }

  function toggleMusic() {
    if (music) stopMusic();
    else startMusic(mood);
    setMusic(!music);
  }

  /** Choosing a mood also turns the music on. */
  function choose(next) {
    if (music && next === mood) return;
    setMood(next);
    startMusic(next);
    setMusic(true);
  }

  function resize(by) {
    const next = Math.min(LARGEST, Math.max(SMALLEST, size + by));
    setSize(next);
    window.localStorage.setItem(SIZE_KEY, String(next));
  }

  function keepFocusInside(event) {
    if (event.key !== "Tab") return;
    const reachable = [...dialogRef.current.querySelectorAll(FOCUSABLE)].filter(
      (element) => element.checkVisibility({ visibilityProperty: true }),
    );
    const first = reachable[0];
    const last = reachable[reachable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  const heading = playlist.storyTitle || playlist.name;

  return createPortal(
    <div
      ref={dialogRef}
      className={`storyreader${reading ? " is-reading" : ""}${leaving ? " is-leaving" : ""}`}
      data-mood={mood}
      role="dialog"
      aria-modal="true"
      aria-label={`The story of ${playlist.name}`}
      onKeyDown={keepFocusInside}
    >
      <div className="storyreader-wall" aria-hidden="true">
        {wall.map((reel, i) => (
          <div className="storyreader-reel" key={i}>
            {reel.map((src, n) => (
              <img key={n} src={src} alt="" />
            ))}
          </div>
        ))}
      </div>
      <div className="storyreader-dim" />
      <div className="storyreader-veil" />
      <div className="storyreader-glow" />
      <div className="storyreader-fade" />
      <div className="storyreader-progress" ref={progressRef} />

      <div className="storyreader-top">
        <div className="storyreader-tools">
          {reading && (
            <>
              <button type="button" aria-pressed={music} onClick={toggleMusic}>
                <Music size={14} aria-hidden="true" />
                Music
              </button>
              <button
                type="button"
                aria-label="Smaller text"
                disabled={size <= SMALLEST}
                onClick={() => resize(-2)}
              >
                A−
              </button>
              <button
                type="button"
                aria-label="Larger text"
                disabled={size >= LARGEST}
                onClick={() => resize(2)}
              >
                A+
              </button>
            </>
          )}
          <button type="button" aria-label="Close the story" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {reading && (
          <div className="storyreader-moods" role="group" aria-label="Music mood">
            {STORY_MOODS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={mood === key}
                onClick={() => choose(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="storyreader-card">
        <span className="storyreader-kicker">A story from this playlist</span>
        <h2>{heading}</h2>
        <span className="storyreader-rule" />
        <span className="storyreader-meta">{minutes} min read</span>
        <div className="storyreader-actions" aria-busy={asked && !ready}>
          <button
            type="button"
            ref={startRef}
            className="storyreader-button is-primary"
            onClick={() => start(true)}
          >
            {asked && !ready ? "Opening the book…" : "Read with music"}
          </button>
          <button type="button" className="storyreader-button" onClick={() => start(false)}>
            Read in silence
          </button>
        </div>
      </div>

      <div
        className="storyreader-scroll"
        ref={scrollRef}
        tabIndex={reading ? 0 : -1}
        onScroll={light}
      >
        <article
          className="storyreader-column"
          style={{ "--storyreader-size": `${size}px` }}
        >
          {/* The gilded edge of the page. */}
          <span className="storyreader-border" aria-hidden="true">
            {["tl", "tr", "bl", "br"].map((corner) => (
              <svg key={corner} className={`is-${corner}`} viewBox="0 0 48 48">
                <path d="M2 46V12C2 6 6 2 12 2h34M9 34V16c0-4 3-7 7-7h18M9 34c6 0 8-6 3-7M34 9c0 6-6 8-7 3" />
                <path className="is-gem" d="m17 12 5 5-5 5-5-5z" />
              </svg>
            ))}
          </span>
          <header className="storyreader-heading">
            <h3>{heading}</h3>
            {playlist.storyTagline ? (
              <div className="storyreader-epigraph">
                <span className="storyreader-tagline">{playlist.storyTagline}</span>
              </div>
            ) : (
              <div className="storyreader-flourish" aria-hidden="true">
                <span />
                <i />
                <i />
                <i />
                <span />
              </div>
            )}
          </header>
          <Plate picture={opening} onLoad={light} />
          {paragraphs.map((text, i) => (
            <div key={i} className="storyreader-passage">
              <Plate picture={placed.get(i)?.beside} onLoad={light} />
              <p data-passage="">{text}</p>
              <Plate picture={placed.get(i)?.after} onLoad={light} />
            </div>
          ))}
          <div className="storyreader-end">
            <div className="storyreader-flourish" aria-hidden="true">
              <span />
              <i />
              <i />
              <i />
              <span />
            </div>
            <p className="storyreader-fin">The End</p>
            <button type="button" className="storyreader-button is-primary" onClick={leave}>
              Let the films begin
            </button>
          </div>
        </article>
      </div>
    </div>,
    document.body,
  );
}

export default StoryReader;
