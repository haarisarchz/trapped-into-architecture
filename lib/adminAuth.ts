import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { ALL_ADMIN_ROLES, normalizeRole } from "@/lib/adminRoles";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";

export type AdminAuthResult =
  | { ok: true; userId: string; role: string }
  | { ok: false; status: number; error: string };

async function findAdminProfile(
  clients: any[],
  userId?: string | null,
  email?: string | null
): Promise<{ id: string; role: string } | null> {
  for (const client of clients) {
    if (!client) continue;
    if (userId) {
      const { data } = await client
        .from("profiles")
        .select("id, role")
        .eq("id", userId)
        .maybeSingle();
      if (data?.role) {
        return {
          id: String(data.id),
          role: normalizeRole(data.role),
        };
      }
    }
    if (email) {
      const { data } = await client
        .from("profiles")
        .select("id, role")
        .ilike("email", email.trim())
        .maybeSingle();
      if (data?.role) {
        return {
          id: String(data.id),
          role: normalizeRole(data.role),
        };
      }
    }
  }
  return null;
}

/**
 * Verifies the caller's Supabase Bearer JWT (`auth.getUser`) and checks that
 * their `profiles.role` belongs to `allowedRoles` (defaults to all staff admin roles).
 */
export async function verifyAdminRequest(
  request: Request,
  allowedRoles: readonly string[] = ALL_ADMIN_ROLES
): Promise<AdminAuthResult> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized: Admin session required. Please sign in again." };
  }

  try {
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser();
    if (!userErr && userData?.user?.id) {
      const matched = await findAdminProfile(
        [supabaseAdmin, callerClient],
        userData.user.id,
        userData.user.email
      );
      const allowedSet = new Set(allowedRoles.map((r) => normalizeRole(r)));
      if (matched && allowedSet.has(matched.role)) {
        return { ok: true, userId: matched.id, role: matched.role };
      }
      return { ok: false, status: 403, error: "Forbidden: Admin privileges required." };
    }
  } catch {
    // Reject invalid/unverified token cleanly below
  }

  return { ok: false, status: 401, error: "Unauthorized: Invalid or expired session. Please sign in again." };
}
