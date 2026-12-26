import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ListVideo, Pencil, Plus } from "lucide-react";
import AddTitlesDialog from "../../components/PlaylistDialogs/AddTitlesDialog";
import PosterGrid from "../../components/PosterRail/PosterGrid";
import PlaylistNameDialog from "../../components/PlaylistDialogs/PlaylistNameDialog";
import cineToast from "../../components/CineToast/CineToast";
import {
  getPlaylist,
  removeFromPlaylist,
  updatePlaylist,
} from "../../service/playlistApi";
import "./PlaylistsPage.css";

function Playlist({ playlistId }) {
  const [playlist, setPlaylist] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [chosenTab, setChosenTab] = useState("films");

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

  async function save(name, description) {
    await updatePlaylist(playlistId, name, description);
    setPlaylist((current) => ({ ...current, name, description }));
    setEditing(false);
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
    video: item.video,
    to: `/videos/${item.collectionId}/${item.mediaItemId}`,
  }));
  const films = items?.filter((item) => !item.video) ?? [];
  const videos = items?.filter((item) => item.video) ?? [];
  // Tabs only when there is something to switch between.
  const tabbed = films.length > 0 && videos.length > 0;
  const tab = tabbed ? chosenTab : videos.length > 0 ? "videos" : "films";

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
            <header className="playlists-hero">
              {playlist.items[0] && (
                <span
                  className="playlists-hero-art"
                  style={{
                    backgroundImage: `url("${playlist.items[0].posterUrl}")`,
                  }}
                  aria-hidden="true"
                />
              )}
              <div className="playlists-hero-copy">
                <span className="playlists-hero-eyebrow">Playlist</span>
                <h1>{playlist.name}</h1>
                {playlist.description && <p>{playlist.description}</p>}
                <span className="playlists-hero-count">
                  {playlist.items.length}{" "}
                  {playlist.items.length === 1 ? "title" : "titles"}
                </span>
              </div>
              <div className="playlists-hero-actions">
                <button
                  type="button"
                  className="playlists-button"
                  onClick={() => setAdding(true)}
                >
                  <Plus size={15} aria-hidden="true" />
                  Add titles
                </button>
                <button
                  type="button"
                  className="playlists-button"
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={15} aria-hidden="true" />
                  Edit
                </button>
              </div>
            </header>

            {items.length === 0 ? (
              <div className="playlists-state">
                <ListVideo size={30} strokeWidth={1.3} aria-hidden="true" />
                <h2>Nothing here yet</h2>
                <p>Press Add titles to search your films and videos.</p>
              </div>
            ) : (
              <>
                {tabbed && (
                  <div
                    className="playlists-tabs"
                    role="tablist"
                    aria-label="Kinds of title"
                  >
                    {[
                      ["films", "Films", films.length],
                      ["videos", "Videos", videos.length],
                    ].map(([key, label, count]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={tab === key}
                        className={`playlists-tab${tab === key ? " is-active" : ""}`}
                        onClick={() => setChosenTab(key)}
                      >
                        {label}
                        <span>{count}</span>
                      </button>
                    ))}
                  </div>
                )}
                <PosterGrid
                  label={playlist.name}
                  items={tab === "videos" ? videos : films}
                  landscape={tab === "videos"}
                  removeLabel="Remove from playlist"
                  onRemove={remove}
                />
              </>
            )}
          </>
        )}
      </div>

      {adding && (
        <AddTitlesDialog
          playlistId={playlistId}
          playlistName={playlist.name}
          holdingIds={playlist.items.map((item) => item.mediaItemId)}
          onClose={(added) => {
            setAdding(false);
            if (added) setAttempt((value) => value + 1);
          }}
        />
      )}

      {editing && (
        <PlaylistNameDialog
          initialName={playlist.name}
          initialDescription={playlist.description ?? ""}
          onSave={save}
          editing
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
