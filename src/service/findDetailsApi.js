const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const base = (mediaItemId) =>
  `${API_BASE_URL}/api/v1/media-items/${encodeURIComponent(mediaItemId)}/find-details`;

async function post(mediaItemId, path, body) {
  let response;

  try {
    response = await fetch(`${base(mediaItemId)}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Unable to reach CineBox.");
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || "That didn't work. Please try again.");
  }

  return data;
}

/** A match's picture, or the current or found one in a preview. */
export const findPictureUrl = (mediaItemId, params) =>
  `${base(mediaItemId)}/picture?${new URLSearchParams(params)}`;

export const searchDetails = (mediaItemId, search) => post(mediaItemId, "/search", search);
export const previewDetails = (mediaItemId, token, candidateId) =>
  post(mediaItemId, "/preview", { token, candidateId });
export const applyDetails = (mediaItemId, token, take, lists) =>
  post(mediaItemId, "/apply", { token, take, lists });
