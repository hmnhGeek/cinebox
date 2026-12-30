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
// Told to an open player, so a new track shows without reloading the page.
export const SUBTITLES_ADDED_EVENT = "cinebox:subtitles-added";

export const announceSubtitles = (mediaItemId) =>
  window.dispatchEvent(new CustomEvent(SUBTITLES_ADDED_EVENT, { detail: mediaItemId }));

export async function addSubtitle(id, file, language) {
  const form = new FormData();
  form.append("file", file);
  if (language) form.append("language", language);
  const track = await (await request(tracks(id), { method: "POST", body: form })).json();
  announceSubtitles(id);
  return track;
}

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
