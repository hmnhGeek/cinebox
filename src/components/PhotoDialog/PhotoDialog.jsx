import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "../PhotoShared/PhotoShared.css";

/**
 * A small modal form used across the Photos screens. `onSubmit` may be async; when it
 * throws, its message is shown and what was typed is kept.
 */
function PhotoDialog({
  title,
  note,
  submitLabel,
  busyLabel,
  onSubmit,
  onClose,
  children,
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef(null);

  // The page passes a new onClose on every render; keep the latest one without
  // re-running the effect (which would pull focus back to the first field on each keystroke).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    formRef.current?.querySelector("input, textarea")?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await onSubmit();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  // Rendered on the body: inside the album banner, whose animation uses a transform,
  // a fixed overlay would be boxed into the banner.
  return createPortal(
    <div
      className="photos-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        ref={formRef}
        className="photos-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="photos-dialog-title"
        onSubmit={submit}
      >
        <header className="photos-dialog-header">
          <h2 id="photos-dialog-title">{title}</h2>
          <button
            type="button"
            className="photos-icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {note && <p className="photos-dialog-note">{note}</p>}

        <fieldset className="photos-dialog-fields" disabled={saving}>
          {children}
        </fieldset>

        {error && (
          <p className="photos-dialog-error" role="alert">
            {error}
          </p>
        )}

        <footer className="photos-dialog-actions">
          <button
            type="button"
            className="photos-secondary-button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button type="submit" className="app-level-button" disabled={saving}>
            {saving ? busyLabel || "Saving..." : submitLabel}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}

export default PhotoDialog;
