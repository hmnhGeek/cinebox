import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  LoaderCircle,
  Upload,
  X,
} from "lucide-react";
import studioBannerApi from "../../service/studioBannerApi";
import cineToast from "../CineToast/CineToast";
import "./StudioBannerEditor.css";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 15 * 1024 * 1024;

/** Dialog to upload, replace or remove a studio's own banner. */
function StudioBannerEditor({ studio, onClose, onSaved }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const inputRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    dialogRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const chooseFile = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;

    if (!ACCEPTED_TYPES.includes(chosen.type)) {
      setError("Choose a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (chosen.size > MAX_BYTES) {
      setError("Images must be 15 MB or smaller.");
      return;
    }

    setError("");
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  };

  const run = async (request, message) => {
    setBusy(true);
    setError("");
    try {
      const updated = await request();
      cineToast.success(message, { title: studio.name });
      onSaved(updated);
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setBusy(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape" && !busy) {
      onClose();
      return;
    }
    if (event.key !== "Tab") return;

    // Keep keyboard focus inside the dialog.
    const controls = [
      ...dialogRef.current.querySelectorAll("button:not(:disabled)"),
    ];
    if (controls.length === 0) return;
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const shown = preview || studio.bannerUrl;

  return (
    <div
      className="studio-editor-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && !busy && onClose()
      }
    >
      <div
        className="studio-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-editor-title"
        tabIndex={-1}
        ref={dialogRef}
        onKeyDown={handleKeyDown}
      >
        <header className="studio-editor-header">
          <div>
            <span className="studio-editor-eyebrow">STUDIO BANNER</span>
            <h2 id="studio-editor-title">{studio.name}</h2>
            <p>
              The banner is shown on its own, with no title over it. A wide
              picture of about 2400 × 1100 works best.
            </p>
          </div>
          <button
            type="button"
            className="studio-editor-close"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <button
          type="button"
          className="studio-editor-preview"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {shown ? (
            <img src={shown} alt="Banner preview" />
          ) : (
            <span className="studio-editor-placeholder">
              <ImagePlus size={28} strokeWidth={1.4} aria-hidden="true" />
              No custom banner yet
            </span>
          )}
          <span className="studio-editor-preview-action">
            <Upload size={15} strokeWidth={1.6} aria-hidden="true" />
            {shown ? "Change image" : "Choose image"}
          </span>
        </button>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={chooseFile}
          hidden
        />

        <p className="studio-editor-note">
          JPEG, PNG, WebP or GIF, up to 15 MB.
        </p>

        {error && (
          <div className="studio-editor-error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <footer className="studio-editor-actions">
          {studio.bannerUrl && !file && (
            <button
              type="button"
              className="studio-editor-remove"
              disabled={busy}
              onClick={() =>
                confirmingRemove
                  ? run(
                      () => studioBannerApi.removeBanner(studio.id),
                      "Banner removed. The default artwork is back.",
                    )
                  : setConfirmingRemove(true)
              }
            >
              {confirmingRemove ? "Confirm removal" : "Remove banner"}
            </button>
          )}
          <button
            type="button"
            className="studio-editor-cancel"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="studio-editor-save"
            disabled={busy || !file}
            onClick={() =>
              run(
                () => studioBannerApi.uploadBanner(studio.id, file),
                "Banner saved.",
              )
            }
          >
            {busy && (
              <LoaderCircle
                size={16}
                className="studio-editor-spinner"
                aria-hidden="true"
              />
            )}
            {busy ? "Saving…" : "Save banner"}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default StudioBannerEditor;
