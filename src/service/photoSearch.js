import { photoCoverUrl, photoImageUrl } from "./photoApi";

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
