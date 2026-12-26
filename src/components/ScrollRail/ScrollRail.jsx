import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./ScrollRail.css";

/**
 * A sideways row. Swipe, scroll, or use the arrows. The children are list items.
 * The caller's class sets --rail-item (item width), --rail-gap and --rail-arrow-top.
 */
function ScrollRail({ label, className = "", children }) {
  const track = useRef(null);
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
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure, children]);

  const move = (direction) => {
    const element = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    element.scrollBy({
      left: direction * element.clientWidth * 0.85,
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
