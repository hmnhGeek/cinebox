import { useState } from "react";
import { Ticket } from "lucide-react";
import CineDialog from "../../components/CineDialog/CineDialog";
import {
  addWishByHand,
  addWishFromSearch,
  matchPictureUrl,
  searchWishFilms,
} from "../../service/wishlistApi";
import Poster from "./Poster";

const MAX_PICTURES = 16 * 1024 * 1024;
const EMPTY = { title: "", year: "", link: "", note: "", poster: null, backdrop: null };

/** Search a provider first; add by hand what no provider lists. */
function AddWishDialog({ onAdded, onClose }) {
  const [byHand, setByHand] = useState(false);
  const [title, setTitle] = useState("");
  const [matches, setMatches] = useState(null);
  const [link, setLink] = useState("");
  const [adding, setAdding] = useState(null);
  const [error, setError] = useState("");
  const [fields, setFields] = useState(EMPTY);

  const set = (name) => (event) => {
    const value = name === "poster" || name === "backdrop"
      ? event.target.files[0] ?? null
      : event.target.value;
    setFields((current) => ({ ...current, [name]: value }));
  };

  const submit = async () => {
    if (!byHand) {
      setError("");
      setMatches(await searchWishFilms(title));
      return;
    }
    const size = (fields.poster?.size ?? 0) + (fields.backdrop?.size ?? 0);
    if (size > MAX_PICTURES) {
      throw new Error("The two pictures together must be 16 MB or smaller.");
    }
    await addWishByHand(fields);
    onAdded();
  };

  const pick = async (match) => {
    setAdding(match.index);
    setError("");
    try {
      const entry = await addWishFromSearch(matches.token, match.index, link);
      onAdded(match.hasPoster && !entry.poster);
    } catch (failure) {
      setError(failure.message);
      setAdding(null);
    }
  };

  const picture = (name, label, hint) => (
    <label className={`wishlist-drop ${name === "poster" ? "is-tall" : ""}`}>
      <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={set(name)} />
      <b>{label}</b>
      <span>{fields[name]?.name ?? hint}</span>
    </label>
  );

  return (
    <CineDialog
      icon={Ticket}
      title={byHand ? "Add it yourself" : "Add to wishlist"}
      note={byHand ? "Only the title is needed." : "Search for the film you want."}
      submitLabel={byHand ? "Add to wishlist" : "Search"}
      busyLabel={byHand ? "Adding..." : "Searching..."}
      submitDisabled={adding !== null || !(byHand ? fields.title : title).trim()}
      extra={{
        label: byHand ? "Back to search" : "Add it yourself",
        tone: "secondary",
        onClick: () => {
          if (!byHand) setFields((current) => ({ ...current, title }));
          setByHand(!byHand);
          setError("");
        },
      }}
      onSubmit={submit}
      onClose={onClose}
    >
      {byHand ? (
        <>
          <div className="wishlist-pair">
            <label className="wishlist-field">
              Title
              <input value={fields.title} onChange={set("title")} maxLength={200} autoFocus />
            </label>
            <label className="wishlist-field">
              Year
              <input value={fields.year} onChange={set("year")} inputMode="numeric" maxLength={4} />
            </label>
          </div>
          <label className="wishlist-field">
            Free link
            <input value={fields.link} onChange={set("link")} maxLength={1000} placeholder="https://" />
          </label>
          <label className="wishlist-field">
            Note
            <textarea value={fields.note} onChange={set("note")} maxLength={300}
              placeholder="Who told you about it, or why" />
          </label>
          <div className="wishlist-drops">
            {picture("poster", "Poster", "Optional")}
            {picture("backdrop", "Backdrop", "Optional, wide picture")}
          </div>
        </>
      ) : (
        <>
          <label className="wishlist-field">
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)}
              maxLength={200} autoComplete="off" />
          </label>

          {matches?.results.length > 0 && (
            <label className="wishlist-field">
              Free link for the film you add (optional)
              <input value={link} onChange={(event) => setLink(event.target.value)}
                maxLength={1000} placeholder="https://" />
            </label>
          )}

          {error && <p className="wishlist-problem" role="alert">{error}</p>}
          {matches?.problems.map((problem) => (
            <p key={problem} className="wishlist-problem">{problem}</p>
          ))}

          <div className="wishlist-results" aria-live="polite">
            {matches && !matches.results.length && (
              <p className="wishlist-none">Nothing found. You can add it yourself.</p>
            )}
            {matches?.results.map((match) => (
              <div key={match.index} className="wishlist-result">
                <Poster
                  src={match.hasPoster ? matchPictureUrl(matches.token, match.index) : null}
                  title={match.title}
                />
                <div>
                  <strong>{match.title}</strong>
                  <small>{[match.year, match.providerName].filter(Boolean).join(" · ")}</small>
                </div>
                <button
                  type="button"
                  className="wishlist-button"
                  disabled={match.onList || adding !== null}
                  onClick={() => pick(match)}
                >
                  {match.onList ? "On your list" : adding === match.index ? "Adding..." : "Add"}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </CineDialog>
  );
}

export default AddWishDialog;
