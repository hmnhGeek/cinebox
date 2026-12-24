import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import {
  getAllCollections,
  createCollection,
  deleteCollection,
  getAllCollectionVideos,
  getSyncStatus,
} from "../../service/collectionApi";
import {
  getMediaTechnicalInfo,
  requestMediaTechnicalInfo,
} from "../../service/mediaTechnicalInfoApi";
import CreateCollectionModal from "../../components/CreateCollectionModal/CreateCollectionModal";
import MediaBar from "../../components/MediaBar/MediaBar";
import CollectionCover from "../../components/CollectionCover/CollectionCover";
import { collectionType } from "../../service/collectionTypes";
import PhotoCollectionCard from "../../components/PhotoCollectionCard/PhotoCollectionCard";
import PhotoDialog from "../../components/PhotoDialog/PhotoDialog";
import {
  deletePhotoCollection,
  getPhotoCollections,
  renamePhotoCollection,
} from "../../service/photoApi";
import { showPhotosOnHome } from "../../service/photoPrefs";
import ContinueWatching from "../ContinueWatching/ContinueWatching";
import { useSync } from "../../context/SyncContext";
import cineToast from "../../components/CineToast/CineToast";
import "./CollectionsPage.css";

const MAX_TECHNICAL_INFO_ATTEMPTS = 3;
const TECHNICAL_INFO_POLL_INTERVAL = 1500;
const TECHNICAL_INFO_ATTEMPT_TIMEOUT = 15 * 60 * 1000;
const MAX_CONSECUTIVE_STATUS_ERRORS = 5;

const RETRY_DELAYS = [5000, 15000];

const CollectionIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="26"
    height="26"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3.5 6.5h6l2 2h9v10a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3.5 18.5z" />
    <path d="M3.5 9h17" />
    <path d="m10 12 5 3-5 3z" />
  </svg>
);

const SyncProgressIcon = ({ percentage = 0 }) => {
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(100, Math.max(0, percentage));

  return (
    <svg
      className="sync-progress-circle"
      viewBox="0 0 24 24"
      width="21"
      height="21"
      aria-hidden="true"
    >
      <circle
        className="sync-progress-track"
        cx="12"
        cy="12"
        r={radius}
        fill="none"
        strokeWidth="2"
      />
      <circle
        className="sync-progress-value"
        cx="12"
        cy="12"
        r={radius}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - progress / 100)}
      />
    </svg>
  );
};

const normalizeStatus = (status) =>
  typeof status === "string" ? status.toUpperCase() : null;

