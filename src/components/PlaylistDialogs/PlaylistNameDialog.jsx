import { useState } from "react";
import { ListVideo } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import "./PlaylistDialogs.css";

/** Creates a playlist, or edits one (when editing is set). */
function PlaylistNameDialog({
  initialName = "",
  initialDescription = "",
  onSave,
  editing = false,
  onClose,
}) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);

  return (
    <CineDialog
      icon={ListVideo}
      title={editing ? "Edit playlist" : "New playlist"}
      submitLabel={editing ? "Save" : "Create"}
      submitDisabled={!name.trim()}
      onSubmit={() => onSave(name.trim(), description.trim())}
      onClose={onClose}
    >
      <label className="playlistdialog-field">
        <span>Name</span>
        <input
          type="text"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      <label className="playlistdialog-field">
        <span>Description (optional)</span>
        <textarea
          value={description}
          maxLength={300}
          rows={3}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
    </CineDialog>
  );
}

export default PlaylistNameDialog;
