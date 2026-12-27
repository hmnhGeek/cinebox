import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Film, Image, ListVideo, Play, Plus, Star, Trash2 } from "lucide-react";
import ActionMenu from "../../components/ActionMenu/ActionMenu";
import PlaylistCoverDialog from "../../components/PlaylistDialogs/PlaylistCoverDialog";
import CineDialog from "../../components/CineDialog/CineDialog";
import PlaylistNameDialog from "../../components/PlaylistDialogs/PlaylistNameDialog";
import ScrollRail from "../../components/ScrollRail/ScrollRail";
import cineToast from "../../components/CineToast/CineToast";
import {
  createPlaylist,
  deletePlaylist,
  getPlaylists,
  setPlaylistStar,
} from "../../service/playlistApi";
import "./PlaylistsPage.css";

const countLabel = (count) => `${count} ${count === 1 ? "title" : "titles"}`;

const hide = (event) => {
  event.currentTarget.style.visibility = "hidden";
};

/* A playlist's films cut as slanted strips; the cover leads. */
function PlaylistCard({ playlist, onStar, onCover, onDelete }) {
  return (
    <li className="playlists-item">
      <Link className="playlists-card" to={`/playlists/${playlist.id}`}>
        <span className="playlists-slices">
          {playlist.posterUrls.length === 0 && (
            <Film size={34} strokeWidth={1.2} aria-hidden="true" />
          )}
          {playlist.posterUrls.map((url) => (
            <span key={url} className="playlists-slice">
              <img src={url} alt="" loading="lazy" draggable="false" onError={hide} />
            </span>
          ))}
        </span>
        <span className="playlists-caption">
          <span className="playlists-name">{playlist.name}</span>
          <span className="playlists-count">
            <Play size={9} fill="currentColor" aria-hidden="true" />
            {countLabel(playlist.count)}
            {playlist.hasStory && " · story"}
          </span>
        </span>
      </Link>
      <span className="playlists-menu">
        <ActionMenu
          label={`Actions for ${playlist.name}`}
          items={[
            {
              key: "cover",
              label: "Choose pictures",
              icon: Image,
              disabled: playlist.count === 0,
              onSelect: () => onCover(playlist),
            },
            {
              key: "delete",
              label: "Delete playlist",
              icon: Trash2,
              onSelect: () => onDelete(playlist),
            },
          ]}
        />
      </span>
      <button
        type="button"
        className="playlists-star"
        aria-pressed={playlist.starred}
        aria-label={`Star ${playlist.name}`}
        title={playlist.starred ? "Remove star" : "Star"}
        onClick={() => onStar(playlist)}
      >
        <Star size={15} aria-hidden="true" />
      </button>
    </li>
  );
}

export default function PlaylistsPage() {
  const navigate = useNavigate();
  const [playlists, setPlaylists] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [naming, setNaming] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [covering, setCovering] = useState(null);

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

  async function star(playlist) {
    const starred = !playlist.starred;
    setPlaylists((current) =>
      current.map((entry) => (entry.id === playlist.id ? { ...entry, starred } : entry)),
    );
    try {
      await setPlaylistStar(playlist.id, starred);
    } catch (failure) {
      cineToast.error(failure.message, { title: "Could not change the star" });
    }
    // The server decides the order of the starred row.
    setAttempt((value) => value + 1);
  }

  const starred = playlists?.filter((playlist) => playlist.starred) ?? [];
  const others = playlists?.filter((playlist) => !playlist.starred) ?? [];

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

        {!error && starred.length > 0 && (
          <section className="playlists-section" aria-labelledby="playlists-starred-heading">
            <h2 id="playlists-starred-heading">Starred</h2>
            <ScrollRail label="Starred playlists" className="playlists-rail" glide>
              {starred.map((playlist) => (
                <PlaylistCard
                  key={playlist.id}
                  playlist={playlist}
                  onStar={star}
                  onCover={setCovering}
                  onDelete={setDeleting}
                />
              ))}
            </ScrollRail>
          </section>
        )}

        {!error && others.length > 0 && (
          <section className="playlists-section" aria-label="Playlists">
            {starred.length > 0 && <h2>All other playlists</h2>}
            <ul className="playlists-grid">
              {others.map((playlist) => (
                <PlaylistCard
                  key={playlist.id}
                  playlist={playlist}
                  onStar={star}
                  onCover={setCovering}
                  onDelete={setDeleting}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      {naming && (
        <PlaylistNameDialog onSave={create} onClose={() => setNaming(false)} />
      )}

      {covering && (
        <PlaylistCoverDialog
          playlist={covering}
          onSaved={() => setAttempt((value) => value + 1)}
          onClose={() => setCovering(null)}
        />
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
