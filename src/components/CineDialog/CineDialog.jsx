import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "./CineDialog.css";

const FOCUSABLE =
  "button:not([disabled]), input:not([disabled]), video[controls], [tabindex]:not([tabindex='-1'])";

/**
 * A modal form in the style of CineBox's other dialogs (Create Collection, studio banner).
 * `onSubmit` may be async; when it throws, its message is shown and what was typed is kept.
 * `extra` is a quieter action on the left of the footer. Its `tone` may be "secondary",
 * "danger", or "danger-confirm" while it waits to be pressed a second time.
 */
function CineDialog({
  icon: Icon,
  title,
  note,
  submitLabel,
  busyLabel = "Saving...",
  submitDisabled = false,
  // False once there is nothing left to cancel.
  cancellable = true,
  // Room for two things side by side.
  wide = false,
  extra,
  onSubmit,
  onClose,
  children,
}) {
  const titleId = useId();
  const noteId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef(null);

  // Parents pass a new onClose on every render; the focus effect must run only once.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const form = formRef.current;
    const field = form?.querySelector("input");
    // On touch screens a search box would bring the keyboard up over what it searches.
    const skip = field?.type === "search" && window.matchMedia("(pointer: coarse)").matches;
    ((!skip && field) || form)?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const keepFocusInside = (event) => {
    if (event.key !== "Tab") return;

    const items = [...formRef.current.querySelectorAll(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === formRef.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const run = async (action) => {
    setSaving(true);
    setError("");

    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    } finally {
      // A dialog with several steps stays open after a successful one.
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="cinedialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <form
        ref={formRef}
        className={wide ? "cinedialog cinedialog-wide" : "cinedialog"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={note ? noteId : undefined}
        tabIndex={-1}
        onKeyDown={keepFocusInside}
        onSubmit={(event) => {
          event.preventDefault();
          run(onSubmit);
        }}
      >
        <header className="cinedialog-header">
          <div className="cinedialog-heading">
            {Icon && (
              <span className="cinedialog-icon" aria-hidden="true">
                <Icon size={21} />
              </span>
            )}
            <div>
              <h2 id={titleId}>{title}</h2>
              {note && <p id={noteId}>{note}</p>}
            </div>
          </div>

          <button
            type="button"
            className="cinedialog-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        {/* Only this scrolls, so the title and the buttons stay in view. */}
        <div className="cinedialog-scroll">
          <fieldset className="cinedialog-body" disabled={saving}>
            {children}
          </fieldset>
        </div>

        {error && (
          <p className="cinedialog-error" role="alert">
            {error}
          </p>
        )}

        <footer className="cinedialog-actions">
          {extra && (
            <button
              type="button"
              className={`cinedialog-extra ${extra.tone ? `cinedialog-extra-${extra.tone}` : ""}`}
              disabled={saving}
              onClick={() => run(extra.onClick)}
            >
              {extra.label}
            </button>
          )}
          {cancellable && (
            <button
              type="button"
              className="cinedialog-cancel"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="cinedialog-save"
            disabled={saving || submitDisabled}
          >
            {saving ? busyLabel : submitLabel}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}

export default CineDialog;
