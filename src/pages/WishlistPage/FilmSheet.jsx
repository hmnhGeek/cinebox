import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Check, ExternalLink, Link2, Play, Trash2, Undo2, X } from "lucide-react";
import cineToast from "../../components/CineToast/cineToast";
import StarRating from "../../components/StarRating/StarRating";
import {
  markWishGot,
  removeWish,
  updateWish,
  wantWishAgain,
} from "../../service/wishlistApi";
import Poster from "./Poster";
import logo from "../../assets/logo.svg";
import MarkGot from "./MarkGot";
import SiteMark from "./SiteMark";
import { dateLabel, knownSite, regionName, runtimeLabel, servicesOf, siteOf } from "./wishes";

const FOCUSABLE = "a[href], button:not([disabled]), input, textarea";

/** One wishlist film, over its backdrop. */
function FilmSheet({ entry, region, onChanged, onClose }) {
  const [editing, setEditing] = useState(false);
  const [marking, setMarking] = useState(false);
  const [link, setLink] = useState(entry.link ?? "");
  const [note, setNote] = useState(entry.note ?? "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [badBackdrop, setBadBackdrop] = useState(false);
  const sheet = useRef(null);
  const navigate = useNavigate();

  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    sheet.current.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKeyDown);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const keepFocusInside = (event) => {
    if (event.key !== "Tab") return;
    const items = [...sheet.current.querySelectorAll(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === sheet.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const run = async (action, done) => {
    setBusy(true);
    try {
      const result = await action();
      done(result);
    } catch (failure) {
      cineToast.error(failure.message, { title: "Wishlist" });
    } finally {
      setBusy(false);
    }
  };

  const meta = [
    entry.year,
    runtimeLabel(entry.runtimeMinutes),
    entry.director && `Directed by ${entry.director}`,
    entry.byHand && "Added by you",
  ].filter(Boolean).join("  ·  ");

  const backdrop = badBackdrop ? null : entry.backdrop;
  const [free] = servicesOf(entry, "free");
  const [stream] = servicesOf(entry, "stream");
  const [rent] = servicesOf(entry, "rent");
  const [buy] = servicesOf(entry, "buy");

  const site = knownSite(entry.link);

  let panel;
  if (entry.got) {
    panel = (
      <>
        <div>
          <small>Your verdict</small>
          {entry.halfStars
            ? <StarRating value={entry.halfStars} size={24} />
            : <strong>Not rated yet</strong>}
        </div>
        <div>
          <small>
            {entry.watchedOn ? `Watched ${dateLabel(entry.watchedOn)}` : `Got ${dateLabel(entry.gotOn)}`}
          </small>
          <strong>
            {entry.inLibrary ? "In your library" : entry.removed ? "No longer in library" : "Not in your library"}
          </strong>
        </div>
        {entry.inLibrary && (
          <button type="button" className="wishlist-button is-gold"
            onClick={() => navigate(`/videos/${entry.collectionId}/${entry.mediaItemId}`)}>
            <Play size={15} aria-hidden="true" /> Open film
          </button>
        )}
      </>
    );
  } else if (entry.link) {
    panel = (
      <>
        <div className="wishlist-source-mark">
          <SiteMark site={site} link={entry.link} host={siteOf(entry.link)} />
          <div>
            <small>Free online</small>
            <strong>{site?.name ?? siteOf(entry.link)}</strong>
          </div>
        </div>
        <a className="wishlist-button is-gold" href={entry.link} target="_blank" rel="noopener noreferrer">
          {site ? `Watch on ${site.name}` : "Watch free"} <ExternalLink size={15} aria-hidden="true" />
        </a>
      </>
    );
  } else {
    panel = (
      <>
        <div>
          <small>Where to watch</small>
          <strong>
            {free ? `Free on ${free}`
              : stream ? `Streaming on ${servicesOf(entry, "stream").join(", ")}`
                : rent ? `Rent on ${rent}`
                  : buy ? `Buy on ${buy}`
                    : entry.byHand ? "No link saved yet"
                      : entry.checked ? `Not streaming in ${regionName(region)}` : "Streaming not checked"}
          </strong>
        </div>
        {/* TMDB asks that JustWatch is credited wherever its streaming data shows. */}
        {(entry.services.length > 0 || entry.checked) && (
          <span className="wishlist-credit">Data from JustWatch</span>
        )}
      </>
    );
  }

  return createPortal(
    <div
      className="wishlist-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={sheet}
        className={`wishlist-sheet ${backdrop ? "is-scenic" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wishlist-sheet-title"
        tabIndex={-1}
        onKeyDown={keepFocusInside}
      >
        <div className="wishlist-scene" aria-hidden="true">
          {(backdrop || entry.poster) && (
            <img src={backdrop || entry.poster} alt="" onError={() => setBadBackdrop(true)} />
          )}
        </div>

        <img className="wishlist-signature" src={logo} alt="CineBox" />
        <button type="button" className="wishlist-close" onClick={onClose} aria-label="Close">
          <X size={19} aria-hidden="true" />
        </button>

        <div className="wishlist-sheet-body">
          <Poster src={entry.poster} title={entry.title} />

          <div className="wishlist-info">
            <div>
              <p className="wishlist-kicker">{entry.genres || "Wishlist"}</p>
              <h2 id="wishlist-sheet-title">{entry.title}</h2>
              <p className="wishlist-meta">{meta}</p>
            </div>

            {entry.plot && <p className="wishlist-plot">{entry.plot}</p>}
            {entry.note && <blockquote>“{entry.note}”</blockquote>}

            <div className={`wishlist-panel ${!entry.got && site?.id === "youtube" ? "is-youtube" : ""}`}>
              {panel}
            </div>

            <div className={`wishlist-foot ${entry.got ? "is-got" : ""}`}>
              {entry.got ? (
                <button type="button" className="wishlist-button" disabled={busy}
                  onClick={() => run(() => wantWishAgain(entry.id), onChanged)}>
                  <Undo2 size={16} aria-hidden="true" /> Move back to wishlist
                </button>
              ) : (
                <button type="button" className="wishlist-button" aria-expanded={marking}
                  onClick={() => {
                    setEditing(false);
                    setMarking(!marking);
                  }}>
                  <Check size={16} aria-hidden="true" /> Mark as got
                </button>
              )}
              <button type="button" className="wishlist-button" aria-expanded={editing}
                onClick={() => {
                  setMarking(false);
                  setEditing(!editing);
                }}>
                <Link2 size={16} aria-hidden="true" /> Link and note
              </button>
              <button type="button" className={`wishlist-button is-last ${confirming ? "is-danger" : ""}`}
                disabled={busy}
                aria-label={confirming ? "Press again to remove" : undefined}
                onClick={() => confirming
                  ? run(() => removeWish(entry.id), () => onChanged(null))
                  : setConfirming(true)}
                onBlur={() => setConfirming(false)}>
                <Trash2 size={16} aria-hidden="true" />
                {confirming ? "Confirm?" : "Remove"}
              </button>
            </div>

            {marking && !entry.got && (
              <MarkGot
                entry={entry}
                busy={busy}
                onPick={(mediaItemId) =>
                  run(() => markWishGot(entry.id, mediaItemId), (saved) => {
                    setMarking(false);
                    onChanged(saved);
                  })}
                onCancel={() => setMarking(false)}
              />
            )}

            {editing && (
              <form
                className="wishlist-edit"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(() => updateWish(entry.id, link, note), (saved) => {
                    setEditing(false);
                    onChanged(saved);
                  });
                }}
              >
                <label className="wishlist-field">
                  Free link
                  <input value={link} onChange={(event) => setLink(event.target.value)}
                    maxLength={1000} placeholder="https://" />
                </label>
                <label className="wishlist-field">
                  Note
                  <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} />
                </label>
                <button type="submit" className="wishlist-button is-gold" disabled={busy}>
                  {busy ? "Saving..." : "Save"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default FilmSheet;