const CollectionsPage = () => {
  const { isAdmin } = useAuth();
  const { checkSyncInProgress, startSynchronization } = useSync();

  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCollectionModalOpen, setCollectionModalOpen] = useState(false);
  const [error, setError] = useState(null);

  // Photo collections come from their own list, so a problem there can never
  // hide the movie collections.
  // Never kept in the browser: a collection that cannot be reached must not appear at all.
  const [photoCollections, setPhotoCollections] = useState([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [photosFailed, setPhotosFailed] = useState(false);
  const [photoRename, setPhotoRename] = useState(null);
  const [photoName, setPhotoName] = useState("");
  const [photoDescription, setPhotoDescription] = useState("");
  const [isMediaBarVisible, setIsMediaBarVisible] = useState(false);

  const [activeSyncIds, setActiveSyncIds] = useState(() => new Set());
  const [syncProgress, setSyncProgress] = useState({});

  const activeSyncIdsRef = useRef(activeSyncIds);
  const collectionsRef = useRef(collections);

  activeSyncIdsRef.current = activeSyncIds;
  collectionsRef.current = collections;

  const syncStagesRef = useRef(new Map());

  useEffect(() => {
    let cancelled = false;

    async function loadCollections() {
      try {
        const data = await getAllCollections();

        if (!cancelled) {
          setCollections(data);
        }
      } catch (error) {
        console.error(error);

        if (!cancelled) {
          setError("Failed to load collections.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCollections();

    return () => {
      cancelled = true;
    };
  }, []);

  const loadPhotoCollections = useCallback((signal) => {
    return getPhotoCollections(signal)
      .then((data) => {
        setPhotoCollections(data);
        setPhotosFailed(false);
      })
      .catch((err) => {
        if (err.name === "AbortError" || signal?.aborted) return;
        // The movies are unaffected; the Photos section says it could not load.
        setPhotoCollections([]);
        setPhotosFailed(true);
      })
      .finally(() => {
        if (!signal?.aborted) setPhotosLoaded(true);
      });
  }, []);

  useEffect(() => {
    // Clear the copy of the list that an earlier version kept in this browser.
    try {
      window.localStorage.removeItem("cinebox.photoCollectionsCache");
    } catch {
      // Storage may be unavailable.
    }

    const controller = new AbortController();
    loadPhotoCollections(controller.signal);
    // The server answers from its last count and recounts in the background, so ask once
    // more a moment later to pick up anything that changed in the folders.
    const again = window.setTimeout(
      () => loadPhotoCollections(controller.signal),
      3000,
    );
    return () => {
      window.clearTimeout(again);
      controller.abort();
    };
  }, [loadPhotoCollections]);

  // The Photos setting can keep photo collections off the home page.
  const photosOnHome = showPhotosOnHome();
  const visiblePhotos = photosOnHome ? photoCollections : [];

  const submitPhotoRename = async () => {
    await renamePhotoCollection(photoRename.id, photoName, photoDescription);
    cineToast.success("Collection updated.");
    setPhotoRename(null);
    loadPhotoCollections();
  };

  const handleDeletePhotoCollection = async (collection) => {
    try {
      await deletePhotoCollection(collection.id);
      setPhotoCollections((previous) =>
        previous.filter((item) => item.id !== collection.id),
      );
      cineToast.success(`"${collection.name}" deleted. Your photos were not touched.`, {
        title: "Collection deleted",
      });
    } catch (err) {
      cineToast.error(err.message || "Failed to delete collection.", {
        title: "Couldn't delete collection",
        duration: 5000,
      });
    }
  };

  useEffect(() => {
    let cancelled = false;
    let polling = false;

    const wait = (milliseconds) =>
      new Promise((resolve) => {
        window.setTimeout(resolve, milliseconds);
      });

    const getCollectionTitle = (collectionId) => {
      return (
        collectionsRef.current.find((item) => item.id === collectionId)
          ?.title ?? "collection"
      );
    };

    const finishSynchronization = (
      collectionId,
      failed = false,
      failureMessage = null,
    ) => {
      if (cancelled) {
        return;
      }

      syncStagesRef.current.delete(collectionId);

      setSyncProgress((previous) => ({
        ...previous,
        [collectionId]: {
          status: failed ? "FAILED" : "COMPLETED",
          stage: "COMPLETED",
          percentage: 100,
        },
      }));

      setActiveSyncIds((previous) => {
        const next = new Set(previous);
        next.delete(collectionId);
        return next;
      });

      if (failed) {
        cineToast.error(
          failureMessage ||
            `Synchronization of "${getCollectionTitle(collectionId)}" completed with errors.`,
          {
            title: "Synchronization completed with errors",
            duration: 6000,
          },
        );
      }
    };

    const synchronizeMediaItem = async (mediaItemId) => {
      for (let attempt = 1; attempt <= MAX_TECHNICAL_INFO_ATTEMPTS; attempt++) {
        if (cancelled) {
          return "CANCELLED";
        }

        try {
          console.info(
            `Technical information extraction: ${mediaItemId}, attempt ${attempt}/${MAX_TECHNICAL_INFO_ATTEMPTS}`,
          );

          const response = await requestMediaTechnicalInfo(
            mediaItemId,
            attempt > 1,
          );

          let status = normalizeStatus(response?.status);

          if (status === "COMPLETED") {
            return "COMPLETED";
          }

          if (status === "FAILED") {
            throw new Error(
              response?.error || "Technical information extraction failed.",
            );
          }

          const attemptStartedAt = Date.now();
          let consecutiveStatusErrors = 0;

          while (!cancelled) {
            if (
              Date.now() - attemptStartedAt >=
              TECHNICAL_INFO_ATTEMPT_TIMEOUT
            ) {
              throw new Error("Technical information extraction timed out.");
            }

            await wait(TECHNICAL_INFO_POLL_INTERVAL);

            if (cancelled) {
              return "CANCELLED";
            }

            try {
              const result = await getMediaTechnicalInfo(mediaItemId);

              consecutiveStatusErrors = 0;
              status = normalizeStatus(result?.status);

              if (status === "COMPLETED") {
                return "COMPLETED";
              }

              if (status === "FAILED") {
                throw new Error(
                  result?.error || "Technical information extraction failed.",
                );
              }

              if (status === "NOT_REQUESTED") {
                throw new Error(
                  "Technical information extraction was not started.",
                );
              }
            } catch (error) {
              if (normalizeStatus(error?.message) === "FAILED") {
                throw error;
              }
              if (
                error?.message === "Technical information extraction failed." ||
                error?.message ===
                  "Technical information extraction was not started."
              ) {
                throw error;
              }

              consecutiveStatusErrors++;

              console.error(
                `Failed to fetch technical information status for ${mediaItemId}:`,
                error,
              );

              if (consecutiveStatusErrors >= MAX_CONSECUTIVE_STATUS_ERRORS) {
                throw new Error(
                  "Unable to retrieve technical information status.",
                );
              }
            }
          }

          return "CANCELLED";
        } catch (error) {
          if (cancelled) {
            return "CANCELLED";
          }

          console.warn(
            `Technical information attempt ${attempt} failed for ${mediaItemId}:`,
            error,
          );

          if (attempt >= MAX_TECHNICAL_INFO_ATTEMPTS) {
            return "FAILED";
          }

          const retryDelay = RETRY_DELAYS[attempt - 1];

          console.info(
            `Retrying technical information extraction for ${mediaItemId} in ${retryDelay / 1000} seconds.`,
          );

          await wait(retryDelay);
        }
      }

      return "CANCELLED";
    };

    const synchronizeTechnicalInformation = async (collectionId) => {
      try {
        const videos = await getAllCollectionVideos(collectionId);

        if (cancelled) {
          return;
        }

        const mediaItemIds = [
          ...new Set(
            (Array.isArray(videos) ? videos : [])
              .map((video) => video?.id)
              .filter((id) => typeof id === "string" && id.trim()),
          ),
        ];

        if (mediaItemIds.length === 0) {
          finishSynchronization(collectionId);
          return;
        }

        syncStagesRef.current.set(collectionId, "TECHNICAL_INFO");

        setSyncProgress((previous) => ({
          ...previous,
          [collectionId]: {
            status: "IN_PROGRESS",
            stage: "TECHNICAL_INFO",
            percentage: 0,
          },
        }));

        let processedCount = 0;
        let failedCount = 0;

        for (const mediaItemId of mediaItemIds) {
          if (cancelled) {
            return;
          }

          const result = await synchronizeMediaItem(mediaItemId);

          if (result === "CANCELLED") {
            return;
          }

          processedCount++;

          if (result === "FAILED") {
            failedCount++;
          }

          const percentage = Math.round(
            (processedCount / mediaItemIds.length) * 100,
          );

          setSyncProgress((previous) => ({
            ...previous,
            [collectionId]: {
              status: "IN_PROGRESS",
              stage: "TECHNICAL_INFO",
              percentage,
            },
          }));
        }

        if (cancelled) {
          return;
        }

        if (failedCount > 0) {
          finishSynchronization(
            collectionId,
            true,
            `Technical information synchronization completed with ${failedCount} failed out of ${mediaItemIds.length} movies in "${getCollectionTitle(collectionId)}".`,
          );
        } else {
          finishSynchronization(collectionId);
        }
      } catch (error) {
        console.error(
          `Failed to synchronize technical information for collection ${collectionId}:`,
          error,
        );

        finishSynchronization(
          collectionId,
          true,
          `Catalog synchronization completed, but technical information synchronization could not be completed for "${getCollectionTitle(collectionId)}".`,
        );
      }
    };

    const pollSyncStatus = async () => {
      if (polling || cancelled) {
        return;
      }

      polling = true;

      try {
        const collectionIds = [...activeSyncIdsRef.current];

        await Promise.all(
          collectionIds.map(async (collectionId) => {
            if (cancelled) {
              return;
            }

            const stage = syncStagesRef.current.get(collectionId) || "CATALOG";

            if (stage === "CATALOG") {
              try {
                const result = await getSyncStatus(collectionId);

                if (cancelled) {
                  return;
                }

                const percentage = Number.isFinite(result.percentage)
                  ? Math.min(100, Math.max(0, result.percentage))
                  : 0;

                setSyncProgress((previous) => ({
                  ...previous,
                  [collectionId]: {
                    status: result.status,
                    stage: "CATALOG",
                    percentage,
                  },
                }));

                if (result.status === "FAILED") {
                  finishSynchronization(
                    collectionId,
                    true,
                    `Failed to synchronize "${getCollectionTitle(collectionId)}". Please try again.`,
                  );

                  return;
                }

                if (result.status === "COMPLETED") {
                  syncStagesRef.current.set(
                    collectionId,
                    "TECHNICAL_INFO_STARTING",
                  );

                  setSyncProgress((previous) => ({
                    ...previous,
                    [collectionId]: {
                      status: "IN_PROGRESS",
                      stage: "TECHNICAL_INFO_STARTING",
                      percentage: 0,
                    },
                  }));

                  await synchronizeTechnicalInformation(collectionId);
                }
              } catch (error) {
                console.error(
                  `Failed to fetch sync status for collection ${collectionId}:`,
                  error,
                );
              }
            }
          }),
        );
      } finally {
        polling = false;
      }
    };

    pollSyncStatus();

    const intervalId = window.setInterval(pollSyncStatus, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  const handleCreateCollection = async (request) => {
    try {
      const collection = await createCollection(request);

      setCollections((previous) => [...previous, collection]);
      setCollectionModalOpen(false);
    } catch (error) {
      console.error("Failed to create collection:", error);
      throw error;
    }
  };

  const handleSynchronize = (event, collection) => {
    event.preventDefault();
    event.stopPropagation();

    if (activeSyncIds.has(collection.id)) {
      return;
    }

    syncStagesRef.current.set(collection.id, "CATALOG");

    setSyncProgress((previous) => ({
      ...previous,
      [collection.id]: {
        status: "QUEUED",
        stage: "CATALOG",
        percentage: 0,
      },
    }));

    setActiveSyncIds((previous) => {
      const next = new Set(previous);
      next.add(collection.id);
      return next;
    });

    try {
      startSynchronization(collection.id, () => {}, false);
    } catch (error) {
      console.error("Failed to start collection synchronization:", error);

      syncStagesRef.current.delete(collection.id);

      setActiveSyncIds((previous) => {
        const next = new Set(previous);
        next.delete(collection.id);
        return next;
      });

      cineToast.error("Failed to start collection synchronization.", {
        title: "Synchronization failed",
        duration: 5000,
      });
    }
  };

  const handleDeleteCollection = async (event, collection) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      const isLocallySyncing = activeSyncIds.has(collection.id);

      const isSyncing =
        isLocallySyncing || (await checkSyncInProgress(collection.id));

      if (isSyncing) {
        cineToast.error(
          `Cannot delete "${collection.title}" while synchronization is in progress.`,
          {
            title: "Collection is busy",
            duration: 5000,
          },
        );

        return;
      }

      await deleteCollection(collection.id);

      setCollections((previous) =>
        previous.filter((item) => item.id !== collection.id),
      );

      syncStagesRef.current.delete(collection.id);

      setSyncProgress((previous) => {
        const next = { ...previous };
        delete next[collection.id];
        return next;
      });

      cineToast.success(`"${collection.title}" deleted successfully.`, {
        title: "Collection deleted",
      });
    } catch (error) {
      console.error("Failed to delete collection:", error);

      cineToast.error(error.message || "Failed to delete collection.", {
        title: "Couldn't delete collection",
        duration: 5000,
      });
    }
  };

  // Videos collections are listed last, after movies and photos.
  const filmCollections = collections.filter(
    (collection) => collectionType(collection).filmFeatures,
  );
  const videoCollections = collections.filter(
    (collection) => !collectionType(collection).filmFeatures,
  );

  const renderCollectionCard = (collection) => {
    const isSyncing = activeSyncIds.has(collection.id);

    const percentage = syncProgress[collection.id]?.percentage ?? 0;

    const syncStage = syncProgress[collection.id]?.stage;

    const syncStageLabel =
      syncStage === "TECHNICAL_INFO" ||
      syncStage === "TECHNICAL_INFO_STARTING"
        ? "Synchronizing technical information"
        : "Synchronizing collection";

    return (
      <article className="collection-card" key={collection.id}>
        <Link
          className="collection-card-link"
          to={`/collections/${collection.id}`}
          aria-label={`Open collection ${collection.title}`}
        >
          <CollectionCover
            collectionId={collection.id}
            landscape={!collectionType(collection).filmFeatures}
            noun={[
              collectionType(collection).one,
              collectionType(collection).many,
            ]}
            isSyncing={isSyncing}
            caption={
              <>
                <h3 title={collection.title}>{collection.title}</h3>

                {collection.tagline?.trim() ? (
                  <p
                    className="collection-tagline"
                    title={collection.folder}
                  >
                    {collection.tagline.trim()}
                  </p>
                ) : collection.folder && (
                  <p
                    className="collection-folder"
                    title={collection.folder}
                  >
                    <span>{collection.folder}</span>
                  </p>
                )}
              </>
            }
          >
            <div className="collection-card-icon">
              <CollectionIcon />
            </div>
          </CollectionCover>
        </Link>

        {isAdmin && (
          <>
            <button
              type="button"
              className={`synchronize-collection-button${isSyncing ? " is-syncing" : ""}`}
              aria-label={
                isSyncing
                  ? `${syncStageLabel} for ${collection.title}: ${percentage}%`
                  : `Synchronize ${collection.title}`
              }
              aria-busy={isSyncing}
              title={
                isSyncing
                  ? `${syncStageLabel}: ${percentage}%`
                  : "Synchronize collection"
              }
              disabled={isSyncing}
              onClick={(event) => handleSynchronize(event, collection)}
            >
              {isSyncing ? (
                <SyncProgressIcon percentage={percentage} />
              ) : (
                <RefreshCw size={17} strokeWidth={1.7} />
              )}
            </button>

            <button
              type="button"
              className="delete-collection-button"
              aria-label={`Delete ${collection.title}`}
              title="Delete collection"
              onClick={(event) =>
                handleDeleteCollection(event, collection)
              }
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 7h16M10 11v6m4-6v6M5.5 7l1 13h11l1-13M9 7V4h6v3" />
              </svg>
            </button>
          </>
        )}
      </article>
    );
  };

  return (
    <div className="app collections-page">
      <CreateCollectionModal
        isOpen={isCollectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        onCreate={handleCreateCollection}
        onPhotoCreated={() => loadPhotoCollections()}
      />

      <main
        className={`content collections-content${
          isMediaBarVisible ? " has-media-bar" : ""
        }`}
      >
        <MediaBar onVisibilityChange={setIsMediaBarVisible} />

        <header className="collections-heading">
          <div className="collections-heading-copy">
            <span className="collections-eyebrow">YOUR LIBRARY</span>
            <p>All your content, organized your way.</p>
          </div>
        </header>

        <ContinueWatching />

        {loading && (
          <div className="collections-message" role="status">
            <span className="collections-loader" aria-hidden="true" />
            <p>Loading your collections...</p>
          </div>
        )}

        {!loading && error && (
          <div className="collections-message collections-error" role="alert">
            <span className="message-symbol" aria-hidden="true">
              !
            </span>
            <h3>Couldn't load collections</h3>
            <p>{error}</p>
          </div>
        )}

        {!loading &&
          !error &&
          photosLoaded &&
          collections.length === 0 &&
          visiblePhotos.length === 0 &&
          !photosFailed && (
          <section className="collections-empty">
            <div className="empty-icon-tile">
              <CollectionIcon />
            </div>

            <h2>{isAdmin ? "Your library starts here" : "Nothing to watch yet"}</h2>

            <p>
              {isAdmin
                ? "Create your first collection to bring your movies or photos together in one place."
                : "Ask your CineBox administrator to give you a collection."}
            </p>

            {isAdmin && (
              <button
                type="button"
                className="app-level-button collections-empty-button"
                onClick={() => setCollectionModalOpen(true)}
              >
                <span aria-hidden="true">+</span>
                Create your first collection
              </button>
            )}
          </section>
        )}

        {!loading && !error && filmCollections.length > 0 && (
          <section
            className="collections-section"
            aria-label="Your collections"
          >
            <div className="collections-section-heading">
              <h2>
                {visiblePhotos.length > 0 ||
                photosFailed ||
                videoCollections.length > 0
                  ? "Movies"
                  : "All collections"}
              </h2>

              <span className="collections-count">
                {filmCollections.length}{" "}
                {filmCollections.length === 1 ? "collection" : "collections"}
              </span>
            </div>

            <div className="collections-grid">
              {filmCollections.map(renderCollectionCard)}
            </div>
          </section>
        )}

        {photosOnHome && photosLoaded && photosFailed && (
          <section
            className="collections-section collections-photos-section"
            aria-label="Your photo collections"
          >
            <div className="collections-section-heading">
              <h2>Photos</h2>
            </div>

            <div className="collections-photos-error" role="alert">
              <span>Couldn't load your photo collections.</span>
              <button
                type="button"
                className="collections-photos-retry"
                onClick={() => {
                  setPhotosLoaded(false);
                  loadPhotoCollections();
                }}
              >
                Try again
              </button>
            </div>
          </section>
        )}

        {visiblePhotos.length > 0 && (
          <section
            className="collections-section collections-photos-section"
            aria-label="Your photo collections"
          >
            <div className="collections-section-heading">
              <h2>Photos</h2>

              <span className="collections-count">
                {visiblePhotos.length}{" "}
                {visiblePhotos.length === 1 ? "collection" : "collections"}
              </span>
            </div>

            <div className="collections-grid">
              {visiblePhotos.map((collection) => (
                <PhotoCollectionCard
                  key={collection.id}
                  collection={collection}
                  onRename={
                    isAdmin
                      ? (target) => {
                          setPhotoName(target.name || "");
                          setPhotoDescription(target.description || "");
                          setPhotoRename(target);
                        }
                      : undefined
                  }
                  onDelete={isAdmin ? handleDeletePhotoCollection : undefined}
                />
              ))}
            </div>
          </section>
        )}

        {!loading && !error && videoCollections.length > 0 && (
          <section
            className="collections-section collections-photos-section"
            aria-label="Your video collections"
          >
            <div className="collections-section-heading">
              <h2>Videos</h2>

              <span className="collections-count">
                {videoCollections.length}{" "}
                {videoCollections.length === 1 ? "collection" : "collections"}
              </span>
            </div>

            <div className="collections-grid">
              {videoCollections.map(renderCollectionCard)}
            </div>
          </section>
        )}
      </main>

      {photoRename && (
        <PhotoDialog
          title="Edit collection"
          submitLabel="Save"
          busyLabel="Saving..."
          onSubmit={submitPhotoRename}
          onClose={() => setPhotoRename(null)}
        >
          <label className="photos-field">
            <span>Name</span>
            <input
              type="text"
              value={photoName}
              onChange={(event) => setPhotoName(event.target.value)}
              placeholder="Family"
              autoComplete="off"
              maxLength={80}
            />
          </label>

          <label className="photos-field">
            <span>Description (optional)</span>
            <textarea
              value={photoDescription}
              onChange={(event) => setPhotoDescription(event.target.value)}
              placeholder="Where and when these photos were taken"
              rows={3}
              maxLength={200}
            />
          </label>
        </PhotoDialog>
      )}
    </div>
  );
};

export default CollectionsPage;
