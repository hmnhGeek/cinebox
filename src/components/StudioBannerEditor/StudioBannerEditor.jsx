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
  const [thumbnail, setThumbnail] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState(null);
  const inputRef = useRef(null);
  const warningRef = useRef(null);
  const folder = useFolderBanner({
    studio,
    active: source === "folder",
    frameWidth,
    onChanged,
    onSaved,
  });

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(
    () => () => thumbnailPreview && URL.revokeObjectURL(thumbnailPreview),
    [thumbnailPreview],
  );

  // The warning may be scrolled out of sight when removal is asked for.
  useEffect(() => {
    if (confirmingRemove) {
      warningRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [confirmingRemove]);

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
    if (source === "thumbnail") {
      setThumbnail(chosen);
      setThumbnailPreview(URL.createObjectURL(chosen));
      return;
    }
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
    if (studio.hasPictures) {
      updated = await studioBannerApi.removePictures(studio.id);
    }
    if (studio.imageUrl) {
      updated = await studioBannerApi.removeBanner(studio.id);
    }
    done(updated, "Banners removed. The default artwork is back.");
  };

  const saveThumbnail = async () =>
    done(
      await studioBannerApi.uploadThumbnail(studio.id, thumbnail),
      "Thumbnail saved.",
    );

  const removeThumbnail = async () => {
    if (!confirmingRemove) {
      setConfirmingRemove(true);
      return;
    }
    done(
      await studioBannerApi.removeThumbnail(studio.id),
      "Thumbnail removed.",
    );
  };

  const single = source === "image";
  const forThumbnail = source === "thumbnail";
  const shownThumbnail = thumbnailPreview || studio.thumbnailUrl;

  // Each tab removes its own thing; a picture waiting to be saved hides it.
  const removal = forThumbnail
    ? studio.thumbnailUrl &&
      !thumbnail && { label: "Remove thumbnail", onClick: removeThumbnail }
    : (studio.imageUrl || studio.hasPictures) &&
      !folder.importing &&
      !file && { label: "Remove all banners", onClick: removeAll };

  return (
    <>
      <CineDialog
        icon={Images}
        title="Studio banner"
        note={
          forThumbnail
            ? `${studio.name}. Shown in search as a circle; a square picture works best.`
            : `${studio.name}. Landscape pictures keep their own shape; about 2400 × 1100 works best.`
        }
        submitLabel={
          forThumbnail
            ? "Save thumbnail"
            : single
              ? "Save banner"
              : folder.submitLabel
        }
        submitDisabled={
          forThumbnail ? !thumbnail : single ? !canSave : !folder.canSave
        }
        extra={
          removal
            ? {
                label: confirmingRemove ? "Confirm removal" : removal.label,
                onClick: removal.onClick,
                tone: confirmingRemove ? "danger-confirm" : "danger",
              }
            : undefined
        }
        onSubmit={
          forThumbnail ? saveThumbnail : single ? saveImage : folder.save
        }
        // Escape belongs to the folder browser while it is open.
        onClose={folder.browsing ? () => {} : onClose}
      >
        <div
          className="studio-editor-sources"
          role="group"
          aria-label="Picture to change"
        >
          {[
            ["image", "Single image"],
            ["folder", "Folder"],
            ["thumbnail", "Thumbnail"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={source === value}
              onClick={() => {
                setSource(value);
                setFileError("");
                setConfirmingRemove(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {confirmingRemove && !forThumbnail && studio.hasPictures && (
          <div className="studio-editor-error" role="alert" ref={warningRef}>
            <AlertCircle size={17} aria-hidden="true" />
            <span>
              This deletes CineBox&rsquo;s copies of the imported pictures. If
              you have deleted the originals, they cannot be brought back.
            </span>
          </div>
        )}

        {forThumbnail ? (
          <div>
            {fileError && (
              <div className="studio-editor-error" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{fileError}</span>
              </div>
            )}

            <button
              type="button"
              className="studio-editor-thumbnail"
              onClick={() => inputRef.current?.click()}
              aria-label={
                shownThumbnail ? "Change thumbnail" : "Choose thumbnail"
              }
            >
              {shownThumbnail ? (
                <img src={shownThumbnail} alt="" />
              ) : (
                <ImagePlus size={28} strokeWidth={1.4} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="studio-editor-choose"
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={15} strokeWidth={1.6} aria-hidden="true" />
              {shownThumbnail ? "Change image" : "Choose image"}
            </button>

            <p className="studio-editor-note">
              JPEG, PNG, WebP or GIF, up to 15 MB. Your picture is saved
              encrypted.
            </p>
          </div>
        ) : !single ? (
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
