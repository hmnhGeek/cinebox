import { useSyncExternalStore } from "react";
import cineToast from "../components/CineToast/CineToast";
import {
  addFavorite,
  getFavoriteIds,
  removeFavorite,
} from "./favoritesApi";

/*
 * One shared, in-memory copy of the favourite ids, so every heart-free
 * control (movie page menu, card menu, Favourites page) shows the same state
 * and updates together.
 */

let ids = new Set();
let loaded = false;
let loading = null;
const listeners = new Set();

function emit() {
  ids = new Set(ids);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const FRESH_FOR_MS = 5000;
let lastLoadedAt = 0;

function loadFavoriteIds(force) {
  if (loading) return loading;
  if (!force && loaded && Date.now() - lastLoadedAt < FRESH_FOR_MS) {
    return null;
  }

  loading = getFavoriteIds()
    .then((list) => {
      ids = new Set(list);
      loaded = true;
      lastLoadedAt = Date.now();
    })
    .catch(() => {
      // Keep what we have; the next visit tries again.
    })
    .finally(() => {
      loading = null;
      emit();
    });

  return loading;
}

/** Loads the ids, or refreshes them if they are a few seconds old. */
export function ensureFavoriteIds() {
  return loadFavoriteIds(false);
}

// Another tab, device or the server may have changed the list meanwhile.
if (typeof window !== "undefined") {
  window.addEventListener("focus", () => loadFavoriteIds(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") loadFavoriteIds(true);
  });
}

export function useFavoriteIds() {
  return useSyncExternalStore(subscribe, () => ids);
}

export function isFavoriteLoaded() {
  return loaded;
}

/** Adds or removes a favourite, updating at once and undoing on failure. */
export async function toggleFavorite(mediaItemId, title) {
  const wasFavorite = ids.has(mediaItemId);
  const name = title || "Movie";

  if (wasFavorite) ids.delete(mediaItemId);
  else ids.add(mediaItemId);
  emit();

  try {
    if (wasFavorite) {
      await removeFavorite(mediaItemId);
      cineToast.info(`${name} left your Favourites.`, {
        title: "Removed from Favourites",
      });
    } else {
      await addFavorite(mediaItemId);
      cineToast.success(`${name} is in your Favourites.`, {
        title: "Added to Favourites",
      });
    }
  } catch (error) {
    if (wasFavorite) ids.add(mediaItemId);
    else ids.delete(mediaItemId);
    emit();

    cineToast.error(error.message || "Could not update Favourites.", {
      title: "Favourites",
    });
  }
}

/** Keeps the shared state right after the Favourites page removes one. */
export function forgetFavorite(mediaItemId) {
  if (ids.delete(mediaItemId)) emit();
}
