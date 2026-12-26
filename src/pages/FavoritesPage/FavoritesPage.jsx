import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gem, X } from "lucide-react";
import {
  getFavoriteCollections,
  getFavorites,
  removeFavorite,
  resolveFavoriteImageUrl,
} from "../../service/favoritesApi";
import cineToast from "../../components/CineToast/CineToast";
import { forgetFavorite } from "../../service/favoritesStore";
import FavoritePhotos from "../../components/FavoritePhotos/FavoritePhotos";
import {
  getPhotoFavorites,
  usePhotoFavoritesVersion,
} from "../../service/photoFavorites";
import CollectionChips from "./CollectionChips";
import WatchedBadge from "../../components/WatchedBadge/WatchedBadge";
import "./FavoritesPage.css";

const PAGE_SIZE = 60;
const SKELETON_COUNT = 12;
const TAB_KEY = "cinebox.favouritesTab";

const CHOICE_KEY = "cinebox.favouritesCollection.";

function loadChoice(tab) {
  try {
    return window.localStorage.getItem(CHOICE_KEY + tab) || "";
  } catch {
    return "";
  }
}

function saveChoice(tab, value) {
  try {
    window.localStorage.setItem(CHOICE_KEY + tab, value);
  } catch {
    // Remembering the filter is only a convenience.
  }
}

