const API_BASE_URL = `${(import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
)}/api/v1/collections`;

export class PreviewApiError extends Error {
  constructor(message, status, body = null) {
    super(message);
    this.name = "PreviewApiError";
    this.status = status;
    this.body = body;
  }
}

async function request(collectionId, suffix = "", options = {}) {
  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}/${encodeURIComponent(collectionId)}/previews${suffix}`,
      options,
    );
  } catch {
    throw new PreviewApiError("CineBox could not be reached.", 0);
  }

  let body = null;

  try {
    body = await response.json();
  } catch {
    // The response may not contain JSON.
  }

  if (!response.ok) {
    throw new PreviewApiError(
      body?.message || "Preview request failed. Please try again.",
      response.status,
      body,
    );
  }

  return body;
}

/** Coverage of the collection plus the running or last finished job. */
export const getPreviewStatus = (collectionId) => request(collectionId);

/** Starts creating the missing previews. Returns the running job if any. */
export const startPreviewGeneration = (collectionId) =>
  request(collectionId, "", { method: "POST" });

/** Stops the running job. Previews already created are kept. */
export const cancelPreviewGeneration = (collectionId) =>
  request(collectionId, "/cancel", { method: "POST" });

/** Status of every collection, for the Tasks menu. */
export const getAllPreviewStatuses = async () => {
  let response;

  try {
    response = await fetch(API_BASE_URL + "/previews");
  } catch {
    throw new PreviewApiError("CineBox could not be reached.", 0);
  }

  if (!response.ok) {
    throw new PreviewApiError(
      "Preview status is unavailable.",
      response.status,
    );
  }

  return response.json();
};

/** Starts previews for every collection that is missing some. */
export const startAllPreviewGeneration = async () => {
  let response;

  try {
    response = await fetch(API_BASE_URL + "/previews/start-all", {
      method: "POST",
    });
  } catch {
    throw new PreviewApiError("CineBox could not be reached.", 0);
  }

  if (!response.ok) {
    throw new PreviewApiError(
      "Previews could not be started.",
      response.status,
    );
  }

  return response.json();
};
