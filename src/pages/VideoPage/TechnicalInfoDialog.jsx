import { Info } from "lucide-react";
import CineDialog from "../../components/CineDialog/CineDialog";
import "./TechnicalInfoDialog.css";

function Group({ title, items }) {
  if (items.length === 0) return null;

  return (
    <section className="techdialog-group">
      <h3>{title}</h3>
      <dl>
        {items.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The file's video and audio specifications. Read only. */
function TechnicalInfoDialog({
  videoItems,
  audioItems,
  active,
  completed,
  failure,
  error,
  onRetry,
  onClose,
}) {
  return (
    <CineDialog
      icon={Info}
      title="Technical details"
      note="File and playback specifications"
      submitLabel="Done"
      cancellable={false}
      extra={onRetry ? { label: "Try again", onClick: onRetry } : undefined}
      onSubmit={onClose}
      onClose={onClose}
    >
      {error && (
        <p className="techdialog-error" role="alert">
          {error}
        </p>
      )}

      {active && (
        <p className="techdialog-note" role="status">
          Analysing your media file...
        </p>
      )}

      {completed && (
        <>
          <Group title="Video" items={videoItems} />
          <Group title="Audio" items={audioItems} />
          {videoItems.length === 0 && audioItems.length === 0 && (
            <p className="techdialog-note">
              No technical details are available for this file.
            </p>
          )}
        </>
      )}

      {failure && <p className="techdialog-error">{failure}</p>}
    </CineDialog>
  );
}

export default TechnicalInfoDialog;
