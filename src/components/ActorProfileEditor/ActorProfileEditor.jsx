import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Images,
  LoaderCircle,
  Save,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import actorProfileApi from "../../service/actorProfileApi";
import ActorAlbumPicker from "../ActorAlbumPicker/ActorAlbumPicker";
import ActorMergeDialog from "../ActorMergeDialog/ActorMergeDialog";
import { getPersonPhotoAlbums } from "../../service/photoApi";
import "./ActorProfileEditor.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const MAX_IMAGE_SIZE = 15 * 1024 * 1024;

const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

function resolveImageUrl(url) {
  if (!url) return "";

  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

function validateSelectedImage(file, label) {
  if (!file) {
    return `${label} is required.`;
  }

  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return `${label} must be a JPEG, PNG, WebP, or AVIF image.`;
  }

  if (file.size <= 0) {
    return `${label} is empty.`;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return `${label} must be 15 MB or smaller.`;
  }

  return "";
}

function ImageField({
  id,
  label,
  description,
  currentUrl,
  selectedFile,
  onFileChange,
  previewAlt,
  disabled = false,
  pick = null,
  onFromAlbum = null,
}) {
  const inputRef = useRef(null);
  const [previewError, setPreviewError] = useState(false);

  const previewUrl = useMemo(() => {
    if (pick) return pick.previewUrl;

    if (!selectedFile) {
      return currentUrl || "";
    }

    return URL.createObjectURL(selectedFile);
  }, [pick, selectedFile, currentUrl]);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    setPreviewError(false);
  }, [previewUrl]);

  const hasPreview = Boolean(previewUrl) && !previewError;

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    event.target.value = "";

    if (!file) return;

    const validationError = validateSelectedImage(file, label);

    if (validationError) {
      onFileChange({
        validationError,
        invalidFile: true,
      });
      setPreviewError(false);
      return;
    }

    onFileChange(file);
  };

  return (
    <div className="actor-editor-field">
      <div className="actor-editor-field-heading">
        <label className="actor-editor-label" htmlFor={id}>
          {label}
          <span className="actor-editor-required" aria-hidden="true">
            *
          </span>
        </label>

        <span className="actor-editor-field-status">
          {selectedFile || pick
            ? "NEW IMAGE"
            : currentUrl
              ? "CURRENT IMAGE"
              : "REQUIRED"}
        </span>
      </div>

      <p className="actor-editor-field-description">{description}</p>

      <button
        className={`actor-editor-image-preview ${
          id === "actor-hero-image"
            ? "actor-editor-hero-preview"
            : "actor-editor-portrait-preview"
        }`}
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        aria-label={`Choose ${label.toLowerCase()}`}
      >
        {hasPreview ? (
          <img
            src={previewUrl}
            alt={previewAlt}
            onError={() => setPreviewError(true)}
          />
        ) : (
          <span className="actor-editor-image-placeholder">
            {id === "actor-hero-image" ? (
              <ImagePlus size={27} strokeWidth={1.4} />
            ) : (
              <UserRound size={30} strokeWidth={1.4} />
            )}

            <span>
              {previewUrl ? "Preview unavailable" : "No image selected"}
            </span>
          </span>
        )}

        <span className="actor-editor-image-action">
          <Upload size={15} />
          {selectedFile || pick
            ? "Change image"
            : currentUrl
              ? "Replace image"
              : "Choose image"}
        </span>
      </button>

      <input
        ref={inputRef}
        id={id}
        className="actor-editor-file-input"
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        onChange={handleFileChange}
        disabled={disabled}
        aria-required="true"
      />

      <div className="actor-editor-file-footer">
        <span className="actor-editor-file-name">
          {pick
            ? `From album: ${pick.name}`
            : selectedFile
              ? selectedFile.name
              : currentUrl
              ? "Existing image will be retained"
              : "No image selected"}
        </span>

        {(selectedFile || pick) && (
          <button
            type="button"
            className="actor-editor-clear-file"
            onClick={() => onFileChange(null)}
            disabled={disabled}
          >
            Revert
          </button>
        )}
      </div>

      {onFromAlbum && (
        <button
          type="button"
          className="actor-editor-from-album"
          onClick={onFromAlbum}
          disabled={disabled}
        >
          <Images size={15} aria-hidden="true" />
          Choose from their albums
        </button>
      )}
    </div>
  );
}

