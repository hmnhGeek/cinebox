const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

async function request(path, method = "GET", body, signal) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      method,
      signal,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (failure) {
    if (failure.name === "AbortError") throw failure;
    throw new Error("Unable to reach CineBox.", { cause: failure });
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.message || data?.detail || "That didn't work. Please try again.");
  }
  return data;
}

const video = (id) => `/media-items/${encodeURIComponent(id)}`;
const bookmark = (id) => `/bookmarks/${encodeURIComponent(id)}`;

export const getChapters = (id, signal) =>
  request(`${video(id)}/chapters`, "GET", null, signal);
export const getBookmarks = (id, signal) =>
  request(`${video(id)}/bookmarks`, "GET", null, signal);
export const addBookmark = (id, positionSeconds) =>
  request(`${video(id)}/bookmarks`, "POST", { positionSeconds });
export async function getBookmarkFrame(id, signal) {
  const response = await fetch(`${API_BASE_URL}/api/v1${bookmark(id)}/frame`, { signal });
  if (!response.ok) throw new Error("No picture for this moment.");
  return response.blob();
}
export const renameBookmark = (id, note) => request(bookmark(id), "PUT", { note });
export const deleteBookmark = (id) => request(bookmark(id), "DELETE");
