const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const BASE = `${API_BASE_URL}/api/v1/photos`;

export class PhotoApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "PhotoApiError";
    this.status = status;
  }
}

async function request(url, options = {}) {
  const response = await fetch(url, options);

  if (!response.ok) {
    let message = "Something went wrong. Try again.";

    try {
      const body = await response.json();
      message = body.message || body.error || message;
    } catch {
      // The server may return a non-JSON error response.
    }

    throw new PhotoApiError(message, response.status);
  }

  return response.status === 204 ? null : response.json();
}

function sendJson(method, url, body) {
  return request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const id = encodeURIComponent;

/* ----- collections ----- */

export function getPhotoCollections(signal) {
  return request(`${BASE}/collections`, { signal });
}

/** A collection is one folder on disk; its sub-folders are found automatically as albums. */
export function createPhotoCollection({ name, folder, description }) {
  return sendJson("POST", `${BASE}/collections`, { name, folder, description });
}

/** Changes the name and the description (an empty description removes it). */
export function renamePhotoCollection(collectionId, name, description) {
  return sendJson("PUT", `${BASE}/collections/${id(collectionId)}`, {
    name,
    description,
  });
}

export function deletePhotoCollection(collectionId) {
  return request(`${BASE}/collections/${id(collectionId)}`, {
    method: "DELETE",
  });
}

/** Every album of a collection, at any depth; `reading` while there is more to come. */
export function getPhotoAlbums(collectionId, signal) {
  return request(`${BASE}/collections/${id(collectionId)}/albums`, { signal });
}

/** The albums (sub-folders) and photo count of one folder inside a collection. */
export function getPhotoBrowse(collectionId, path, signal) {
  const params = new URLSearchParams({ path: path || "" });

  return request(`${BASE}/collections/${id(collectionId)}/browse?${params}`, {
    signal,
  });
}

export function getPhotoImages(collectionId, path, page, size, signal) {
  const params = new URLSearchParams({
    path: path || "",
    page: String(page),
    size: String(size),
  });

  return request(`${BASE}/collections/${id(collectionId)}/images?${params}`, {
    signal,
  });
}

/** Thumbnail sizes the server accepts: 320, 640 or 1600. 0 is the original. */
export function photoImageUrl(collectionId, path, imageId, size = 0) {
  const params = new URLSearchParams({
    path: path || "",
    imageId,
    size: String(size),
  });

  return `${BASE}/collections/${id(collectionId)}/image?${params}`;
}

/** A photo from a mixed list (favourites) carries its own album; otherwise the given one is used. */
export function photoItemUrl(item, albumId, path, size = 0) {
  return photoImageUrl(
    item.albumId ?? albumId,
    item.path ?? path,
    item.imageId ?? item.id,
    size,
  );
}

/** A cover is { collectionId, path, imageId }. */
export function photoCoverUrl(cover, size = 640) {
  return photoImageUrl(cover.collectionId, cover.path, cover.imageId, size);
}

/* ----- statistics, thumbnails, search, preferences ----- */

export function getPhotoStatistics(signal) {
  return request(`${BASE}/statistics`, { signal });
}

export function getPhotoThumbnailJobs(signal) {
  return request(`${BASE}/thumbnails`, { signal });
}

export function startPhotoThumbnails(collectionId) {
  return request(`${BASE}/collections/${id(collectionId)}/thumbnails`, {
    method: "POST",
  });
}

export function stopPhotoThumbnails(collectionId) {
  return request(`${BASE}/collections/${id(collectionId)}/thumbnails`, {
    method: "DELETE",
  });
}

export function searchPhotos(query, signal) {
  const params = new URLSearchParams({ q: query });

  return request(`${BASE}/search?${params}`, { signal });
}

export function getPhotoSettings(signal) {
  return request(`${BASE}/settings`, { signal });
}

export function updatePhotoSettings(changes) {
  return sendJson("PUT", `${BASE}/settings`, changes);
}

/* ----- people and tags ----- */

export function getPhotoLabels(collectionId, signal) {
  return request(`${BASE}/collections/${id(collectionId)}/labels`, { signal });
}

/** The people and tags on one album. */
export function getAlbumLabels(collectionId, path, signal) {
  return request(
    `${BASE}/collections/${id(collectionId)}/album-labels?${new URLSearchParams({ path })}`,
    { signal },
  );
}

/** { paths, addPeople, addTags, removePeople, removeTags } */
export function changePhotoLabels(collectionId, change) {
  return sendJson("POST", `${BASE}/collections/${id(collectionId)}/labels`, change);
}

export function getPhotoLabelSuggestions(collectionId, signal) {
  return request(`${BASE}/collections/${id(collectionId)}/label-suggestions`, {
    signal,
  });
}

/** Adds a name the files mention as an actor (create), or drops it. */
export function resolvePhotoName(collectionId, name, create) {
  return sendJson("POST", `${BASE}/collections/${id(collectionId)}/label-names`, {
    name,
    create,
  });
}

export function getPersonPhotoAlbums(personId, signal) {
  return request(`${BASE}/people/${id(personId)}/albums`, { signal });
}
