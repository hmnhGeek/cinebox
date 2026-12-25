const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

class StudioBannerError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "StudioBannerError";
    this.status = status;
  }
}

const studioUrl = (studioId) =>
  `${API_BASE_URL}/api/v1/studios/${encodeURIComponent(studioId)}`;

/** The banner address is returned ready to use, with a stamp against stale caches. */
async function toStudio(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new StudioBannerError(
      data?.detail || data?.message || `The request failed (${response.status}).`,
      response.status,
    );
  }

  const stamped = (path) =>
    path ? `${API_BASE_URL}${path}?v=${Date.now()}` : null;

  return {
    ...data,
    bannerUrl: stamped(data.bannerUrl),
    imageUrl: stamped(data.imageUrl),
    thumbnailUrl: stamped(data.thumbnailUrl),
  };
}

const pictureAddress = (studioId, pictureId) =>
  `${studioUrl(studioId)}/banner/pictures/${encodeURIComponent(pictureId)}`;

async function toData(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new StudioBannerError(
      data?.detail || data?.message || `The request failed (${response.status}).`,
      response.status,
    );
  }

  return data;
}

const studioBannerApi = {
  /** `after` is the folder picture shown last, which is not picked again. */
  async getStudio(studioId, { signal, after } = {}) {
    const query = after ? `?${new URLSearchParams({ after })}` : "";

    return toStudio(await fetch(`${studioUrl(studioId)}${query}`, { signal }));
  },

  /** Starts the import and returns at once with how far it has got. */
  async useFolder(studioId, folder) {
    return toData(
      await fetch(`${studioUrl(studioId)}/banner/folder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder }),
      }),
    );
  },

  async useImported(studioId) {
    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner/folder/use`, { method: "PUT" }),
    );
  },

  async removePictures(studioId) {
    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner/pictures`, {
        method: "DELETE",
      }),
    );
  },

  async stopUsingFolder(studioId) {
    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner/folder`, { method: "DELETE" }),
    );
  },

  async getImports() {
    return toData(await fetch(`${API_BASE_URL}/api/v1/studio-imports`));
  },

  /** Stops a running import, or clears a finished one from the list. */
  async dismissImport(studioId) {
    const response = await fetch(
      `${API_BASE_URL}/api/v1/studio-imports/${encodeURIComponent(studioId)}`,
      { method: "DELETE" },
    );
    if (!response.ok) await toData(response);
  },

  async getPictures(studioId) {
    return toData(await fetch(`${studioUrl(studioId)}/banner/pictures`));
  },

  pictureUrl: pictureAddress,

  async getPicturePosition(studioId, pictureId) {
    const { x, y, excluded } = await toData(
      await fetch(`${pictureAddress(studioId, pictureId)}/position`),
    );
    return { x: x ?? 50, y: y ?? 45, excluded };
  },

  async excludePicture(studioId, pictureId, excluded) {
    const query = new URLSearchParams({ excluded });

    return toData(
      await fetch(`${pictureAddress(studioId, pictureId)}/excluded?${query}`, {
        method: "PUT",
      }),
    );
  },

  async repositionPicture(studioId, pictureId, { x, y }) {
    const query = new URLSearchParams({ positionX: x, positionY: y });

    return toData(
      await fetch(`${pictureAddress(studioId, pictureId)}/position?${query}`, {
        method: "PUT",
      }),
    );
  },

  async uploadBanner(studioId, file, position) {
    const body = new FormData();
    body.append("file", file);
    if (position) {
      body.append("positionX", position.x);
      body.append("positionY", position.y);
    }

    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner`, { method: "PUT", body }),
    );
  },

  async uploadThumbnail(studioId, file) {
    const body = new FormData();
    body.append("file", file);

    return toStudio(
      await fetch(`${studioUrl(studioId)}/thumbnail`, { method: "PUT", body }),
    );
  },

  async removeThumbnail(studioId) {
    return toStudio(
      await fetch(`${studioUrl(studioId)}/thumbnail`, { method: "DELETE" }),
    );
  },

  async repositionBanner(studioId, { x, y }) {
    const query = new URLSearchParams({ positionX: x, positionY: y });

    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner/position?${query}`, {
        method: "PUT",
      }),
    );
  },

  async removeBanner(studioId) {
    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner`, { method: "DELETE" }),
    );
  },
};

export default studioBannerApi;