/* The collections found among the favourite albums and photos. */
function photoCollectionsOf(data) {
  const found = new Map();
  for (const entry of [...(data?.albums ?? []), ...(data?.photos ?? [])]) {
    const known = found.get(entry.collectionId) ?? {
      collectionId: entry.collectionId,
      name: entry.collectionName,
      count: 0,
    };
    known.count += 1;
    found.set(entry.collectionId, known);
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// The two tabs that list videos by the kind of collection they are in.
const LISTS = {
  films: {
    type: "MOVIES",
    hint: "Open any film and choose “Add to Favourites”. It will be waiting here, as a poster.",
    browse: "Browse your films",
  },
  videos: {
    type: "VIDEOS",
    hint: "Open any video and choose “Add to Favourites”. It will be waiting here.",
    browse: "Browse your videos",
  },
};

function loadTab() {
  try {
    const saved = window.localStorage.getItem(TAB_KEY);
    return saved === "photos" || saved === "videos" ? saved : "films";
  } catch {
    return "films";
  }
}

function formatRuntime(minutes) {
  const total = Number(minutes);
  if (!Number.isFinite(total) || total <= 0) return null;

  const hours = Math.floor(total / 60);
  const rest = total % 60;

  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`;
  if (hours > 0) return `${hours}h`;
  return `${rest}m`;
}

function FavoritePoster({ item, onOpen, onRemove }) {
  const [broken, setBroken] = useState(false);

  const meta = [item.year, formatRuntime(item.runtimeMinutes)]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <li className="favorites-item">
      <button
        type="button"
        className="favorites-card"
        onClick={() => onOpen(item)}
        aria-label={`Open ${item.title}`}
      >
        <span className="favorites-card-poster">
          {broken ? (
            <span className="favorites-card-placeholder" aria-hidden="true">
              <Gem size={26} strokeWidth={1.4} />
            </span>
          ) : (
            <img
              src={resolveFavoriteImageUrl(item.posterUrl)}
              alt=""
              loading="lazy"
              onError={() => setBroken(true)}
            />
          )}

          <span className="favorites-card-shade" aria-hidden="true" />
          <WatchedBadge mediaItemId={item.mediaItemId} />
        </span>

        <span className="favorites-card-info">
          <span className="favorites-card-title">{item.title}</span>
          {meta && <span className="favorites-card-meta">{meta}</span>}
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

/* Favourite films or videos. Remounted when the tab or the collection filter changes. */
function FavoriteList({ kind, collectionId, onRemoved }) {
  const navigate = useNavigate();
  const { type, hint, browse } = LISTS[kind];
  const grid = `favorites-grid${kind === "videos" ? " is-videos" : ""}`;

  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getFavorites({ page: 0, size: PAGE_SIZE, collectionId, type })
      .then((data) => {
        if (cancelled) return;
        setItems(data.content || []);
        setPage(0);
        setHasMore(!data.last);
        setError("");
        setLoading(false);
      })
      .catch((loadError) => {
        if (cancelled) return;
        setError(loadError.message || "Favourites could not be loaded.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [collectionId, type, attempt]);

  function retry() {
    setLoading(true);
    setError("");
    setAttempt((value) => value + 1);
  }

  async function loadMore() {
    setLoadingMore(true);

    try {
      const data = await getFavorites({
        page: page + 1,
        size: PAGE_SIZE,
        collectionId,
        type,
      });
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

    setItems((current) =>
      current.filter((entry) => entry.mediaItemId !== item.mediaItemId),
    );

    try {
      await removeFavorite(item.mediaItemId);
      forgetFavorite(item.mediaItemId);
      onRemoved();
      cineToast.info(`${item.title} left your Favourites.`, {
        title: "Removed from Favourites",
      });
    } catch (removeError) {
      setItems(previousItems);
      cineToast.error(removeError.message || "Could not remove it.", {
        title: "Favourites",
      });
    }
  }

  function openItem(item) {
    navigate(`/videos/${item.collectionId}/${item.mediaItemId}`, {
      state: { from: { type: "favorites" } },
    });
  }

  return (
    <>
      {error && (
        <div className="favorites-state" role="alert">
          <Gem size={28} strokeWidth={1.4} aria-hidden="true" />
          <h2>Favourites could not be loaded</h2>
          <p>{error}</p>
          <button type="button" className="favorites-button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {!error && loading && (
        <ul className={grid} aria-busy="true" aria-label="Loading">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <li key={index} className="favorites-skeleton" />
          ))}
        </ul>
      )}

      {!error && !loading && items.length === 0 && (
        <div className="favorites-state">
          <Gem size={28} strokeWidth={1.4} aria-hidden="true" />
          <h2>Nothing here yet</h2>
          <p>{hint}</p>
          <button
            type="button"
            className="favorites-button"
            onClick={() => navigate("/")}
          >
            {browse}
          </button>
        </div>
      )}

      {!error && !loading && items.length > 0 && (
        <>
          <ul className={grid}>
            {items.map((item) => (
              <FavoritePoster
                key={item.mediaItemId}
                item={item}
                onOpen={openItem}
                onRemove={handleRemove}
              />
            ))}
          </ul>

          {hasMore ? (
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
          ) : (
            <div className="favorites-end">
              <span aria-hidden="true" />
              <p>You’ve reached the end of your favourites</p>
              <span aria-hidden="true" />
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function FavoritesPage() {
  const [tab, setTab] = useState(loadTab);
  const [photos, setPhotos] = useState(null);
  const [photosError, setPhotosError] = useState("");
  const photosVersion = usePhotoFavoritesVersion();
  const [photosAttempt, setPhotosAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getPhotoFavorites()
      .then((data) => {
        if (cancelled) return;
        setPhotos(data);
        setPhotosError("");
      })
      .catch((loadError) => {
        if (!cancelled) setPhotosError(loadError.message);
      });

    return () => {
      cancelled = true;
    };
  }, [photosVersion, photosAttempt]);

  function chooseTab(next) {
    setTab(next);
    try {
      window.localStorage.setItem(TAB_KEY, next);
    } catch {
      // Remembering the tab is only a convenience.
    }
  }

  const [choices, setChoices] = useState(() => ({
    films: loadChoice("films"),
    videos: loadChoice("videos"),
  }));
  const [photoChoice, setPhotoChoice] = useState(() => loadChoice("photos"));
  const [allCollections, setAllCollections] = useState(null);

  const refreshCollections = useCallback(() => {
    getFavoriteCollections()
      .then(setAllCollections)
      .catch(() => setAllCollections([]));
  }, []);

  useEffect(() => {
    refreshCollections();
  }, [refreshCollections]);

  const collectionsOf = (kind) =>
    (allCollections ?? []).filter((c) => c.type === LISTS[kind].type);

  // A tab shows how many it holds in all, not only the filtered ones.
  const totalOf = (kind) =>
    allCollections
      ? collectionsOf(kind).reduce((sum, c) => sum + c.count, 0)
      : null;

  // A remembered collection that is gone, locked or emptied falls back to All.
  const filterOf = (kind) =>
    !allCollections ||
    collectionsOf(kind).some((c) => c.collectionId === choices[kind])
      ? choices[kind]
      : "";

  const photoTotal = photos ? photos.albums.length + photos.photos.length : null;

  const photoCollections = photoCollectionsOf(photos);
  const photoFilter = photoCollections.some((c) => c.collectionId === photoChoice)
    ? photoChoice
    : "";
  const inFilter = (entry) => !photoFilter || entry.collectionId === photoFilter;
  const shownPhotos = photos && {
    albums: photos.albums.filter(inFilter),
    photos: photos.photos.filter(inFilter),
  };

  function chooseCollection(value) {
    setChoices((current) => ({ ...current, [tab]: value }));
    saveChoice(tab, value);
  }

  function choosePhotoCollection(value) {
    setPhotoChoice(value);
    saveChoice("photos", value);
  }


  return (
    <main className="app favorites-page">
      <section className="favorites-content">
        <div className="favorites-heading">
          <div className="favorites-heading-copy">
            <span className="favorites-eyebrow">HAND-PICKED</span>

            <h1>Favourites</h1>

            <p>A home for the favourites you keep returning to.</p>
          </div>

        </div>

        <div className="favorites-tabs" role="tablist" aria-label="Favourite types">
          {[
            ["films", "Films", totalOf("films")],
            ["videos", "Videos", totalOf("videos")],
            ["photos", "Photos", photoTotal],
          ].map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`favorites-tab${tab === key ? " is-active" : ""}`}
              onClick={() => chooseTab(key)}
            >
              {label}
              {count !== null && <span>{count}</span>}
            </button>
          ))}
        </div>

        {tab === "photos" ? (
          <CollectionChips
            collections={photoCollections}
            value={photoFilter}
            onChange={choosePhotoCollection}
          />
        ) : (
          <CollectionChips
            collections={collectionsOf(tab)}
            value={filterOf(tab)}
            onChange={chooseCollection}
          />
        )}

        {tab === "photos" ? (
          <FavoritePhotos
            data={shownPhotos}
            error={photosError}
            onRetry={() => setPhotosAttempt((value) => value + 1)}
          />
        ) : (
          <FavoriteList
            key={`${tab}:${filterOf(tab)}`}
            kind={tab}
            collectionId={filterOf(tab)}
            onRemoved={refreshCollections}
          />
        )}
      </section>
    </main>
  );
}
