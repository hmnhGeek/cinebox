import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useNavigationType } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import ExploreSlide from "../../components/ExploreSlide/ExploreSlide";
import { useAuth } from "../../context/AuthContext";
import exploreApi from "../../service/exploreApi";
import { glideToSlide, onSidewaysGesture, useGlidingPage } from "./glide";
import { recall, remember } from "../../service/browseMemory";
import "./ExplorePage.css";

const ROWS = {
  studios: { eyebrow: "The houses", title: "Studios", path: "/studios" },
  actors: { eyebrow: "The faces", title: "Actors", path: "/actors" },
};

function RailHeading({ eyebrow, title, onViewAll }) {
  return (
    <div className="explore-rail-heading">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
      </div>

      <button type="button" onClick={onViewAll} aria-label={`View all ${title.toLowerCase()}`}>
        View All
        <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
      </button>
    </div>
  );
}

/* A full-width row, one slide at a time. */
function Rail({ eyebrow, title, onViewAll, items, renderSlide, index, onIndex }) {
  const track = useRef(null);
  const startAt = useRef(index);

  useEffect(() => {
    const element = track.current;
    if (element) element.scrollLeft = startAt.current * element.clientWidth;
  }, []);

  const endGlide = useRef(() => {});
  // Where the row is heading, so quick clicks count from there.
  const heading = useRef(null);

  const goTo = useCallback((slide) => {
    endGlide.current();
    heading.current = slide;
    endGlide.current = glideToSlide(track.current, slide);
  }, []);

  /** A finger or pointer takes over. */
  const release = () => {
    endGlide.current();
    heading.current = null;
  };

  const step = (direction) => {
    const from = heading.current ?? index;
    goTo((from + direction + items.length) % items.length);
  };

  useEffect(
    () =>
      onSidewaysGesture(track.current, (direction) => {
        const element = track.current;
        const from = Math.round(element.scrollLeft / element.clientWidth);
        // A swipe stops at the ends; only the arrows go round.
        goTo(Math.max(0, Math.min(items.length - 1, from + direction)));
      }),
    [goTo, items.length],
  );

  useEffect(() => () => endGlide.current(), []);

  const handleScroll = () => {
    const element = track.current;
    const current = Math.round(element.scrollLeft / element.clientWidth);
    if (current !== index) onIndex(current);
    if (current === heading.current) heading.current = null;
  };

  return (
    <section className="explore-rail" aria-label={title}>
      <RailHeading eyebrow={eyebrow} title={title} onViewAll={onViewAll} />

      <div className="explore-rail-window">
        <div
          className="explore-rail-track"
          ref={track}
          onScroll={handleScroll}
          onPointerDown={release}
        >
          {items.map((item, position) => (
            <div
              className="explore-rail-item"
              key={item.id}
              role="group"
              aria-label={`${position + 1} of ${items.length}`}
            >
              {renderSlide(item, position === index)}
            </div>
          ))}
        </div>

        {items.length > 1 && (
          <>
            <button
              type="button"
              className="explore-rail-arrow is-previous"
              onClick={() => step(-1)}
              aria-label={`Previous in ${title}`}
            >
              <ChevronLeft size={22} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="explore-rail-arrow is-next"
              onClick={() => step(1)}
              aria-label={`Next in ${title}`}
            >
              <ChevronRight size={22} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {items.length > 1 && (
        <div className="explore-rail-marks" aria-hidden="true">
          {items.map((item, position) => (
            <i key={item.id} className={position === index ? "is-current" : ""} />
          ))}
        </div>
      )}
    </section>
  );
}

function ExplorePage() {
  const navigate = useNavigate();
  const returning = useNavigationType() === "POP";
  const { user } = useAuth();

  // Read once: coming back shows the same pictures in the same place.
  const [kept] = useState(() => (returning ? recall("explore", user.id) : null));
  const [data, setData] = useState(kept?.data ?? null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [studioIndex, setStudioIndex] = useState(kept?.studioIndex ?? 0);
  const [actorIndex, setActorIndex] = useState(kept?.actorIndex ?? 0);
  const place = useRef(kept?.scrollY ?? 0);

  useGlidingPage();

  useEffect(() => {
    if (kept) return undefined;

    const controller = new AbortController();

    exploreApi
      .getExplore({ signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (err.name !== "AbortError") setError(true);
      });

    return () => controller.abort();
  }, [kept, attempt]);

  // Runs after the app's scroll-to-top, so the saved place wins.
  useEffect(() => {
    if (kept) window.scrollTo({ top: place.current, behavior: "instant" });
  }, [kept]);

  const open = useCallback(
    (path) => {
      // Left while still loading: there is nothing to come back to.
      if (data) {
        remember("explore", user.id, {
          data,
          studioIndex,
          actorIndex,
          scrollY: window.scrollY,
        });
      }
      navigate(path);
    },
    [navigate, user.id, data, studioIndex, actorIndex],
  );

  const retry = () => {
    setError(false);
    setAttempt((current) => current + 1);
  };

  const empty = data && !data.studios.length && !data.actors.length;

  return (
    <main className="explore-page">
      <h1 className="explore-hidden-text">Explore</h1>

      {error ? (
        <div className="explore-state" role="alert">
          <h2>Explore couldn't load</h2>
          <p>Check that CineBox is running, then try again.</p>
          <button type="button" onClick={retry}>Try again</button>
        </div>
      ) : !data ? (
        <div aria-busy="true">
          <p className="explore-hidden-text" role="status">Loading Explore</p>
          {Object.values(ROWS).map((row) => (
            <section className="explore-rail" aria-label={row.title} key={row.title}>
              <RailHeading {...row} onViewAll={() => open(row.path)} />
              <div className="explore-loading" aria-hidden="true" />
            </section>
          ))}
        </div>
      ) : empty ? (
        <div className="explore-state">
          <h2>Nothing to explore yet</h2>
          <p>Studios and actors appear here once your movies have their details.</p>
        </div>
      ) : (
        <>
          {data.studios.length > 0 && (
            <Rail
              {...ROWS.studios}
              onViewAll={() => open(ROWS.studios.path)}
              items={data.studios}
              index={studioIndex}
              onIndex={setStudioIndex}
              renderSlide={(studio, current) => (
                <ExploreSlide
                  bare
                  drift={current}
                  name={studio.name}
                  titleCount={studio.titleCount}
                  imageUrl={studio.bannerUrl}
                  position={
                    studio.bannerPositionX != null
                      ? { x: studio.bannerPositionX, y: studio.bannerPositionY }
                      : null
                  }
                  thumbnailUrls={studio.thumbnailUrls}
                  onOpen={() => open(`/discover/studios/${encodeURIComponent(studio.id)}`)}
                />
              )}
            />
          )}

          {data.actors.length > 0 && (
            <Rail
              {...ROWS.actors}
              onViewAll={() => open(ROWS.actors.path)}
              items={data.actors}
              index={actorIndex}
              onIndex={setActorIndex}
              renderSlide={(actor, current) => (
                <ExploreSlide
                  drift={current}
                  tagline={actor.tagline}
                  name={actor.name}
                  titleCount={actor.titleCount}
                  imageUrl={actor.backdropUrl}
                  onOpen={() => open(`/discover/actors/${encodeURIComponent(actor.id)}`)}
                />
              )}
            />
          )}
        </>
      )}
    </main>
  );
}

export default ExplorePage;
