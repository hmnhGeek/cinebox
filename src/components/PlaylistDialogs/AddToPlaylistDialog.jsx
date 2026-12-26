import { useEffect, useState } from "react";
import { Check, ListVideo, Plus } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import {
  addToPlaylist,
  createPlaylist,
  getPlaylists,
  getPlaylistsHolding,
  removeFromPlaylist,
} from "../../service/playlistApi";
import "./PlaylistDialogs.css";

/** Each playlist has an Add button, for one title or several. A change is saved as it is made. */
function AddToPlaylistDialog({ mediaItemIds, title, onClose }) {
  const several = mediaItemIds.length > 1;
  const mediaItemId = several ? null : mediaItemIds[0];
  const [added, setAdded] = useState(false);
  const [playlists, setPlaylists] = useState(null);
  const [holding, setHolding] = useState(() => new Set());
  const [busy, setBusy] = useState(() => new Set());
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    Promise.all([
      getPlaylists({ signal }),
      // With several there is nothing to tick; adding what is there changes nothing.
      mediaItemId ? getPlaylistsHolding(mediaItemId, { signal }) : [],
    ])
      .then(([all, ids]) => {
        setPlaylists(all);
        setHolding(new Set(ids));
      })
      .catch((failure) => {
        if (!signal.aborted) setError(failure.message);
      });

    return () => controller.abort();
  }, [mediaItemId]);

  const flag = (setter, id, on) =>
    setter((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  async function toggle(playlistId, on) {
    setError("");
    flag(setHolding, playlistId, on);
    flag(setBusy, playlistId, true);

    try {
      await (on ? addToPlaylist : removeFromPlaylist)(playlistId, mediaItemId);
    } catch (failure) {
      flag(setHolding, playlistId, !on);
      setError(failure.message);
    } finally {
      flag(setBusy, playlistId, false);
    }
  }

  async function addAll(playlistId) {
    for (const id of mediaItemIds) {
      await addToPlaylist(playlistId, id);
      setAdded(true);
    }
  }

  async function addSeveral(playlistId) {
    setError("");
    flag(setBusy, playlistId, true);

    try {
      await addAll(playlistId);
      flag(setHolding, playlistId, true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      flag(setBusy, playlistId, false);
    }
  }

  // A new playlist is made to put these in it.
  async function create() {
    if (!name.trim() || creating) return;
    setCreating(true);
    setError("");

    try {
      const playlist = await createPlaylist(name);
      setPlaylists((current) => [playlist, ...(current ?? [])]);
      setName("");
      await addAll(playlist.id);
      flag(setHolding, playlist.id, true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <CineDialog
      icon={ListVideo}
      title="Add to playlist"
      note={title}
      submitLabel="Done"
      cancellable={false}
      onSubmit={() => onClose(added)}
      onClose={() => onClose(added)}
    >
      <div className="playlistdialog-new">
        <input
          type="text"
          value={name}
          maxLength={80}
          placeholder="New playlist name"
          aria-label="New playlist name"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              create();
            }
          }}
        />
        <button type="button" onClick={create} disabled={!name.trim() || creating}>
          <Plus size={16} aria-hidden="true" />
          {creating ? "Creating..." : "Create"}
        </button>
      </div>

      {error && (
        <p className="playlistdialog-error" role="alert">
          {error}
        </p>
      )}

      {!playlists && !error && (
        <p className="playlistdialog-note" role="status">
          Loading your playlists...
        </p>
      )}

      {playlists?.length === 0 && (
        <p className="playlistdialog-note">
          You have no playlists yet. Name one above to start.
        </p>
      )}

      {playlists?.length > 0 && (
        <ul className="playlistdialog-list">
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <div className="playlistdialog-row">
                <span>{playlist.name}</span>
                {/* With one title, pressing Added takes it out again. */}
                <button
                  type="button"
                  className={holding.has(playlist.id) ? "is-added" : ""}
                  disabled={
                    busy.has(playlist.id) ||
                    (several && holding.has(playlist.id))
                  }
                  title={
                    !several && holding.has(playlist.id)
                      ? "Remove from this playlist"
                      : undefined
                  }
                  aria-label={`${holding.has(playlist.id) ? "Added to" : "Add to"} ${playlist.name}`}
                  onClick={() =>
                    several
                      ? addSeveral(playlist.id)
                      : toggle(playlist.id, !holding.has(playlist.id))
                  }
                >
                  {holding.has(playlist.id) ? (
                    <>
                      <Check size={14} aria-hidden="true" />
                      Added
                    </>
                  ) : busy.has(playlist.id) ? (
                    "Adding..."
                  ) : (
                    "Add"
                  )}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </CineDialog>
  );
}

export default AddToPlaylistDialog;
