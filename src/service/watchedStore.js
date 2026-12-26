import { useSyncExternalStore } from "react";
import cineToast from "../components/CineToast/CineToast";
import {
  deletePlaybackProgress,
  getWatchedIds,
  markPlaybackCompleted,
} from "./playbackApi";

/*
 * One shared, in-memory copy of the watched ids, so every card and the movie
 * page show the same marker and change together.
 */

let ids = new Set();
let loaded = false;
let loading = null;
let lastLoadedAt = 0;
const listeners = new Set();
const FRESH_FOR_MS = 5000;

function emit() {
  ids = new Set(ids);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function load(force) {
  if (loading) return;
  if (!force && loaded && Date.now() - lastLoadedAt < FRESH_FOR_MS) return;

  loading = getWatchedIds()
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
}

/** Loads the ids, or refreshes them if they are a few seconds old. */
export function ensureWatchedIds() {
  load(false);
}

// Another tab or device may have watched something meanwhile.
if (typeof window !== "undefined") {
  window.addEventListener("focus", () => load(true));
}

export function useWatchedIds() {
  return useSyncExternalStore(subscribe, () => ids);
}

/** Records a change the server has already made, such as a film finishing. */
export function noteWatched(mediaItemId, watched) {
  if (watched) ids.add(mediaItemId);
  else ids.delete(mediaItemId);
  emit();
}

/** Marks a title watched or unwatched. Returns false if it could not be saved. */
export async function setWatched(mediaItemId, watched, title) {
  const name = title || "This title";

  try {
    if (watched) await markPlaybackCompleted(mediaItemId);
    else await deletePlaybackProgress(mediaItemId);
  } catch (error) {
    cineToast.error(error.message || "Could not save that.", {
      title: "Watched",
    });
    return false;
  }

  noteWatched(mediaItemId, watched);

  if (watched) {
    cineToast.success(`${name} is marked as watched.`, { title: "Watched" });
  } else {
    cineToast.info(`${name} is marked as unwatched.`, { title: "Unwatched" });
  }
  return true;
}
