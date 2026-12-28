import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Pencil,
  UserRound,
} from "lucide-react";
import VideoCard from "../../components/videoCard/VideoCard";
import PersonPhotoAlbums from "../../components/PersonPhotoAlbums/PersonPhotoAlbums";
import ActorProfileEditor from "../../components/ActorProfileEditor/ActorProfileEditor";
import StudioBannerEditor from "../../components/StudioBannerEditor/StudioBannerEditor";
import ExploreSlide from "../../components/ExploreSlide/ExploreSlide";
import exploreApi from "../../service/exploreApi";
import actorProfileApi from "../../service/actorProfileApi";
import studioBannerApi from "../../service/studioBannerApi";
import "./DiscoveryPage.css";
import discoveryhero from "../../assets/discoveryhero.jpg";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const PAGE_SIZE = 24;

const DISCOVERY_TYPES = {
  tags: {
    title: "Tag",
    description: (name) => `Movies connected to ${name} tag.`,
    fallbackDescription: "Explore movies connected to this tag.",
    metadataKey: "tags",
  },
  genres: {
    title: "Genre",
    description: (name) => `Explore movies in ${name} genre.`,
    fallbackDescription: "Explore movies in this genre.",
    metadataKey: "genres",
  },
  actors: {
    title: "Actor",
    description: (name) => `Explore movies featuring ${name}.`,
    fallbackDescription: "Explore movies featuring this actor.",
    metadataKey: "actors",
  },
  studios: {
    title: "Studio",
    description: (name) => `Explore movies from ${name}.`,
    fallbackDescription: "Explore movies from this studio.",
    metadataKey: "studios",
  },
  directors: {
    title: "Director",
    description: (name) => `Explore movies directed by ${name}.`,
    fallbackDescription: "Explore movies directed by this person.",
    metadataKey: "directors",
  },
};

