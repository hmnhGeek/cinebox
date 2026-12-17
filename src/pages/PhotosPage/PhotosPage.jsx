import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderPlus, Images } from "lucide-react";
import PhotoCard from "../../components/PhotoCard/PhotoCard";
import CreateCollectionModal from "../../components/CreateCollectionModal/CreateCollectionModal";
import PhotoDialog from "../../components/PhotoDialog/PhotoDialog";
import cineToast from "../../components/CineToast/CineToast";
import {
  deletePhotoCollection,
  getPhotoCollections,
  renamePhotoCollection,
} from "../../service/photoApi";
import { createCollection } from "../../service/collectionApi";
import { pluralize } from "../../service/photoFormat";
import "./PhotosPage.css";

function PhotosPage() {
  const navigate = useNavigate();
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // null = closed, { id, name } = renaming
  const [dialog, setDialog] = useState(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const applyLoad = useCallback((request, signal) => {
    return request
      .then((data) => {
        setCollections(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError" || signal?.aborted) return;
        setError(err.message);
        setLoading(false);
      });
  }, []);

  // The page starts in its loading state, so the first fetch sets nothing up front.
  useEffect(() => {
    const controller = new AbortController();
    applyLoad(getPhotoCollections(controller.signal), controller.signal);
    return () => controller.abort();
  }, [applyLoad]);

  const reload = useCallback(() => {
    setLoading(true);
    setError("");
    applyLoad(getPhotoCollections());
  }, [applyLoad]);

  const openDialog = (target) => {
    setName(target.name || "");
    setDialog(target);
  };

  const submit = async () => {
    await renamePhotoCollection(dialog.id, name);
    cineToast.success("Collection renamed.");
    setDialog(null);
    reload();
  };

  const remove = async (collection) => {
    try {
      await deletePhotoCollection(collection.id);
      setCollections((current) =>
        current.filter((item) => item.id !== collection.id),
      );
      cineToast.success(
        `${collection.name} removed. Your photos were not touched.`,
      );
    } catch (err) {
      cineToast.error(err.message);
    }
  };

  const describe = (collection) =>
    [
      !collection.available && "Folder not found",
      collection.albumCount > 0 && pluralize(collection.albumCount, "album"),
      collection.photoCount > 0 && pluralize(collection.photoCount, "photo"),
    ]
      .filter(Boolean)
      .join(", ") || "No albums yet";

  return (
    <div className="photos-page">
      <main className="photos-content">
        <header className="photos-heading">
          <div>
            <span className="photos-eyebrow">YOUR PHOTOS</span>
            <h1>Collections</h1>
            {collections.length > 0 && (
              <p className="photos-subtitle">
                {pluralize(collections.length, "collection")}
              </p>
            )}
          </div>

          <button
            type="button"
            className="app-level-button"
            onClick={() => setCreating(true)}
          >
            <FolderPlus size={17} aria-hidden="true" />
            New collection
          </button>
        </header>

        {loading && (
          <div className="photos-message" role="status">
            <span className="photos-loader" aria-hidden="true" />
            Loading your photos
          </div>
        )}

        {!loading && error && (
          <div className="photos-message photos-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="photos-secondary-button"
              onClick={reload}
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && collections.length === 0 && (
          <section className="photos-empty">
            <div className="photos-empty-icon">
              <Images size={30} strokeWidth={1.3} aria-hidden="true" />
            </div>
            <h2>Create your first photo collection</h2>
            <p>
              Pick a folder anywhere on your computer. Every folder inside it
              becomes an album automatically, like your movie collections.
              CineBox only reads your photos, it never changes them.
            </p>
            <button
              type="button"
              className="app-level-button"
              onClick={() => setCreating(true)}
            >
              <FolderPlus size={17} aria-hidden="true" />
              New collection
            </button>
          </section>
        )}

        {!loading && !error && collections.length > 0 && (
          <div className="photos-grid">
            {collections.map((collection, index) => (
              <PhotoCard
                key={collection.id}
                index={index}
                title={collection.name}
                subtitle={describe(collection)}
                covers={collection.covers}
                onOpen={() => navigate(`/photos/${collection.id}`)}
                onRename={() => openDialog(collection)}
                onRemove={() => remove(collection)}
                removeLabel="Delete collection"
                confirmText="Delete this collection from CineBox? Your photos stay untouched."
              />
            ))}
          </div>
        )}
      </main>

      <CreateCollectionModal
        isOpen={creating}
        initialKind="photos"
        onClose={() => setCreating(false)}
        onCreate={async (request) => {
          await createCollection(request);
          cineToast.success("Movie collection created.");
        }}
      />

      {dialog && (
        <PhotoDialog
          title="Rename collection"
          submitLabel="Save"
          busyLabel="Saving..."
          onSubmit={submit}
          onClose={() => setDialog(null)}
        >
          <label className="photos-field">
            <span>Name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Family"
              autoComplete="off"
              maxLength={80}
            />
          </label>
        </PhotoDialog>
      )}
    </div>
  );
}

export default PhotosPage;
