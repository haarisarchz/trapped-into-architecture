export const ALL_ADMIN_ROLES = ["ceo", "superadmin", "admin", "jobadmin"] as const;
export const GENERAL_ADMIN_ROLES = ["ceo", "superadmin", "admin"] as const;
export const TOP_ADMIN_ROLES = ["ceo", "superadmin"] as const;
export const CEO_ONLY_ROLES = ["ceo"] as const;

export const ALL_ADMIN_ROLES_SET = new Set<string>(ALL_ADMIN_ROLES);

export function normalizeRole(role?: string | null): string {
  return String(role || "")
    .toLowerCase()
    .replace(/[\s_]+/g, "");
}

export function isStaffAdminRole(role?: string | null): boolean {
  return ALL_ADMIN_ROLES_SET.has(normalizeRole(role));
}

/** Returns the allowed normalized admin roles for any `/admin/*` pathname. */
export function getRequiredRolesForAdminPath(pathname?: string | null): readonly string[] {
  const path = (pathname || "/admin").split("?")[0];

  if (
    path.startsWith("/admin/catalog") ||
    path.startsWith("/admin/quizzes") ||
    path.startsWith("/admin/resources") ||
    path.startsWith("/admin/institutions")
  ) {
    return CEO_ONLY_ROLES;
  }

  if (
    path.startsWith("/admin/users") ||
    path.startsWith("/admin/subscriptions") ||
    path.startsWith("/admin/social-config")
  ) {
    return TOP_ADMIN_ROLES;
  }

  if (
    path.startsWith("/admin/mails") ||
    path.startsWith("/admin/whatsapp") ||
    path.startsWith("/admin/contact")
  ) {
    return GENERAL_ADMIN_ROLES;
  }

  return ALL_ADMIN_ROLES;
}
