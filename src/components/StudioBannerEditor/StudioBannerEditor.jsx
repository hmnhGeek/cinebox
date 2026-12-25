import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  LoaderCircle,
  Move,
  Upload,
  X,
} from "lucide-react";
import studioBannerApi from "../../service/studioBannerApi";
import cineToast from "../CineToast/CineToast";
import "./StudioBannerEditor.css";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 15 * 1024 * 1024;

/** The framing used until the user moves the picture. */
const DEFAULT_POSITION = { x: 50, y: 45 };
const ARROWS = {
  ArrowLeft: ["x", -1],
  ArrowRight: ["x", 1],
  ArrowUp: ["y", -1],
  ArrowDown: ["y", 1],
};

const clamp = (value) => Math.min(100, Math.max(0, value));

/**
 * The banner's shape on this screen for a picture of the given shape. Follows
 * the hero rules in DiscoveryPage.css.
 */
function bannerFrameRatio(pictureRatio, width) {
  if (!width) return 24 / 11;

  const screen = window.innerWidth;
  if (pictureRatio > 1) {
    return Math.max(pictureRatio, width / (window.innerHeight * 0.8));
  }

  const [min, share, max] =
    screen <= 700
      ? [230, 0.66, 410]
      : screen <= 900
        ? [390, 0.54, 500]
        : [400, 0.46, 620];
  return width / Math.min(max, Math.max(min, screen * share));
}

/**
 * Dialog to upload, replace, reposition or remove a studio's own banner.
 * `frameWidth` is the banner's width on this screen, so that the preview shows
 * what the page will.
 */
function StudioBannerEditor({ studio, frameWidth, onClose, onSaved }) {
  const [pictureRatio, setPictureRatio] = useState(24 / 11);
  const frameRatio = bannerFrameRatio(pictureRatio, frameWidth);
  const savedPosition = {
    x: studio.bannerPositionX ?? DEFAULT_POSITION.x,
    y: studio.bannerPositionY ?? DEFAULT_POSITION.y,
  };
  const [position, setPosition] = useState(savedPosition);
  const dragRef = useRef(null);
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
    setPosition(DEFAULT_POSITION);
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
  const moved =
    Math.round(position.x) !== savedPosition.x ||
    Math.round(position.y) !== savedPosition.y;

  const startDrag = (event) => {
    if (busy || event.button !== 0) return;

    const image = event.currentTarget.querySelector("img");
    const { naturalWidth, naturalHeight } = image;
    if (!naturalWidth || !naturalHeight) return;

    // How far the picture overflows the frame is how far it can travel.
    const width = image.clientWidth;
    const height = image.clientHeight;
    const scale = Math.max(width / naturalWidth, height / naturalHeight);

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      from: position,
      spareX: naturalWidth * scale - width,
      spareY: naturalHeight * scale - height,
    };
  };

  const drag = (event) => {
    const start = dragRef.current;
    if (!start) return;

    // Dragging the picture right reveals more of its left side.
    const shift = (from, distance, spare) =>
      spare > 0.5 ? clamp(from - (distance / spare) * 100) : from;

    setPosition({
      x: shift(start.from.x, event.clientX - start.startX, start.spareX),
      y: shift(start.from.y, event.clientY - start.startY, start.spareY),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const nudge = (event) => {
    const arrow = ARROWS[event.key];
    if (!arrow || busy) return;

    event.preventDefault();
    const [axis, direction] = arrow;
    const step = direction * (event.shiftKey ? 10 : 2);
    setPosition((current) => ({
      ...current,
      [axis]: clamp(current[axis] + step),
    }));
  };

  const save = () => {
    const chosen = { x: Math.round(position.x), y: Math.round(position.y) };
    return file
      ? run(
          () => studioBannerApi.uploadBanner(studio.id, file, chosen),
          "Banner saved.",
        )
      : run(
          () => studioBannerApi.repositionBanner(studio.id, chosen),
          "Banner repositioned.",
        );
  };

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
              picture of about 2400 × 1100 works best; landscape pictures keep
              their own shape.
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

        {shown ? (
          <div
            className="studio-editor-preview studio-editor-preview-movable"
            style={{ aspectRatio: frameRatio }}
            role="group"
            tabIndex={busy ? -1 : 0}
            aria-label="Banner position. Drag the picture or use the arrow keys."
            onPointerDown={startDrag}
            onPointerMove={drag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={nudge}
          >
            <img
              src={shown}
              alt="Banner preview"
              draggable={false}
              onLoad={({ currentTarget: image }) =>
                setPictureRatio(image.naturalWidth / image.naturalHeight)
              }
              style={{ objectPosition: `${position.x}% ${position.y}%` }}
            />
            <span className="studio-editor-preview-hint" aria-hidden="true">
              <Move size={14} strokeWidth={1.6} />
              Drag to reposition
            </span>
          </div>
        ) : (
          <button
            type="button"
            className="studio-editor-preview"
            style={{ aspectRatio: frameRatio }}
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <span className="studio-editor-placeholder">
              <ImagePlus size={28} strokeWidth={1.4} aria-hidden="true" />
              No custom banner yet
            </span>
          </button>
        )}

        <button
          type="button"
          className="studio-editor-choose"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <Upload size={15} strokeWidth={1.6} aria-hidden="true" />
          {shown ? "Change image" : "Choose image"}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={chooseFile}
          hidden
        />

        <p className="studio-editor-note">
          JPEG, PNG, WebP or GIF, up to 15 MB. Your picture is saved uncropped;
          the preview matches the banner at this window size.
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
            disabled={busy || (!file && !(shown && moved))}
            onClick={save}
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
