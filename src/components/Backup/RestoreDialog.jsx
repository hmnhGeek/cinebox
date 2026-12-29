import { useState } from "react";
import { RotateCcw } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import {
  cancelRestore,
  confirmRestore,
  isUnprotected,
  prepareRestore,
  restartToRestore,
} from "../../service/backupApi";
import "./Backup.css";

const when = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Unknown";

/**
 * Restoring in three steps: choose the file, see what is in it and confirm, then restart
 * CineBox. Used on the Dashboard and on a new installation's first screen.
 */
function RestoreDialog({ onClose, onConfirmed }) {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState("");
  // Learned from the chosen file: no password is asked for when it has none.
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState(null);
  const [confirmed, setConfirmed] = useState(false);

  const close = () => {
    // A checked but unconfirmed backup is not left lying unpacked.
    if (summary && !confirmed) cancelRestore().catch(() => {});
    onClose();
  };

  const submit = async () => {
    if (confirmed) {
      await restartToRestore();
      // Everything held by this page belongs to the data that was replaced.
      window.location.assign("/");
    } else if (summary) {
      await confirmRestore();
      setConfirmed(true);
      onConfirmed?.();
    } else {
      if (!file) throw new Error("Choose a backup file.");
      setSummary(await prepareRestore(file, open ? "" : password));
    }
  };

  let step;
  if (confirmed) {
    step = {
      title: "Restart CineBox",
      note: "The backup is ready and is put in place when CineBox restarts.",
      label: "Restart now",
    };
  } else if (summary) {
    step = {
      title: "Restore this backup?",
      note: "It replaces your current library record, accounts and pictures.",
      label: "Restore",
    };
  } else {
    step = {
      title: "Restore from a backup",
      note: "Nothing changes until you have seen what is in the file and confirmed.",
      label: "Check backup",
    };
  }

  return (
    <CineDialog
      icon={RotateCcw}
      title={step.title}
      note={step.note}
      submitLabel={step.label}
      cancellable={!confirmed}
      busyLabel={
        confirmed ? "Restarting..." : summary ? "Restoring..." : "Checking..."
      }
      onSubmit={submit}
      onClose={close}
    >
      {!summary && (
        <>
          <label className="backup-field">
            <span>Backup file</span>
            <input
              type="file"
              accept=".cineboxbackup"
              onChange={async (event) => {
                const chosen = event.target.files[0] || null;
                setFile(chosen);
                setOpen(chosen ? await isUnprotected(chosen) : false);
              }}
            />
          </label>
          {open ? (
            <p className="backup-note" role="status">
              This backup was saved without a password.
            </p>
          ) : (
            <label className="backup-field">
              <span>Backup password</span>
              <input
                type="password"
                value={password}
                autoComplete="off"
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
          )}
        </>
      )}

      {summary && !confirmed && (
        <>
          <dl className="backup-facts">
            <dt>Made</dt>
            <dd>{when(summary.createdAt)}</dd>
            <dt>CineBox version</dt>
            <dd>{summary.appVersion}</dd>
            <dt>Collections</dt>
            <dd>
              {summary.movieAndVideoCollections + summary.photoCollections}
            </dd>
            <dt>Movies and videos</dt>
            <dd>{summary.titles}</dd>
            <dt>Accounts</dt>
            <dd>{summary.users}</dd>
          </dl>
          <p className="backup-note">
            What you have now is moved aside, not deleted. Everyone signs in
            again with the accounts in the backup. Any
            metadata providers you added need approving again.
          </p>
        </>
      )}

      {confirmed && (
        <p className="backup-note">
          Restarting takes a moment and stops anything playing. You then sign in
          with an account from the backup. Close this to restart later;
          anything you change before then is replaced.
        </p>
      )}
    </CineDialog>
  );
}

export default RestoreDialog;
