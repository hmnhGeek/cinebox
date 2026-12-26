import { useEffect } from "react";

/* The Explore page moves at its own pace, however hard the wheel or trackpad is pushed. */

const SLIDE_MS = 620;
const PAGE_SHARE = 1; // of the wheel's own distance
const STEP_LIMIT = 140; // most one wheel event can add, in pixels
const TOP_SPEED = 2.8; // pixels per millisecond
const EASE_MS = 95;
const GESTURE_GAP_MS = 180;
const GESTURE_PIXELS = 12;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pixels(event, delta) {
  if (event.deltaMode === 1) return delta * 16;
  if (event.deltaMode === 2) return delta * window.innerHeight;
  return delta;
}

const sideways = (event) =>
  event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);

/* A menu or dialog with its own scrolling keeps it. */
function insideScroller(target) {
  for (let node = target; node && node !== document.body; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1) {
      const { overflowY } = window.getComputedStyle(node);
      if (overflowY === "auto" || overflowY === "scroll") return true;
    }
  }
  return false;
}

/** Eases the page towards where the wheel points, with a speed limit. */
export function useGlidingPage() {
  useEffect(() => {
    let frame = 0;
    let target = 0;
    let position = 0;
    let before = 0;

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const step = (now) => {
      // Something else moved the page (scrollbar, keyboard, navigation): let it.
      if (Math.abs(window.scrollY - position) > 2) {
        frame = 0;
        return;
      }

      const elapsed = Math.min(40, now - before);
      before = now;
      const gap = target - position;
      const eased = gap * (1 - Math.exp(-elapsed / EASE_MS));
      const most = TOP_SPEED * elapsed;
      position += Math.max(-most, Math.min(most, eased));

      const done = Math.abs(target - position) < 1;
      if (done) position = target;
      // Kept unrounded here: the browser rounds, and small last steps would be lost.
      window.scrollTo({ top: position, behavior: "instant" });
      frame = done ? 0 : requestAnimationFrame(step);
    };

    const onWheel = (event) => {
      // Ctrl is zoom; sideways movement belongs to the slides.
      if (event.defaultPrevented || event.ctrlKey || sideways(event) || calm()) return;
      if (insideScroller(event.target)) return;

      const end = document.documentElement.scrollHeight - window.innerHeight;
      if (end <= 0) return;
      event.preventDefault();

      if (!frame) {
        position = window.scrollY;
        target = position;
        before = performance.now();
        frame = requestAnimationFrame(step);
      }

      const delta = pixels(event, event.deltaY) * PAGE_SHARE;
      const limited = Math.max(-STEP_LIMIT, Math.min(STEP_LIMIT, delta));
      // Never run further ahead than most of a screen.
      const reach = window.innerHeight * 0.9;
      target = Math.max(
        0,
        Math.min(end, Math.max(position - reach, Math.min(position + reach, target + limited))),
      );
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", stop);
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);
}

/**
 * Glides a row of full-width slides to one of them. Returns a function that ends the glide
 * early; snapping is off meanwhile, as it would pull against every step.
 */
export function glideToSlide(track, slide) {
  const to = slide * track.clientWidth;

  if (calm()) {
    track.scrollLeft = to;
    return () => {};
  }

  const from = track.scrollLeft;
  const started = performance.now();
  let frame = 0;

  const finish = () => {
    cancelAnimationFrame(frame);
    track.style.scrollSnapType = "";
  };

  const step = (now) => {
    const t = Math.min(1, Math.max(0, now - started) / SLIDE_MS);
    // Moves off at once and settles softly.
    const eased = 1 - (1 - t) ** 3;
    track.scrollLeft = from + (to - from) * eased;
    if (t < 1) frame = requestAnimationFrame(step);
    else finish();
  };

  track.style.scrollSnapType = "none";
  frame = requestAnimationFrame(step);
  return finish;
}

/**
 * Turns one sideways wheel or trackpad gesture, however long, into one slide.
 * `onStep` is given -1 or 1. Returns the cleanup.
 */
export function onSidewaysGesture(track, onStep) {
  let travelled = 0;
  let used = false;
  let last = 0;

  const onWheel = (event) => {
    if (event.ctrlKey || !sideways(event)) return;
    event.preventDefault();

    const now = performance.now();
    if (now - last > GESTURE_GAP_MS) {
      travelled = 0;
      used = false;
    }
    last = now;
    if (used) return;

    travelled += pixels(event, event.deltaX || event.deltaY);
    if (Math.abs(travelled) < GESTURE_PIXELS) return;
    used = true;
    onStep(Math.sign(travelled));
  };

  track.addEventListener("wheel", onWheel, { passive: false });
  return () => track.removeEventListener("wheel", onWheel);
}
