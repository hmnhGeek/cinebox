import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Clapperboard,
  Images,
  LoaderCircle,
  Search,
  UsersRound,
} from "lucide-react";
import VideoGrid from "../../components/videoGrid/VideoGrid";
import {
  getSearchResults,
  getSearchStudios,
  getSearchSuggestions,
} from "../../service/searchApis";
import { followPhotoSearch, photoHitItems } from "../../service/photoSearch";
import "./SearchResultsPage.css";

function getImageUrl(url) {
  if (!url) return "";

  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

  return `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

function ActorCard({ actor, onClick }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = getImageUrl(actor.profileImageUrl);

  return (
    <button
      type="button"
      className="search-actor-card"
      onClick={onClick}
      aria-label={`View ${actor.name || "actor"} profile`}
    >
      <span className="search-actor-portrait">
        {imageUrl && !imageFailed ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="search-actor-placeholder">
            <UsersRound size={24} strokeWidth={1.4} />
          </span>
        )}
      </span>

      <span className="search-actor-name">{actor.name || "Unknown actor"}</span>
    </button>
  );
}

function StudioCard({ studio, onClick }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <button
      type="button"
      className="search-actor-card"
      onClick={onClick}
      aria-label={`View ${studio.name} movies`}
    >
      <span className="search-actor-portrait">
        {studio.imageUrl && !imageFailed ? (
          <img
            src={getImageUrl(studio.imageUrl)}
            alt=""
            loading="lazy"
            style={{
              objectPosition: `${studio.imagePositionX ?? 50}% ${studio.imagePositionY ?? 45}%`,
            }}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="search-actor-placeholder">
            <Clapperboard size={24} strokeWidth={1.4} />
          </span>
        )}
      </span>

      <span className="search-actor-name">{studio.name}</span>
    </button>
  );
}

function PhotoCard({ item, onClick }) {
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      className="search-photo-card"
      onClick={onClick}
      aria-label={`${item.kind}: ${item.title}. Open the album.`}
    >
      <span className="search-photo-frame">
        <Images size={24} strokeWidth={1.3} aria-hidden="true" />
        {item.thumb && !failed && (
          <img
            src={item.thumb}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
          />
        )}
        <span className="search-photo-kind">{item.kind}</span>
      </span>
      <span className="search-photo-title">{item.title}</span>
      <span className="search-photo-meta">{item.meta}</span>
    </button>
  );
}

function SearchResultsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const query = (searchParams.get("q") || "").trim();

  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [actors, setActors] = useState([]);
  // Kept with its query, so an earlier search's studios are never shown.
  const [studioResult, setStudioResult] = useState({ query: "", items: [] });
  const [photos, setPhotos] = useState({
    query: "",
    items: [],
    truncated: false,
    reading: false,
  });
  const [loading, setLoading] = useState(false);
  const [actorsLoading, setActorsLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    if (query.length < 2) {
      setData(null);
      setError("");
      setLoading(false);
      return undefined;
    }

    async function loadResults() {
      setLoading(true);
      setError("");

      try {
        const result = await getSearchResults(query, page, 24);

        if (!cancelled) {
          setData(result);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load search results:", err);
          setError("Couldn't load your search results. Please try again.");
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadResults();

    return () => {
      cancelled = true;
    };
  }, [query, page, retryCount]);

  useEffect(() => {
    let cancelled = false;

    if (query.length < 2) {
      setActors([]);
      setActorsLoading(false);
      return undefined;
    }

    async function loadActors() {
      setActorsLoading(true);
      setActors([]);

      try {
        const result = await getSearchSuggestions(query, 8);

        if (!cancelled) {
          setActors(Array.isArray(result?.actors) ? result.actors : []);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load matching actors:", err);
          setActors([]);
        }
      } finally {
        if (!cancelled) {
          setActorsLoading(false);
        }
      }
    }

    loadActors();

    return () => {
      cancelled = true;
    };
  }, [query]);

  useEffect(() => {
    if (query.length < 2) return undefined;

    let cancelled = false;

    getSearchStudios(query)
      .catch((err) => {
        console.error("Failed to load matching studios:", err);
        return [];
      })
      .then((items) => {
        if (!cancelled) setStudioResult({ query, items });
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  // Photos load on their own; if that fails, the movie results are unaffected.
  useEffect(() => {
    if (query.length < 2) return undefined;

    return followPhotoSearch(query, (result) =>
      setPhotos({
        query,
        items: photoHitItems(result),
        truncated: Boolean(result?.truncated),
        reading: Boolean(result?.reading),
      }),
    );
  }, [query]);

  const photosLoading = query.length >= 2 && photos.query !== query;
  const photoItems = photosLoading ? [] : photos.items;
  const hasPhotos = photoItems.length > 0;
  const readingPhotos = !photosLoading && query.length >= 2 && photos.reading;

  const studiosLoading = query.length >= 2 && studioResult.query !== query;
  const studios = studiosLoading ? [] : studioResult.items;
  const hasStudios = studios.length > 0;

  const videos = data?.content || [];
  const totalVideoResults = data?.totalElements ?? videos.length;
  const hasVideos = videos.length > 0;
  const hasActors = actors.length > 0;

  const returnTo = `${location.pathname}${location.search}`;

  const showEmptyState =
    !loading &&
    !actorsLoading &&
    !studiosLoading &&
    !photosLoading &&
    !readingPhotos &&
    !error &&
    !hasVideos &&
    !hasActors &&
    !hasStudios &&
    !hasPhotos &&
    query.length >= 2;

  return (
    <main className="search-results-page">
      <header className="search-results-heading">
        <div className="search-results-eyebrow">
          <Search size={13} />
          <span>SEARCH</span>
        </div>

        <h1>
          Results for{" "}
          {query && <span className="search-results-query">“{query}”</span>}
        </h1>

        {query.length >= 2 && !loading && !error && data && (
          <p className="search-results-summary">
            {totalVideoResults} {totalVideoResults === 1 ? "video" : "videos"}
            {!actorsLoading && hasActors && (
              <>
                {" "}
                <span>·</span> {actors.length}{" "}
                {actors.length === 1 ? "person" : "people"}
              </>
            )}
            {hasStudios && (
              <>
                {" "}
                <span>·</span> {studios.length}{" "}
                {studios.length === 1 ? "studio" : "studios"}
              </>
            )}
            {!photosLoading && hasPhotos && (
              <>
                {" "}
                <span>·</span> {photoItems.length}{" "}
                {photoItems.length === 1 ? "photo match" : "photo matches"}
              </>
            )}
          </p>
        )}
      </header>

      {query.length < 2 ? (
        <div className="search-results-state">
          <Search size={23} strokeWidth={1.4} />
          <p>Search for a title, actor, genre, tag, or studio.</p>
        </div>
      ) : (
        <>
          {(actorsLoading || hasActors) && (
            <section
              className="search-people-section"
              aria-labelledby="search-people-title"
            >
              <div className="search-section-heading">
                <UsersRound size={16} strokeWidth={1.6} />
                <h2 id="search-people-title">People</h2>
                {!actorsLoading && hasActors && (
                  <span className="search-section-count">{actors.length}</span>
                )}
              </div>

              {actorsLoading ? (
                <div className="search-inline-loading">
                  <LoaderCircle size={17} className="search-results-spinner" />
                  <span>Finding people</span>
                </div>
              ) : (
                <div className="search-actors-row">
                  {actors.map((actor) => (
                    <ActorCard
                      key={actor.id}
                      actor={actor}
                      onClick={() => {
                        if (!actor?.id) return;

                        navigate(
                          `/discover/actors/${encodeURIComponent(actor.id)}`,
                        );
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {hasStudios && (
            <section
              className="search-people-section"
              aria-labelledby="search-studios-title"
            >
              <div className="search-section-heading">
                <Clapperboard size={16} strokeWidth={1.6} />
                <h2 id="search-studios-title">Studios</h2>
                <span className="search-section-count">{studios.length}</span>
              </div>

              <div className="search-actors-row">
                {studios.map((studio) => (
                  <StudioCard
                    key={studio.id}
                    studio={studio}
                    onClick={() =>
                      navigate(
                        `/discover/studios/${encodeURIComponent(studio.id)}`,
                      )
                    }
                  />
                ))}
              </div>
            </section>
          )}

          {(hasPhotos || readingPhotos) && (
            <section
              className="search-photos-section"
              aria-labelledby="search-photos-title"
            >
              <div className="search-section-heading">
                <Images size={16} strokeWidth={1.6} />
                <h2 id="search-photos-title">Photos</h2>
                <span className="search-section-count">
                  {photoItems.length}
                  {photos.truncated ? "+" : ""}
                </span>
              </div>

              <div className="search-photos-grid">
                {photoItems.map((item) => (
                  <PhotoCard
                    key={item.key}
                    item={item}
                    onClick={() => navigate(item.to)}
                  />
                ))}
              </div>

              {readingPhotos && (
                <p className="search-photos-note" role="status">
                  Still reading your photos. More results will appear here.
                </p>
              )}

              {photos.truncated && (
                <p className="search-photos-note">
                  Showing the first matches. Try a more specific name to narrow
                  it down.
                </p>
              )}
            </section>
          )}

          <section
            className="search-videos-section"
            aria-labelledby="search-videos-title"
          >
            <div className="search-section-heading search-videos-heading">
              <Clapperboard size={16} strokeWidth={1.6} />
              <h2 id="search-videos-title">Videos</h2>
              {!loading && !error && data && (
                <span className="search-section-count">
                  {totalVideoResults}
                </span>
              )}
            </div>

            {loading ? (
              <div className="search-results-state">
                <LoaderCircle size={23} className="search-results-spinner" />
                <p>Searching your library</p>
              </div>
            ) : error ? (
              <div className="search-results-state search-results-error">
                <p>{error}</p>
                <button
                  type="button"
                  className="search-results-retry"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  Try again
                </button>
              </div>
            ) : hasVideos ? (
              <>
                <VideoGrid videos={videos} returnTo={returnTo} />

                {data && data.totalPages > 1 && (
                  <nav
                    className="search-results-pagination"
                    aria-label="Search result pages"
                  >
                    <button
                      type="button"
                      disabled={page <= 0 || loading}
                      onClick={() => {
                        setPage((current) => Math.max(0, current - 1));
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Previous
                    </button>

                    <span>
                      {page + 1} <span className="pagination-divider">/</span>{" "}
                      {data.totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={page + 1 >= data.totalPages || loading}
                      onClick={() => {
                        setPage((current) => current + 1);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            ) : (
              !showEmptyState && (
                <div className="search-results-state search-videos-empty">
                  <p>
                    {hasActors
                      ? "No matching videos. Matching people are shown above."
                      : "No matching videos found."}
                  </p>
                </div>
              )
            )}
          </section>

          {showEmptyState && (
            <div className="search-results-state search-results-empty">
              <Search size={23} strokeWidth={1.4} />
              <strong>No matches found</strong>
              <p>Try another search term.</p>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default SearchResultsPage;
