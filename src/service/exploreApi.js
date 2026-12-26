const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

class ExploreError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ExploreError";
    this.status = status;
  }
}

const address = (path) => (path ? `${API_BASE_URL}${path}` : null);

const toStudio = (studio) => ({
  ...studio,
  bannerUrl: address(studio.bannerUrl),
  thumbnailUrls: (studio.thumbnailUrls || []).map(address),
});

async function get(path, signal) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new ExploreError(
      `The request failed (${response.status}).`,
      response.status,
    );
  }

  return response.json();
}

const exploreApi = {
  async getExplore({ signal } = {}) {
    const data = await get("/api/v1/discovery/explore", signal);

    return {
      studios: data.studios.map(toStudio),
      actors: data.actors.map((actor) => ({
        ...actor,
        backdropUrl: address(actor.backdropUrl),
      })),
    };
  },

  async getStudios(page, { signal } = {}) {
    const data = await get(
      `/api/v1/discovery/studios?page=${page}&size=24`,
      signal,
    );

    return { studios: data.content.map(toStudio), hasMore: !data.last };
  },
};

export default exploreApi;
