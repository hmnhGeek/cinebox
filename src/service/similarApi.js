const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

export const posterUrlOf = (mediaItemId) =>
  `${API_BASE_URL}/api/v1/collections/poster?mediaItemId=${encodeURIComponent(mediaItemId)}`;

/** Films like this one, best match first. */
export async function getSimilarTitles(mediaItemId, { signal } = {}) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/discovery/media-items/${encodeURIComponent(mediaItemId)}/similar`,
    { signal, headers: { Accept: "application/json" } },
  );

  if (!response.ok) {
    throw new Error(`The request failed (${response.status}).`);
  }

  return response.json();
}
