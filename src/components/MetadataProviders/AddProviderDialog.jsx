import { useState } from "react";
import { FileArchive, PackagePlus, UploadCloud } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";

const MOST_BYTES = 10 * 1024 * 1024;

const sizeOf = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Takes a provider's .zip, chosen or dropped. */
function AddProviderDialog({ onUpload, onClose }) {
  const [file, setFile] = useState(null);
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);

  const take = (chosen) => {
    if (!chosen) return;
    const wrong = !chosen.name.toLowerCase().endsWith(".zip")
      ? "Choose a .zip file."
      : chosen.size > MOST_BYTES
        ? "A provider package may be at most 10 MB."
        : "";
    setProblem(wrong);
    setFile(wrong ? null : chosen);
  };

  return (
    <CineDialog
      icon={PackagePlus}
      title="Add a provider"
      note="It is stored encrypted, and nothing runs until you approve it."
      submitLabel="Add provider"
      busyLabel="Adding..."
      submitDisabled={!file}
      onSubmit={() => onUpload(file)}
      onClose={onClose}
    >
      <label
        className={`providers-drop${over ? " is-over" : ""}${file ? " has-file" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          accept=".zip"
          onChange={(event) => take(event.target.files[0])}
        />
        <span className="providers-drop-icon" aria-hidden="true">
          {file ? <FileArchive size={26} strokeWidth={1.4} /> : <UploadCloud size={28} strokeWidth={1.4} />}
        </span>
        <strong>{file ? file.name : "Drop a provider's .zip here"}</strong>
        <small>{file ? `${sizeOf(file.size)} · choose another` : "or click to choose it"}</small>
      </label>
      {problem && (
        <p className="providers-warning" role="alert">
          {problem}
        </p>
      )}
    </CineDialog>
  );
}

export default AddProviderDialog;
