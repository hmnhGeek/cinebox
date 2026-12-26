import { useEffect, useRef, useState } from "react";
import { useNavigate, useNavigationType } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import ExploreSlide from "../../components/ExploreSlide/ExploreSlide";
import { useAuth } from "../../context/AuthContext";
import exploreApi from "../../service/exploreApi";
import { recall, remember } from "../../service/browseMemory";
import "./StudiosPage.css";

function StudiosPage() {
  const navigate = useNavigate();
  const returning = useNavigationType() === "POP";
  const { user } = useAuth();

  const [kept] = useState(() => (returning ? recall("studios", user.id) : null));
  const [studios, setStudios] = useState(kept?.studios ?? []);
  const [hasMore, setHasMore] = useState(kept?.hasMore ?? true);
  const [page, setPage] = useState(kept?.page ?? 0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(kept?.page ?? -1);
  const sentinel = useRef(null);
  const place = useRef(kept?.scrollY ?? 0);

  useEffect(() => {
    if (loaded.current >= page) return undefined;

    const controller = new AbortController();

    exploreApi
      .getStudios(page, { signal: controller.signal })
      .then((next) => {
        loaded.current = page;
        setStudios((current) => (page ? [...current, ...next.studios] : next.studios));
        setHasMore(next.hasMore);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(true);
      });

    return () => controller.abort();
  }, [page, attempt]);

  // The next page is asked for shortly before the end comes into view.
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore || error || !studios.length) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setPage(loaded.current + 1);
      },
      { rootMargin: "500px 0px" },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [studios.length, hasMore, error]);

  useEffect(() => {
    if (kept) window.scrollTo({ top: place.current, behavior: "instant" });
  }, [kept]);

  const open = (studio) => {
    remember("studios", user.id, {
      studios,
      hasMore,
      page: loaded.current,
      scrollY: window.scrollY,
    });
    navigate(`/discover/studios/${encodeURIComponent(studio.id)}`);
  };

  const retry = () => {
    setError(false);
    setAttempt((current) => current + 1);
  };

  const loading = !error && hasMore && !studios.length;

  return (
    <main className="studios-page">
      <header className="studios-heading">
        <button type="button" className="studios-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
          Back
        </button>
        <span>CineBox Discovery</span>
        <h1>Studios</h1>
      </header>

      {loading && <p className="studios-status" role="status">Loading studios...</p>}

      {!error && !hasMore && !studios.length && (
        <p className="studios-status">
          Studios appear here once your movies have their details.
        </p>
      )}

      <div className="studios-grid">
        {studios.map((studio) => (
          <div className="studios-card" key={studio.id}>
            <ExploreSlide
              bare
              name={studio.name}
              titleCount={studio.titleCount}
              imageUrl={studio.bannerUrl}
              position={
                studio.bannerPositionX != null
                  ? { x: studio.bannerPositionX, y: studio.bannerPositionY }
                  : null
              }
              thumbnailUrls={studio.thumbnailUrls}
              onOpen={() => open(studio)}
            />
          </div>
        ))}
      </div>

      {error && (
        <p className="studios-status" role="alert">
          Couldn't load studios.{" "}
          <button type="button" onClick={retry}>Try again</button>
        </p>
      )}

      <div ref={sentinel} aria-hidden="true" />
    </main>
  );
}

export default StudiosPage;
