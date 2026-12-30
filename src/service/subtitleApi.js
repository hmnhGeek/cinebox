const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, options);
  } catch (failure) {
    if (failure.name === "AbortError") throw failure;
    throw new Error("Unable to reach CineBox.", { cause: failure });
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message || data?.detail || "Those subtitles couldn't be loaded.");
  }
  return response;
}

const tracks = (id) => `/media-items/${encodeURIComponent(id)}/subtitles`;
const PREFERENCES = "/playback/subtitle-preferences";

export const getSubtitleTracks = async (id, signal) =>
  (await request(tracks(id), { signal })).json();
export const getSubtitleText = async (id, trackId, signal) =>
  (await request(`${tracks(id)}/${encodeURIComponent(trackId)}`, { signal })).text();
export const getSubtitlePreferences = async (signal) =>
  (await request(PREFERENCES, { signal })).json();
export const saveSubtitlePreferences = async (preferences) =>
  (
    await request(PREFERENCES, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preferences),
    })
  ).json();
