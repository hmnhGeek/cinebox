/*
 * Choices kept in this browser (sort order, tabs, sizes) are named "cinebox...." and read all
 * over the app. When a different person signs in, the last person's are put aside and theirs
 * are brought back, so each keeps their own.
 */
const PREFIX = "cinebox";
const OWNER = "cineboxOwner";
const ASIDE = "saved:";

const ownKeys = () =>
  Object.keys(window.localStorage).filter(
    (key) => key.startsWith(PREFIX) && key !== OWNER,
  );

export function adoptStorage(userId) {
  try {
    const store = window.localStorage;
    const previous = store.getItem(OWNER);

    if (previous === userId) return;

    // With no previous owner, what is here was saved before there were accounts.
    if (previous) {
      ownKeys().forEach((key) => {
        store.setItem(`${ASIDE}${previous}:${key}`, store.getItem(key));
        store.removeItem(key);
      });
      const mine = `${ASIDE}${userId}:`;
      Object.keys(store)
        .filter((key) => key.startsWith(mine))
        .forEach((key) => {
          store.setItem(key.slice(mine.length), store.getItem(key));
          store.removeItem(key);
        });
    }

    store.setItem(OWNER, userId);
  } catch {
    // Storage can be unavailable; the defaults are used then.
  }
}