function resolveApiUrl(url) {
  if (!url) return null;

  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

function ActorProfileEditButton({
  className = "",
  onClick,
  showLabel = false,
}) {
  const { isAdmin } = useAuth();

  if (!isAdmin) return null;

  return (
    <button
      type="button"
      className={`actor-profile-edit-icon ${className}`.trim()}
      onClick={onClick}
      aria-label="Edit actor profile"
      title="Edit actor profile"
      style={
        showLabel
          ? {
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              width: "auto",
              minWidth: "auto",
              height: "34px",
              padding: "0 12px",
              marginLeft: "auto",
              border: "1px solid rgba(196, 166, 106, 0.35)",
              borderRadius: "6px",
              background: "rgba(196, 166, 106, 0.07)",
              color: "var(--cinebox-gold-light)",
              fontSize: "13px",
              fontWeight: 500,
              whiteSpace: "nowrap",
            }
          : undefined
      }
    >
      <Pencil size={15} strokeWidth={1.7} aria-hidden="true" />
      {showLabel && <span>Edit Profile</span>}
    </button>
  );
}

function DiscoveryPage() {
  const { isAdmin } = useAuth();
  const { type, id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [videos, setVideos] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [heroImageLoaded, setHeroImageLoaded] = useState(false);
  const [failedHeroUrl, setFailedHeroUrl] = useState(null);
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [actorProfile, setActorProfile] = useState(null);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [biographyExpanded, setBiographyExpanded] = useState(false);
  const [albumCount, setAlbumCount] = useState({ id: null, count: 0 });

  const discoveryType = DISCOVERY_TYPES[type];
  const isActorPage = type === "actors";
  const isStudioPage = type === "studios";

  // The studio's own banner, when one has been uploaded.
  const [studio, setStudio] = useState({ id: null, data: null });
  const [bannerEditorOpen, setBannerEditorOpen] = useState(false);
  // The loaded hero picture's width over its height.
  const [heroShape, setHeroShape] = useState({ src: null, ratio: 0 });

  const profileImageUrl = useMemo(
    () => resolveApiUrl(actorProfile?.profileImageUrl),
    [actorProfile?.profileImageUrl],
  );

  const profileHeroUrl = useMemo(
    () => resolveApiUrl(actorProfile?.heroImageUrl),
    [actorProfile?.heroImageUrl],
  );

  const useCleanActorHero =
    isActorPage && Boolean(profileHeroUrl) && failedHeroUrl !== profileHeroUrl;

  // Wait to hear about a banner, so the default image does not flash first.
  const studioPending = isStudioPage && studio.id !== id;
  const bannerUrl = studio.data?.bannerUrl;
  const studioBannerUrl =
    isStudioPage && bannerUrl !== failedHeroUrl ? bannerUrl : null;

  // Film stills for a studio with no banner, shown as they are on Explore.
  const [stills, setStills] = useState({ id: null, urls: [] });

  // A studio's own banner carries only the name, over a soft corner shade.
  const useCleanStudioHero = Boolean(studioBannerUrl);

  const useCollageHero =
    isStudioPage && !studioPending && !useCleanStudioHero;
  const collageReady = useCollageHero && stills.id === id;

  const heroSrc = useCleanActorHero
    ? profileHeroUrl
    : isStudioPage
      ? studioBannerUrl
      : discoveryhero;

  useEffect(() => {
    if (!useCollageHero) return undefined;
    const controller = new AbortController();

    exploreApi
      .getStudioStills(id, { signal: controller.signal })
      .then((urls) => setStills({ id, urls }))
      .catch((err) => {
        // The name alone still makes a good header.
        if (err.name !== "AbortError") setStills({ id, urls: [] });
      });

    return () => controller.abort();
  }, [useCollageHero, id]);

  useEffect(() => {
    if (!isStudioPage || !id) return;

    const controller = new AbortController();

    // Remembered for this tab, so a reload shows another folder picture.
    const lastKey = `cinebox-banner-${id}`;

    studioBannerApi
      .getStudio(id, {
        signal: controller.signal,
        after: sessionStorage.getItem(lastKey),
      })
      .then((data) => {
        if (data.pictureId) sessionStorage.setItem(lastKey, data.pictureId);
        setStudio({ id, data });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        console.warn("Unable to load the studio.", err);
        setStudio({ id, data: null });
      });

    return () => controller.abort();
  }, [isStudioPage, id]);

  // A folder import that ends while this studio is open shows on the page.
  useEffect(() => {
    if (!isStudioPage || !id) return;

    const onImported = (event) => {
      if (event.detail.studioId !== id) return;
      studioBannerApi
        .getStudio(id)
        .then((data) => {
          setStudio({ id, data });
          setFailedHeroUrl(null);
        })
        .catch((err) => console.warn("Unable to reload the studio.", err));
    };

    window.addEventListener("cinebox:studio-imported", onImported);
    return () =>
      window.removeEventListener("cinebox:studio-imported", onImported);
  }, [isStudioPage, id]);

  useEffect(() => {
    setFailedHeroUrl(null);
    setHeroImageLoaded(false);
  }, [type, id]);

  useEffect(() => {
    if (!isActorPage || !id) {
      setActorProfile(null);
      return;
    }

    const controller = new AbortController();

    setActorProfile(null);
    setProfileImageFailed(false);

    async function fetchActorProfile() {
      try {
        const data = await actorProfileApi.getProfile(id, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setActorProfile(data);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.warn("Unable to load actor profile.", err);
        }
      }
    }

    fetchActorProfile();

    return () => controller.abort();
  }, [isActorPage, id, retryKey]);

  const discoveryName = useMemo(() => {
    if (!discoveryType || !id) return null;

    if (isActorPage && actorProfile?.name) {
      return actorProfile.name;
    }

    for (const video of videos) {
      const items = video?.[discoveryType.metadataKey];

      if (!Array.isArray(items)) continue;

      const match = items.find(
        (item) =>
          item && typeof item === "object" && String(item.id) === String(id),
      );

      if (match) {
        const name = match.name || match.title;

        if (name) return name;
      }
    }

    return null;
  }, [videos, discoveryType, id, isActorPage, actorProfile?.name]);

  const discoveryDescription = discoveryName
    ? discoveryType.description(discoveryName)
    : discoveryType?.fallbackDescription;

  const fetchVideos = useCallback(
    async (signal) => {
      if (!discoveryType || !id) {
        setVideos([]);
        setTotalPages(0);
        setTotalElements(0);
        setError("This discovery page could not be found.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const url =
          `${API_BASE_URL}/api/v1/discovery/${type}/` +
          `${encodeURIComponent(id)}/videos?page=${page}&size=${PAGE_SIZE}`;

        const response = await fetch(url, { signal });

        if (!response.ok) {
          throw new Error(
            `Unable to load discovery results (${response.status}).`,
          );
        }

        const data = await response.json();

        if (signal.aborted) return;

        setVideos(Array.isArray(data.content) ? data.content : []);
        setTotalPages(Number(data.totalPages) || 0);
        setTotalElements(Number(data.totalElements) || 0);
      } catch (err) {
        if (err.name === "AbortError") return;

        setVideos([]);
        setTotalPages(0);
        setTotalElements(0);
        setError(err.message || "Something went wrong while loading movies.");
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [type, id, page, discoveryType],
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchVideos(controller.signal);

    return () => controller.abort();
  }, [fetchVideos, retryKey]);

  useEffect(() => {
    setHeroImageLoaded(false);
  }, [heroSrc]);

  useEffect(() => {
    setProfileImageFailed(false);
    setBiographyExpanded(false);
  }, [type, id, profileImageUrl]);

  // A studio banner is never narrower than 2.5 : 1, whatever the screen.
  const studioBannerRatio =
    useCleanStudioHero && heroShape.src === heroSrc
      ? Math.max(heroShape.ratio, 2.5)
      : null;

  const showHeroImage = (image) => {
    const ratio = image.naturalWidth / image.naturalHeight;
    if (heroShape.src !== heroSrc || heroShape.ratio !== ratio) {
      setHeroShape({ src: heroSrc, ratio });
    }
    setHeroImageLoaded(true);
  };

  const handleHeroImageLoad = (event) => {
    if (event.currentTarget.naturalWidth > 0) {
      showHeroImage(event.currentTarget);
    }
  };

  const handleHeroImageError = () => {
    if (studioBannerUrl) {
      setFailedHeroUrl(studioBannerUrl);
      setHeroImageLoaded(false);
      return;
    }

    if (useCleanActorHero && profileHeroUrl) {
      setFailedHeroUrl(profileHeroUrl);
      setHeroImageLoaded(false);
      return;
    }

    setHeroImageLoaded(true);
  };

  const handleVideoClick = (video) => {
    const collectionId =
      video.collectionId ||
      video.collection?.id ||
      video.collection?.collectionId;

    if (!collectionId || !video.id) {
      console.error("Cannot navigate to video: required IDs are missing.", {
        videoId: video.id,
        collectionId,
      });

      setError(
        "This movie is missing its collection information. " +
          "Include collectionId in the discovery API response to enable playback.",
      );

      return;
    }

    navigate(
      `/videos/${encodeURIComponent(collectionId)}/${encodeURIComponent(
        video.id,
      )}`,
      {
        state: {
          from: {
            type: "discovery",
            pathname: location.pathname,
            search: location.search,
          },
        },
      },
    );
  };

  const getThumbnailUrl = (video) => {
    if (!video.thumbnailUrl) return discoveryhero;

    return resolveApiUrl(video.thumbnailUrl);
  };

  const getPreviewUrl = (video) => {
    if (!video.id) return null;

    return (
      `${API_BASE_URL}/api/v1/collections/preview?mediaItemId=` +
      encodeURIComponent(video.id)
    );
  };

  const goToPage = (nextPage) => {
    if (nextPage < 0 || nextPage >= totalPages || nextPage === page) {
      return;
    }

    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const retryLoading = () => {
    setRetryKey((current) => current + 1);
  };

  const biography =
    typeof actorProfile?.biography === "string"
      ? actorProfile.biography.trim()
      : "";

  const hasActorProfileContent =
    isActorPage && Boolean(profileImageUrl || biography);

  // Someone known only from photo albums has no filmography to show.
  const photosOnly =
    isActorPage &&
    !loading &&
    !error &&
    totalElements === 0 &&
    albumCount.id === id &&
    albumCount.count > 0;

  const openProfileEditor = () => {
    setProfileEditorOpen(true);
  };

  const handleActorProfileSaved = async () => {
    const updatedProfile = await actorProfileApi.getProfile(id);
    const fresh = (url) => (url ? `${url}?v=${Date.now()}` : url);

    setActorProfile({
      ...updatedProfile,
      profileImageUrl: fresh(updatedProfile.profileImageUrl),
      heroImageUrl: fresh(updatedProfile.heroImageUrl),
    });
    setFailedHeroUrl(null);
    setProfileImageFailed(false);
    setHeroImageLoaded(false);
    setProfileEditorOpen(false);
  };

  if (!discoveryType) {
    return (
      <main className="discovery-page">
        <div className="discovery-state discovery-state-panel">
          <span className="discovery-eyebrow">CINEBOX DISCOVERY</span>
          <h2>Discovery unavailable</h2>
          <p>This discovery category does not exist.</p>

          <button
            className="discovery-back-button"
            onClick={() => navigate(-1)}
          >
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            Go back
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="discovery-page">
      {/* Outside the hero, so its faded edges do not fade the button. */}
      {isStudioPage && studio.id === id && (
        <div className="discovery-studio-actions">
          {(useCleanStudioHero || collageReady) && (
            <button
              type="button"
              className="discovery-back-button discovery-studio-back"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
              Back
            </button>
          )}

          {isAdmin && studio.data && (
            <button
              type="button"
              className="discovery-studio-banner-button"
              onClick={() => {
                setBannerEditorOpen(true);
              }}
            >
              <ImagePlus size={15} strokeWidth={1.6} aria-hidden="true" />
              {bannerUrl ? "Edit banner" : "Add banner"}
            </button>
          )}
        </div>
      )}

      {collageReady ? (
        <section
          className="discovery-studio-collage"
          aria-label="Discovery collection"
        >
          <ExploreSlide
            key={id}
            bare
            name={discoveryName || studio.data?.name || "Studio"}
            thumbnailUrls={stills.urls}
          />
        </section>
      ) : (
      <section
        className={`discovery-hero ${
          heroImageLoaded ? "hero-ready" : "hero-loading"
        } ${useCleanActorHero ? "discovery-hero-actor" : ""} ${
          hasActorProfileContent ? "discovery-hero-actor-page" : ""
        } ${useCleanStudioHero ? "discovery-hero-studio" : ""}`}
        style={
          studioBannerRatio
            ? { "--studio-banner-ratio": studioBannerRatio }
            : undefined
        }
        aria-label={
          useCleanActorHero ? "Actor profile hero" : "Discovery collection"
        }
      >
        {heroSrc && (
          <img
            key={`${type}-${id}-${heroSrc}`}
            className={`discovery-hero-image ${
              heroImageLoaded ? "loaded" : "loading"
            }`}
            src={heroSrc}
            alt=""
            style={
              studioBannerUrl && studio.data.bannerPositionX != null
                ? {
                    objectPosition: `${studio.data.bannerPositionX}% ${studio.data.bannerPositionY}%`,
                  }
                : undefined
            }
            fetchPriority="high"
            onLoad={handleHeroImageLoad}
            onError={handleHeroImageError}
            ref={(image) => {
              if (!image || !image.complete) return;

              if (image.naturalWidth > 0) {
                showHeroImage(image);
              } else {
                handleHeroImageError();
              }
            }}
          />
        )}

        {!heroImageLoaded && !useCleanActorHero && (
          <div className="discovery-hero-skeleton" aria-hidden="true">
            <div className="discovery-skeleton-content">
              <div className="discovery-skeleton-back" />
              <div className="discovery-skeleton-eyebrow" />
              <div className="discovery-skeleton-title" />
              <div className="discovery-skeleton-description" />
              <div className="discovery-skeleton-divider" />
            </div>

            <div className="discovery-skeleton-bottom">
              <span className="discovery-skeleton-label" />
              <span className="discovery-skeleton-label short" />
            </div>

            <div className="discovery-skeleton-status">
              <span className="discovery-skeleton-spinner" />
              <span>Preparing your discovery experience</span>
            </div>
          </div>
        )}

        <div className="discovery-hero-overlay" />

        {useCleanStudioHero && heroImageLoaded && (
          <div className="discovery-studio-shade" aria-hidden="true" />
        )}

        {useCleanStudioHero && (
          <h1 className="discovery-studio-name">
            {discoveryName || studio.data?.name}
          </h1>
        )}

        {heroImageLoaded && !isStudioPage && (
          <div className="discovery-hero-content">
            <button
              className="discovery-back-button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <svg
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
              Back
            </button>

            <span className="discovery-eyebrow">
              CINEBOX
              <span className="discovery-eyebrow-separator">/</span>
              {isActorPage ? "ACTOR PROFILE" : "DISCOVERY"}
            </span>

            <h1>{discoveryName || `${discoveryType.title} Collection`}</h1>

            <p>
              {photosOnly ? `Photo albums of ${discoveryName}.` : discoveryDescription}
            </p>

            <div className="discovery-hero-divider" />
          </div>
        )}

        {heroImageLoaded && useCleanActorHero && (
          <div className="discovery-hero-bottom actor-hero-bottom">
            <span className="actor-hero-caption">
              <span className="actor-hero-caption-dot" />
              ACTOR PROFILE
            </span>

            {!photosOnly && (
              <span className="discovery-hero-stat actor-hero-stat">
                <strong>{totalElements.toLocaleString()}</strong> FILMOGRAPHY
                TITLES
              </span>
            )}
          </div>
        )}
      </section>
      )}

      {useCleanActorHero && (
        <div className="actor-profile-back-row">
          <button
            className="discovery-back-button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            Back
          </button>
        </div>
      )}

      <div className="discovery-content">
        {isActorPage && (
          <div
            className={`actor-profile-action-row ${
              hasActorProfileContent
                ? "has-profile-content"
                : "no-profile-content"
            }`}
          >
            {hasActorProfileContent && (
              <button
                type="button"
                className="discovery-back-button actor-profile-mobile-back"
                onClick={() => navigate(-1)}
                aria-label="Go back"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="19"
                  height="19"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                Back
              </button>
            )}

            <ActorProfileEditButton
              className="actor-profile-edit-icon-fallback"
              onClick={openProfileEditor}
              showLabel={!hasActorProfileContent}
            />
          </div>
        )}

        {hasActorProfileContent && (
          <section
            className="actor-profile"
            aria-label={`About ${discoveryName || "this actor"}`}
          >
            {profileImageUrl && !profileImageFailed ? (
              <div className="actor-profile-portrait">
                <img
                  src={profileImageUrl}
                  alt={discoveryName || "Actor portrait"}
                  loading="lazy"
                  onError={() => setProfileImageFailed(true)}
                />
              </div>
            ) : (
              <div className="actor-profile-portrait actor-profile-portrait-placeholder">
                <UserRound size={42} strokeWidth={1.3} aria-hidden="true" />
              </div>
            )}

            <div className="actor-profile-details">
              <span className="discovery-section-eyebrow">
                THE PERSON BEHIND THE PERFORMANCES
              </span>

              <div className="actor-profile-name-row">
                <h2>{discoveryName || "Actor profile"}</h2>

                <ActorProfileEditButton
                  className="actor-profile-edit-icon-inline"
                  onClick={openProfileEditor}
                />
              </div>

              {biography ? (
                <>
                  <p
                    className={`actor-profile-biography ${
                      biographyExpanded || biography.length <= 420
                        ? "is-expanded"
                        : "is-collapsed"
                    }`}
                  >
                    {biography}
                  </p>

                  {biography.length > 420 && (
                    <button
                      type="button"
                      className="actor-profile-biography-toggle"
                      onClick={() =>
                        setBiographyExpanded((expanded) => !expanded)
                      }
                      aria-expanded={biographyExpanded}
                    >
                      {biographyExpanded ? "Show less" : "Read more"}
                    </button>
                  )}
                </>
              ) : (
                <p className="actor-profile-empty">
                  A biography hasn't been added yet.
                </p>
              )}
            </div>
          </section>
        )}

        {!photosOnly && (
        <section
          className={`discovery-results-heading ${
            isStudioPage ? "discovery-results-heading-studio" : ""
          }`}
        >
          <div className="discovery-results-title">
            <span className="discovery-section-eyebrow">
              {isActorPage
                ? "FILMOGRAPHY"
                : useCleanStudioHero
                  ? studio.data.name.toUpperCase()
                  : "YOUR DISCOVERIES"}
            </span>
          </div>

          {!loading && !error && (
            <div className="discovery-result-count">
              <span className="discovery-result-number">
                {totalElements.toLocaleString()}
              </span>

              <span>
                {totalElements === 1 ? "movie available" : "movies available"}
              </span>
            </div>
          )}
        </section>
        )}

        {error && (
          <div className="discovery-error" role="alert">
            <div className="discovery-error-copy">
              <span className="discovery-error-title">
                Something went wrong
              </span>
              <p>{error}</p>
            </div>

            <button onClick={retryLoading}>Try again</button>
          </div>
        )}

        {loading ? (
          <div className="discovery-state" aria-live="polite">
            <LoaderCircle
              className="discovery-spinner"
              size={30}
              strokeWidth={1.5}
            />
            <h2>Finding your next watch</h2>
            <p>Curating the titles in this collection...</p>
          </div>
        ) : photosOnly ? null : !error && videos.length === 0 ? (
          <div className="discovery-state discovery-state-panel">
            <span className="discovery-empty-mark">
              <span />
            </span>

            <h2>Nothing here just yet</h2>

            <p>
              There are no movies associated with this{" "}
              {discoveryType.title.toLowerCase()} yet. Check back when your
              collection grows.
            </p>
          </div>
        ) : !error ? (
          <>
            <section
              className="video-grid discovery-video-grid"
              aria-label="Discovery movies"
            >
              {videos.map((video, index) => (
                <VideoCard
                  key={video.id || `${video.title}-${index}`}
                  video={video}
                  thumbnailUrl={getThumbnailUrl(video)}
                  fallbackThumbnailUrl={discoveryhero}
                  previewUrl={getPreviewUrl(video)}
                  handleClick={() => handleVideoClick(video)}
                />
              ))}
            </section>

            {totalPages > 1 && (
              <nav
                className="discovery-pagination"
                aria-label="Discovery results pages"
              >
                <button
                  className="discovery-page-button"
                  onClick={() => goToPage(page - 1)}
                  disabled={page === 0}
                  aria-label="Previous page"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="17"
                    height="17"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M19 12H5" />
                    <path d="m12 19-7-7 7-7" />
                  </svg>
                  Previous
                </button>

                <span className="discovery-page-indicator">
                  <span>PAGE</span>
                  <strong>{page + 1}</strong>
                  <span className="discovery-page-of">OF</span>
                  <strong>{totalPages}</strong>
                </span>

                <button
                  className="discovery-page-button"
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages - 1}
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </nav>
            )}
          </>
        ) : null}
      </div>

      {isActorPage && (
        <PersonPhotoAlbums
          personId={id}
          onCount={(count) => setAlbumCount({ id, count })}
        />
      )}

      {isStudioPage && bannerEditorOpen && studio.data && (
        <StudioBannerEditor
          studio={studio.data}
          onClose={() => setBannerEditorOpen(false)}
          onChanged={(data) => {
            setStudio({ id, data });
            setFailedHeroUrl(null);
          }}
          onSaved={(data) => {
            setStudio({ id, data });
            setFailedHeroUrl(null);
            setHeroImageLoaded(false);
            setBannerEditorOpen(false);
          }}
        />
      )}

      {isActorPage && profileEditorOpen && (
        <ActorProfileEditor
          personId={id}
          actorName={discoveryName}
          profile={actorProfile}
          onClose={() => setProfileEditorOpen(false)}
          onSaved={handleActorProfileSaved}
          onMerged={() => {
            // The actor now has the films of the merged ones: load everything again.
            setProfileEditorOpen(false);
            setPage(0);
            setRetryKey((key) => key + 1);
          }}
        />
      )}
    </main>
  );
}

export default DiscoveryPage;
