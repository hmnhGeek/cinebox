import { useEffect, useRef, useState } from "react";
import { ChevronDown, DatabaseZap, FilePlus2, FolderOpen, Library } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import FolderBrowser from "../FolderBrowser/FolderBrowser";
import cineToast from "../CineToast/CineToast";
import Picker from "../Picker/Picker";
import { addFilm, matchPictureUrl, searchFilm } from "../../service/addFilmApi";
import { getProviders } from "../../service/providerApi";
import { getAllCollections } from "../../service/collectionApi";
import { collectionType } from "../../service/collectionTypes";
import "./AddFilmDialog.css";

// The optional search fields a provider may declare, beyond title and year.
const FILTERS = [
  { key: "id", label: "ID or page address" },
  { key: "code", label: "Catalogue number" },
  { key: "actors", label: "Actors", hint: "Separate with commas" },
  { key: "director", label: "Director" },
  { key: "studio", label: "Studio" },
  { key: "genres", label: "Genres", hint: "Separate with commas" },
  { key: "tags", label: "Tags", hint: "Separate with commas" },
  { key: "country", label: "Country" },
  { key: "language", label: "Language" },
];

const TMDB = { id: "tmdb", name: "TMDB", searchFields: ["title", "year", "id"] };

/* TMDB is always offered, so that a missing key is explained; others once they work. */
const offered = (provider) =>
  provider.builtIn || provider.status === "READY" || provider.status === "ERROR";

/** Adds a video file to a movie collection with its details from a metadata provider. */
function AddFilmDialog({ onClose, onAdded }) {
  // Movie collections only; null while they load.
  const [collections, setCollections] = useState(null);
  const [chosen, setChosen] = useState("");
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ path: "", title: "", year: "" });
  const [providers, setProviders] = useState([TMDB]);
  const [providerId, setProviderId] = useState(TMDB.id);
  const [filters, setFilters] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  // The matches the provider offered; null while the file is still being chosen.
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

  useEffect(() => {
    let cancelled = false;

    // Without the list, TMDB still works.
    getProviders()
      .then(({ providers: all }) => {
        if (cancelled) return;
        const usable = all.filter(offered);
        setProviders(usable);
        setProviderId((usable.find((item) => item.status === "READY") ?? usable[0]).id);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const provider = providers.find((item) => item.id === providerId) ?? TMDB;
  const searches = (field) => provider.searchFields.includes(field);
  const extraFields = FILTERS.filter((filter) => searches(filter.key));

  const close = () => {
    if (!busy.current) onClose();
  };

  const submit = async () => {
    busy.current = true;
    try {
      if (!plan) {
        // Only what this provider asks for, whatever was typed for another.
        const asked = Object.fromEntries(
          extraFields.map(({ key }) => [key, filters[key]?.trim() || null]),
        );
        const found = await searchFilm({
          path: form.path,
          title: searches("title") ? form.title : "",
          year: searches("year") ? form.year : "",
          collectionId: chosen,
          providerId: provider.id,
          filters: asked,
        });
        setPlan(found);
        setPicked(found.candidates[0].id);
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
            : `Choose a video file that is not yet in a collection. Its details come from ${provider.name}.`
        }
        submitLabel={plan ? "Add film" : `Search ${provider.name}`}
        busyLabel={plan ? "Moving the file..." : "Searching..."}
        submitDisabled={plan ? picked === null : !form.path.trim() || !chosen}
        extra={plan ? { label: "Back", onClick: async () => setPlan(null) } : undefined}
        onSubmit={submit}
        onClose={close}
      >
        {plan ? (
          <div className="addfilm-matches" role="radiogroup" aria-label={`Films found on ${provider.name}`}>
            {plan.candidates.map((candidate) => (
              <label key={candidate.id} className="addfilm-match">
                <input
                  type="radio"
                  name="addfilm-match"
                  checked={picked === candidate.id}
                  onChange={() => setPicked(candidate.id)}
                />
                {candidate.picture && (
                  <img
                    src={matchPictureUrl(plan.token, candidate.id)}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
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
            {providers.length > 1 && (
              <Picker
                label="Details from"
                icon={DatabaseZap}
                options={providers.map((item) => ({ id: item.id, title: item.name }))}
                chosen={provider.id}
                onChoose={setProviderId}
              />
            )}
            <div className="addfilm-row">
              {searches("title") && (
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
              )}
              {searches("year") && (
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
              )}
            </div>
            {extraFields.length > 0 && (
              <button
                type="button"
                className="addfilm-more"
                aria-expanded={showFilters}
                onClick={() => setShowFilters(!showFilters)}
              >
                More filters
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            )}
            {showFilters && extraFields.length > 0 && (
              <div className="addfilm-filters">
                {extraFields.map(({ key, label, hint }) => (
                  <div className="addfilm-field" key={key}>
                    <label htmlFor={`addfilm-filter-${key}`}>{label}</label>
                    <input
                      id={`addfilm-filter-${key}`}
                      value={filters[key] ?? ""}
                      onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}
                      placeholder={hint}
                      maxLength={500}
                    />
                  </div>
                ))}
              </div>
            )}
            <Picker
              label="Collection"
              icon={Library}
              options={collections}
              chosen={chosen}
              onChoose={setChosen}
              emptyText="No movie collections"
            />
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
