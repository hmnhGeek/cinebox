const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

async function call(path = "", method = "GET", body) {
  let response;

  try {
    // A file goes as a form, which the browser labels itself.
    const form = body instanceof FormData;
    response = await fetch(`${API_BASE_URL}/api/v1/metadata-providers${path}`, {
      method,
      headers: body && !form ? { "Content-Type": "application/json" } : undefined,
      body: body && !form ? JSON.stringify(body) : body,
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

const one = (id) => `/${encodeURIComponent(id)}`;

/* Every change answers with the list as it now is. */
export const getProviders = () => call();
export const uploadProvider = (file) => {
  const form = new FormData();
  form.append("file", file);
  return call("", "POST", form);
};
export const approveProvider = (id, fingerprint) =>
  call(`${one(id)}/approve`, "POST", { fingerprint });
export const removeProvider = (id, withData) =>
  call(`/${encodeURIComponent(id)}?data=${withData}`, "DELETE");
export const disableProvider = (id) => call(`${one(id)}/disable`, "POST");
export const testProvider = (id) => call(`${one(id)}/test`, "POST");
export const saveProviderSettings = (id, values) =>
  call(`${one(id)}/settings`, "PUT", { values });
