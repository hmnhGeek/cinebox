const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

const ASSISTANT_URL = `${API_BASE_URL}/api/v1/assistant`;

export class AssistantError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "AssistantError";
    this.status = status;
  }
}

function messageForStatus(status) {
  switch (status) {
    case 400:
      return "That message couldn't be sent. Keep it under 500 characters.";
    case 429:
      return "The AI service is busy. Please try again in a moment.";
    case 503:
      return "The assistant isn't set up yet.";
    default:
      return "The assistant is unavailable right now. Please try again.";
  }
}

export async function getAssistantStatus({ signal } = {}) {
  const response = await fetch(`${ASSISTANT_URL}/status`, { signal });

  if (!response.ok) {
    throw new AssistantError("Unable to check the assistant.", response.status);
  }

  const data = await response.json();
  return data?.enabled === true;
}

async function postChat(body, signal, path = "/chat") {
  let response;

  try {
    response = await fetch(`${ASSISTANT_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;

    throw new AssistantError("Unable to reach CineBox.", 0);
  }

  if (!response.ok) {
    throw new AssistantError(
      messageForStatus(response.status),
      response.status,
    );
  }

  const data = await response.json();

  return {
    reply: typeof data?.reply === "string" ? data.reply : "",
    results: Array.isArray(data?.results) ? data.results : [],
    action: typeof data?.action === "string" ? data.action : "NONE",
    playTarget: data?.playTarget?.video ? data.playTarget.video : null,
    options: Array.isArray(data?.options) ? data.options : [],
    photos: Array.isArray(data?.photos) ? data.photos : [],
    slideshow: data?.slideshow || null,
    subtitlePlan:
      data?.action === "SUBTITLE_CONFIRM" ? data.importPlan : null,
    importPlan:
      data?.importPlan && Array.isArray(data.importPlan.candidates)
        ? data.importPlan
        : null,
  };
}

// The user picked a TMDB match for a pending movie import. The server
// then moves the file (this can take a while for large files).
export function confirmAssistantImport(token, id, { signal } = {}) {
  return postChat({ token, id }, signal, "/import/confirm");
}

// The user picked the film a subtitle file, named by its path, is for.
export function confirmAssistantSubtitle(token, id, language, { signal } = {}) {
  return postChat({ token, id, language }, signal, "/subtitles/confirm");
}

export function sendAssistantMessage(message, history = [], { signal } = {}) {
  return postChat({ message, history }, signal);
}

// Plays a random movie featuring the chosen person. Used after the
// assistant asked the user to pick between similar names.
export function sendAssistantActorChoice(
  personId,
  name = "",
  { signal } = {},
) {
  return postChat(
    { message: name, history: [], playActorId: personId },
    signal,
  );
}

// Fired after the assistant's configuration changes, so the floating
// assistant can show or hide itself without a page reload.
export const ASSISTANT_CONFIG_CHANGED_EVENT = "cinebox:assistant-config-changed";

function notifyConfigChanged() {
  window.dispatchEvent(new Event(ASSISTANT_CONFIG_CHANGED_EVENT));
}

async function configRequest(path, options = {}, base = "/config") {
  let response;

  try {
    response = await fetch(`${ASSISTANT_URL}${base}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;

    throw new AssistantError("Unable to reach CineBox.", 0);
  }

  if (!response.ok) {
    let message = "Couldn't save the assistant settings. Please try again.";

    try {
      const data = await response.json();
      if (response.status === 400 && typeof data?.message === "string") {
        message = data.message;
      }
    } catch {
      // Keep the generic message.
    }

    throw new AssistantError(message, response.status);
  }

  return response.json();
}

// The API key is never returned by the server, only a masked hint.
export function getAssistantConfig({ signal } = {}) {
  return configRequest("", { signal });
}

export async function updateAssistantConfig({ enabled, apiKey } = {}) {
  const body = {};

  if (typeof enabled === "boolean") body.enabled = enabled;
  if (typeof apiKey === "string") body.apiKey = apiKey;

  const config = await configRequest("", {
    method: "PUT",
    body: JSON.stringify(body),
  });

  notifyConfigChanged();
  return config;
}

export async function clearAssistantApiKey() {
  const config = await configRequest("/api-key", { method: "DELETE" });

  notifyConfigChanged();
  return config;
}

// TMDB API key, used when importing movies. Write-only like the Groq key.
export function getTmdbConfig({ signal } = {}) {
  return configRequest("", { signal }, "/tmdb");
}

export function saveTmdbKey(apiKey) {
  return configRequest(
    "",
    { method: "PUT", body: JSON.stringify({ apiKey }) },
    "/tmdb",
  );
}

export function clearTmdbKey() {
  return configRequest("", { method: "DELETE" }, "/tmdb");
}

export function resolveAssistantImageUrl(url) {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;

  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}
