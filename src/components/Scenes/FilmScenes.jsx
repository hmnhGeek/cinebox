import { useState } from "react";
import { Bookmark, Pencil, Play, Trash2 } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { formatTime } from "./sceneTime";
import "./FilmScenes.css";

const MAX_NOTE = 100;
// Longer lists are folded, so they do not push the rest of the page away.
const FIRST_SCENES = 12;

function Scene({ seconds, name, onPlay, children }) {
  return (
    <li className="scenes-item">
      <button
        type="button"
        className="scenes-play"
        onClick={() => onPlay(seconds)}
        aria-label={`Play from ${formatTime(seconds)}: ${name}`}
      >
        <span className="scenes-time">
          <Play size={11} aria-hidden="true" />
          {formatTime(seconds)}
        </span>
        <span className="scenes-name">{name}</span>
      </button>
      {children}
    </li>
  );
}

// The film page's list of bookmarks and chapters. Renders nothing when there are none.
export default function FilmScenes({ scenes, onPlay }) {
  const { chapters, bookmarks, rename, remove } = scenes;
  const [allChapters, setAllChapters] = useState(false);
  const [allBookmarks, setAllBookmarks] = useState(false);
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState("");
  const [deleting, setDeleting] = useState(null);

  if (!chapters.length && !bookmarks.length) return null;

  const shown = allChapters ? chapters : chapters.slice(0, FIRST_SCENES);
  const shownBookmarks = allBookmarks ? bookmarks : bookmarks.slice(0, FIRST_SCENES);

  return (
    <>
      {bookmarks.length > 0 && (
        <div className="detail-section scenes">
          <h2>Bookmarks</h2>
          <ul className="scenes-list scenes-list--bookmarks">
            {shownBookmarks.map((item) => {
              const name = item.note || "Bookmarked scene";
              const label = `${formatTime(item.positionSeconds)}, ${name}`;
              return (
                <Scene key={item.id} seconds={item.positionSeconds} name={name} onPlay={onPlay}>
                  <button
                    type="button"
                    className="scenes-action"
                    aria-label={`Edit note: ${label}`}
                    title="Edit note"
                    onClick={() => {
                      setNote(item.note || "");
                      setEditing(item);
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="scenes-action"
                    aria-label={`Delete bookmark: ${label}`}
                    title="Delete bookmark"
                    onClick={() => setDeleting(item)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </Scene>
              );
            })}
          </ul>
          {bookmarks.length > FIRST_SCENES && (
            <button
              type="button"
              className="scenes-more"
              onClick={() => setAllBookmarks((all) => !all)}
            >
              {allBookmarks ? "Show fewer" : `Show all ${bookmarks.length} bookmarks`}
            </button>
          )}
        </div>
      )}

      {chapters.length > 0 && (
        <div className="detail-section scenes">
          <h2>Chapters</h2>
          <ul className="scenes-list">
            {shown.map((chapter) => (
              <Scene
                key={chapter.startSeconds}
                seconds={chapter.startSeconds}
                name={chapter.title}
                onPlay={onPlay}
              />
            ))}
          </ul>
          {chapters.length > FIRST_SCENES && (
            <button
              type="button"
              className="scenes-more"
              onClick={() => setAllChapters((all) => !all)}
            >
              {allChapters ? "Show fewer" : `Show all ${chapters.length} chapters`}
            </button>
          )}
        </div>
      )}

      {editing && (
        <CineDialog
          icon={Bookmark}
          title="Bookmark note"
          note={`At ${formatTime(editing.positionSeconds)}`}
          submitLabel="Save"
          onSubmit={async () => {
            await rename(editing.id, note);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        >
          <div className="scenes-note-head">
            <label htmlFor="scenes-note">Note (optional)</label>
            <span aria-live="polite">{`${note.length} / ${MAX_NOTE} characters`}</span>
          </div>
          <input
            id="scenes-note"
            className="scenes-note"
            type="text"
            value={note}
            maxLength={MAX_NOTE}
            autoComplete="off"
            onChange={(event) => setNote(event.target.value)}
          />
        </CineDialog>
      )}

      {deleting && (
        <CineDialog
          icon={Trash2}
          title="Delete bookmark?"
          note={`At ${formatTime(deleting.positionSeconds)}`}
          submitLabel="Delete"
          busyLabel="Deleting..."
          onSubmit={async () => {
            await remove(deleting.id);
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        >
          <p className="scenes-confirm">The video itself is not changed.</p>
        </CineDialog>
      )}
    </>
  );
}
