const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

export class DashboardError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "DashboardError";
    this.status = status;
  }
}

export async function getDashboard({ signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/api/v1/dashboard`, { signal });

  if (!response.ok) {
    throw new DashboardError("Failed to load the dashboard.", response.status);
  }

  return response.json();
}

export async function getStatistics({ signal, collectionIds } = {}) {
  const query = new URLSearchParams(
    (collectionIds ?? []).map((id) => ["collectionId", id]),
  ).toString();
  const response = await fetch(
    `${API_BASE_URL}/api/v1/dashboard/statistics${query ? `?${query}` : ""}`,
    { signal },
  );

  if (!response.ok) {
    throw new DashboardError("Failed to load statistics.", response.status);
  }

  return response.json();
}

async function syncAllRequest(method) {
  const response = await fetch(`${API_BASE_URL}/api/v1/dashboard/sync-all`, {
    method,
  });

  if (!response.ok) {
    throw new DashboardError("Sync all request failed.", response.status);
  }

  return response.json();
}

export const getSyncAllStatus = () => syncAllRequest("GET");

export const startSyncAll = () => syncAllRequest("POST");

export function mediaImageUrl(kind, mediaItemId) {
  return `${API_BASE_URL}/api/v1/collections/${kind}?mediaItemId=${encodeURIComponent(mediaItemId)}`;
}

/** A movie's poster, or its thumbnail if it has no poster. Null when it has neither. */
export async function getMovieArtwork(mediaItemId) {
  for (const kind of ["poster", "thumbnail"]) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/collections/${kind}?mediaItemId=${encodeURIComponent(mediaItemId)}`,
      );
      if (response.ok) return await response.blob();
    } catch {
      return null;
    }
  }
  return null;
}
