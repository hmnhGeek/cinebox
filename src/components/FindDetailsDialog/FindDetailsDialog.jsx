import { useRef, useState } from "react";
import { ChevronDown, DatabaseZap, ScanSearch } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import cineToast from "../CineToast/CineToast";
import Picker from "../Picker/Picker";
import { useProviderSearch } from "../ProviderSearch/providerSearch";
import {
  applyDetails,
  findPictureUrl,
  previewDetails,
  searchDetails,
} from "../../service/findDetailsApi";
import "../AddFilmDialog/AddFilmDialog.css";
import "./FindDetailsDialog.css";

const LIST_CHOICES = [
  { value: "keep", label: "Keep" },
  { value: "add", label: "Add" },
  { value: "replace", label: "Replace" },
];

const shown = (values, list) => (values.length === 0 ? "Empty" : values.join(list ? ", " : " "));

/** Finds details for a film already in the library, showing every change before it is made. */
function FindDetailsDialog({ mediaItemId, title, year, onClose, onApplied }) {
  const { providers, provider, setProviderId, filters, setFilters, searches, extraFields, asked } =
    useProviderSearch();
  const [form, setForm] = useState({ title: title ?? "", year: year ? String(year) : "" });
  const [showFilters, setShowFilters] = useState(false);
  // Search, then matches, then the preview of one of them.
  const [matches, setMatches] = useState(null);
  const [picked, setPicked] = useState(null);
  const [preview, setPreview] = useState(null);
  const [take, setTake] = useState([]);
  const [lists, setLists] = useState({});
  const busy = useRef(false);

  const change = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const toggle = (key) =>
    setTake((now) => (now.includes(key) ? now.filter((item) => item !== key) : [...now, key]));

  const submit = async () => {
    busy.current = true;
    try {
      if (!matches) {
        const found = await searchDetails(mediaItemId, {
          providerId: provider.id,
          title: searches("title") ? form.title.trim() : "",
          year: searches("year") && form.year ? Number(form.year) : null,
          filters: asked(),
        });
        if (!found.token) throw new Error(found.message);
        setMatches(found);
        setPicked(found.candidates[0].id);
      } else if (!preview) {
        const next = await previewDetails(mediaItemId, matches.token, picked);
        const items = [...next.rows, ...next.pictures];
        setTake(items.filter((item) => !item.list && item.selected).map((item) => item.key));
        setLists(
          Object.fromEntries(
            next.rows.filter((row) => row.list).map((row) => [row.key, row.selected ? "replace" : "keep"]),
          ),
        );
        setPreview(next);
      } else {
        const changed = Object.fromEntries(
          Object.entries(lists).filter(([, choice]) => choice !== "keep"),
        );
        const { message, metadata } = await applyDetails(mediaItemId, preview.token, take, changed);
        cineToast.success(message, { duration: 7000 });
        onApplied(metadata);
      }
    } finally {
      busy.current = false;
    }
  };

  const back = async () => (preview ? setPreview(null) : setMatches(null));
  const chosen = take.length + Object.values(lists).filter((choice) => choice !== "keep").length;
  const nothingNew = preview && preview.rows.length === 0 && preview.pictures.length === 0;

  return (
    <CineDialog
      icon={ScanSearch}
      wide={Boolean(preview)}
      title="Find details"
      note={
        preview
          ? `From ${provider.name}: ${preview.title}. Only what you tick is changed; replaced pictures are kept.`
          : matches
            ? "Pick the right film. Nothing changes until you have seen it."
            : "Search a provider for this film. Its video is never moved or renamed."
      }
      submitLabel={preview ? "Apply changes" : matches ? "Preview" : `Search ${provider.name}`}
      busyLabel={preview ? "Applying..." : matches ? "Fetching..." : "Searching..."}
      submitDisabled={preview ? chosen === 0 : matches ? picked === null : false}
      extra={matches ? { label: "Back", onClick: back } : undefined}
      onSubmit={submit}
      onClose={() => {
        if (!busy.current) onClose();
      }}
    >
      {!matches && (
        <>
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
                <label htmlFor="find-title">Title</label>
                <input id="find-title" value={form.title} onChange={change("title")} maxLength={200} />
              </div>
            )}
            {searches("year") && (
              <div className="addfilm-field">
                <label htmlFor="find-year">Year</label>
                <input
                  id="find-year"
                  value={form.year}
                  onChange={change("year")}
                  inputMode="numeric"
                  pattern="(18|19|20)[0-9]{2}"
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
                  <label htmlFor={`find-filter-${key}`}>{label}</label>
                  <input
                    id={`find-filter-${key}`}
                    value={filters[key] ?? ""}
                    onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}
                    placeholder={hint}
                    maxLength={500}
                  />
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {matches && !preview && (
        <div className="addfilm-matches" role="radiogroup" aria-label="Matches">
          {matches.candidates.map((candidate) => (
            <label key={candidate.id} className="addfilm-match">
              <input
                type="radio"
                name="find-match"
                checked={picked === candidate.id}
                onChange={() => setPicked(candidate.id)}
              />
              {candidate.picture && (
                <img
                  src={findPictureUrl(mediaItemId, { token: matches.token, id: candidate.id })}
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
      )}

      {nothingNew && <p className="addfilm-hint">This match has nothing you don't already have.</p>}

      {preview?.pictures.map((picture) => (
        <section key={picture.key} className="find-picture">
          <label className="find-check">
            <input type="checkbox" checked={take.includes(picture.key)} onChange={() => toggle(picture.key)} />
            <span>Use the new {picture.label.toLowerCase()}</span>
          </label>
          <div className={`find-sides is-${picture.key}`}>
            {[true, false].map((current) => (
              <figure key={String(current)}>
                {current && !picture.hasCurrent ? (
                  <div className="find-empty">None</div>
                ) : (
                  <img
                    src={findPictureUrl(mediaItemId, {
                      token: preview.token,
                      kind: picture.key,
                      current,
                    })}
                    alt={`${current ? "Current" : "New"} ${picture.label.toLowerCase()}`}
                  />
                )}
                <figcaption>{current ? "Now" : "New"}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}

      {preview?.rows.map((row) => (
        <section key={row.key} className="find-row">
          {row.list ? (
            <div className="find-list-head">
              <strong>{row.label}</strong>
              <div className="find-segments" role="radiogroup" aria-label={row.label}>
                {LIST_CHOICES.map((choice) => (
                  <label key={choice.value}>
                    <input
                      type="radio"
                      name={`find-${row.key}`}
                      checked={lists[row.key] === choice.value}
                      onChange={() => setLists({ ...lists, [row.key]: choice.value })}
                    />
                    <span>{choice.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <label className="find-check">
              <input type="checkbox" checked={take.includes(row.key)} onChange={() => toggle(row.key)} />
              <strong>{row.label}</strong>
            </label>
          )}
          <div className="find-sides">
            <p className={row.current.length === 0 ? "is-empty" : ""}>
              <small>Now</small>
              {shown(row.current, row.list)}
            </p>
            <p className="is-new">
              <small>New</small>
              {shown(row.found, row.list)}
            </p>
          </div>
        </section>
      ))}
    </CineDialog>
  );
}

export default FindDetailsDialog;
