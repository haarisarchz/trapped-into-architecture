import { isInternalAdminRole } from "./analyticsRoles";

export { isInternalAdminRole, isPreservedEngagementAction } from "./analyticsRoles";

/**
 * Determines whether an incoming telemetry actor belongs to a logged-in
 * internal admin/CEO account. Logged-out guest visitors always return false.
 */
export async function isAdminActor(
  sb: any,
  userId?: string | null,
  roleHint?: string | null
): Promise<boolean> {
  if (isInternalAdminRole(roleHint)) return true;
  if (!userId || !sb) return false;
  try {
    const { data } = await sb
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    return isInternalAdminRole(data?.role);
  } catch {
    return false;
  }
}

/**
 * Returns the Set of profile IDs that hold internal admin/CEO roles so
 * historical passive-browsing / testing rows can be filtered in reports.
 */
export async function fetchInternalAdminUserIds(sb: any): Promise<Set<string>> {
  const ids = new Set<string>();
  if (!sb) return ids;
  try {
    const { data } = await sb
      .from("profiles")
      .select("id, role")
      .not("role", "is", null);
    (data || []).forEach((row: any) => {
      if (row?.id && isInternalAdminRole(row.role)) {
        ids.add(String(row.id));
      }
    });
  } catch {
    // Non-fatal fallback: return whatever IDs were gathered
  }
  return ids;
}
