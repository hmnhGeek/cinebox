import { useEffect, useState } from "react";
import { findOwnedFilms, ownedThumbnailUrl } from "../../service/wishlistApi";
import Poster from "./Poster";

/* Asks which library film this is before an entry counts as got. */
function MarkGot({ entry, busy, onPick, onCancel }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null);
  const [anyway, setAnyway] = useState(false);
  const wanted = query.trim().length >= 2 ? query.trim() : "";

  useEffect(() => {
    const controller = new AbortController();
    // Wait for a pause in typing.
    const timer = window.setTimeout(() => {
      findOwnedFilms(entry.id, wanted, { signal: controller.signal })
        .then((films) => setFound({ query: wanted, films }))
        .catch((failure) => {
          if (failure.name !== "AbortError") {
            setFound({ query: wanted, films: [], error: failure.message });
          }
        });
    }, wanted ? 250 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [entry.id, wanted]);

  const current = found?.query === wanted ? found : null;
  let message = "";
  if (!current) message = "Looking in your library...";
  else if (current.error) message = current.error;
  else if (!current.films.length) {
    message = wanted
      ? "No film in your library matches that."
      : "No film in your library has this title. Search for it if it is named differently.";
  }

  return (
    <section className="wishlist-mark" aria-label="Mark as got">
      <h3>Which film is it?</h3>
      <label className="wishlist-field">
        Search your library
        <input type="search" value={query} autoComplete="off"
          onChange={(event) => setQuery(event.target.value)} />
      </label>

      {message && <p className="wishlist-none" role="status">{message}</p>}
      {current?.films.map((film) => (
        <div key={film.mediaItemId} className="wishlist-result">
          <Poster src={ownedThumbnailUrl(film.mediaItemId)} title={film.title} />
          <div>
            <strong>{film.title}</strong>
            <small>{[film.year, film.collectionName].filter(Boolean).join(" · ")}</small>
          </div>
          <button type="button" className="wishlist-button is-gold" disabled={busy}
            onClick={() => onPick(film.mediaItemId)}>
            This one
          </button>
        </div>
      ))}

      <div className="wishlist-mark-foot">
        <button type="button" className="wishlist-button" disabled={busy}
          onBlur={() => setAnyway(false)}
          onClick={() => (anyway ? onPick() : setAnyway(true))}>
          {anyway ? "Press again to confirm" : "Mark it anyway"}
        </button>
        <button type="button" className="wishlist-button" onClick={onCancel}>
          Cancel
        </button>
        <p className="wishlist-none" role="status">
          {anyway
            ? "It will be listed as not in your library."
            : "For a disc you own, or one you watched elsewhere."}
        </p>
      </div>
    </section>
  );
}

export default MarkGot;
