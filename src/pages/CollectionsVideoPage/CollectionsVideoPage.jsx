import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import VideoGrid from "../../components/videoGrid/VideoGrid";
import SortDropdown from "../../components/SortDropdown/SortDropdown";
import {
  getCollectionVideos,
  getAllCollectionById,
  getCollectionFolders,
} from "../../service/collectionApi";
import { collectionType } from "../../service/collectionTypes";
import VideoDetailsDialog from "../../components/VideoDetailsDialog/VideoDetailsDialog";
import RemoveDetailsDialog from "../../components/VideoDetailsDialog/RemoveDetailsDialog";
import { useAuth } from "../../context/AuthContext";
import { usePreviewTasks } from "../../context/PreviewContext";

import "./CollectionsVideoPage.css";
import "./LibraryHero.css";
import libhero from "../../assets/libhero.jpg";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const PAGE_SIZE = 24;
const OBSERVER_ROOT_MARGIN = "600px 0px";

// `sortBy` values are the ones the backend accepts for collection videos.
// Options of the same group must stay next to each other, and each group
// has exactly two directions.
const SORT_OPTIONS = [
  { key: "title-asc", group: "Title", label: "A to Z", sortBy: "title", direction: "asc" },
  { key: "title-desc", group: "Title", label: "Z to A", sortBy: "title", direction: "desc" },
  { key: "release-desc", group: "Release date", label: "Newest first", sortBy: "releaseDate", direction: "desc" },
  { key: "release-asc", group: "Release date", label: "Oldest first", sortBy: "releaseDate", direction: "asc" },
  { key: "lastwatched-desc", group: "Last watched", label: "Most recent", sortBy: "lastWatched", direction: "desc" },
  { key: "lastwatched-asc", group: "Last watched", label: "Longest ago", sortBy: "lastWatched", direction: "asc" },
  { key: "watched-asc", group: "Watch status", label: "Unwatched first", sortBy: "watched", direction: "asc" },
  { key: "watched-desc", group: "Watch status", label: "Watched first", sortBy: "watched", direction: "desc" },
  { key: "quality-desc", group: "Quality", label: "Highest first", sortBy: "quality", direction: "desc" },
  { key: "quality-asc", group: "Quality", label: "Lowest first", sortBy: "quality", direction: "asc" },
  { key: "framerate-desc", group: "Frame rate", label: "Highest first", sortBy: "frameRate", direction: "desc" },
  { key: "framerate-asc", group: "Frame rate", label: "Lowest first", sortBy: "frameRate", direction: "asc" },
  { key: "modified-desc", group: "Date modified", label: "Newest first", sortBy: "lastModifiedAt", direction: "desc" },
  { key: "modified-asc", group: "Date modified", label: "Oldest first", sortBy: "lastModifiedAt", direction: "asc" },
  { key: "duration-desc", group: "Duration", label: "Longest first", sortBy: "durationSeconds", direction: "desc" },
  { key: "duration-asc", group: "Duration", label: "Shortest first", sortBy: "durationSeconds", direction: "asc" },
  { key: "size-desc", group: "File size", label: "Largest first", sortBy: "fileSizeBytes", direction: "desc" },
  { key: "size-asc", group: "File size", label: "Smallest first", sortBy: "fileSizeBytes", direction: "asc" },
];

const DEFAULT_SORT_KEY = "title-asc";
// Each collection remembers its own sort: { [collectionId]: sortKey }.
const SORT_STORAGE_KEY = "cinebox.collectionSorts";
// Earlier versions stored one sort shared by every collection.
const LEGACY_SORT_STORAGE_KEY = "cinebox.collectionSort";

const findSortOption = (key) =>
  SORT_OPTIONS.find((option) => option.key === key) ||
  SORT_OPTIONS.find((option) => option.key === DEFAULT_SORT_KEY);

const readStoredSorts = () => {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(SORT_STORAGE_KEY) || "{}",
    );

    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
};

const readStoredSortKey = (collectionId) => {
  const stored = readStoredSorts()[collectionId];

  return SORT_OPTIONS.some((option) => option.key === stored)
    ? stored
    : DEFAULT_SORT_KEY;
};

const storeSortKey = (collectionId, key) => {
  try {
    window.localStorage.setItem(
      SORT_STORAGE_KEY,
      JSON.stringify({ ...readStoredSorts(), [collectionId]: key }),
    );
    window.localStorage.removeItem(LEGACY_SORT_STORAGE_KEY);
  } catch {
    // The choice still applies for this visit if storage is unavailable.
  }
};

