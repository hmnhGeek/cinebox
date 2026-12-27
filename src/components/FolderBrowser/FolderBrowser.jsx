import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, FileVideo, Folder, HardDrive, X } from "lucide-react";
import { listFolders } from "../../service/folderApi";
import "./FolderBrowser.css";

/** Picks a folder, or with `videos` a video file, on the computer running CineBox. */
function FolderBrowser({ start, videos = false, onPick, onClose }) {
  const title = videos ? "Choose a video" : "Choose a folder";
  const [path, setPath] = useState(start.trim());
  const [state, setState] = useState({ asked: null, listing: null, error: "" });
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const controller = new AbortController();

    listFolders(path, controller.signal, videos)
      .then((listing) => setState({ asked: path, listing, error: "" }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        // A half-typed path is not a dead end: start from the drives.
        if (path) setPath("");
        else setState({ asked: path, listing: null, error: error.message });
      });

    return () => controller.abort();
  }, [path, videos]);

  useEffect(() => {
    const before = document.activeElement;
    dialogRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeRef.current();
      }
    };
    // Capture, so Escape closes this and not the dialog underneath.
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      before?.focus?.();
    };
  }, []);

  const { listing, error } = state;
  const loading = state.asked !== path;

  return createPortal(
    <div
      className="folderbrowser-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="folderbrowser"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" className="folderbrowser-icon" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="folderbrowser-path">
          <button
            type="button"
            className="folderbrowser-icon"
            disabled={!listing || listing.parent === null || loading}
            onClick={() => setPath(listing.parent)}
            aria-label="Up one folder"
          >
            <ArrowUp size={17} aria-hidden="true" />
          </button>
          <span title={listing?.path}>{listing?.path || "This computer"}</span>
        </div>

        <ul aria-busy={loading}>
          {listing?.folders.map((folder) => (
            <li key={folder.path}>
              <button type="button" onClick={() => setPath(folder.path)}>
                {listing.path ? (
                  <Folder size={17} aria-hidden="true" />
                ) : (
                  <HardDrive size={17} aria-hidden="true" />
                )}
                <span>{folder.name}</span>
              </button>
            </li>
          ))}
          {videos &&
            listing?.files.map((file) => (
              <li key={file.path}>
                <button type="button" disabled={loading} onClick={() => onPick(file.path)}>
                  <FileVideo size={17} aria-hidden="true" />
                  <span title={file.name}>{file.name}</span>
                </button>
              </li>
            ))}
        </ul>

        {!listing && !error && <p role="status">Loading folders...</p>}
        {listing && listing.folders.length === 0 && !(videos && listing.files.length) && (
          <p>{videos ? "No folders or videos inside this one." : "No folders inside this one."}</p>
        )}
        {error && <p role="alert">{error}</p>}

        <footer>
          <button type="button" className="folderbrowser-cancel" onClick={onClose}>
            Cancel
          </button>
          {!videos && (
            <button
              type="button"
              className="folderbrowser-use"
              disabled={!listing?.path || loading}
              onClick={() => onPick(listing.path)}
            >
              Use this folder
            </button>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export default FolderBrowser;
