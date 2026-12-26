import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ListVideo, Pencil } from "lucide-react";
import PosterGrid from "../../components/PosterRail/PosterGrid";
import PlaylistNameDialog from "../../components/PlaylistDialogs/PlaylistNameDialog";
import cineToast from "../../components/CineToast/CineToast";
import {
  deletePlaylist,
  getPlaylist,
  removeFromPlaylist,
  renamePlaylist,
} from "../../service/playlistApi";
import "./PlaylistsPage.css";

function Playlist({ playlistId }) {
  const navigate = useNavigate();
  const [playlist, setPlaylist] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getPlaylist(playlistId, { signal: controller.signal })
      .then((data) => {
        setPlaylist(data);
        setError("");
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      });

    return () => controller.abort();
  }, [playlistId, attempt]);

  async function save(name) {
    await renamePlaylist(playlistId, name);
    setPlaylist((current) => ({ ...current, name }));
    setEditing(false);
  }

  async function destroy() {
    await deletePlaylist(playlistId);
    navigate("/playlists", { replace: true });
  }

  async function remove(mediaItemId) {
    const before = playlist.items;
    const item = before.find((entry) => entry.mediaItemId === mediaItemId);
    setPlaylist((current) => ({
      ...current,
      items: current.items.filter((entry) => entry.mediaItemId !== mediaItemId),
    }));

    try {
      await removeFromPlaylist(playlistId, mediaItemId);
      cineToast.info(`${item.title} left this playlist.`, {
        title: "Removed",
      });
    } catch (failure) {
      setPlaylist((current) => ({ ...current, items: before }));
      cineToast.error(failure.message, { title: "Playlist" });
    }
  }

  const items = playlist?.items.map((item) => ({
    id: item.mediaItemId,
    title: item.title,
    meta: item.year,
    imageUrl: item.posterUrl,
    to: `/videos/${item.collectionId}/${item.mediaItemId}`,
  }));

  return (
    <main className="app playlists-page">
      <div className="playlists-content">
        <Link className="playlists-back" to="/playlists">
          <ArrowLeft size={16} aria-hidden="true" />
          All playlists
        </Link>

        {error && (
          <div className="playlists-state" role="alert">
            <h2>This playlist could not be loaded</h2>
            <p>{error}</p>
            <button
              type="button"
              className="playlists-button"
              onClick={() => {
                setError("");
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </button>
          </div>
        )}

        {!error && !playlist && (
          <p className="playlists-state" role="status">
            Loading playlist...
          </p>
        )}

        {playlist && (
          <>
            <header className="playlists-heading">
              <div>
                <h1>{playlist.name}</h1>
                <p>
                  {playlist.items.length}{" "}
                  {playlist.items.length === 1 ? "title" : "titles"}
                </p>
              </div>
              <button
                type="button"
                className="playlists-button"
                onClick={() => setEditing(true)}
              >
                <Pencil size={15} aria-hidden="true" />
                Edit
              </button>
            </header>

            {items.length === 0 ? (
              <div className="playlists-state">
                <ListVideo size={30} strokeWidth={1.3} aria-hidden="true" />
                <h2>Nothing here yet</h2>
                <p>
                  Open a film or video and choose Add to playlist from its menu.
                </p>
              </div>
            ) : (
              <PosterGrid
                label={playlist.name}
                items={items}
                removeLabel="Remove from playlist"
                onRemove={remove}
              />
            )}
          </>
        )}
      </div>

      {editing && (
        <PlaylistNameDialog
          initialName={playlist.name}
          onSave={save}
          onDelete={destroy}
          onClose={() => setEditing(false)}
        />
      )}
    </main>
  );
}

export default function PlaylistPage() {
  const { playlistId } = useParams();
  // Remounted per playlist, so one never shows another's titles.
  return <Playlist key={playlistId} playlistId={playlistId} />;
}
