"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  ALL_ADMIN_ROLES,
  getRequiredRolesForAdminPath,
  isStaffAdminRole,
  normalizeRole,
} from "@/lib/adminRoles";

export interface VerifiedAdminProfile {
  id: string;
  role: string;
  username?: string | null;
  email?: string | null;
  full_name?: string | null;
  display_name?: string | null;
}

/**
 * Verifies the active Supabase Auth JWT on the server (`auth.getUser`) and reads
 * the authoritative `profiles.role` row by `user.id`. Never trusts `localStorage`.
 */
export async function verifyClientAdminSession(
  allowedRoles: readonly string[] = ALL_ADMIN_ROLES
): Promise<
  | { ok: true; profile: VerifiedAdminProfile }
  | { ok: false; reason: "unauthenticated" | "not_staff" | "insufficient_role" }
> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    let session = sessionData?.session ?? null;
    const expiresAtMs = (session?.expires_at || 0) * 1000;

    if (!session?.access_token || (expiresAtMs > 0 && expiresAtMs < Date.now() + 15_000)) {
      const refreshed = await supabase.auth.refreshSession().catch(() => null);
      if (refreshed?.data?.session) {
        session = refreshed.data.session;
      }
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    const authUser = userData?.user;
    if (userErr || !authUser?.id) {
      return { ok: false, reason: "unauthenticated" };
    }

    const { data: prof, error: profErr } = await supabase
      .from("profiles")
      .select("id, role, username, email, full_name, display_name")
      .eq("id", authUser.id)
      .maybeSingle();

    if (profErr || !prof?.id) {
      return { ok: false, reason: "not_staff" };
    }

    const roleStr = normalizeRole(prof.role);
    if (!isStaffAdminRole(roleStr)) {
      return { ok: false, reason: "not_staff" };
    }

    const allowedSet = new Set(allowedRoles.map((r) => normalizeRole(r)));
    if (!allowedSet.has(roleStr)) {
      return { ok: false, reason: "insufficient_role" };
    }

    return {
      ok: true,
      profile: {
        id: String(prof.id),
        role: roleStr,
        username: prof.username ?? null,
        email: prof.email ?? authUser.email ?? null,
        full_name: prof.full_name ?? null,
        display_name: prof.display_name ?? null,
      },
    };
  } catch {
    return { ok: false, reason: "unauthenticated" };
  }
}

export async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  try {
    let { data: sessionData } = await supabase.auth.getSession();
    let token = sessionData?.session?.access_token;
    const expiresAtMs = (sessionData?.session?.expires_at || 0) * 1000;
    if (!token || (expiresAtMs > 0 && expiresAtMs < Date.now() + 15_000)) {
      const refreshed = await supabase.auth.refreshSession().catch(() => null);
      if (refreshed?.data?.session?.access_token) {
        token = refreshed.data.session.access_token;
      }
    }
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

interface AdminRouteGuardProps {
  children: React.ReactNode;
  allowedRoles?: readonly string[];
  onVerified?: (profile: VerifiedAdminProfile) => void;
}

export default function AdminRouteGuard({
  children,
  allowedRoles,
  onVerified,
}: AdminRouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = useState<"checking" | "allowed" | "denied">("checking");

  const requiredRoles = allowedRoles || getRequiredRolesForAdminPath(pathname);
  const rolesKey = requiredRoles.join(",");

  useEffect(() => {
    let mounted = true;
    setStatus("checking");

    const runCheck = async () => {
      const res = await verifyClientAdminSession(requiredRoles);
      if (!mounted) return;

      if (!res.ok) {
        setStatus("denied");
        if (res.reason === "insufficient_role" && pathname !== "/admin") {
          router.replace("/admin");
        } else {
          router.replace("/");
        }
        return;
      }

      onVerified?.(res.profile);
      setStatus("allowed");
    };

    runCheck();

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && mounted) {
        setStatus("denied");
        router.replace("/");
      } else if ((event === "SIGNED_IN" || event === "USER_UPDATED") && mounted) {
        runCheck();
      }
    });

    return () => {
      mounted = false;
      authSub?.subscription?.unsubscribe();
    };
  }, [router, pathname, rolesKey]);

  if (status !== "allowed") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs font-bold text-slate-600">
        {status === "denied" ? "Redirecting..." : "Verifying admin access..."}
      </div>
    );
  }

  return <>{children}</>;
}
