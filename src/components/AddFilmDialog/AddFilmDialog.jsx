import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, FilePlus2, FolderOpen, Library } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import FolderBrowser from "../FolderBrowser/FolderBrowser";
import cineToast from "../CineToast/CineToast";
import { addFilm, searchFilm } from "../../service/addFilmApi";
import { getAllCollections } from "../../service/collectionApi";
import { collectionType } from "../../service/collectionTypes";
import "./AddFilmDialog.css";

// Room for the list before it opens upwards instead.
const LIST_HEIGHT = 214;

/** Where the list floats: under the field, or over it near the foot of the window. */
function placeBy(field) {
  const { left, width, top, bottom } = field.getBoundingClientRect();
  const below = window.innerHeight - bottom;
  return below < LIST_HEIGHT && top > below
    ? { left, width, bottom: window.innerHeight - top + 6 }
    : { left, width, top: bottom + 6 };
}

/** The collection to add to. The list floats above the dialog, which keeps its size. */
function CollectionPicker({ collections, chosen, onChoose }) {
  // Where the open list sits; null while it is closed.
  const [place, setPlace] = useState(null);
  const open = place !== null;
  const triggerRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    listRef.current.querySelector('[aria-checked="true"]')?.focus();

    const outside = (target) =>
      !listRef.current.contains(target) && !triggerRef.current.contains(target);
    const onPointerDown = (event) => {
      if (outside(event.target)) setPlace(null);
    };
    // The list does not follow its field, so scrolling or resizing closes it.
    const onMove = (event) => {
      if (!listRef.current.contains(event.target)) setPlace(null);
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const close = () => {
    setPlace(null);
    triggerRef.current.focus();
  };

  const onKeyDown = (event) => {
    if (!open || (event.key !== "Escape" && event.key !== "Tab")) return;
    // Closes the list only, not the dialog. Tab goes back to the field, not off the page.
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  const title = collections?.find((item) => item.id === chosen)?.title;

  return (
    <div className="addfilm-field" onKeyDown={onKeyDown}>
      <span className="addfilm-label" id="addfilm-collection">
        Collection
      </span>
      <button
        type="button"
        ref={triggerRef}
        className="addfilm-select"
        aria-expanded={open}
        aria-describedby="addfilm-collection"
        disabled={!collections?.length}
        onClick={() => setPlace(open ? null : placeBy(triggerRef.current))}
      >
        <Library size={17} strokeWidth={1.6} aria-hidden="true" />
        <span>{title ?? (collections ? "No movie collections" : "Loading...")}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <ul
            ref={listRef}
            className="addfilm-options"
            style={place}
            role="radiogroup"
            aria-labelledby="addfilm-collection"
          >
            {collections.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={chosen === item.id}
                  className="addfilm-option"
                  onClick={() => {
                    onChoose(item.id);
                    close();
                  }}
                >
                  <span>{item.title}</span>
                  <Check size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}

/** Adds a video file to a movie collection with its details from TMDB, without the assistant. */
function AddFilmDialog({ onClose, onAdded }) {
  // Movie collections only; null while they load.
  const [collections, setCollections] = useState(null);
  const [chosen, setChosen] = useState("");
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ path: "", title: "", year: "" });
  // The matches TMDB offered; null while the file is still being chosen.
  const [plan, setPlan] = useState(null);
  const [picked, setPicked] = useState(null);
  const [browsing, setBrowsing] = useState(false);
  // A move goes on at the server, so the dialog stays until it has answered.
  const busy = useRef(false);

  const change = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  useEffect(() => {
    let cancelled = false;

    getAllCollections()
      .then((all) => {
        if (cancelled) return;
        const movies = all.filter((item) => collectionType(item).filmFeatures);
        setCollections(movies);
        setChosen(movies[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setLoadError("Your collections couldn't be loaded.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const close = () => {
    if (!busy.current) onClose();
  };

  const submit = async () => {
    busy.current = true;
    try {
      if (!plan) {
        const found = await searchFilm({ ...form, collectionId: chosen });
        setPlan(found);
        setPicked(found.candidates[0].tmdbId);
        return;
      }

      const { message } = await addFilm(plan.token, picked);
      cineToast.success(message, { title: "Film added", duration: 8000 });
      onAdded();
    } finally {
      busy.current = false;
    }
  };

  // The browser lists files only to the computer CineBox runs on.
  const folderOfPath = form.path.replace(/[\\/][^\\/]*$/, "\\");

  return (
    <>
      <CineDialog
        icon={FilePlus2}
        title="Add a film"
        note={
          plan
            ? `Pick the right film. "${plan.fileName}" will be moved, not copied, into "${plan.collectionTitle}".`
            : `Choose a video file that is not yet in a collection. Its details come from TMDB.`
        }
        submitLabel={plan ? "Add film" : "Search TMDB"}
        busyLabel={plan ? "Moving the file..." : "Searching..."}
        submitDisabled={plan ? picked === null : !form.path.trim() || !chosen}
        extra={plan ? { label: "Back", onClick: async () => setPlan(null) } : undefined}
        onSubmit={submit}
        onClose={close}
      >
        {plan ? (
          <div className="addfilm-matches" role="radiogroup" aria-label="Films found on TMDB">
            {plan.candidates.map((candidate) => (
              <label key={candidate.tmdbId} className="addfilm-match">
                <input
                  type="radio"
                  name="addfilm-match"
                  checked={picked === candidate.tmdbId}
                  onChange={() => setPicked(candidate.tmdbId)}
                />
                <span>
                  <strong>
                    {candidate.title}
                    {candidate.year ? ` (${candidate.year})` : ""}
                  </strong>
                  {candidate.overview && <small>{candidate.overview}</small>}
                </span>
              </label>
            ))}
          </div>
        ) : (
          <>
            <div className="addfilm-field">
              <label htmlFor="addfilm-path">Video file</label>
              <div className="addfilm-path">
                <FolderOpen size={18} aria-hidden="true" />
                <input
                  id="addfilm-path"
                  value={form.path}
                  onChange={change("path")}
                  placeholder="D:\Downloads\film.mkv"
                  autoComplete="off"
                  spellCheck="false"
                />
                <button type="button" onClick={() => setBrowsing(true)}>
                  Browse
                </button>
              </div>
            </div>
            <div className="addfilm-row">
              <div className="addfilm-field">
                <label htmlFor="addfilm-title">Title (optional)</label>
                <input
                  id="addfilm-title"
                  value={form.title}
                  onChange={change("title")}
                  placeholder="Taken from the file name"
                  maxLength={200}
                />
              </div>
              <div className="addfilm-field">
                <label htmlFor="addfilm-year">Year</label>
                <input
                  id="addfilm-year"
                  value={form.year}
                  onChange={change("year")}
                  inputMode="numeric"
                  pattern="(19|20)[0-9]{2}"
                  title="A year such as 1999"
                  maxLength={4}
                />
              </div>
            </div>
            <CollectionPicker collections={collections} chosen={chosen} onChoose={setChosen} />
            <p className="addfilm-hint">
              {loadError ||
                (collections
                  ? "The film gets a folder of its own inside the collection."
                  : "Loading your collections...")}
            </p>
          </>
        )}
      </CineDialog>

      {/* Beside the dialog, not inside it, so the dialog's focus trap leaves it alone. */}
      {browsing && (
        <FolderBrowser
          videos
          start={form.path.trim() ? folderOfPath : ""}
          onPick={(path) => {
            setForm({ ...form, path });
            setBrowsing(false);
          }}
          onClose={() => setBrowsing(false)}
        />
      )}
    </>
  );
}

export default AddFilmDialog;
