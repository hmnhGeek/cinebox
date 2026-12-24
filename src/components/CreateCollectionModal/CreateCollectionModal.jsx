import { useState } from "react";
import { Formik } from "formik";
import { useNavigate } from "react-router-dom";
import { Clapperboard, Film, Images, X, FolderOpen } from "lucide-react";
import { createPhotoCollection } from "../../service/photoApi";
import FolderBrowser from "../FolderBrowser/FolderBrowser";
import "./CreateCollectionModal.css";

const CreateCollectionModal = ({
  isOpen,
  onClose,
  onCreate,
  onPhotoCreated,
  initialKind = "movies",
}) => {
  const navigate = useNavigate();
  const [browsing, setBrowsing] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (values, { setSubmitting, setStatus }) => {
    setStatus(null);

    try {
      if (values.kind === "photos") {
        // Photo collections live apart from movie collections; nothing movie-related is touched.
        const created = await createPhotoCollection({
          name: values.title.trim(),
          folder: values.folder.trim(),
          description: values.description.trim(),
        });

        onClose();

        // Where the collection list is on screen, it adds the new card itself.
        if (onPhotoCreated) {
          onPhotoCreated(created);
        } else {
          navigate(`/photos/${created.id}`);
        }

        return;
      }

      await onCreate({
        title: values.title.trim(),
        tagline: values.tagline.trim(),
        folder: values.folder.trim(),
        type: values.kind === "videos" ? "VIDEOS" : "MOVIES",
      });

      onClose();
    } catch (error) {
      setStatus(error.message || "Failed to create collection.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content collection-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="collection-modal-title"
      >
        <div className="modal-header">
          <div className="collection-modal-heading">
            <div className="collection-modal-icon">
              <Clapperboard size={21} />
            </div>

            <div>
              <h2 id="collection-modal-title">Create Collection</h2>
              <p className="collection-description">
                Build a home for the movies, videos or photos you love.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="close-button"
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </div>

        <Formik
          initialValues={{
            kind: initialKind,
            title: "",
            tagline: "",
            description: "",
            folder: "",
          }}
          validate={(values) => {
            const errors = {};

            if (!values.title.trim()) {
              errors.title = "Please enter a collection title.";
            }

            if (!values.folder.trim()) {
              errors.folder = "Please enter a folder path.";
            }

            return errors;
          }}
          onSubmit={handleSubmit}
        >
          {({
            values,
            errors,
            touched,
            handleChange,
            handleBlur,
            handleSubmit,
            setFieldValue,
            isSubmitting,
            status,
          }) => (
            <form onSubmit={handleSubmit}>
              <div className="collection-field">
                <span className="collection-type-label" id="collection-type-label">
                  Type
                </span>

                <div
                  className="collection-type"
                  role="radiogroup"
                  aria-labelledby="collection-type-label"
                >
                  {[
                    { id: "movies", label: "Movies", Icon: Clapperboard },
                    { id: "videos", label: "Videos", Icon: Film },
                    { id: "photos", label: "Photos", Icon: Images },
                  ].map(({ id, label, Icon }) => (
                    <button
                      type="button"
                      key={id}
                      role="radio"
                      aria-checked={values.kind === id}
                      className={`collection-type-option${
                        values.kind === id ? " is-selected" : ""
                      }`}
                      // Keep focus in the title field, so picking a type does not
                      // flag the still-empty title as an error.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => setFieldValue("kind", id)}
                      disabled={isSubmitting}
                    >
                      <Icon size={17} aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="collection-field">
                <label htmlFor="collection-title">Collection title</label>

                <input
                  type="text"
                  id="collection-title"
                  name="title"
                  placeholder={
                    values.kind === "photos"
                      ? "e.g. Family, Travel"
                      : values.kind === "videos"
                        ? "e.g. Home videos, Downloads"
                        : "e.g. Movies, Documentaries"
                  }
                  value={values.title}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoFocus
                />

                {touched.title && errors.title && (
                  <p className="collection-error">{errors.title}</p>
                )}
              </div>

              {values.kind !== "photos" && (
              <div className="collection-field">
                <label htmlFor="collection-tagline">
                  Tagline <span className="collection-optional">Optional</span>
                </label>

                <input
                  type="text"
                  id="collection-tagline"
                  name="tagline"
                  placeholder="A collection worth coming back to"
                  value={values.tagline}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  maxLength={300}
                />

                <p className="collection-help">
                  A short description displayed beneath your collection title.
                </p>
              </div>
              )}

              {values.kind === "photos" && (
                <div className="collection-field">
                  <label htmlFor="collection-description">
                    Description{" "}
                    <span className="collection-optional">Optional</span>
                  </label>

                  <textarea
                    id="collection-description"
                    name="description"
                    rows={3}
                    placeholder="Where and when these photos were taken"
                    value={values.description}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    maxLength={200}
                  />

                  <p className="collection-help">
                    A few lines shown on the collection page.
                  </p>
                </div>
              )}

              <div className="collection-field">
                <label htmlFor="collection-folder">System folder path</label>

                <div className="collection-folder-input">
                  <FolderOpen size={18} aria-hidden="true" />

                  <input
                    type="text"
                    id="collection-folder"
                    name="folder"
                    placeholder={
                      values.kind === "photos" ? "e.g. D:\\Photos" : "e.g. D:\\Movies"
                    }
                    value={values.folder}
                    onChange={handleChange}
                    onBlur={handleBlur}
                  />

                  <button
                    type="button"
                    className="collection-browse"
                    onClick={() => setBrowsing(true)}
                    disabled={isSubmitting}
                  >
                    Browse
                  </button>
                </div>

                {browsing && (
                  <FolderBrowser
                    start={values.folder}
                    onClose={() => setBrowsing(false)}
                    onPick={(path) => {
                      setFieldValue("folder", path);
                      setBrowsing(false);
                    }}
                  />
                )}

                <p className="collection-help">
                  {values.kind === "photos"
                    ? "Every folder inside it becomes an album automatically. Your photos are never changed; small thumbnails are saved in a hidden folder beside them."
                    : values.kind === "videos"
                      ? "Every video inside it and its folders is listed together. Your videos are never changed; small thumbnails are saved in hidden folders beside them."
                      : "Enter the absolute path accessible to your backend."}
                </p>

                {touched.folder && errors.folder && (
                  <p className="collection-error">{errors.folder}</p>
                )}
              </div>

              {status && (
                <p className="collection-error" role="alert">
                  {status}
                </p>
              )}

              <div className="collection-actions">
                <button
                  type="button"
                  className="collection-cancel"
                  onClick={onClose}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>

                <button
                  className="collection-create"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Creating..." : "Create Collection"}
                </button>
              </div>
            </form>
          )}
        </Formik>
      </div>
    </div>
  );
};

export default CreateCollectionModal;
