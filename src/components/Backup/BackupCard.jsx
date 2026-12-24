import { useState } from "react";
import { cancelRestore } from "../../service/backupApi";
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
              ? "A restore is waiting. Quit CineBox and open it again."
              : status.restoreFailed
                ? "The last restore could not be applied. Your data is as it was."
                : describe(status)}
          </p>

          <div className="backup-card-actions">
            {status.restorePending ? (
              <button
                type="button"
                className="dashboard-button"
                onClick={async () => {
                  await cancelRestore();
                  onChange();
                }}
              >
                Cancel restore
              </button>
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
