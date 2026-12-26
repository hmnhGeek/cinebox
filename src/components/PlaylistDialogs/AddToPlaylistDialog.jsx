import { useEffect, useState } from "react";
import { ListVideo, Plus } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import {
  addToPlaylist,
  createPlaylist,
  getPlaylists,
  getPlaylistsHolding,
  removeFromPlaylist,
} from "../../service/playlistApi";
import "./PlaylistDialogs.css";

/** Ticks the playlists a film or video is in. Each tick is saved as it is made. */
function AddToPlaylistDialog({ mediaItemId, title, onClose }) {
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
      getPlaylistsHolding(mediaItemId, { signal }),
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

  // A new playlist is made to put this in it.
  async function create() {
    if (!name.trim() || creating) return;
    setCreating(true);
    setError("");

    try {
      const playlist = await createPlaylist(name);
      await addToPlaylist(playlist.id, mediaItemId);
      setPlaylists((current) => [playlist, ...(current ?? [])]);
      flag(setHolding, playlist.id, true);
      setName("");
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
      onSubmit={onClose}
      onClose={onClose}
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
              <label>
                <input
                  type="checkbox"
                  checked={holding.has(playlist.id)}
                  disabled={busy.has(playlist.id)}
                  onChange={(event) => toggle(playlist.id, event.target.checked)}
                />
                <span>{playlist.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </CineDialog>
  );
}

export default AddToPlaylistDialog;
