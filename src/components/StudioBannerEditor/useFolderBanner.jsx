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

  const { id, folderChosen, pictureId: shownFirst } = studio;

  useEffect(() => {
    if (!active || !folderChosen) return;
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
  }, [id, active, folderChosen, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const picture = folderChosen ? pictures?.[index] : null;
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

  const toggleThumbnail = async () => {
    const chosen = !known.thumbnail;
    setChoosing(true);
    setError("");
    try {
      await studioBannerApi.useAsThumbnail(id, picture, chosen);
      // Only one picture can be the thumbnail.
      setStored((all) =>
        Object.fromEntries(
          Object.entries(all).map(([key, position]) => [
            key,
            { ...position, thumbnail: key === picture && chosen },
          ]),
        ),
      );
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
      const updated = await studioBannerApi.useFolder(id, folder);
      setPictures(null);
      setStored({});
      setDrafts({});
      setVersion((value) => value + 1);
      onChanged(updated);
      cineToast.success("A different picture shows each time.", {
        title: studio.name,
      });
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
    cineToast.success(
      changed.length === 1 ? "Position saved." : "Positions saved.",
      { title: studio.name },
    );

    // A left-out picture is not put on the page.
    if (stored[picture].excluded) {
      onSaved(studio);
      return;
    }

    // Show the picture being looked at, so the result can be seen.
    const position = roundPosition(drafts[picture] ?? stored[picture]);
    onSaved({
      ...studio,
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
            {!folderChosen
              ? "No folder chosen"
              : pictures?.length === 0
                ? "The chosen folder has no pictures available right now"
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
                ? "This picture is left out. Your file is kept."
                : "This picture takes its turn on the page."}
            </small>
          </span>
          <span className="studio-editor-switch" aria-hidden="true" />
        </button>
      )}

      {picture && known && (
        <button
          type="button"
          role="switch"
          aria-checked={known.thumbnail}
          className="studio-editor-include"
          onClick={toggleThumbnail}
          disabled={choosing}
        >
          <span>
            Use as search thumbnail
            <small>
              {known.thumbnail
                ? "Search shows this picture for the studio."
                : "Without a choice, search shows the first picture by name."}
            </small>
          </span>
          <span className="studio-editor-switch" aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        className="studio-editor-choose"
        onClick={() => setBrowsing(true)}
        disabled={choosing}
      >
        <FolderOpen size={15} strokeWidth={1.6} aria-hidden="true" />
        {folderChosen ? "Change folder" : "Choose folder"}
      </button>

      <p className="studio-editor-note">
        Each visit shows a random picture from the folder. Your files are only
        read. Sub-folders are not included.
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
    save,
    canSave: Boolean(picture) && changed.length > 0,
    submitLabel:
      changed.length > 1 ? `Save ${changed.length} positions` : "Save position",
  };
}

export default useFolderBanner;