const CollectionVideosPage = () => {
  const { id } = useParams();

  const { isAdmin } = useAuth();
  const { start: startPreviews } = usePreviewTasks();
  // Picking several titles to change names on; kept per collection.
  // The chosen videos are kept whole, so their names can be offered for removal.
  const [picking, setPicking] = useState({ id, on: false, ids: new Map() });
  // "add", "remove" or closed.
  const [detailsOpen, setDetailsOpen] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const selecting = picking.id === id && picking.on;
  const selected = picking.id === id ? picking.ids : new Map();

  const [videos, setVideos] = useState([]);
  const [collection, setCollection] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [loadError, setLoadError] = useState(null);
  const [loadMoreError, setLoadMoreError] = useState(null);

  const [totalElements, setTotalElements] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [heroImageLoaded, setHeroImageLoaded] = useState(false);

  // The sort belongs to one collection. When the route changes to another
  // collection, its own saved sort is read during render.
  const [sortState, setSortState] = useState(() => ({
    id,
    key: readStoredSortKey(id),
  }));
  const sortKey =
    sortState.id === id ? sortState.key : readStoredSortKey(id);
  // True while a new sort order loads; the old grid stays visible, dimmed.
  const [reordering, setReordering] = useState(false);

  const toggleSelected = (videoId) => {
    const next = new Map(selected);
    if (!next.delete(videoId)) {
      next.set(videoId, videos.find((video) => video.id === videoId));
    }
    setPicking({ id, on: true, ids: next });
  };

  const finishEditing = () => {
    setPicking({ id, on: false, ids: new Map() });
    setReloadKey((key) => key + 1);
  };

  const sortOption = findSortOption(sortKey);
  const { sortBy, direction } = sortOption;

  // The folder filter of a videos collection; "" is every folder.
  const [folderState, setFolderState] = useState({ id, folder: "" });
  const folder = folderState.id === id ? folderState.folder : "";
  const [folders, setFolders] = useState({ id, list: [] });

  useEffect(() => {
    let cancelled = false;

    getCollectionFolders(id)
      .then((list) => {
        if (!cancelled) setFolders({ id, list: Array.isArray(list) ? list : [] });
      })
      .catch(() => {
        // The videos still show; only the filter is missing.
        if (!cancelled) setFolders({ id, list: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  // The collection whose hero and details are already on screen. A sort
  // change reloads only the videos, so the hero does not flash.
  const shownCollectionIdRef = useRef(null);

  const isMounted = useRef(false);
  const sentinelRef = useRef(null);

  // Identifies the currently active collection-loading operation.
  const requestIdRef = useRef(0);

  // Synchronous pagination guards prevent duplicate requests.
  const nextPageRef = useRef(1);
  const hasMoreRef = useRef(false);
  const loadingMoreRef = useRef(false);

  // Prevents the fallback scroll handler from scheduling duplicate work.
  const fallbackLoadScheduledRef = useRef(false);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  /**
   * Resets all pagination-related refs and state.
   */
  const resetPagination = useCallback(() => {
    nextPageRef.current = 1;
    hasMoreRef.current = false;
    loadingMoreRef.current = false;
    fallbackLoadScheduledRef.current = false;

    setVideos([]);
    setTotalElements(0);
    setHasMore(false);
    setLoadingMore(false);
    setLoadMoreError(null);
  }, []);

  /**
   * Loads the next page of videos.
   *
   * Used by IntersectionObserver, the fallback scroll handler,
   * and the manual retry button.
   */
  const loadNextPage = useCallback(async () => {
    if (!isMounted.current || loadingMoreRef.current || !hasMoreRef.current) {
      return;
    }

    const currentRequestId = requestIdRef.current;
    const requestedPage = nextPageRef.current;

    loadingMoreRef.current = true;

    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const pageData = await getCollectionVideos(id, {
        page: requestedPage,
        size: PAGE_SIZE,
        sortBy,
        direction,
        folder,
      });

      // Ignore stale responses.
      if (!isMounted.current || currentRequestId !== requestIdRef.current) {
        return;
      }

      if (!pageData || !Array.isArray(pageData.content)) {
        throw new Error("Invalid paginated collection response.");
      }

      // Append only videos that are not already present.
      setVideos((currentVideos) => {
        const existingIds = new Set(
          currentVideos
            .map((video) => video?.id)
            .filter((videoId) => videoId != null),
        );

        const newVideos = pageData.content.filter((video) => {
          if (video?.id == null) {
            return true;
          }

          if (existingIds.has(video.id)) {
            return false;
          }

          existingIds.add(video.id);
          return true;
        });

        return [...currentVideos, ...newVideos];
      });

      // Advance only after a successful response.
      nextPageRef.current = requestedPage + 1;

      const nextHasMore =
        typeof pageData.last === "boolean"
          ? !pageData.last
          : typeof pageData.totalPages === "number"
            ? requestedPage + 1 < pageData.totalPages
            : pageData.content.length === PAGE_SIZE;

      hasMoreRef.current = nextHasMore;
      setHasMore(nextHasMore);

      if (typeof pageData.totalElements === "number") {
        setTotalElements(pageData.totalElements);
      }
    } catch (error) {
      if (!isMounted.current || currentRequestId !== requestIdRef.current) {
        return;
      }

      console.error("Failed to load more collection videos:", error);

      // Keep existing videos and the current page index intact.
      setLoadMoreError("Unable to load more videos. Please try again.");
    } finally {
      if (isMounted.current && currentRequestId === requestIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [id, sortBy, direction, folder]);

  /**
   * Loads collection details and the first page of videos.
   *
   * When only the sort order changed, the hero and details stay on screen
   * and the current grid is replaced once the new order arrives.
   */
  const loadCollection = useCallback(async () => {
    const currentRequestId = ++requestIdRef.current;

    const sameCollection = shownCollectionIdRef.current === id;

    if (sameCollection) {
      nextPageRef.current = 1;
      hasMoreRef.current = false;
      loadingMoreRef.current = false;
      fallbackLoadScheduledRef.current = false;

      setHasMore(false);
      setLoadingMore(false);
      setLoadMoreError(null);
      setLoadError(null);
      setReordering(true);
    } else {
      resetPagination();

      setLoading(true);
      setLoadError(null);
      setCollection(null);
      setHeroImageLoaded(false);
    }

    try {
      const [videoPage, currentCollection] = await Promise.all([
        getCollectionVideos(id, {
          page: 0,
          size: PAGE_SIZE,
          sortBy,
          direction,
          folder,
        }),
        sameCollection ? Promise.resolve(null) : getAllCollectionById(id),
      ]);

      if (!isMounted.current || currentRequestId !== requestIdRef.current) {
        return;
      }

      if (!videoPage || !Array.isArray(videoPage.content)) {
        throw new Error("Invalid paginated collection response.");
      }

      setVideos(videoPage.content);

      const total =
        typeof videoPage.totalElements === "number"
          ? videoPage.totalElements
          : videoPage.content.length;

      setTotalElements(total);

      const nextHasMore =
        typeof videoPage.last === "boolean"
          ? !videoPage.last
          : typeof videoPage.totalPages === "number"
            ? videoPage.totalPages > 1
            : videoPage.content.length === PAGE_SIZE;

      hasMoreRef.current = nextHasMore;
      setHasMore(nextHasMore);

      // The next page after page 0 is page 1.
      nextPageRef.current = 1;

      if (!sameCollection) {
        setCollection(currentCollection || null);
        shownCollectionIdRef.current = id;

        // Avoid leaving the hero skeleton visible indefinitely
        // if the collection details endpoint returns no collection.
        if (!currentCollection) {
          setHeroImageLoaded(true);
        }
      }
    } catch (error) {
      console.error("Failed to load collection:", error);

      if (isMounted.current && currentRequestId === requestIdRef.current) {
        setLoadError("Failed to load collection. Please try again.");
      }
    } finally {
      if (isMounted.current && currentRequestId === requestIdRef.current) {
        setLoading(false);
        setReordering(false);
      }
    }
  }, [id, sortBy, direction, folder, resetPagination]);

  const handleSortChange = useCallback(
    (nextKey) => {
      setSortState({ id, key: nextKey });
      storeSortKey(id, nextKey);
    },
    [id],
  );

  useEffect(() => {
    loadCollection();

    return () => {
      // Invalidate requests belonging to this collection.
      requestIdRef.current += 1;
    };
    // reloadKey changes after videos are edited, to read them again.
  }, [loadCollection, reloadKey]);

  /**
   * Infinite-scroll observer.
   *
   * Starts fetching before the user reaches the bottom of the grid.
   */
  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel || loading || loadError || !hasMore || videos.length === 0) {
      return undefined;
    }

    if (!("IntersectionObserver" in window)) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (entry?.isIntersecting) {
          loadNextPage();
        }
      },
      {
        root: null,
        rootMargin: OBSERVER_ROOT_MARGIN,
        threshold: 0,
      },
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [loading, loadError, hasMore, videos.length, loadNextPage]);

  /**
   * Fallback for browsers without IntersectionObserver.
   */
  useEffect(() => {
    if (
      "IntersectionObserver" in window ||
      loading ||
      loadError ||
      !hasMore ||
      videos.length === 0
    ) {
      return undefined;
    }

    const handleScroll = () => {
      if (
        loadingMoreRef.current ||
        !hasMoreRef.current ||
        fallbackLoadScheduledRef.current
      ) {
        return;
      }

      const scrollPosition = window.innerHeight + window.scrollY;

      const threshold = document.documentElement.scrollHeight - 600;

      if (scrollPosition >= threshold) {
        fallbackLoadScheduledRef.current = true;

        loadNextPage().finally(() => {
          fallbackLoadScheduledRef.current = false;
        });
      }
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    // Also check immediately in case the page is already near its bottom.
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [loading, loadError, hasMore, videos.length, loadNextPage]);

  // Never display an image belonging to the previous collection.
  const activeCollection =
    collection && String(collection.id) === String(id) ? collection : null;

  const heroImageUrl = activeCollection
    ? `${API_BASE_URL}/api/v1/collections/hero-image?collectionId=${encodeURIComponent(
        activeCollection.id,
      )}`
    : null;

  const displayedTotal = totalElements;

  const type = collectionType(activeCollection);
  // Films have release dates; plain video files do not.
  const sortOptions = type.filmFeatures
    ? SORT_OPTIONS
    : SORT_OPTIONS.filter((option) => option.sortBy !== "releaseDate");
  const folderList = folders.id === id ? folders.list : [];

  return (
    <div className="app">
      <main className="content">
        <section
          className={`library-hero ${
            heroImageLoaded ? "hero-ready" : "hero-loading"
          }`}
        >
          {heroImageUrl && (
            <img
              key={heroImageUrl}
              className={`library-hero-image ${
                heroImageLoaded ? "loaded" : "loading"
              }`}
              src={heroImageUrl}
              onLoad={() => setHeroImageLoaded(true)}
              onError={(event) => {
                const image = event.currentTarget;

                if (image.dataset.fallback !== "true") {
                  image.dataset.fallback = "true";
                  image.src = libhero;
                } else {
                  image.style.visibility = "hidden";
                  setHeroImageLoaded(true);
                }
              }}
              alt=""
            />
          )}

          {!heroImageLoaded && (
            <div className="library-hero-skeleton">
              <div className="hero-skeleton-content">
                <div className="hero-skeleton-eyebrow" />
                <div className="hero-skeleton-title" />
                <div className="hero-skeleton-tagline" />
                <div className="hero-skeleton-divider" />
              </div>

              <div className="hero-skeleton-bottom">
                <span className="hero-skeleton-label" />
                <span className="hero-skeleton-label hero-skeleton-label-short" />
              </div>

              <div className="hero-skeleton-status">
                <span className="hero-skeleton-spinner" />
                <span>Preparing your collection</span>
              </div>
            </div>
          )}

          <div className="library-hero-overlay" />

          {heroImageLoaded && (
            <>
              <div className="library-hero-content">
                <span className="library-hero-eyebrow">
                  YOUR PERSONAL COLLECTION
                </span>

                <h1>{activeCollection?.title || "Collection"}</h1>

                <p>
                  {activeCollection?.tagline ||
                    "Every story worth watching, all in one place."}
                </p>

                <div className="library-hero-divider" />
              </div>

              <div className="library-hero-bottom">
                <span>CURATED FOR YOUR VIEWING PLEASURE</span>
                <span className="library-hero-scroll">SCROLL TO EXPLORE ↓</span>
              </div>
            </>
          )}
        </section>

        {/* Collection movie count */}
        {!loading && !loadError && (
          <section className="collection-results-heading">
            <div className="collection-results-title">
              <span className="collection-section-eyebrow">
                YOUR COLLECTION
              </span>
            </div>

            <div className="collection-sort">
              <span className="collection-sort-label" id="collection-sort-label">
                Sort by
              </span>

              <SortDropdown
                options={sortOptions}
                value={sortKey}
                onChange={handleSortChange}
                labelId="collection-sort-label"
              />
            </div>

            <div className="collection-result-count">
              <span className="collection-result-number">
                {displayedTotal.toLocaleString()}
              </span>

              <span>
                {displayedTotal === 1 ? type.one : type.many} available
              </span>
            </div>
          </section>
        )}

        {!loading && !loadError && folderList.length > 0 && (
          <div
            className="collection-folders"
            role="group"
            aria-label="Show videos from a folder"
          >
            {[{ path: "", label: "All" }, ...folderList].map((entry) => (
              <button
                type="button"
                key={entry.path}
                className="collection-folder-chip"
                aria-pressed={folder === entry.path}
                onClick={() => {
                  setFolderState({ id, folder: entry.path });
                  setPicking({ id, on: selecting, ids: new Map() });
                }}
              >
                {entry.label}
              </button>
            ))}
          </div>
        )}

        {!loading && !loadError && isAdmin && videos.length > 0 && (
          <div className="collection-tools">
            {selecting ? (
              <>
                <span className="collection-tools-count" role="status">
                  {selected.size} selected
                </span>
                <button
                  type="button"
                  className="app-level-button"
                  disabled={selected.size === 0}
                  onClick={() => setDetailsOpen("add")}
                >
                  {type.filmFeatures ? "Add tags" : "Add tags, people, studios"}
                </button>
                <button
                  type="button"
                  className="collection-folder-chip"
                  disabled={selected.size === 0}
                  onClick={() => setDetailsOpen("remove")}
                >
                  {type.filmFeatures ? "Remove tags…" : "Remove…"}
                </button>
                <button
                  type="button"
                  className="collection-folder-chip"
                  onClick={() =>
                    setPicking({ id, on: true, ids: new Map(videos.map((video) => [video.id, video])) })
                  }
                >
                  Select all shown
                </button>
                <button
                  type="button"
                  className="collection-folder-chip"
                  onClick={() => setPicking({ id, on: false, ids: new Map() })}
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="collection-folder-chip"
                  onClick={() => setPicking({ id, on: true, ids: new Map() })}
                >
                  Select {type.many}
                </button>
                {/* Films have their previews in the Tasks menu. */}
                {!type.filmFeatures && (
                  <button
                    type="button"
                    className="collection-folder-chip"
                    onClick={() => startPreviews(id)}
                  >
                    Create previews
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {detailsOpen === "add" && (
          <VideoDetailsDialog
            ids={[...selected.keys()]}
            movies={type.filmFeatures ? [...selected.values()] : undefined}
            onClose={() => setDetailsOpen(null)}
            onSaved={finishEditing}
          />
        )}

        {detailsOpen === "remove" && (
          <RemoveDetailsDialog
            videos={[...selected.values()]}
            movies={type.filmFeatures}
            onClose={() => setDetailsOpen(null)}
            onSaved={finishEditing}
          />
        )}

        {loading && <div className="loading">Loading videos...</div>}

        {!loading && loadError && <div className="error">{loadError}</div>}

        {!loading && !loadError && videos.length === 0 && (
          <div className="empty-state">No videos found in this collection.</div>
        )}

        {!loading && !loadError && videos.length > 0 && (
          <>
            <div
              className={`collection-grid-frame${
                reordering ? " collection-grid-frame-busy" : ""
              }`}
              aria-busy={reordering}
            >
              <VideoGrid
                videos={videos}
                collectionId={id}
                selecting={selecting}
                selected={selected}
                onToggle={toggleSelected}
              />
            </div>

            <span className="collection-sort-status" role="status">
              {reordering ? "Sorting titles" : ""}
            </span>

            {/* Infinite-scroll sentinel */}
            {hasMore && (
              <div
                ref={sentinelRef}
                className="collection-load-more-trigger"
                aria-hidden="true"
              />
            )}

            {/* Loading indicator for subsequent pages */}
            {loadingMore && (
              <div
                className="collection-load-more"
                role="status"
                aria-live="polite"
              >
                <span className="collection-load-more-spinner" />
                <span>Loading more titles</span>
              </div>
            )}

            {/* Retry without losing the already-loaded videos */}
            {loadMoreError && (
              <div className="collection-load-more-error" role="alert">
                <span>{loadMoreError}</span>

                <button
                  type="button"
                  className="collection-load-more-retry"
                  onClick={loadNextPage}
                  disabled={loadingMore}
                >
                  Retry
                </button>
              </div>
            )}

            {!hasMore && videos.length > 0 && (
              <div className="collection-end-message">
                You've reached the end of your collection.
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default CollectionVideosPage;
