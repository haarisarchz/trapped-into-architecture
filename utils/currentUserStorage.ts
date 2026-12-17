/**
 * Lightweight localStorage persistence for `currentUser`.
 * Never stores large profile blobs (e.g. base64 images, resumes, portfolios)
 * and safely ignores QuotaExceededError so browser storage limits never block
 * or report false failures after Supabase updates succeed.
 */

export function buildCompactCurrentUser(source: Record<string, any>): Record<string, any> {
  const compact: Record<string, any> = {};
  const allowedKeys = [
    "id",
    "fullName",
    "displayName",
    "full_name",
    "display_name",
    "name",
    "email",
    "username",
    "role",
    "profession",
  ];

  for (const key of allowedKeys) {
    if (source[key] !== undefined && source[key] !== null) {
      compact[key] = source[key];
    }
  }

  // Keep avatar_url only if it's a normal URL, never a base64 data URI
  if (
    typeof source.avatar_url === "string" &&
    source.avatar_url.length > 0 &&
    source.avatar_url.length < 512 &&
    !source.avatar_url.startsWith("data:")
  ) {
    compact.avatar_url = source.avatar_url;
  }

  return compact;
}

export function safeSetCurrentUser(userObj: Record<string, any>): void {
  if (typeof window === "undefined") return;
  try {
    const compact = buildCompactCurrentUser(userObj);
    localStorage.setItem("currentUser", JSON.stringify(compact));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export function safeUpdateCurrentUser(patch: Record<string, any>): void {
  if (typeof window === "undefined") return;
  try {
    const stored = localStorage.getItem("currentUser");
    if (!stored) return;
    const current = JSON.parse(stored);
    if (!current || typeof current !== "object") return;

    const sameUser =
      (!patch.id && !patch.username) ||
      (patch.id && current.id === patch.id) ||
      (patch.username && current.username === patch.username);

    if (!sameUser) return;

    const merged = buildCompactCurrentUser({ ...current, ...patch });
    localStorage.setItem("currentUser", JSON.stringify(merged));
  } catch {
    // Ignore storage quota / JSON / private-mode errors
  }
}
