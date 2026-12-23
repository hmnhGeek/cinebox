import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";
import { Tags } from "lucide-react";
import PhotoTagDialog from "../PhotoTagDialog/PhotoTagDialog";
import { getPhotoLabels } from "../../service/photoApi";
import cineToast from "../CineToast/CineToast";

/**
 * The banner actions for tagging: this album's own people and tags, and on a
 * collection the screen for tagging many albums at once.
 */
function PhotoAlbumTags({ collectionId, path, hasPhotos, atRoot, onChanged }) {
  const { isAdmin } = useAuth();
  const [editing, setEditing] = useState(null);

  const open = async () => {
    try {
      const data = await getPhotoLabels(collectionId);
      const album = data.albums.find((item) => item.path === path);

      if (!album) {
        cineToast.info("This album is still being read. Try again shortly.", {
          title: "Tags",
        });
        return;
      }
      setEditing({ data, album });
    } catch (err) {
      cineToast.error(err.message, { title: "Tags" });
    }
  };

  if (!isAdmin) return null;

  return (
    <>
      {hasPhotos && (
        <button type="button" className="photos-secondary-button" onClick={open}>
          <Tags size={16} aria-hidden="true" />
          People and tags
        </button>
      )}

      {atRoot && (
        <Link
          className="photos-secondary-button"
          to={`/photos/${encodeURIComponent(collectionId)}/tags`}
        >
          <Tags size={16} aria-hidden="true" />
          Tag albums
        </Link>
      )}

      {editing && (
        <PhotoTagDialog
          collectionId={collectionId}
          albums={[editing.album]}
          actors={editing.data.actors}
          tags={editing.data.tags}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            cineToast.success("Saved", { title: "Tags" });
            onChanged?.();
          }}
        />
      )}
    </>
  );
}

export default PhotoAlbumTags;
