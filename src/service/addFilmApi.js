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

/** TMDB matches for a video file; nothing on disk changes. */
export function searchFilm({ path, collectionId, title, year }) {
  return post("/search", {
    path,
    collectionId,
    title: title.trim() || null,
    year: year ? Number(year) : null,
  });
}

/** Moves the file into the collection and writes its details. Can take a while. */
export function addFilm(token, tmdbId) {
  return post("/confirm", { token, tmdbId });
}
