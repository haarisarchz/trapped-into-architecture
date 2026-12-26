/**
 * Shared role & engagement classification helpers used across client trackers,
 * ingestion routes, and analytics report aggregation.
 */

export function isInternalAdminRole(role?: string | null): boolean {
  if (!role) return false;
  const norm = String(role).toLowerCase().replace(/[\s_-]+/g, "");
  return (
    ["admin", "superadmin", "ceo", "jobadmin"].includes(norm) ||
    norm.includes("admin") ||
    norm === "ceo"
  );
}

/**
 * Bookmarks, saves, likes, and studio favorites are real user/platform
 * milestones and stay counted even when triggered from an admin session.
 * Shares, however, remain excluded for admins.
 */
export function isPreservedEngagementAction(
  eventCategory?: string | null,
  eventAction?: string | null,
  eventLabel?: string | null
): boolean {
  const cat = String(eventCategory || "").toLowerCase();
  const act = String(eventAction || "").toLowerCase();
  const lbl = String(eventLabel || "").toLowerCase();
  if (act === "share" || lbl.includes("share")) return false;
  return (
    ["favorite", "like", "save", "bookmark"].includes(act) ||
    lbl.includes("favorited") ||
    lbl.includes("liked") ||
    lbl.includes("bookmark") ||
    lbl === "save_click" ||
    cat === "like"
  );
}
