import { useCallback, useEffect, useState } from "react";
import {
  addBookmark,
  deleteBookmark,
  getBookmarks,
  getChapters,
  renameBookmark,
} from "../../service/sceneApi";

// The server enforces this too; its refusal does not say why.
const MAX_BOOKMARKS = 40;
const byPosition = (a, b) => a.positionSeconds - b.positionSeconds;
const NONE = { id: null, chapters: [], bookmarks: [] };

// A video's chapters and this person's bookmarks in it.
export default function useScenes(mediaItemId) {
  const [loaded, setLoaded] = useState(NONE);

  useEffect(() => {
    if (!mediaItemId) return undefined;
    const controller = new AbortController();

    const fill = (key, fetchList) =>
      fetchList(mediaItemId, controller.signal)
        .then((list) =>
          setLoaded((current) => ({
            ...(current.id === mediaItemId ? current : NONE),
            id: mediaItemId,
            [key]: list,
          })),
        )
        // Both are extras: without them the video plays as before.
        .catch((failure) => {
          if (failure.name !== "AbortError") console.warn(failure.message);
        });

    fill("chapters", getChapters);
    fill("bookmarks", getBookmarks);
    return () => controller.abort();
  }, [mediaItemId]);

  const changeBookmarks = useCallback(
    (change) =>
      setLoaded((current) =>
        current.id === mediaItemId
          ? { ...current, bookmarks: change(current.bookmarks) }
          : { ...NONE, id: mediaItemId, bookmarks: change([]) },
      ),
    [mediaItemId],
  );

  const add = useCallback(
    async (seconds) => {
      if (loaded.id === mediaItemId && loaded.bookmarks.length >= MAX_BOOKMARKS) {
        throw new Error(`A video can have up to ${MAX_BOOKMARKS} bookmarks.`);
      }
      const saved = await addBookmark(mediaItemId, Math.max(0, Math.floor(seconds)));
      changeBookmarks((list) => [...list, saved].sort(byPosition));
      return saved;
    },
    [mediaItemId, loaded, changeBookmarks],
  );

  const rename = useCallback(
    async (id, note) => {
      const saved = await renameBookmark(id, note);
      changeBookmarks((list) => list.map((item) => (item.id === id ? saved : item)));
    },
    [changeBookmarks],
  );

  const remove = useCallback(
    async (id) => {
      await deleteBookmark(id);
      changeBookmarks((list) => list.filter((item) => item.id !== id));
    },
    [changeBookmarks],
  );

  // Never show the previous video's scenes while the next one loads.
  const current = loaded.id === mediaItemId ? loaded : NONE;
  return { chapters: current.chapters, bookmarks: current.bookmarks, add, rename, remove };
}
