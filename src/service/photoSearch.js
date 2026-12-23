import { photoCoverUrl, photoImageUrl, searchPhotos } from "./photoApi";

const KEEP_MS = 10000;
const ASK_AGAIN_MS = 1000;
const recent = new Map();

/**
 * Photo search, shared by the header dropdown and the results page: the same question asked
 * within a few seconds is answered from the first one (so "View all results" opens at once).
 * A failed search is not remembered, nor is an answer given while photos were still being read.
 */
export function searchPhotosShared(query, signal) {
  const key = query.trim().toLowerCase();
  const known = recent.get(key);

  if (known && Date.now() - known.at < KEEP_MS) {
    return known.promise;
  }

  // The shared request is not tied to one caller's abort signal; callers just ignore a late answer.
  void signal;
  const promise = searchPhotos(query).then(
    (data) => {
      if (data?.reading) recent.delete(key);
      return data;
    },
    (error) => {
      recent.delete(key);
      throw error;
    },
  );

  if (recent.size > 30) recent.clear();
  recent.set(key, { at: Date.now(), promise });

  return promise;
}

/**
 * Searches, and while CineBox is still reading the photos asks again, so results fill in by
 * themselves. Every answer goes to onResult until the returned function is called.
 */
export function followPhotoSearch(query, onResult) {
  let stopped = false;
  let timer;

  const ask = () => {
    searchPhotosShared(query)
      .then((data) => {
        if (stopped) return;
        onResult(data);
        if (data?.reading) timer = setTimeout(ask, ASK_AGAIN_MS);
      })
      .catch(() => {
        if (!stopped) onResult(null);
      });
  };

  ask();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

const albumLink = (collectionId, path) =>
  path
    ? `/photos/${encodeURIComponent(collectionId)}?path=${encodeURIComponent(path)}`
    : `/photos/${encodeURIComponent(collectionId)}`;

/**
 * Turns a photo search answer into one flat list for the dropdown and the results page:
 * collections first, then albums, then single photos. Each item opens an album.
 */
export function photoHitItems(data, limits = {}) {
  if (!data) return [];

  const { collections = 6, albums = 12, photos = 24 } = limits;
  const items = [];

  (data.collections ?? []).slice(0, collections).forEach((hit) => {
    items.push({
      key: `collection-${hit.id}`,
      kind: "Collection",
      title: hit.name,
      meta: `${hit.photoCount.toLocaleString()} photos · ${hit.albumCount.toLocaleString()} albums`,
      thumb: hit.cover ? photoCoverUrl(hit.cover, 320) : null,
      to: albumLink(hit.id, ""),
    });
  });

  (data.albums ?? []).slice(0, albums).forEach((hit) => {
    items.push({
      key: `album-${hit.collectionId}-${hit.path}`,
      kind: "Album",
      title: hit.name,
      meta: `${hit.photoCount.toLocaleString()} photos · in ${hit.collectionName}`,
      thumb: hit.cover ? photoCoverUrl(hit.cover, 320) : null,
      to: albumLink(hit.collectionId, hit.path),
    });
  });

  (data.photos ?? []).slice(0, photos).forEach((hit) => {
    items.push({
      key: `photo-${hit.collectionId}-${hit.path}-${hit.imageId}`,
      kind: "Photo",
      title: hit.name,
      meta: `in ${hit.albumName}`,
      thumb: photoImageUrl(hit.collectionId, hit.path, hit.imageId, 320),
      to: albumLink(hit.collectionId, hit.path),
    });
  });

  return items;
}
