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

  return {
    ...data,
    bannerUrl: data.bannerUrl
      ? `${API_BASE_URL}${data.bannerUrl}?v=${Date.now()}`
      : null,
  };
}

const studioBannerApi = {
  async getStudio(studioId, { signal } = {}) {
    return toStudio(await fetch(studioUrl(studioId), { signal }));
  },

  async uploadBanner(studioId, file) {
    const body = new FormData();
    body.append("file", file);

    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner`, { method: "PUT", body }),
    );
  },

  async removeBanner(studioId) {
    return toStudio(
      await fetch(`${studioUrl(studioId)}/banner`, { method: "DELETE" }),
    );
  },
};

export default studioBannerApi;
