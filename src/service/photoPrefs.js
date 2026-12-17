import { getPhotoSettings, updatePhotoSettings } from "./photoApi";

/*
 * Photo preferences live in CineBox's settings (so they follow the library), and are mirrored
 * into this browser's storage so the slideshow and the grid can read them without waiting.
 */

const KEYS = {
  seconds: "cinebox.slideshowSeconds",
  music: "cinebox.slideshowMusic",
  volume: "cinebox.slideshowVolume",
  density: "cinebox.photoDensity",
  showOnHome: "cinebox.photosOnHome",
};

function store(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage may be unavailable; the saved setting still applies after the next load.
  }
}

function mirror(prefs) {
  if (!prefs) return;
  store(KEYS.seconds, prefs.slideshowSeconds);
  store(KEYS.music, prefs.slideshowMusic);
  store(KEYS.volume, prefs.slideshowVolume / 100);
  store(KEYS.density, prefs.density);
  store(KEYS.showOnHome, prefs.showOnHome);
}

/** Reads the saved preferences and mirrors them into this browser. Never throws. */
export async function syncPhotoPrefs(signal) {
  try {
    const prefs = await getPhotoSettings(signal);
    mirror(prefs);
    return prefs;
  } catch {
    return null;
  }
}

/** Saves some preferences. Rejects with the server's message when it refuses a value. */
export async function savePhotoPrefs(changes) {
  const prefs = await updatePhotoSettings(changes);
  mirror(prefs);
  return prefs;
}

/** Whether the Photos section shows on the home page (true until told otherwise). */
export function showPhotosOnHome() {
  try {
    return window.localStorage.getItem(KEYS.showOnHome) !== "false";
  } catch {
    return true;
  }
}

let pending = {};
let timer = null;

/** Like savePhotoPrefs, but waits for a quiet moment, for sliders that fire many times. */
export function savePhotoPrefsLater(changes, delay = 500) {
  pending = { ...pending, ...changes };
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    const batch = pending;
    pending = {};
    savePhotoPrefs(batch).catch(() => {});
  }, delay);
}
