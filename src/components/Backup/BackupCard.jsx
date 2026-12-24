import { useState } from "react";
import { cancelRestore, restartToRestore } from "../../service/backupApi";
import cineToast from "../CineToast/CineToast";
import BackupDialog from "./BackupDialog";
import RestoreDialog from "./RestoreDialog";
import "./Backup.css";

const describe = (status) => {
  if (!status.lastBackup) return "Never backed up.";

  return `Last backup ${new Date(status.lastBackup).toLocaleDateString(undefined, {
    dateStyle: "medium",
  })}.`;
};

/** The Dashboard's backup panel. `status` is null on a device other than CineBox's own. */
function BackupCard({ status, unavailable, onChange }) {
  const [open, setOpen] = useState(null);
  const [restarting, setRestarting] = useState(false);

  const restart = async () => {
    setRestarting(true);
    try {
      await restartToRestore();
      window.location.assign("/");
    } catch (failure) {
      cineToast.error(failure.message);
      setRestarting(false);
    }
  };

  return (
    <section
      className="dashboard-card dashboard-panel"
      aria-labelledby="dashboard-backup"
    >
      <h2 className="dashboard-label" id="dashboard-backup">
        BACKUP
      </h2>

      {unavailable && (
        <p className="backup-card-text">
          Back up and restore on the computer CineBox runs on.
        </p>
      )}

      {status && (
        <>
          <p className="backup-card-text" role="status">
            {status.restorePending
              ? "A restore is waiting for CineBox to restart."
              : status.restoreFailed
                ? "The last restore could not be applied. Your data is as it was."
                : describe(status)}
          </p>

          <div className="backup-card-actions">
            {status.restorePending ? (
              <>
                <button
                  type="button"
                  className="dashboard-button"
                  onClick={restart}
                  disabled={restarting}
                >
                  {restarting ? "Restarting..." : "Restart now"}
                </button>
                <button
                  type="button"
                  className="dashboard-button"
                  disabled={restarting}
                  onClick={async () => {
                    await cancelRestore();
                    onChange();
                  }}
                >
                  Cancel restore
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="dashboard-button"
                  onClick={() => setOpen("backup")}
                >
                  Back up now
                </button>
                <button
                  type="button"
                  className="dashboard-button"
                  onClick={() => setOpen("restore")}
                >
                  Restore
                </button>
              </>
            )}
          </div>
        </>
      )}

      {open === "backup" && (
        <BackupDialog onClose={() => setOpen(null)} onDone={onChange} />
      )}
      {open === "restore" && (
        <RestoreDialog
          onClose={() => {
            setOpen(null);
            onChange();
          }}
        />
      )}
    </section>
  );
}

export default BackupCard;
