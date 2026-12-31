import { queueWrite } from "./writeQueue";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const WISHLIST_URL = `${API_BASE_URL}/api/v1/wishlist`;

const entryUrl = (id) => `${WISHLIST_URL}/${encodeURIComponent(id)}`;

async function request(url, { method = "GET", body, form, signal } = {}) {
  const response = await fetch(url, {
    method,
    signal,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: form ?? (body ? JSON.stringify(body) : undefined),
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

const withPictures = (entry) => ({
  ...entry,
  poster: entry.poster && `${API_BASE_URL}${entry.poster}`,
  backdrop: entry.backdrop && `${API_BASE_URL}${entry.backdrop}`,
});

export async function getWishlist(options) {
  const page = await request(WISHLIST_URL, options);
  return { ...page, entries: page.entries.map(withPictures) };
}

export const getWish = async (id, options) =>
  withPictures(await request(entryUrl(id), options));

/** Title, or an actor or director; year and language narrow it. */
export const searchWishFilms = (query) =>
  request(`${WISHLIST_URL}/search`, { method: "POST", body: query });

export const matchPictureUrl = (token, index) =>
  `${WISHLIST_URL}/search/${encodeURIComponent(token)}/${index}/picture`;

export const addWishFromSearch = (token, index, link) =>
  request(`${WISHLIST_URL}/from-search`, {
    method: "POST",
    body: { token, index, link },
  });

/** Title, year, link, note and, optionally, a poster and a backdrop picture. */
export function addWishByHand(fields) {
  const form = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    if (value) form.append(name, value);
  });
  return request(WISHLIST_URL, { method: "POST", form });
}

export const updateWish = (id, link, note) =>
  queueWrite(async () =>
    withPictures(
      await request(entryUrl(id), { method: "PUT", body: { link, note } }),
    ),
  );

/** Library films for this entry: matching its title and year, or what was typed. */
export const findOwnedFilms = (id, query, options) =>
  request(`${entryUrl(id)}/library?q=${encodeURIComponent(query)}`, options);

export const ownedThumbnailUrl = (mediaItemId) =>
  `${API_BASE_URL}/api/v1/collections/thumbnail?mediaItemId=${encodeURIComponent(mediaItemId)}`;

export const markWishGot = (id, mediaItemId) =>
  queueWrite(async () =>
    withPictures(
      await request(`${entryUrl(id)}/got`, {
        method: "PUT",
        body: mediaItemId ? { mediaItemId } : undefined,
      }),
    ),
  );

export const wantWishAgain = (id) =>
  queueWrite(async () =>
    withPictures(await request(`${entryUrl(id)}/got`, { method: "DELETE" })),
  );

export const dismissArrival = (id, mediaItemId) =>
  queueWrite(() =>
    request(`${entryUrl(id)}/dismiss`, {
      method: "POST",
      body: { mediaItemId },
    }),
  );

export const removeWish = (id) =>
  queueWrite(() => request(entryUrl(id), { method: "DELETE" }));
