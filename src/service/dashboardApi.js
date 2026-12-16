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

export function mediaImageUrl(kind, mediaItemId) {
  return `${API_BASE_URL}/api/v1/collections/${kind}?mediaItemId=${encodeURIComponent(mediaItemId)}`;
}
