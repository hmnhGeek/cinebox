import { queueWrite } from "./writeQueue";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const PLAYLISTS_URL = `${API_BASE_URL}/api/v1/playlists`;

const imageUrl = (path) => `${API_BASE_URL}${path}`;

/** A film's wide backdrop; the request fails for a film without one. */
export const getBackdropUrl = (mediaItemId) =>
  imageUrl(`/api/v1/collections/backdrop?mediaItemId=${encodeURIComponent(mediaItemId)}`);

const itemUrl = (playlistId, mediaItemId) =>
  `${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}/media-items/${encodeURIComponent(mediaItemId)}`;

async function request(url, { method = "GET", body, signal } = {}) {
  const response = await fetch(url, {
    method,
    signal,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const error = new Error(
      problem?.message || `The request failed (${response.status}).`,
    );
    error.status = response.status;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

const withCovers = (playlist) => ({
  ...playlist,
  posterUrls: playlist.posterUrls.map(imageUrl),
});

export async function getPlaylists(options) {
  return (await request(PLAYLISTS_URL, options)).map(withCovers);
}

export async function getPlaylist(playlistId, options) {
  const playlist = await request(
    `${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}`,
    options,
  );

  return {
    ...playlist,
    items: playlist.items.map((item) => ({
      ...item,
      posterUrl: imageUrl(item.posterUrl),
    })),
  };
}

/** Ids of the playlists that already hold this film or video. */
export const getPlaylistsHolding = (mediaItemId, options) =>
  request(
    `${PLAYLISTS_URL}/media-items/${encodeURIComponent(mediaItemId)}`,
    options,
  );

// Writes are queued: the database takes one at a time.
export const createPlaylist = (name, description = "") =>
  queueWrite(async () =>
    withCovers(
      await request(PLAYLISTS_URL, {
        method: "POST",
        body: { name, description },
      }),
    ),
  );

export const updatePlaylist = (playlistId, name, description) =>
  queueWrite(() =>
    request(`${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}`, {
      method: "PUT",
      body: { name, description },
    }),
  );

/** A blank story removes it. */
export const saveStory = (playlistId, { title, tagline, story, mood }) =>
  queueWrite(() =>
    request(`${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}/story`, {
      method: "PUT",
      body: { title, tagline, story, mood },
    }),
  );

export const setPlaylistStar = (playlistId, starred) =>
  queueWrite(() =>
    request(`${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}/star`, {
      method: starred ? "PUT" : "DELETE",
    }),
  );

/** The card's pictures in order, each a title's poster or gallery picture; none lets CineBox pick. */
export const setPlaylistCover = (playlistId, picks) =>
  queueWrite(() =>
    request(`${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}/cover`, {
      method: "PUT",
      body: { picks },
    }),
  );

export const deletePlaylist = (playlistId) =>
  queueWrite(() =>
    request(`${PLAYLISTS_URL}/${encodeURIComponent(playlistId)}`, {
      method: "DELETE",
    }),
  );

export const addToPlaylist = (playlistId, mediaItemId) =>
  queueWrite(() =>
    request(itemUrl(playlistId, mediaItemId), { method: "PUT" }),
  );

export const removeFromPlaylist = (playlistId, mediaItemId) =>
  queueWrite(() =>
    request(itemUrl(playlistId, mediaItemId), { method: "DELETE" }),
  );
