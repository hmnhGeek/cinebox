const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

async function post(path, body) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}/api/v1/movies/add${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Unable to reach CineBox.");
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || "That didn't work. Please try again.");
  }

  return data;
}

/** A match's picture, which CineBox fetches from the provider. */
export function matchPictureUrl(token, id) {
  return `${API_BASE_URL}/api/v1/movies/add/picture?${new URLSearchParams({ token, id })}`;
}

/** A provider's matches for a video file; nothing on disk changes. */
export function searchFilm({ path, collectionId, title, year, providerId, filters }) {
  return post("/search", {
    path,
    collectionId,
    title: title.trim() || null,
    year: year ? Number(year) : null,
    providerId,
    filters,
  });
}

/** Moves the file into the collection and writes its details. Can take a while. */
export function addFilm(token, id) {
  return post("/confirm", { token, id });
}
