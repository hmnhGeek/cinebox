import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gem, X } from "lucide-react";
import {
  getFavorites,
  removeFavorite,
  resolveFavoriteImageUrl,
} from "../../service/favoritesApi";
import cineToast from "../../components/CineToast/CineToast";
import { forgetFavorite } from "../../service/favoritesStore";
import "./FavoritesPage.css";

const PAGE_SIZE = 60;
const SKELETON_COUNT = 12;

function formatRuntime(minutes) {
  const total = Number(minutes);
  if (!Number.isFinite(total) || total <= 0) return null;

  const hours = Math.floor(total / 60);
  const rest = total % 60;

  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`;
  if (hours > 0) return `${hours}h`;
  return `${rest}m`;
}

function FavoritePoster({ item, index, onOpen, onRemove }) {
  const [broken, setBroken] = useState(false);

  const meta = [item.year, formatRuntime(item.runtimeMinutes)]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <li
      className="favorites-item"
      style={{ "--favorites-index": Math.min(index, 14) }}
    >
      <button
        type="button"
        className="favorites-poster"
        onClick={() => onOpen(item)}
        aria-label={`Open ${item.title}`}
      >
        {broken ? (
          <span className="favorites-poster__fallback" aria-hidden="true">
            <Gem size={26} strokeWidth={1.4} />
            <span>{item.title}</span>
          </span>
        ) : (
          <img
            className="favorites-poster__image"
            src={resolveFavoriteImageUrl(item.posterUrl)}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
          />
        )}

        <span className="favorites-poster__shade" aria-hidden="true" />

        <span className="favorites-poster__info">
          <span className="favorites-poster__title">{item.title}</span>
          {meta && <span className="favorites-poster__meta">{meta}</span>}
          {item.genres?.length > 0 && (
            <span className="favorites-poster__genres">
              {item.genres.join("  ·  ")}
            </span>
          )}
        </span>
      </button>

      <button
        type="button"
        className="favorites-remove"
        onClick={() => onRemove(item)}
        aria-label={`Remove ${item.title} from Favourites`}
        title="Remove from Favourites"
      >
        <X size={15} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </li>
  );
}

export default function FavoritesPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const applyFirstPage = useCallback((data) => {
    setItems(data.content || []);
    setTotal(data.totalElements ?? (data.content || []).length);
    setPage(0);
    setHasMore(!data.last);
    setError("");
    setLoading(false);
  }, []);

  const showLoadError = useCallback((loadError) => {
    setError(loadError.message || "Favourites could not be loaded.");
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    getFavorites({ page: 0, size: PAGE_SIZE })
      .then((data) => {
        if (!cancelled) applyFirstPage(data);
      })
      .catch((loadError) => {
        if (!cancelled) showLoadError(loadError);
      });

    return () => {
      cancelled = true;
    };
  }, [applyFirstPage, showLoadError]);

  function retry() {
    setLoading(true);
    setError("");

    getFavorites({ page: 0, size: PAGE_SIZE })
      .then(applyFirstPage)
      .catch(showLoadError);
  }

  async function loadMore() {
    setLoadingMore(true);

    try {
      const data = await getFavorites({ page: page + 1, size: PAGE_SIZE });
      setItems((current) => [...current, ...(data.content || [])]);
      setPage(page + 1);
      setHasMore(!data.last);
    } catch (loadError) {
      cineToast.error(loadError.message || "Could not load more.", {
        title: "Favourites",
      });
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleRemove(item) {
    const previousItems = items;
    const previousTotal = total;

    setItems((current) =>
      current.filter((entry) => entry.mediaItemId !== item.mediaItemId),
    );
    setTotal((current) => Math.max(0, current - 1));

    try {
      await removeFavorite(item.mediaItemId);
      forgetFavorite(item.mediaItemId);
      cineToast.info(`${item.title} left your Favourites.`, {
        title: "Removed from Favourites",
      });
    } catch (removeError) {
      setItems(previousItems);
      setTotal(previousTotal);
      cineToast.error(removeError.message || "Could not remove it.", {
        title: "Favourites",
      });
    }
  }

  function openItem(item) {
    navigate(`/videos/${item.collectionId}/${item.mediaItemId}`);
  }

  const backdrop = items[0]
    ? resolveFavoriteImageUrl(items[0].posterUrl)
    : "";

  return (
    <main className="favorites-page">
      <header className="favorites-hero">
        {backdrop && (
          <div
            className="favorites-hero__backdrop"
            style={{ backgroundImage: `url("${backdrop}")` }}
            aria-hidden="true"
          />
        )}

        <div className="favorites-hero__content">
          <span className="favorites-eyebrow">
            <Gem size={14} strokeWidth={1.6} aria-hidden="true" />
            HAND-PICKED
          </span>
          <h1>Favourites</h1>
          <p>
            {loading
              ? "Gathering your films…"
              : total > 0
                ? `${total} ${total === 1 ? "film" : "films"} you keep coming back to.`
                : "The films you love, kept together."}
          </p>
        </div>
      </header>

      {error && (
        <div className="favorites-state" role="alert">
          <h2>Favourites could not be loaded</h2>
          <p>{error}</p>
          <button type="button" className="favorites-button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {!error && loading && (
        <ul className="favorites-grid" aria-busy="true" aria-label="Loading">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <li key={index} className="favorites-skeleton" />
          ))}
        </ul>
      )}

      {!error && !loading && items.length === 0 && (
        <div className="favorites-state">
          <span className="favorites-state__icon" aria-hidden="true">
            <Gem size={30} strokeWidth={1.3} />
          </span>
          <h2>Nothing here yet</h2>
          <p>
            Open any film and choose “Add to Favourites”. It will be waiting
            here, as a poster.
          </p>
          <button
            type="button"
            className="favorites-button"
            onClick={() => navigate("/")}
          >
            Browse your films
          </button>
        </div>
      )}

      {!error && !loading && items.length > 0 && (
        <>
          <ul className="favorites-grid">
            {items.map((item, index) => (
              <FavoritePoster
                key={item.mediaItemId}
                item={item}
                index={index}
                onOpen={openItem}
                onRemove={handleRemove}
              />
            ))}
          </ul>

          {hasMore && (
            <div className="favorites-more">
              <button
                type="button"
                className="favorites-button"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? "Loading…" : "Show more"}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
