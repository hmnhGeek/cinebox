import { useEffect, useState } from "react";
import { Check, ListVideo } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { addToPlaylist } from "../../service/playlistApi";
import { getSearchResults } from "../../service/searchApis";
import "./PlaylistDialogs.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const thumbnailOf = (id) =>
  `${API_BASE_URL}/api/v1/collections/thumbnail?mediaItemId=${encodeURIComponent(id)}`;

/** Searches the library from inside a playlist and adds what is picked. */
function AddTitlesDialog({ playlistId, playlistName, holdingIds, onClose }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState({ query: "", videos: [] });
  const [holding, setHolding] = useState(() => new Set(holdingIds));
  const [busy, setBusy] = useState(null);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const wanted = query.trim();
  const searching = wanted.length >= 2 && found.query !== wanted;

  useEffect(() => {
    if (wanted.length < 2) return undefined;
    let cancelled = false;

    // Wait for a pause in typing.
    const timer = window.setTimeout(() => {
      getSearchResults(wanted, 0, 24)
        .then((page) => {
          if (cancelled) return;
          setFound({ query: wanted, videos: page.content ?? [] });
          setError("");
        })
        .catch(() => {
          if (cancelled) return;
          setFound({ query: wanted, videos: [] });
          setError("The search did not work. Try again.");
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [wanted]);

  async function add(id) {
    setBusy(id);
    setError("");

    try {
      await addToPlaylist(playlistId, id);
      setHolding((current) => new Set(current).add(id));
      setAdded(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <CineDialog
      icon={ListVideo}
      title="Add titles"
      note={playlistName}
      submitLabel="Done"
      cancellable={false}
      onSubmit={() => onClose(added)}
      onClose={() => onClose(added)}
    >
      <input
        type="search"
        className="playlistdialog-search"
        value={query}
        placeholder="Search your films and videos"
        aria-label="Search your films and videos"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          // Enter searches as you type; it must not close the dialog.
          if (event.key === "Enter") event.preventDefault();
        }}
      />

      {error && (
        <p className="playlistdialog-error" role="alert">
          {error}
        </p>
      )}

      {wanted.length < 2 ? (
        <p className="playlistdialog-note">
          Type at least two letters of a title, actor or tag.
        </p>
      ) : searching ? (
        <p className="playlistdialog-note" role="status">
          Searching...
        </p>
      ) : found.videos.length === 0 && !error ? (
        <p className="playlistdialog-note">Nothing matches that.</p>
      ) : (
        <ul className="playlistdialog-list">
          {found.videos.map((video) => (
            <li key={video.id} className="playlistdialog-row">
              <img src={thumbnailOf(video.id)} alt="" loading="lazy" />
              <span className="playlistdialog-title">
                {video.title}
                {video.year && <small>{video.year}</small>}
              </span>
              <button
                type="button"
                className={holding.has(video.id) ? "is-added" : ""}
                disabled={holding.has(video.id) || busy === video.id}
                aria-label={`${holding.has(video.id) ? "Added" : "Add"}: ${video.title}`}
                onClick={() => add(video.id)}
              >
                {holding.has(video.id) ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    Added
                  </>
                ) : (
                  "Add"
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </CineDialog>
  );
}

export default AddTitlesDialog;
