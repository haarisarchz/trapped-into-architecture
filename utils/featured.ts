export interface FeaturedFields {
  is_featured?: boolean | null;
  featured_until?: string | null;
  featured_home_locked?: boolean | null;
  featured_ignore_filters?: boolean | null;
}

/**
 * Returns true if the record is currently featured and has not expired.
 */
export function isActiveFeatured(item: FeaturedFields | null | undefined, nowMs: number = Date.now()): boolean {
  if (!item?.is_featured) return false;
  if (!item.featured_until) return true;
  const expiry = new Date(item.featured_until).getTime();
  return Number.isFinite(expiry) && expiry > nowMs;
}

/**
 * Returns true if the record is actively featured and locked to the Home Page.
 */
export function isHomeLockedFeatured(item: FeaturedFields | null | undefined, nowMs: number = Date.now()): boolean {
  return isActiveFeatured(item, nowMs) && Boolean(item?.featured_home_locked);
}

/**
 * Returns true if the record is actively featured and should appear even when filters do not match.
 */
export function isFilterBypassFeatured(item: FeaturedFields | null | undefined, nowMs: number = Date.now()): boolean {
  return isActiveFeatured(item, nowMs) && Boolean(item?.featured_ignore_filters);
}

/**
 * Only Super Admin and CEO are permitted to feature/unfeature posts.
 */
export function canManageFeatured(role: string | null | undefined): boolean {
  const normalized = (role || "").toLowerCase().replace(/[\s_]+/g, "");
  return normalized === "superadmin" || normalized === "ceo";
}

/**
 * Prepend home-locked items ahead of recent items while preserving a maximum count (default 4).
 */
export function mergeHomeLockedItems<T extends { id?: string } & FeaturedFields>(
  lockedItems: T[],
  recentItems: T[],
  maxCount: number = 4
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of lockedItems) {
    if (!isHomeLockedFeatured(item)) continue;
    const key = item.id || "";
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    result.push(item);
    if (result.length >= maxCount) return result;
  }

  for (const item of recentItems) {
    const key = item.id || "";
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    result.push(item);
    if (result.length >= maxCount) return result;
  }

  return result;
}
