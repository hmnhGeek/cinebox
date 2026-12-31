import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import cineToast from "../../components/CineToast/cineToast";
import {
  dismissArrival,
  getWish,
  getWishlist,
  markWishGot,
} from "../../service/wishlistApi";
import AddWishDialog from "./AddWishDialog";
import FilmSheet from "./FilmSheet";
import Poster from "./Poster";
import { genreGroupsOf, groupsOf, isFree, regionName, whereLine, dateLabel } from "./wishes";
import StarRating from "../../components/StarRating/StarRating";
import "./WishlistPage.css";

const LAYOUT_KEY = "cinebox.wishlist.layout";

function WishlistPage() {
  const [page, setPage] = useState(null);
  const [failed, setFailed] = useState("");
  const [past, setPast] = useState(false);
  const [layout, setLayout] = useState(() => {
    const saved = localStorage.getItem(LAYOUT_KEY);
    return saved === "where" || saved === "genre" ? saved : "wall";
  });
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [freeOnly, setFreeOnly] = useState(false);

  const load = useCallback((signal) =>
    getWishlist({ signal })
      .then((found) => {
        setPage(found);
        setFailed("");
      })
      .catch((failure) => {
        if (failure.name !== "AbortError") setFailed(failure.message);
      }), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const chooseLayout = (value) => {
    setLayout(value);
    localStorage.setItem(LAYOUT_KEY, value);
  };

  const openFilm = (entry) => {
    setOpen(entry);
    // Where to watch is checked again on opening; the film shows at once meanwhile.
    getWish(entry.id)
      .then((fresh) => {
        setOpen((current) => (current?.id === fresh.id ? fresh : current));
        setPage((current) => current && {
          ...current,
          entries: current.entries.map((e) => (e.id === fresh.id ? fresh : e)),
        });
      })
      .catch(() => {});
  };

  const changed = (entry) => {
    setOpen(entry);
    load();
  };

  const answer = async (arrival, got) => {
    try {
      if (got) await markWishGot(arrival.entryId, arrival.mediaItemId);
      else await dismissArrival(arrival.entryId, arrival.mediaItemId);
      await load();
    } catch (failure) {
      cineToast.error(failure.message, { title: "Wishlist" });
    }
  };

  const all = page?.entries ?? [];
  const tab = all.filter((entry) => entry.got === past);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // Every word typed must appear somewhere in what is known about the film.
  const filtering = freeOnly && !past;
  const shown = tab.filter((entry) => {
    if (filtering && !isFree(entry)) return false;
    const text = [entry.title, entry.year, entry.director, entry.genres, entry.note]
      .filter(Boolean).join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const wanted = all.filter((entry) => !entry.got).length;

  const card = (entry, index) => {
    const where = whereLine(entry, page.region);
    return (
      <button key={entry.id} type="button" className="wishlist-card"
        style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
        onClick={() => openFilm(entry)}>
        <Poster src={entry.poster} title={entry.title} />
        <strong>{entry.title}</strong>
        <small>
          {entry.got ? (
            <>
              {entry.watchedOn ? `Watched ${dateLabel(entry.watchedOn)} ` : ""}
              <StarRating value={entry.halfStars ?? 0} size={12} />
            </>
          ) : (
            entry.year
          )}
        </small>
        <small className={where.now ? "wishlist-now" : ""}>{where.text}</small>
      </button>
    );
  };

  return (
    <main className="wishlist-page">
      <div className="wishlist-head">
        <div>
          <p className="wishlist-kicker">Yet to watch, yet to own</p>
          <h1>Wishlist</h1>
        </div>
        <button type="button" className="wishlist-button is-gold" onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden="true" /> Add to wishlist
        </button>
      </div>

      {page?.arrived.map((arrival) => (
        <div key={arrival.entryId} className="wishlist-arrived">
          <p>
            {arrival.title} is now in your {arrival.collectionName} collection.
            <small>Matched by title and year.</small>
          </p>
          <button type="button" className="wishlist-button is-gold" onClick={() => answer(arrival, true)}>
            Mark as got
          </button>
          <button type="button" className="wishlist-button" onClick={() => answer(arrival, false)}>
            Keep on list
          </button>
        </div>
      ))}

      <div className="wishlist-bar">
        <div className="wishlist-tabs" role="tablist" aria-label="Wishlist">
          <button type="button" role="tab" aria-selected={!past} onClick={() => setPast(false)}>
            To get <b>{page ? wanted : ""}</b>
          </button>
          <button type="button" role="tab" aria-selected={past} onClick={() => setPast(true)}>
            History <b>{page ? all.length - wanted : ""}</b>
          </button>
        </div>
        <label className="wishlist-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your wishlist"
            aria-label="Search your wishlist"
          />
        </label>
        {!past && (
          <button type="button" className="wishlist-free" aria-pressed={freeOnly}
            onClick={() => setFreeOnly(!freeOnly)}>
            Free to watch
          </button>
        )}
        <div className="wishlist-layouts" role="group" aria-label="Layout">
          <button type="button" aria-pressed={layout === "wall"} onClick={() => chooseLayout("wall")}>
            Poster wall
          </button>
          <button type="button" aria-pressed={layout === "where"} onClick={() => chooseLayout("where")}>
            {past ? "By library" : "By where to watch"}
          </button>
          <button type="button" aria-pressed={layout === "genre"} onClick={() => chooseLayout("genre")}>
            By genre
          </button>
        </div>
      </div>

      {failed ? (
        <div className="wishlist-empty" role="alert">
          <p>{failed}</p>
          <button type="button" className="wishlist-button" onClick={() => load()}>Try again</button>
        </div>
      ) : !page ? (
        <div className="wishlist-grid" aria-label="Loading your wishlist" role="status">
          {[0, 1, 2, 3, 4].map((index) => <span key={index} className="wishlist-skeleton" />)}
        </div>
      ) : !shown.length && tab.length ? (
        <div className="wishlist-empty" role="status">
          <p>
            {words.length
              ? `Nothing here matches “${query.trim()}”${filtering ? " and is free to watch" : ""}.`
              : "Nothing on your list is known to be free to watch."}
          </p>
          <button type="button" className="wishlist-button"
            onClick={() => {
              setQuery("");
              setFreeOnly(false);
            }}>
            Show everything
          </button>
        </div>
      ) : !shown.length ? (
        <div className="wishlist-empty">
          <p>
            {past
              ? "Films you have got will appear here, with what you thought of them."
              : "Nothing on your wishlist. Add a film the moment someone mentions it."}
          </p>
        </div>
      ) : layout === "wall" ? (
        <div className="wishlist-grid">{shown.map(card)}</div>
      ) : (
        (layout === "genre" ? genreGroupsOf(shown) : groupsOf(shown, past)).map(([name, list]) => (
          <section key={name} className="wishlist-group">
            <h2>{name}<b>{list.length}</b></h2>
            <div className="wishlist-grid">{list.map(card)}</div>
          </section>
        ))
      )}

      {page && !past && shown.some((entry) => entry.services.length) && (
        <p className="wishlist-source">
          Streaming availability comes from JustWatch through TMDB, for {regionName(page.region)}.
          It can be out of date.
        </p>
      )}

      {adding && (
        <AddWishDialog
          onClose={() => setAdding(false)}
          onAdded={(withoutPictures) => {
            setAdding(false);
            setPast(false);
            load();
            if (withoutPictures) {
              cineToast.warning(
                "Added without pictures. Open the film once your profile picture storage is available.",
                { title: "Wishlist" },
              );
            } else {
              cineToast.success("Added to your wishlist", { title: "Wishlist" });
            }
          }}
        />
      )}

      {open && (
        <FilmSheet
          key={open.id}
          entry={open}
          region={page.region}
          onChanged={changed}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}

export default WishlistPage;
