const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const albumsUrl = (mediaItemId) =>
  `${API_BASE_URL}/api/v1/media-items/${encodeURIComponent(mediaItemId)}/albums`;

async function request(url, options, fallback) {
  const response = await fetch(url, options);

  if (!response.ok) {
    let message = fallback;

    try {
      message = (await response.json()).message || message;
    } catch {
      // The server may return a non-JSON error response.
    }

    throw new Error(message);
  }

  return response.status === 204 ? null : response.json();
}

/** The photo albums linked to a movie that this viewer may see. */
export function getLinkedAlbums(mediaItemId, signal) {
  return request(albumsUrl(mediaItemId), { signal }, "Couldn't load the linked albums.");
}

export function linkAlbum(mediaItemId, collectionId, path) {
  return request(
    albumsUrl(mediaItemId),
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collectionId, path }),
    },
    "Couldn't link the album.",
  );
}

export function unlinkAlbum(mediaItemId, collectionId, path) {
  const params = new URLSearchParams({ collectionId, path });

  return request(
    `${albumsUrl(mediaItemId)}?${params}`,
    { method: "DELETE" },
    "Couldn't unlink the album.",
  );
}