function ActorProfileEditor({
  personId,
  actorName,
  profile,
  onClose,
  onSaved,
  onMerged,
}) {
  const [mergeOpen, setMergeOpen] = useState(false);
  const [heroFile, setHeroFile] = useState(null);
  const [portraitFile, setPortraitFile] = useState(null);
  const [heroPick, setHeroPick] = useState(null);
  const [portraitPick, setPortraitPick] = useState(null);
  const [picking, setPicking] = useState("");
  const [hasAlbums, setHasAlbums] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [biography, setBiography] = useState(profile?.biography || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [completedSteps, setCompletedSteps] = useState([]);
  const [heroFileError, setHeroFileError] = useState("");
  const [portraitFileError, setPortraitFileError] = useState("");

  const heroUrl = resolveImageUrl(profile?.heroImageUrl);
  const portraitUrl = resolveImageUrl(profile?.profileImageUrl);

  const isComplete =
    Boolean(heroUrl) &&
    Boolean(portraitUrl) &&
    typeof profile?.biography === "string" &&
    Boolean(profile.biography.trim());

  const modeLabel = isComplete ? "Edit Actor Profile" : "Add Actor Profile";

  useEffect(() => {
    const controller = new AbortController();

    getPersonPhotoAlbums(personId, controller.signal)
      .then((albums) => setHasAlbums(albums.length > 0))
      .catch(() => {});

    return () => controller.abort();
  }, [personId]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      // While the photo picker is open, Escape closes only that.
      if (event.key === "Escape" && !saving && !picking && !removing && !mergeOpen) {
        if (confirmingRemove) setConfirmingRemove(false);
        else onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, saving, picking, removing, confirmingRemove, mergeOpen]);

  const hasSavedProfile = Boolean(
    heroUrl || portraitUrl || profile?.biography?.trim(),
  );

  const handleRemove = async () => {
    setError("");
    setRemoving(true);
    try {
      await actorProfileApi.removeProfile(personId);
      await onSaved();
    } catch (cause) {
      setError(`Profile could not be removed: ${cause.message}`);
      setConfirmingRemove(false);
      setRemoving(false);
    }
  };

  const handleHeroFileChange = (file) => {
    setHeroPick(null);
    if (file?.invalidFile) {
      setHeroFile(null);
      setHeroFileError(file.validationError);
      setError("");
      return;
    }

    setHeroFile(file);
    setHeroPick(null);
    setHeroFileError("");
    setError("");
  };

  const handlePortraitFileChange = (file) => {
    setPortraitPick(null);
    if (file?.invalidFile) {
      setPortraitFile(null);
      setPortraitFileError(file.validationError);
      setError("");
      return;
    }

    setPortraitFile(file);
    setPortraitPick(null);
    setPortraitFileError("");
    setError("");
  };

  const validateForm = () => {
    if (heroFileError) return heroFileError;

    if (portraitFileError) return portraitFileError;

    if (!heroUrl && !heroFile && !heroPick) {
      return "A hero image is required. Choose an image to continue.";
    }

    if (!portraitUrl && !portraitFile && !portraitPick) {
      return "A profile portrait is required. Choose an image to continue.";
    }

    if (!biography.trim()) {
      return "Biography is required. Enter a biography to continue.";
    }

    if (heroFile) {
      const message = validateSelectedImage(heroFile, "Hero image");

      if (message) return message;
    }

    if (portraitFile) {
      const message = validateSelectedImage(portraitFile, "Profile portrait");

      if (message) return message;
    }

    if (biography.trim().length > 10000) {
      return "Biography cannot exceed 10,000 characters.";
    }

    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    setError("");
    setCompletedSteps([]);

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    const completed = [];

    try {
      if (heroFile) {
        try {
          await actorProfileApi.updateHeroImage(personId, heroFile);
          completed.push("Hero image");
          setCompletedSteps([...completed]);
        } catch (cause) {
          throw new Error(
            `Hero image could not be saved: ${cause.message || "Request failed."}`,
          );
        }
      }

      if (heroPick) {
        try {
          await actorProfileApi.useAlbumPhoto(personId, "hero-image", heroPick);
          completed.push("Hero image");
          setCompletedSteps([...completed]);
        } catch (cause) {
          throw new Error(
            `Hero image could not be saved: ${cause.message || "Request failed."}`,
            { cause },
          );
        }
      }

      if (portraitPick) {
        try {
          await actorProfileApi.useAlbumPhoto(personId, "image", portraitPick);
          completed.push("Profile portrait");
          setCompletedSteps([...completed]);
        } catch (cause) {
          throw new Error(
            `Profile portrait could not be saved: ${cause.message || "Request failed."}`,
            { cause },
          );
        }
      }

      if (portraitFile) {
        try {
          await actorProfileApi.updateProfileImage(personId, portraitFile);
          completed.push("Profile portrait");
          setCompletedSteps([...completed]);
        } catch (cause) {
          throw new Error(
            `Profile portrait could not be saved: ${cause.message || "Request failed."}`,
          );
        }
      }

      try {
        await actorProfileApi.updateBiography(personId, biography);
        completed.push("Biography");
        setCompletedSteps([...completed]);
      } catch (cause) {
        throw new Error(
          `Biography could not be saved: ${cause.message || "Request failed."}`,
        );
      }

      await onSaved();
    } catch (cause) {
      const savedMessage = completed.length
        ? ` Successfully saved: ${completed.join(", ")}. Retry to finish any remaining changes.`
        : "";

      setError(
        `${cause.message || "Unable to save the profile."}${savedMessage}`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="actor-editor-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <section
        className="actor-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="actor-editor-title"
        aria-describedby="actor-editor-description"
      >
        <header className="actor-editor-header">
          <div className="actor-editor-heading-copy">
            <span className="actor-editor-eyebrow">CINEBOX / PEOPLE</span>

            <h2 id="actor-editor-title">
              {modeLabel}: {actorName || profile?.name || "Actor"}
            </h2>

            <p id="actor-editor-description">
              Curate the artwork and biography behind this filmography.
            </p>
          </div>

          <button
            type="button"
            className="close-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </header>

        <form className="actor-editor-form" onSubmit={handleSubmit} noValidate>
          <div className="actor-editor-section-heading">
            <span className="actor-editor-section-number">01</span>

            <div>
              <h3>Profile artwork</h3>
              <p>Use clear, high-quality images that represent this person.</p>
            </div>
          </div>

          <div className="actor-editor-image-grid">
            <ImageField
              id="actor-hero-image"
              label="Hero image"
              description="Wide artwork displayed across the top of the profile."
              currentUrl={heroUrl}
              selectedFile={heroFile}
              onFileChange={handleHeroFileChange}
              previewAlt="Hero artwork preview"
              disabled={saving}
              pick={heroPick}
              onFromAlbum={hasAlbums ? () => setPicking("hero") : null}
            />

            <ImageField
              id="actor-profile-image"
              label="Profile portrait"
              description="Portrait artwork displayed beside the biography."
              currentUrl={portraitUrl}
              selectedFile={portraitFile}
              onFileChange={handlePortraitFileChange}
              previewAlt="Profile portrait preview"
              disabled={saving}
              pick={portraitPick}
              onFromAlbum={hasAlbums ? () => setPicking("portrait") : null}
            />
          </div>

          <div className="actor-editor-divider" />

          <div className="actor-editor-section-heading">
            <span className="actor-editor-section-number">02</span>

            <div>
              <h3>Biography</h3>
              <p>
                Add a concise, informative overview of this person's career.
              </p>
            </div>
          </div>

          <div className="actor-editor-field actor-editor-biography-field">
            <div className="actor-editor-field-heading">
              <label className="actor-editor-label" htmlFor="actor-biography">
                Biography
                <span className="actor-editor-required" aria-hidden="true">
                  *
                </span>
              </label>

              <span className="actor-editor-character-count">
                {biography.length.toLocaleString()} / 10,000
              </span>
            </div>

            <textarea
              id="actor-biography"
              value={biography}
              onChange={(event) => {
                setBiography(event.target.value);
                setError("");
              }}
              placeholder="Write a biography covering career highlights, notable work, and background..."
              rows={7}
              maxLength={10000}
              required
              disabled={saving}
              aria-describedby="actor-biography-help"
            />

            <div id="actor-biography-help" className="actor-editor-help">
              Required. Up to 10,000 characters. Line breaks are preserved.
            </div>
          </div>

          {error && (
            <div className="actor-editor-error" role="alert">
              <AlertCircle size={17} />
              <p>{error}</p>
            </div>
          )}

          {completedSteps.length > 0 && saving && (
            <div className="actor-editor-progress" aria-live="polite">
              <CheckCircle2 size={16} />
              <span>Saved so far: {completedSteps.join(", ")}</span>
            </div>
          )}

          {confirmingRemove && (
            <div
              className="actor-editor-confirm"
              role="alertdialog"
              aria-label="Remove this profile?"
            >
              <p>
                <strong>Remove this profile?</strong>
                The portrait, banner and biography are deleted. The actor,
                their movies and their albums stay.
              </p>
              <div className="actor-editor-actions">
                <button
                  type="button"
                  className="actor-editor-cancel"
                  onClick={() => setConfirmingRemove(false)}
                  disabled={removing}
                  autoFocus
                >
                  Keep it
                </button>
                <button
                  type="button"
                  className="actor-editor-remove"
                  onClick={handleRemove}
                  disabled={removing}
                >
                  {removing ? "Removing..." : "Remove profile"}
                </button>
              </div>
            </div>
          )}

          <footer className="actor-editor-footer">
            <span className="actor-editor-required-note">
              <span aria-hidden="true">*</span> All fields are required
            </span>

            <div className="actor-editor-actions">
              <button
                type="button"
                className="actor-editor-cancel"
                onClick={() => setMergeOpen(true)}
                disabled={saving}
              >
                Merge duplicates
              </button>

              {hasSavedProfile && !confirmingRemove && (
                <button
                  type="button"
                  className="actor-editor-remove"
                  onClick={() => setConfirmingRemove(true)}
                  disabled={saving}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Remove profile
                </button>
              )}

              <button
                type="button"
                className="actor-editor-cancel"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="actor-editor-save"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <LoaderCircle
                      className="actor-editor-save-spinner"
                      size={16}
                    />
                    Saving profile...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save profile
                  </>
                )}
              </button>
            </div>
          </footer>
        </form>
      </section>

      {mergeOpen && (
        <ActorMergeDialog
          personId={personId}
          actorName={actorName}
          onClose={() => setMergeOpen(false)}
          onMerged={async (result) => {
            setMergeOpen(false);
            await onMerged?.(result);
          }}
        />
      )}

      {picking && (
        <ActorAlbumPicker
          personId={personId}
          title={picking === "hero" ? "Choose a hero image" : "Choose a portrait"}
          onClose={() => setPicking("")}
          onPick={(pick) => {
            if (picking === "hero") {
              handleHeroFileChange(null);
              setHeroPick(pick);
            } else {
              handlePortraitFileChange(null);
              setPortraitPick(pick);
            }
            setPicking("");
          }}
        />
      )}
    </div>
  );
}

export default ActorProfileEditor;
