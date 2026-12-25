import { useEffect, useRef, useState } from "react";
import { AlertCircle, ImagePlus, Images, Upload } from "lucide-react";
import studioBannerApi from "../../service/studioBannerApi";
import CineDialog from "../CineDialog/CineDialog";
import cineToast from "../CineToast/CineToast";
import PositionPreview from "./PositionPreview";
import useFolderBanner from "./useFolderBanner";
import { DEFAULT_POSITION, roundPosition, samePosition } from "./position";
import "./StudioBannerEditor.css";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Dialog for a studio's banner: one uploaded picture, or a folder whose
 * pictures take turns. `frameWidth` is the banner's width on this screen, so
 * that the preview shows what the page will.
 */
function StudioBannerEditor({
  studio,
  frameWidth,
  onClose,
  onChanged,
  onSaved,
}) {
  const [source, setSource] = useState(
    studio.folderChosen ? "folder" : "image",
  );
  const savedPosition = {
    x: studio.imagePositionX ?? DEFAULT_POSITION.x,
    y: studio.imagePositionY ?? DEFAULT_POSITION.y,
  };
  const [position, setPosition] = useState(savedPosition);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [fileError, setFileError] = useState("");
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const inputRef = useRef(null);
  const folder = useFolderBanner({
    studio,
    active: source === "folder",
    frameWidth,
    onChanged,
    onSaved,
  });

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const chooseFile = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;

    if (!ACCEPTED_TYPES.includes(chosen.type)) {
      setFileError("Choose a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (chosen.size > MAX_BYTES) {
      setFileError("Images must be 15 MB or smaller.");
      return;
    }

    setFileError("");
    setFile(chosen);
    setPosition(DEFAULT_POSITION);
    setPreview(URL.createObjectURL(chosen));
  };

  const shown = preview || studio.imageUrl;
  const moved = !samePosition(roundPosition(position), savedPosition);
  // With a folder in use, saving here also goes back to the single picture.
  const canSave = Boolean(file || (shown && moved) || studio.folderChosen);

  const done = (updated, message) => {
    cineToast.success(message, { title: studio.name });
    onSaved(updated);
  };

  const saveImage = async () => {
    const chosen = roundPosition(position);
    if (file) {
      const updated = await studioBannerApi.uploadBanner(
        studio.id,
        file,
        chosen,
      );
      return done(updated, "Banner saved.");
    }

    let updated = studio;
    if (shown && moved) {
      updated = await studioBannerApi.repositionBanner(studio.id, chosen);
    }
    if (studio.folderChosen) {
      updated = await studioBannerApi.stopUsingFolder(studio.id);
    }
    done(updated, "Banner saved.");
  };

  // The uploaded picture and the folder both go. Files in the folder stay.
  const removeAll = async () => {
    if (!confirmingRemove) {
      setConfirmingRemove(true);
      return;
    }
    let updated = studio;
    if (studio.folderChosen) {
      updated = await studioBannerApi.stopUsingFolder(studio.id);
    }
    if (studio.imageUrl) {
      updated = await studioBannerApi.removeBanner(studio.id);
    }
    done(updated, "Banners removed. The default artwork is back.");
  };

  const single = source === "image";

  return (
    <>
      <CineDialog
        icon={Images}
        title="Studio banner"
        note={`${studio.name}. Landscape pictures keep their own shape; about 2400 × 1100 works best.`}
        submitLabel={single ? "Save banner" : folder.submitLabel}
        submitDisabled={single ? !canSave : !folder.canSave}
        extra={
          (studio.imageUrl || studio.folderChosen) && !file
            ? {
                label: confirmingRemove
                  ? "Confirm removal"
                  : "Remove all banners",
                onClick: removeAll,
                tone: confirmingRemove ? "danger-confirm" : "danger",
              }
            : undefined
        }
        onSubmit={single ? saveImage : folder.save}
        // Escape belongs to the folder browser while it is open.
        onClose={folder.browsing ? () => {} : onClose}
      >
        <div
          className="studio-editor-sources"
          role="group"
          aria-label="Banner source"
        >
          {[
            ["image", "Single image"],
            ["folder", "Folder"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={source === value}
              onClick={() => setSource(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {!single ? (
          <div>{folder.body}</div>
        ) : (
          <div>
            {fileError && (
              <div className="studio-editor-error" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{fileError}</span>
              </div>
            )}

            {shown ? (
              <PositionPreview
                key={shown}
                src={shown}
                position={position}
                onChange={setPosition}
                frameWidth={frameWidth}
              />
            ) : (
              <button
                type="button"
                className="studio-editor-preview studio-editor-preview-empty"
                onClick={() => inputRef.current?.click()}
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
            >
              <Upload size={15} strokeWidth={1.6} aria-hidden="true" />
              {shown ? "Change image" : "Choose image"}
            </button>

            <p className="studio-editor-note">
              JPEG, PNG, WebP or GIF, up to 15 MB. Your picture is saved
              uncropped and encrypted.
            </p>
          </div>
        )}
      </CineDialog>

      {/* Outside the dialog, so it is not taken for a field to focus. */}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        onChange={chooseFile}
        hidden
      />
      {folder.browser}
    </>
  );
}

export default StudioBannerEditor;
