const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const PEOPLE_API = `${API_BASE_URL}/api/v1/people`;

async function handleResponse(response) {
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;

    try {
      const body = await response.json();
      message = body.message || body.error || body.detail || message;
    } catch {
      // The server may return an empty or non-JSON error response.
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return null;
}

function getPersonProfileUrl(personId) {
  if (
    personId === null ||
    personId === undefined ||
    String(personId).trim() === ""
  ) {
    throw new Error("A valid person ID is required.");
  }

  return `${PEOPLE_API}/${encodeURIComponent(String(personId))}/profile`;
}

function validateImageFile(file, fieldName) {
  if (!(file instanceof File)) {
    throw new Error(`Select a ${fieldName.toLowerCase()} image.`);
  }

  if (!file.type.startsWith("image/")) {
    throw new Error(`${fieldName} must be an image file.`);
  }

  if (file.size <= 0) {
    throw new Error(`${fieldName} cannot be empty.`);
  }
}

async function uploadImage(url, file, fieldName) {
  validateImageFile(file, fieldName);

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(url, {
    method: "PUT",
    body: formData,
  });

  return handleResponse(response);
}

export const actorProfileApi = {
  async getProfile(personId, options = {}) {
    const response = await fetch(getPersonProfileUrl(personId), {
      method: "GET",
      signal: options.signal,
      headers: {
        Accept: "application/json",
      },
    });

    return handleResponse(response);
  },

  async updateBiography(personId, biography) {
    if (typeof biography !== "string" || !biography.trim()) {
      throw new Error("Biography is required.");
    }

    const response = await fetch(getPersonProfileUrl(personId), {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        biography: biography.trim(),
      }),
    });

    return handleResponse(response);
  },

  /** Clears the portrait, banner and biography. The actor stays. */
  async removeProfile(personId) {
    const response = await fetch(getPersonProfileUrl(personId), {
      method: "DELETE",
      headers: { Accept: "application/json" },
    });

    return handleResponse(response);
  },

  /** Copies a photo from an album into the profile. kind is "image" or "hero-image". */
  async useAlbumPhoto(personId, kind, { collectionId, path, imageId }) {
    const response = await fetch(
      `${getPersonProfileUrl(personId)}/${kind}/from-album`,
      {
        method: "PUT",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ collectionId, path, imageId }),
      },
    );

    return handleResponse(response);
  },

  /** Actors whose name (or a merged-away name) contains the text. */
  async searchActors(query, options = {}) {
    const params = new URLSearchParams({ q: query, size: "8", page: "0" });
    const response = await fetch(
      `${API_BASE_URL}/api/v1/discovery/actors?${params.toString()}`,
      { signal: options.signal, headers: { Accept: "application/json" } },
    );
    const data = await handleResponse(response);
    return Array.isArray(data?.content) ? data.content : [];
  },

  /** What merging these actors would move; nothing changes. */
  async previewMerge(ids, options = {}) {
    const params = new URLSearchParams();
    ids.forEach((id) => params.append("ids", id));
    const response = await fetch(
      `${PEOPLE_API}/merge-preview?${params.toString()}`,
      { signal: options.signal, headers: { Accept: "application/json" } },
    );
    return handleResponse(response);
  },

  async mergeActors(personId, duplicateIds, displayName) {
    const response = await fetch(
      `${PEOPLE_API}/${encodeURIComponent(String(personId))}/merge`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ duplicateIds, displayName }),
      },
    );
    return handleResponse(response);
  },

  async updateProfileImage(personId, file) {
    const url = `${getPersonProfileUrl(personId)}/image`;
    return uploadImage(url, file, "Profile portrait");
  },

  async updateHeroImage(personId, file) {
    const url = `${getPersonProfileUrl(personId)}/hero-image`;
    return uploadImage(url, file, "Hero image");
  },
};

export default actorProfileApi;
