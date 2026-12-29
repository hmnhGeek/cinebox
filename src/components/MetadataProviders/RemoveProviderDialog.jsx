import { useState } from "react";
import { Trash2 } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";

/** Removing is for good, so it says exactly what goes. */
function RemoveProviderDialog({ provider, folder, onRemove, onClose }) {
  const [withData, setWithData] = useState(false);
  const separator = folder?.includes("\\") ? "\\" : "/";

  return (
    <CineDialog
      icon={Trash2}
      title={`Remove ${provider.name}?`}
      note="This can't be undone."
      submitLabel="Remove provider"
      busyLabel="Removing..."
      onSubmit={() => onRemove(withData)}
      onClose={onClose}
    >
      {provider.uploaded ? (
        <p className="providers-remove-what">
          The encrypted package CineBox made, and any older versions of it, will be deleted.
          Your own .zip is not touched.
        </p>
      ) : (
        <div className="providers-approve">
          <span>This folder and everything in it will be permanently deleted</span>
          <code>{`${folder}${separator}${provider.id}`}</code>
          <span>If it is your only copy of the code, save it somewhere first.</span>
        </div>
      )}
      <label className="providers-also">
        <input
          type="checkbox"
          checked={withData}
          onChange={(event) => setWithData(event.target.checked)}
        />
        <span>
          <strong>Also remove its settings and data</strong>
          <small>Saved keys and anything it has stored. Left unticked, they are kept.</small>
        </span>
      </label>
    </CineDialog>
  );
}

export default RemoveProviderDialog;
