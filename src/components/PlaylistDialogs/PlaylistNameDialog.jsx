import { useState } from "react";
import { ListVideo } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import "./PlaylistDialogs.css";

/** Names a new playlist, or renames or deletes one (when onDelete is given). */
function PlaylistNameDialog({ initialName = "", onSave, onDelete, onClose }) {
  const [name, setName] = useState(initialName);
  const [confirming, setConfirming] = useState(false);
  const editing = Boolean(onDelete);

  return (
    <CineDialog
      icon={ListVideo}
      title={editing ? "Edit playlist" : "New playlist"}
      note={editing ? "Deleting a playlist keeps every film and video." : undefined}
      submitLabel={editing ? "Save" : "Create"}
      submitDisabled={!name.trim()}
      extra={
        editing
          ? {
              label: confirming ? "Press again to delete" : "Delete playlist",
              tone: confirming ? "danger-confirm" : "danger",
              onClick: async () => {
                if (!confirming) {
                  setConfirming(true);
                  return;
                }
                await onDelete();
              },
            }
          : undefined
      }
      onSubmit={() => onSave(name.trim())}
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
    </CineDialog>
  );
}

export default PlaylistNameDialog;
