import { useEffect } from "react";

/*
 * A mouse wheel moves the Explore page at its own pace. A trackpad already smooths its own
 * movement, and both its directions are left to the browser; CSS scroll snapping stops a
 * sideways swipe at the next slide.
 */

const SLIDE_MS = 620;
const PAGE_SHARE = 1; // of the wheel's own distance
const STEP_LIMIT = 140; // most one wheel event can add, in pixels
const TOP_SPEED = 2.8; // pixels per millisecond
const EASE_MS = 95;
const GESTURE_GAP_MS = 180;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pixels(event, delta) {
  if (event.deltaMode === 1) return delta * 16;
  if (event.deltaMode === 2) return delta * window.innerHeight;
  return delta;
}

/* A wheel turns in whole notches of 120; a trackpad starts small and in odd amounts. */
function fromWheel(event) {
  if (event.deltaMode === 1) return true;
  const turned = Math.abs(event.wheelDeltaY || event.wheelDeltaX || 0);
  return (
    turned >= 120 &&
    turned % 120 === 0 &&
    Math.abs(event.deltaY || event.deltaX) >= 50
  );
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
    // Whether the gesture under way is a mouse's, decided by how it starts.
    let mouse = false;
    let lastWheel = -Infinity;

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
      // The event's own time, so a busy page does not look like a pause.
      if (event.timeStamp - lastWheel > GESTURE_GAP_MS) mouse = fromWheel(event);
      lastWheel = event.timeStamp;

      // Ctrl is zoom; sideways movement belongs to the slides; a trackpad is left alone.
      if (event.defaultPrevented || event.ctrlKey || !mouse || sideways(event) || calm()) return;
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
