// Backup and restore. Every call works only on the computer CineBox runs on.
const API = `${(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "")}/api/v1/backup`;

export class BackupError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, options) {
  const response = await fetch(`${API}${path}`, options);
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new BackupError(
      body?.message || "CineBox couldn't do that. Please try again.",
      response.status,
    );
  }

  return body;
}

export const getBackupStatus = () => request("/status");

/** Builds the backup, then lets the browser download it. */
export async function downloadBackup(password, { unprotected = false } = {}) {
  const made = await request("", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(unprotected ? { unprotected: true } : { password }),
  });
  window.location.assign(`${API}/download/${made.token}`);
  return made;
}

// Headers carry plain characters only, so the password goes as Base64 of its UTF-8.
const encoded = (text) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)));

/** Uploads a backup to be checked. Nothing changes until it is confirmed. */
/** True when the file was saved without a password: its header says so. */
export async function isUnprotected(file) {
  const rounds = await file.slice(32, 36).arrayBuffer();
  return rounds.byteLength === 4 && new DataView(rounds).getUint32(0) === 0;
}

export const prepareRestore = (file, password) =>
  request("/restore", {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      ...(password ? { "X-Backup-Password": encoded(password) } : {}),
    },
    body: file,
  });

export const confirmRestore = () =>
  request("/restore/confirm", { method: "POST" });

export const cancelRestore = () => request("/restore", { method: "DELETE" });

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Restarts CineBox to apply the waiting restore, and returns once it is back. It is back when
 * it answers after having been away, or answers with nobody signed in (a restore signs
 * everyone out).
 */
export async function restartToRestore() {
  await request("/restore/restart", { method: "POST" });

  const root = API.replace(/\/backup$/, "");
  let wasAway = false;

  for (let attempt = 0; attempt < 120; attempt += 1) {
    await pause(1000);
    try {
      const response = await fetch(`${root}/auth/status`);
      if (!response.ok) {
        wasAway = true;
        continue;
      }
      const status = await response.json();
      if (wasAway || (!status.user && !status.setupNeeded)) return;
    } catch {
      wasAway = true;
    }
  }

  throw new BackupError(
    "CineBox is taking too long. Close it and open it again.",
  );
}
