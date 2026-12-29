import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./ScrollRail.css";

const GLIDE_MS = 900;

/**
 * A sideways row. Swipe, scroll, or use the arrows. The children are list items.
 * The caller's class sets --rail-item (item width), --rail-gap and --rail-arrow-top.
 * With `glide`, the arrows move the row with a longer, eased motion.
 * `onMeasure` is given the row when it is scrolled, resized or its items change.
 */
function ScrollRail({ label, className = "", glide = false, onMeasure, children }) {
  const track = useRef(null);
  const frame = useRef(0);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return;

    const start = element.scrollLeft <= 2;
    const end =
      element.scrollLeft + element.clientWidth >= element.scrollWidth - 2;

    setEdges((held) =>
      held.start === start && held.end === end ? held : { start, end },
    );
    onMeasure?.(element);
  }, [onMeasure]);

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure, children]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** A finger, wheel or key takes over from a glide in progress. */
  const settle = () => {
    cancelAnimationFrame(frame.current);
    track.current.style.scrollSnapType = "";
  };

  const glideBy = (element, distance) => {
    settle();
    const from = element.scrollLeft;
    const to = Math.max(
      0,
      Math.min(from + distance, element.scrollWidth - element.clientWidth),
    );
    const started = performance.now();
    // Snapping would pull against every step on the way.
    element.style.scrollSnapType = "none";

    const step = (now) => {
      const t = Math.min(1, (now - started) / GLIDE_MS);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      element.scrollLeft = from + (to - from) * eased;
      if (t < 1) frame.current = requestAnimationFrame(step);
      else element.style.scrollSnapType = "";
    };
    frame.current = requestAnimationFrame(step);
  };

  const move = (direction) => {
    const element = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const distance = direction * element.clientWidth * 0.85;

    if (glide && !calm) {
      glideBy(element, distance);
      return;
    }

    element.scrollBy({
      left: distance,
      behavior: calm ? "auto" : "smooth",
    });
  };

  return (
    <div
      className={`scrollrail ${className}${edges.start ? " at-start" : ""}${edges.end ? " at-end" : ""}`}
    >
      <ul
        className="scrollrail-track"
        ref={track}
        onScroll={measure}
        onPointerDown={settle}
        onWheel={settle}
        aria-label={label}
      >
        {children}
      </ul>

      {!edges.start && (
        <button
          type="button"
          className="scrollrail-arrow is-previous"
          onClick={() => move(-1)}
          aria-label={`Scroll ${label} back`}
        >
          <ChevronLeft size={22} strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}
      {!edges.end && (
        <button
          type="button"
          className="scrollrail-arrow is-next"
          onClick={() => move(1)}
          aria-label={`Scroll ${label} forward`}
        >
          <ChevronRight size={22} strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default ScrollRail;
