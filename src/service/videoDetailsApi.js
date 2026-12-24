// Editing for videos collections: names on several videos at once, and chosen thumbnails.
const API = `${(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "")}/api/v1`;

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: options.body ? { "Content-Type": "application/json" } : {},
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || `Request failed (${response.status}).`);
  }

  return response.status === 204 ? null : response.json();
}

export const addDetailsToVideos = (ids, { tags, people, studios }) =>
  request("/media-items/bulk-details", {
    method: "POST",
    body: JSON.stringify({ ids, tags, people, studios }),
  });

export const removeDetailsFromVideos = (ids, { tags, people, studios }) =>
  request("/media-items/bulk-details/remove", {
    method: "POST",
    body: JSON.stringify({ ids, tags, people, studios }),
  });

/** `seconds` is the frame to use; null goes back to the automatic picture. */
export const chooseThumbnail = (mediaItemId, seconds) =>
  request(`/collections/thumbnail?mediaItemId=${encodeURIComponent(mediaItemId)}`, {
    method: "PUT",
    body: JSON.stringify({ seconds }),
  });
