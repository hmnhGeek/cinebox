const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

/** The folders inside `path`, or the drives when it is empty; with `videos`, its video files too. */
export async function listFolders(path, signal, videos = false) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/folders?${new URLSearchParams({ path, videos })}`,
    { signal },
  );

  if (!response.ok) {
    let message = "Folders can't be listed. Type the path instead.";
    try {
      message = (await response.json()).message || message;
    } catch {
      // Keep the default message.
    }
    throw new Error(message);
  }

  return response.json();
}
