import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, Search, UsersRound, X } from "lucide-react";
import actorProfileApi from "../../service/actorProfileApi";
import cineToast from "../CineToast/CineToast";
import "./ActorMergeDialog.css";

/**
 * Folds other actors that are really the same person into this one. Their names are kept as
 * aliases, so a later scan does not bring them back.
 */
function ActorMergeDialog({ personId, actorName, onClose, onMerged }) {
  const searchRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [chosen, setChosen] = useState([]);
  const [previews, setPreviews] = useState({});
  const [name, setName] = useState(actorName || "");
  const [confirming, setConfirming] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape" || merging) return;
      event.stopPropagation();
      if (confirming) setConfirming(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, merging, confirming]);

  // Search as the user types.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      actorProfileApi
        .searchActors(text, { signal: controller.signal })
        .then((found) => {
          setResults(found);
          setSearching(false);
        })
        .catch((err) => {
          if (err.name !== "AbortError") {
            setError(err.message);
            setSearching(false);
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // What each chosen actor brings along.
  useEffect(() => {
    if (chosen.length === 0) return undefined;
    const controller = new AbortController();
    actorProfileApi
      .previewMerge(
        chosen.map((actor) => actor.id),
        { signal: controller.signal },
      )
      .then((list) =>
        setPreviews(Object.fromEntries(list.map((item) => [item.id, item]))),
      )
      .catch(() => {
        // The counts are only a hint; merging does not depend on them.
      });
    return () => controller.abort();
  }, [chosen]);

  const choose = (actor) => {
    setChosen((current) => [...current, actor]);
    setQuery("");
    setConfirming(false);
  };

  const unchoose = (id) => {
    setChosen((current) => current.filter((actor) => actor.id !== id));
    setConfirming(false);
  };

  const searched = query.trim().length >= 2;
  const candidates = (searched ? results : []).filter(
    (actor) =>
      actor.id !== personId && !chosen.some((picked) => picked.id === actor.id),
  );

  const merge = async () => {
    setMerging(true);
    setError("");
    try {
      const result = await actorProfileApi.mergeActors(
        personId,
        chosen.map((actor) => actor.id),
        name.trim() === (actorName || "").trim() ? "" : name,
      );
      cineToast.success(
        `${chosen.length === 1 ? "1 actor was" : `${chosen.length} actors were`} merged into ${result.name}.`,
        { title: "Actors merged" },
      );
      await onMerged?.(result);
    } catch (err) {
      setError(err.message || "The actors could not be merged.");
      setConfirming(false);
      setMerging(false);
    }
  };

  const total = chosen.reduce(
    (sum, actor) => sum + (previews[actor.id]?.movies || 0),
    0,
  );

  return createPortal(
    <div
      className="actormerge-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !merging) onClose();
      }}
    >
      <section
        className="actormerge"
        role="dialog"
        aria-modal="true"
        aria-labelledby="actormerge-title"
      >
        <header>
          <div>
            <span className="actormerge-eyebrow">MERGE DUPLICATES</span>
            <h2 id="actormerge-title">Same person, different names</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} disabled={merging}>
            <X size={18} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </header>

        <div className="actormerge-body">
          <p className="actormerge-intro">
            Films, albums and anything missing from the profile move to{" "}
            <strong>{actorName || "this actor"}</strong>. The other names are
            remembered, so a rescan will not bring them back. Your files are not changed.
          </p>

          <label className="actormerge-field">
            <span>Find the duplicate</span>
            <div className="actormerge-search">
              <Search size={16} strokeWidth={1.6} aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Type a name"
                autoComplete="off"
                disabled={merging}
              />
              {searching && (
                <LoaderCircle className="actormerge-spin" size={16} aria-hidden="true" />
              )}
            </div>
          </label>

          {candidates.length > 0 && (
            <ul className="actormerge-results" aria-label="Matching actors">
              {candidates.map((actor) => (
                <li key={actor.id}>
                  <button type="button" onClick={() => choose(actor)}>
                    <UsersRound size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>{actor.name || "Unknown actor"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {searched && !searching && candidates.length === 0 && (
            <p className="actormerge-note" role="status">No other actor matches.</p>
          )}

          {chosen.length > 0 && (
            <ul className="actormerge-chosen" aria-label="Actors to merge">
              {chosen.map((actor) => {
                const info = previews[actor.id];
                return (
                  <li key={actor.id}>
                    <div>
                      <strong>{actor.name || "Unknown actor"}</strong>
                      <span>
                        {info
                          ? `${info.movies} film${info.movies === 1 ? "" : "s"}, ${info.albums} album${info.albums === 1 ? "" : "s"}${info.hasPortrait ? ", portrait" : ""}`
                          : "Checking..."}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Do not merge ${actor.name || "this actor"}`}
                      onClick={() => unchoose(actor.id)}
                      disabled={merging}
                    >
                      <X size={16} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {chosen.length > 0 && (
            <label className="actormerge-field">
              <span>Name to keep</span>
              <input
                type="text"
                value={name}
                maxLength={120}
                onChange={(event) => {
                  setName(event.target.value);
                  setConfirming(false);
                }}
                disabled={merging}
              />
            </label>
          )}

          {error && (
            <p className="actormerge-error" role="alert">{error}</p>
          )}
        </div>

        <footer>
          {confirming ? (
            <p className="actormerge-confirm" role="status">
              Merge {chosen.length} actor{chosen.length === 1 ? "" : "s"}
              {total ? ` and ${total} film link${total === 1 ? "" : "s"}` : ""} into{" "}
              {name.trim() || actorName}? This cannot be undone here.
            </p>
          ) : (
            <span />
          )}
          <div className="actormerge-actions">
            <button
              type="button"
              className="actormerge-cancel"
              onClick={confirming ? () => setConfirming(false) : onClose}
              disabled={merging}
            >
              {confirming ? "Back" : "Cancel"}
            </button>
            <button
              type="button"
              className="actormerge-confirm-button"
              disabled={merging || chosen.length === 0 || !name.trim()}
              onClick={confirming ? merge : () => setConfirming(true)}
            >
              {merging ? (
                <>
                  <LoaderCircle className="actormerge-spin" size={16} aria-hidden="true" />
                  Merging...
                </>
              ) : confirming ? (
                "Yes, merge"
              ) : (
                "Merge"
              )}
            </button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export default ActorMergeDialog;
