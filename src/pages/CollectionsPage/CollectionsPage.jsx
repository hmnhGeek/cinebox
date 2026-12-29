import { Children, useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, RefreshCw, ChevronRight } from "lucide-react";
import ScrollRail from "../../components/ScrollRail/ScrollRail";
import {
  getAllCollections,
  createCollection,
  deleteCollection,
} from "../../service/collectionApi";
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

/** One section's collections: a gliding row on the home page, a grid on the full page. */
const CollectionShelf = ({ all, label, children }) =>
  all ? (
    <div className="collections-grid">{children}</div>
  ) : (
    <ScrollRail label={label} className="collections-row" glide>
      {Children.map(children, (card) => (
        <li>{card}</li>
      ))}
    </ScrollRail>
  );

// The sections a "View all" page can show on its own.
const SECTION_TITLES = {
  movies: "Movie collections",
  photos: "Photo collections",
  videos: "Video collections",
};

/** A section's count, and on the home page the way to see all of it at once. */
const SectionSummary = ({ all, section, count }) => (
  <div className="collections-section-summary">
    <span className="collections-count">
      {count} {count === 1 ? "collection" : "collections"}
    </span>
    {!all && (
      <Link
        className="collections-section-all"
        to={`/collections?show=${section}`}
        aria-label={`View all ${SECTION_TITLES[section].toLowerCase()}`}
      >
        View all
        <ChevronRight size={14} aria-hidden="true" />
      </Link>
    )}
  </div>
);

// `all` is a "View all" page: the same cards and controls, all at once. `?show=` keeps
// it to one section.
const CollectionsPage = ({ all = false }) => {
  const { isAdmin } = useAuth();
  const { jobs, checkSyncInProgress, startSynchronization } = useSync();
  const [params] = useSearchParams();
  const asked = all ? params.get("show") : null;
  const only = Object.hasOwn(SECTION_TITLES, asked ?? "") ? asked : null;
  const showing = (section) => !only || only === section;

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

    if (!jobs[collection.id]) {
      startSynchronization(collection.id);
    }
  };

  const handleDeleteCollection = async (event, collection) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      const isSyncing =
        Boolean(jobs[collection.id]) ||
        (await checkSyncInProgress(collection.id));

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
    const job = jobs[collection.id];
    const isSyncing = Boolean(job);

    const percentage = job?.percentage ?? 0;

    const syncStageLabel =
      job?.stage === "TECHNICAL_INFO"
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
        {!all && <MediaBar onVisibilityChange={setIsMediaBarVisible} />}

        {all && (
          <Link className="collections-back" to="/">
            <ArrowLeft size={16} aria-hidden="true" />
            Home
          </Link>
        )}

        <header className="collections-heading">
          <div className="collections-heading-copy">
            <span className="collections-eyebrow">YOUR LIBRARY</span>
            {all ? (
              <h1>{only ? SECTION_TITLES[only] : "All collections"}</h1>
            ) : (
              <p>All your content, organized your way.</p>
            )}
          </div>

        </header>

        {!all && <ContinueWatching />}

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

        {!loading && !error && showing("movies") && filmCollections.length > 0 && (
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

              <SectionSummary all={all} section="movies" count={filmCollections.length} />
            </div>

            <CollectionShelf all={all} label="movie collections">
              {filmCollections.map(renderCollectionCard)}
            </CollectionShelf>
          </section>
        )}

        {showing("photos") && photosOnHome && photosLoaded && photosFailed && (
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

        {showing("photos") && visiblePhotos.length > 0 && (
          <section
            className="collections-section collections-photos-section"
            aria-label="Your photo collections"
          >
            <div className="collections-section-heading">
              <h2>Photos</h2>

              <SectionSummary all={all} section="photos" count={visiblePhotos.length} />
            </div>

            <CollectionShelf all={all} label="photo collections">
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
            </CollectionShelf>
          </section>
        )}

        {!loading && !error && showing("videos") && videoCollections.length > 0 && (
          <section
            className="collections-section collections-photos-section"
            aria-label="Your video collections"
          >
            <div className="collections-section-heading">
              <h2>Videos</h2>

              <SectionSummary all={all} section="videos" count={videoCollections.length} />
            </div>

            <CollectionShelf all={all} label="video collections">
              {videoCollections.map(renderCollectionCard)}
            </CollectionShelf>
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
