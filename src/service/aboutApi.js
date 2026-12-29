const BASE = `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/v1/about`;

export async function getAbout({ signal } = {}) {
  const response = await fetch(BASE, { credentials: "include", signal });
  if (!response.ok) throw new Error("Couldn't read the details of this CineBox.");
  return response.json();
}
