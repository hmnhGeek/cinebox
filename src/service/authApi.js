const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export class AuthError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

async function call(path, method = "GET", body) {
  // A file goes as a form, which sets its own content type.
  const form = body instanceof FormData;
  const response = await fetch(`${API_BASE_URL}/api/v1/${path}`, {
    method,
    cache: "no-store",
    headers: body && !form ? { "Content-Type": "application/json" } : undefined,
    body: body && !form ? JSON.stringify(body) : body,
  });

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      message = (await response.json()).message || message;
    } catch {
      // Keep the default message.
    }
    throw new AuthError(message, response.status);
  }

  return response.status === 204 ? null : response.json();
}

const userPath = (id) => `users/${encodeURIComponent(id)}`;

export const getAuthStatus = () => call("auth/status");
export const setUpCineBox = (details) => call("auth/setup", "POST", details);
export const login = (details) => call("auth/login", "POST", details);
export const logout = () => call("auth/logout", "POST");
export const recoverAccount = (details) => call("auth/recover", "POST", details);
export const newRecoveryCode = (details) => call("auth/recovery-code", "POST", details);
export const confirmRecoveryCode = () => call("auth/recovery-code/saved", "POST");
export const changeBio = (bio) => call("auth/bio", "PUT", { bio });
export const changePassword = (details) => call("auth/password", "PUT", details);

export const getUsers = () => call("users");
export const createUser = (details) => call("users", "POST", details);
export const isUsernameAvailable = (username, id = "") =>
  call(`users/username-available?${new URLSearchParams({ username, id })}`);
export const updateUser = (id, details) => call(userPath(id), "PUT", details);
export const deleteUser = (id) => call(userPath(id), "DELETE");
export const resetUserPassword = (id, password) =>
  call(`${userPath(id)}/password`, "PUT", { password });
export const setUserAccess = (id, access) => call(`${userPath(id)}/access`, "PUT", access);

const pictureForm = (file) => {
  const form = new FormData();
  form.append("file", file);
  return form;
};

export const setMyPicture = (file) => call("auth/avatar", "PUT", pictureForm(file));
export const removeMyPicture = () => call("auth/avatar", "DELETE");
export const setUserPicture = (id, file) => call(`${userPath(id)}/avatar`, "PUT", pictureForm(file));
export const removeUserPicture = (id) => call(`${userPath(id)}/avatar`, "DELETE");
