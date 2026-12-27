import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Feather, ListVideo, Pencil, Plus, Star } from "lucide-react";
import ActionMenu from "../../components/ActionMenu/ActionMenu";
import AddTitlesDialog from "../../components/PlaylistDialogs/AddTitlesDialog";
import PosterGrid from "../../components/PosterRail/PosterGrid";
import PlaylistNameDialog from "../../components/PlaylistDialogs/PlaylistNameDialog";
import StoryDialog from "../../components/PlaylistStory/StoryDialog";
import StoryReader from "../../components/PlaylistStory/StoryReader";
import SortDropdown from "../../components/SortDropdown/SortDropdown";
import cineToast from "../../components/CineToast/CineToast";
import {
  getPlaylist,
  removeFromPlaylist,
  saveStory,
  setPlaylistStar,
  updatePlaylist,
} from "../../service/playlistApi";
import "./PlaylistsPage.css";

// Sorting changes only what is shown; the playlist keeps the order titles were added in.
const SORT_OPTIONS = [
  { key: "added-asc", group: "Order added", label: "First added" },
  { key: "added-desc", group: "Order added", label: "Last added" },
  { key: "title-asc", group: "Title", label: "A to Z" },
  { key: "title-desc", group: "Title", label: "Z to A" },
  { key: "year-desc", group: "Release year", label: "Newest first" },
  { key: "year-asc", group: "Release year", label: "Oldest first" },
];
const SORT_STORAGE_KEY = "cinebox.playlistSort";

/** Items arrive in the order they were added. A title without a year goes last. */
function sorted(items, key) {
  const [by, direction] = key.split("-");
  const sign = direction === "asc" ? 1 : -1;

  if (by === "added") return sign === 1 ? items : [...items].reverse();

  return [...items].sort((first, second) => {
    if (by === "year") {
      if (!first.meta || !second.meta) {
        return Number(!first.meta) - Number(!second.meta);
      }
      if (first.meta !== second.meta) return sign * (first.meta - second.meta);
    }

    const titles = first.title.localeCompare(second.title, undefined, {
      numeric: true,
      sensitivity: "base",
    });
    // Titles of one year stay A to Z.
    return by === "title" ? sign * titles : titles;
  });
}

function Playlist({ playlistId }) {
  const [playlist, setPlaylist] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [reading, setReading] = useState(false);
  const [writing, setWriting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The film page sends back the tab it was opened from.
  const { state } = useLocation();
  const [chosenTab, setChosenTab] = useState(
    state?.tab === "videos" ? "videos" : "films",
  );
  const [chosenSort, setChosenSort] = useState(
    () => window.localStorage.getItem(SORT_STORAGE_KEY) || "added-asc",
  );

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

  function chooseSort(key) {
    setChosenSort(key);
    window.localStorage.setItem(SORT_STORAGE_KEY, key);
  }

  async function save(name, description) {
    await updatePlaylist(playlistId, name, description);
    setPlaylist((current) => ({ ...current, name, description }));
    setEditing(false);
  }

  async function toggleStar() {
    const starred = !playlist.starred;
    try {
      await setPlaylistStar(playlistId, starred);
      setPlaylist((current) => ({ ...current, starred }));
      cineToast.success(starred ? "Starred." : "Star removed.");
    } catch (failure) {
      cineToast.error(failure.message, { title: "Could not change the star" });
    }
  }

  async function tell({ title, tagline, story, mood }) {
    await saveStory(playlistId, { title, tagline, story, mood });
    setPlaylist((current) => ({
      ...current,
      storyTitle: (story && title) || null,
      storyTagline: (story && tagline) || null,
      story: story || null,
      storyMood: mood,
    }));
    setWriting(false);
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
    state: {
      from: {
        type: "playlist",
        playlistId,
        tab: item.video ? "videos" : "films",
      },
    },
  }));
  const films = items?.filter((item) => !item.video) ?? [];
  const videos = items?.filter((item) => item.video) ?? [];
  // Tabs only when there is something to switch between.
  const tabbed = films.length > 0 && videos.length > 0;
  const tab = tabbed ? chosenTab : videos.length > 0 ? "videos" : "films";
  const current = tab === "videos" ? videos : films;
  // Videos carry no release year.
  const sortOptions = current.some((item) => item.meta)
    ? SORT_OPTIONS
    : SORT_OPTIONS.filter((option) => option.group !== "Release year");
  const sortKey = sortOptions.some((option) => option.key === chosenSort)
    ? chosenSort
    : "added-asc";
  const sortable = current.length > 1;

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
              <div className="playlists-hero-side">
                <p className="playlists-hero-story">
                  {playlist.story
                    ? "Experience a rich story behind this collection."
                    : "Turn your playlist into a memorable premium story."}
                </p>
                <div className="playlists-hero-actions">
                  <button
                    type="button"
                    className="playlists-story-button"
                    onClick={() => (playlist.story ? setReading(true) : setWriting(true))}
                  >
                    {playlist.story ? (
                      <BookOpen size={18} strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <Feather size={18} strokeWidth={1.6} aria-hidden="true" />
                    )}
                    {playlist.story ? "Read the story" : "Write a story"}
                  </button>
                  <ActionMenu
                    label="Playlist actions"
                    items={[
                      // With no story yet, writing one is the highlighted button instead.
                      ...(playlist.story
                        ? [
                            {
                              key: "story",
                              label: "Edit story",
                              icon: Feather,
                              onSelect: () => setWriting(true),
                            },
                          ]
                        : []),
                      {
                        key: "star",
                        label: playlist.starred ? "Remove star" : "Star playlist",
                        icon: Star,
                        active: playlist.starred,
                        onSelect: toggleStar,
                      },
                      {
                        key: "add",
                        label: "Add titles",
                        icon: Plus,
                        onSelect: () => setAdding(true),
                      },
                      {
                        key: "edit",
                        label: "Edit playlist",
                        icon: Pencil,
                        onSelect: () => setEditing(true),
                      },
                    ]}
                  />
                </div>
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
                {(tabbed || sortable) && (
                  <div className="playlists-toolbar">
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
                    {sortable && (
                      <div className="playlists-sort">
                        <span id="playlist-sort-label">Sort by</span>
                        <SortDropdown
                          options={sortOptions}
                          value={sortKey}
                          onChange={chooseSort}
                          labelId="playlist-sort-label"
                        />
                      </div>
                    )}
                  </div>
                )}
                <PosterGrid
                  label={playlist.name}
                  items={sorted(current, sortKey)}
                  landscape={tab === "videos"}
                  removeLabel="Remove from playlist"
                  onRemove={remove}
                />
              </>
            )}
          </>
        )}
      </div>

      {reading && (
        <StoryReader playlist={playlist} onClose={() => setReading(false)} />
      )}

      {writing && (
        <StoryDialog
          playlistName={playlist.name}
          initialTitle={playlist.storyTitle ?? ""}
          initialTagline={playlist.storyTagline ?? ""}
          initialStory={playlist.story ?? ""}
          initialMood={playlist.storyMood}
          onSave={tell}
          onClose={() => setWriting(false)}
        />
      )}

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
