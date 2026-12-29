import { useState } from "react";
import { Bookmark, Pencil, Play, Trash2 } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import ScrollRail from "../ScrollRail/ScrollRail";
import MomentFrame from "./MomentFrame";
import { formatTime } from "./sceneTime";
import "./FilmScenes.css";
import "./FilmMoments.css";

const MAX_NOTE = 100;
// Above this a sideways row gets long, so all of them can be laid out instead.
const ROW_LIMIT = 6;

// The person's bookmarks in a film, each shown by its moment. Nothing when there are none.
export default function FilmMoments({ scenes, onPlay }) {
  const { bookmarks, rename, remove } = scenes;
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState("");
  const [deleting, setDeleting] = useState(null);

  if (!bookmarks.length) return null;

  const cards = bookmarks.map((item) => {
    const name = item.note || "Bookmarked scene";
    const time = formatTime(item.positionSeconds);
    return (
      <li key={item.id} className="moments-card">
        <button
          type="button"
          className="moments-play"
          onClick={() => onPlay(item.positionSeconds)}
          aria-label={`Play from ${time}: ${name}`}
        >
          <span className="moments-picture">
            <MomentFrame id={item.id} />
            <span className="moments-glyph" aria-hidden="true">
              <Play size={18} />
            </span>
            <span className="moments-time">{time}</span>
          </span>
          <span className={`moments-name${item.note ? "" : " is-plain"}`}>{name}</span>
        </button>
        <span className="moments-actions">
          <button
            type="button"
            className="moments-action"
            aria-label={`Edit note: ${time}, ${name}`}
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
            className="moments-action"
            aria-label={`Delete bookmark: ${time}, ${name}`}
            title="Delete bookmark"
            onClick={() => setDeleting(item)}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </span>
      </li>
    );
  });

  return (
    <div className="detail-section moments">
      <div className="moments-head">
        <h2>
          Your moments <span>{bookmarks.length}</span>
        </h2>
        {bookmarks.length > ROW_LIMIT && (
          <button type="button" className="moments-all" onClick={() => setAll((value) => !value)}>
            {all ? "Show as a row" : "See all"}
          </button>
        )}
      </div>

      {all ? (
        <ul className="moments-grid">{cards}</ul>
      ) : (
        <ScrollRail label="Your moments" className="moments-rail">
          {cards}
        </ScrollRail>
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
    </div>
  );
}
