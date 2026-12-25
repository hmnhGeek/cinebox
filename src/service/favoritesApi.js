import { queueWrite } from "./writeQueue";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const FAVORITES_API_URL = `${API_BASE_URL}/api/v1/favorites`;

async function handleResponse(response) {
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(message || `Request failed (${response.status})`);
  }

  return response.json();
}

export function resolveFavoriteImageUrl(url) {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

export async function getFavoriteCollections() {
  return handleResponse(await fetch(`${FAVORITES_API_URL}/collections`));
}

export async function getFavorites({ page = 0, size = 60, collectionId = "", type = "" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (collectionId) params.set("collectionId", collectionId);
  if (type) params.set("type", type);

  return handleResponse(await fetch(`${FAVORITES_API_URL}?${params}`));
}

export async function getFavoriteIds() {
  return handleResponse(await fetch(`${FAVORITES_API_URL}/ids`));
}

export async function getFavoriteStatus(mediaItemId) {
  return handleResponse(
    await fetch(
      `${FAVORITES_API_URL}/media-items/${encodeURIComponent(mediaItemId)}`,
    ),
  );
}

export function addFavorite(mediaItemId) {
  return queueWrite(async () =>
    handleResponse(
      await fetch(
        `${FAVORITES_API_URL}/media-items/${encodeURIComponent(mediaItemId)}`,
        { method: "PUT" },
      ),
    ),
  );
}

export function removeFavorite(mediaItemId) {
  return queueWrite(async () =>
    handleResponse(
      await fetch(
        `${FAVORITES_API_URL}/media-items/${encodeURIComponent(mediaItemId)}`,
        { method: "DELETE" },
      ),
    ),
  );
}
