import { useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
} from "lucide-react";
import studioBannerApi from "../../service/studioBannerApi";
import cineToast from "../CineToast/CineToast";
import FolderBrowser from "../FolderBrowser/FolderBrowser";
import PositionPreview from "./PositionPreview";
import useStudioImports, {
  announceImport,
  describeImport,
  isImporting,
} from "./useStudioImports";
import { DEFAULT_POSITION, roundPosition, samePosition } from "./position";

/**
 * The folder side of the banner dialog: choose a folder, step through its
 * pictures and set where each one sits. `body` goes in the dialog, `browser`
 * beside it, and `save` is what the dialog's button does.
 */
function useFolderBanner({ studio, active, frameWidth, onChanged, onSaved }) {
  const [pictures, setPictures] = useState(null);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  // Positions by picture: as stored, and as moved but not yet saved.
  const [stored, setStored] = useState({});
  const [drafts, setDrafts] = useState({});
  const [version, setVersion] = useState(0);

  const { id, folderChosen, hasPictures, pictureId: shownFirst } = studio;

  useEffect(() => {
    if (!active || !hasPictures) return;
    let current = true;

    studioBannerApi
      .getPictures(id)
      .then((list) => {
        if (!current) return;
        setPictures(list);
        setIndex(Math.max(0, list.indexOf(shownFirst)));
      })
      .catch((err) => current && setError(err.message));

    return () => {
      current = false;
    };
    // `version` reloads the list after another folder is chosen.
  }, [id, active, hasPictures, version]); // eslint-disable-line react-hooks/exhaustive-deps

  // When an import ends, the new pictures are listed and the page picks again.
  const imports = useStudioImports((job) => {
    if (job.studioId !== id) return;
    setVersion((value) => value + 1);
    studioBannerApi
      .getStudio(id)
      .then(onChanged)
      .catch((err) => setError(err.message));
  });
  const job = imports.jobs.find((each) => each.studioId === id);
  const importing = isImporting(job);

  const picture = hasPictures ? pictures?.[index] : null;
  const known = picture ? stored[picture] : null;

  useEffect(() => {
    if (!picture || known) return;
    let current = true;

    studioBannerApi
      .getPicturePosition(id, picture)
      // A file that is not really a picture has no position; the preview says so.
      .catch(() => DEFAULT_POSITION)
      .then((position) => {
        if (current) setStored((all) => ({ ...all, [picture]: position }));
      });

    return () => {
      current = false;
    };
  }, [id, picture, known]);

  const changed = Object.entries(drafts).filter(
    ([key, position]) =>
      stored[key] && !samePosition(roundPosition(position), stored[key]),
  );

  const step = (by) =>
    setIndex((value) => (value + by + pictures.length) % pictures.length);

  const toggleIncluded = async () => {
    const excluded = !known.excluded;
    setChoosing(true);
    setError("");
    try {
      await studioBannerApi.excludePicture(id, picture, excluded);
      setStored((all) => ({
        ...all,
        [picture]: { ...all[picture], excluded },
      }));
      // The page behind picks again, so a left-out picture does not stay up.
      onChanged(await studioBannerApi.getStudio(id));
    } catch (err) {
      setError(err.message);
    } finally {
      setChoosing(false);
    }
  };

  const chooseFolder = async (folder) => {
    setBrowsing(false);
    setChoosing(true);
    setError("");
    try {
      announceImport(await studioBannerApi.useFolder(id, folder));
    } catch (err) {
      setError(err.message);
    } finally {
      setChoosing(false);
    }
  };

  const save = async () => {
    for (const [key, position] of changed) {
      await studioBannerApi.repositionPicture(id, key, roundPosition(position));
    }
    if (!folderChosen) await studioBannerApi.useImported(id);
    cineToast.success(
      !folderChosen
        ? "The imported pictures take turns again."
        : changed.length === 1
          ? "Position saved."
          : "Positions saved.",
      { title: studio.name },
    );

    // A left-out picture is not put on the page.
    if (stored[picture].excluded) {
      onSaved(await studioBannerApi.getStudio(id));
      return;
    }

    // Show the picture being looked at, so the result can be seen.
    const position = roundPosition(drafts[picture] ?? stored[picture]);
    onSaved({
      ...studio,
      folderChosen: true,
      bannerUrl: `${studioBannerApi.pictureUrl(id, picture)}?v=${Date.now()}`,
      pictureId: picture,
      bannerPositionX: position.x,
      bannerPositionY: position.y,
    });
  };

  const body = (
    <>
      {error && (
        <div className="studio-editor-error" role="alert">
          <AlertCircle size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {picture && known ? (
        <div className={known.excluded ? "studio-editor-excluded" : undefined}>
          <PositionPreview
            key={picture}
            src={studioBannerApi.pictureUrl(id, picture)}
            position={drafts[picture] ?? known}
            onChange={(position) =>
              setDrafts((all) => ({ ...all, [picture]: position }))
            }
            frameWidth={frameWidth}
          />
        </div>
      ) : (
        <div className="studio-editor-preview studio-editor-preview-empty">
          <span className="studio-editor-placeholder" role="status">
            <FolderOpen size={28} strokeWidth={1.4} aria-hidden="true" />
            {importing
              ? "Pictures appear here when the import ends"
              : !hasPictures
                ? "No pictures imported yet"
                : pictures?.length === 0
                  ? "The imported pictures are not available right now"
                  : "Loading pictures…"}
          </span>
        </div>
      )}

      {picture && pictures.length > 1 && (
        <div className="studio-editor-pager">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous picture"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span role="status">
            {index + 1} of {pictures.length}
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next picture"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {picture && known && (
        <button
          type="button"
          role="switch"
          aria-checked={!known.excluded}
          className="studio-editor-include"
          onClick={toggleIncluded}
          disabled={choosing}
        >
          <span>
            Show as backdrop
            <small>
              {known.excluded
                ? "This picture is left out. It stays imported."
                : "This picture takes its turn on the page."}
            </small>
          </span>
          <span className="studio-editor-switch" aria-hidden="true" />
        </button>
      )}

      {job && (
        <div className="studio-editor-import">
          <div className="studio-editor-import-row">
            <span role="status">{describeImport(job)}</span>
            {importing && (
              <button
                type="button"
                onClick={() => imports.dismiss(id)}
                aria-label="Stop the import"
              >
                Stop
              </button>
            )}
          </div>
          {importing && (
            <>
              <progress
                max={job.total}
                value={job.done}
                aria-label="Import progress"
              />
              <small>You can close this window; the import carries on.</small>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className="studio-editor-choose"
        onClick={() => setBrowsing(true)}
        disabled={choosing || importing}
      >
        <FolderOpen size={15} strokeWidth={1.6} aria-hidden="true" />
        {hasPictures ? "Import more pictures" : "Import from folder"}
      </button>

      <p className="studio-editor-note">
        CineBox saves an encrypted copy of each picture and shows a random one
        each visit. Your folder is only read: delete the originals yourself once
        you have checked the import. Sub-folders are not included.
      </p>
    </>
  );

  return {
    body,
    browser: browsing && (
      <FolderBrowser
        start=""
        onPick={chooseFolder}
        onClose={() => setBrowsing(false)}
      />
    ),
    browsing,
    importing,
    save,
    canSave: Boolean(picture) && (!folderChosen || changed.length > 0),
    submitLabel:
      picture && !folderChosen
        ? "Use imported pictures"
        : changed.length > 1
          ? `Save ${changed.length} positions`
          : "Save position",
  };
}

export default useFolderBanner;
