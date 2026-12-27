const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

async function request(path, method = "GET", body, signal) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}/api/v1/diary${path}`, {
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

const film = (id) => `/media-items/${encodeURIComponent(id)}`;
const entry = (id) => `/entries/${encodeURIComponent(id)}`;

export const diaryImageUrl = (url) => `${API_BASE_URL}${url}`;
export const getDiary = (page, year, signal) =>
  request(`?${new URLSearchParams({ page, year })}`, "GET", null, signal);
export const getDiaryYears = (signal) => request("/years", "GET", null, signal);
export const getFilmDiary = (id, signal) => request(film(id), "GET", null, signal);
export const rateFilm = (id, halfStars) =>
  halfStars
    ? request(`${film(id)}/rating`, "PUT", { halfStars })
    : request(`${film(id)}/rating`, "DELETE");
export const addDiaryEntry = (id, values) => request(`${film(id)}/entries`, "POST", values);
export const updateDiaryEntry = (id, values) => request(entry(id), "PUT", values);
export const deleteDiaryEntry = (id) => request(entry(id), "DELETE");
