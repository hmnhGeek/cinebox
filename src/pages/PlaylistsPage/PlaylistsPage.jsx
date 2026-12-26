import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Film, ListVideo, Plus, Trash2 } from "lucide-react";
import CineDialog from "../../components/CineDialog/CineDialog";
import PlaylistNameDialog from "../../components/PlaylistDialogs/PlaylistNameDialog";
import {
  createPlaylist,
  deletePlaylist,
  getPlaylists,
} from "../../service/playlistApi";
import "./PlaylistsPage.css";

const countLabel = (count) => `${count} ${count === 1 ? "title" : "titles"}`;

/* The first posters of a playlist, fanned like a hand of cards. */
function Cover({ posterUrls }) {
  return (
    <span className="playlists-cover">
      {posterUrls.length === 0 ? (
        <span className="playlists-empty-cover" aria-hidden="true">
          <Film size={30} strokeWidth={1.3} />
        </span>
      ) : (
        posterUrls
          .slice(0, 3)
          .map((url) => (
            <img
              key={url}
              src={url}
              alt=""
              loading="lazy"
              draggable="false"
              onError={(event) => {
                event.currentTarget.style.visibility = "hidden";
              }}
            />
          ))
      )}
    </span>
  );
}

export default function PlaylistsPage() {
  const navigate = useNavigate();
  const [playlists, setPlaylists] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [naming, setNaming] = useState(false);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    getPlaylists({ signal: controller.signal })
      .then((data) => {
        setPlaylists(data);
        setError("");
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      });

    return () => controller.abort();
  }, [attempt]);

  async function create(name, description) {
    const playlist = await createPlaylist(name, description);
    navigate(`/playlists/${playlist.id}`);
  }

  async function destroy() {
    await deletePlaylist(deleting.id);
    setPlaylists((current) =>
      current.filter((playlist) => playlist.id !== deleting.id),
    );
    setDeleting(null);
  }

  return (
    <main className="app playlists-page">
      <div className="playlists-content">
        <header className="playlists-heading">
          <div>
            <h1>Playlists</h1>
            <p>Your own line-ups of films and videos.</p>
          </div>
          <button
            type="button"
            className="playlists-button"
            onClick={() => setNaming(true)}
          >
            <Plus size={16} aria-hidden="true" />
            New playlist
          </button>
        </header>

        {error && (
          <div className="playlists-state" role="alert">
            <h2>Playlists could not be loaded</h2>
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

        {!error && !playlists && (
          <ul className="playlists-grid" aria-busy="true" aria-label="Loading">
            {Array.from({ length: 4 }, (_, index) => (
              <li key={index} className="playlists-skeleton" />
            ))}
          </ul>
        )}

        {!error && playlists?.length === 0 && (
          <div className="playlists-state">
            <ListVideo size={30} strokeWidth={1.3} aria-hidden="true" />
            <h2>No playlists yet</h2>
            <p>
              Create one here, or choose Add to playlist from the menu on a
              film’s page.
            </p>
          </div>
        )}

        {!error && playlists?.length > 0 && (
          <ul className="playlists-grid">
            {playlists.map((playlist) => (
              <li key={playlist.id}>
                <Link className="playlists-card" to={`/playlists/${playlist.id}`}>
                  <Cover posterUrls={playlist.posterUrls} />
                  <span className="playlists-name">{playlist.name}</span>
                  <span className="playlists-count">
                    {countLabel(playlist.count)}
                  </span>
                </Link>
                <button
                  type="button"
                  className="playlists-delete"
                  aria-label={`Delete playlist: ${playlist.name}`}
                  title="Delete playlist"
                  onClick={() => setDeleting(playlist)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {naming && (
        <PlaylistNameDialog onSave={create} onClose={() => setNaming(false)} />
      )}

      {deleting && (
        <CineDialog
          icon={Trash2}
          title="Delete playlist?"
          note={deleting.name}
          submitLabel="Delete"
          busyLabel="Deleting..."
          onSubmit={destroy}
          onClose={() => setDeleting(null)}
        >
          <p className="playlists-confirm">
            Every film and video in it stays in your library.
          </p>
        </CineDialog>
      )}
    </main>
  );
}
