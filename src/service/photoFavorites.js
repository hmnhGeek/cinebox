import { useEffect, useSyncExternalStore } from "react";
import cineToast from "../components/CineToast/CineToast";
import { queueWrite } from "./writeQueue";

/*
 * Favourite albums and photos. An item is { collectionId, path, imageId };
 * without an imageId it is the album itself. One shared set keeps every Gem in step.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const URL_BASE = `${API_BASE_URL}/api/v1/photos/favorites`;

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Could not reach your Favourites.");
  return response.status === 204 ? null : response.json();
}

const keyOf = ({ collectionId, path, imageId }) =>
  [collectionId, path || "", imageId || ""].join("|");

function itemUrl({ collectionId, path, imageId }) {
  const params = new URLSearchParams({ collectionId, path: path || "" });
  if (imageId) params.set("imageId", imageId);
  return `${URL_BASE}?${params}`;
}

export function getPhotoFavorites() {
  return request(URL_BASE);
}

let keys = new Set();
let loading = null;
const listeners = new Set();

function publish(next) {
  keys = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function refresh() {
  if (!loading) {
    loading = request(`${URL_BASE}/keys`)
      .then((list) => publish(new Set(list.map(keyOf))))
      .catch(() => {})
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

if (typeof window !== "undefined") {
  window.addEventListener("focus", refresh);
}

// Bumped once the server has accepted a change, so lists can reload.
let version = 0;

export function usePhotoFavoritesVersion() {
  return useSyncExternalStore(subscribe, () => version);
}

let lastAsked = 0;

/** Whether the item is a favourite, plus a way to flip it. */
export function usePhotoFavorite(item) {
  const all = useSyncExternalStore(subscribe, () => keys);

  useEffect(() => {
    // Many Gems mount at once; ask once, and again only when a few seconds old.
    if (Date.now() - lastAsked > 5000) {
      lastAsked = Date.now();
      refresh();
    }
  }, []);

  return all.has(keyOf(item));
}

export async function togglePhotoFavorite(item, name) {
  const key = keyOf(item);
  const was = keys.has(key);
  const flip = (on) => {
    const next = new Set(keys);
    if (on) next.add(key);
    else next.delete(key);
    publish(next);
  };

  flip(!was);

  try {
    await queueWrite(() =>
      request(itemUrl(item), { method: was ? "DELETE" : "PUT" }),
    );
    version += 1;
    publish(new Set(keys));
    cineToast.info(`${name} ${was ? "left" : "is in"} your Favourites.`, {
      title: was ? "Removed from Favourites" : "Added to Favourites",
    });
    return true;
  } catch (error) {
    flip(was);
    cineToast.error(error.message, { title: "Favourites" });
    return false;
  }
}
