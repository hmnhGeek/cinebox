import { useState } from "react";
import { DatabaseBackup } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import cineToast from "../CineToast/CineToast";
import { downloadBackup } from "../../service/backupApi";
import "./Backup.css";

const SHORTEST = 8;

/** Asks for the password twice (unless told not to use one), then downloads the backup. */
function BackupDialog({ onClose, onDone }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [unprotected, setUnprotected] = useState(false);

  const save = async () => {
    if (!unprotected && password.length < SHORTEST) {
      throw new Error(`Use at least ${SHORTEST} characters.`);
    }
    if (!unprotected && password !== again) {
      throw new Error("The two passwords are different.");
    }

    await downloadBackup(password, { unprotected });
    cineToast.success("Your backup is downloading.");
    onDone();
    onClose();
  };

  return (
    <CineDialog
      icon={DatabaseBackup}
      title="Back up now"
      note="Your library record, accounts and pictures in one file. Films, videos and photos are not included."
      submitLabel="Download backup"
      busyLabel="Preparing..."
      onSubmit={save}
      onClose={onClose}
    >
      {!unprotected && (
        <>
          <label className="backup-field">
            <span>Backup password</span>
            <input
              type="password"
              value={password}
              autoComplete="new-password"
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label className="backup-field">
            <span>Password again</span>
            <input
              type="password"
              value={again}
              autoComplete="new-password"
              onChange={(event) => setAgain(event.target.value)}
            />
          </label>
        </>
      )}

      <label className="backup-check">
        <input
          type="checkbox"
          checked={unprotected}
          onChange={(event) => setUnprotected(event.target.checked)}
        />
        <span>Save without a password</span>
      </label>

      <p className="backup-note is-warning" role="status">
        {unprotected
          ? "Anyone who gets this file can open everything in it: accounts, watch history, file paths, pictures and API keys. Keep it somewhere only you can reach."
          : "CineBox does not keep this password. Without it the backup cannot be opened."}
      </p>
    </CineDialog>
  );
}

export default BackupDialog;
