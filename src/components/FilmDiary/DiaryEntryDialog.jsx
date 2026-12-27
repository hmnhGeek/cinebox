import { useState } from "react";
import { NotebookPen } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import DatePicker from "../DatePicker/DatePicker";
import { today } from "../../service/diaryDates";
import "./FilmDiary.css";

// As the server allows.
const MAX_NOTE = 500;

/** The day and note of one viewing. `entry` is null for a new one. */
function DiaryEntryDialog({ title, entry, onSave, onClose }) {
  const [watchedOn, setWatchedOn] = useState(entry?.watchedOn ?? today());
  const [note, setNote] = useState(entry?.note ?? "");

  return (
    <CineDialog
      icon={NotebookPen}
      title={entry ? "Edit diary entry" : "Add to diary"}
      note={title}
      submitLabel={entry ? "Save" : "Add"}
      onSubmit={async () => {
        await onSave({ watchedOn, note });
        onClose();
      }}
      onClose={onClose}
    >
      <div className="filmdiary-field">
        <label htmlFor="filmdiary-day">Watched on</label>
        <DatePicker
          id="filmdiary-day"
          label="Watched on"
          value={watchedOn}
          max={today()}
          onChange={setWatchedOn}
        />
      </div>
      <div className="filmdiary-field">
        <div className="filmdiary-note-head">
          <label htmlFor="filmdiary-note">Note (optional)</label>
          <span id="filmdiary-note-count" className={note.length >= MAX_NOTE ? "is-full" : ""}>
            {note.length} / {MAX_NOTE} characters
          </span>
        </div>
        <textarea
          id="filmdiary-note"
          value={note}
          maxLength={MAX_NOTE}
          aria-describedby="filmdiary-note-count"
          rows={4}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
    </CineDialog>
  );
}

export default DiaryEntryDialog;
