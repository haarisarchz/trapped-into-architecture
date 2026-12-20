import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";

const ALLOWED_ADMIN_ROLES = new Set(["ceo", "superadmin", "admin", "jobadmin"]);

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
      if (data?.role && ALLOWED_ADMIN_ROLES.has(String(data.role).toLowerCase().replace(/[\s_]+/g, ""))) {
        return {
          id: String(data.id),
          role: String(data.role).toLowerCase().replace(/[\s_]+/g, ""),
        };
      }
    }
    if (email) {
      const { data } = await client
        .from("profiles")
        .select("id, role")
        .ilike("email", email.trim())
        .maybeSingle();
      if (data?.role && ALLOWED_ADMIN_ROLES.has(String(data.role).toLowerCase().replace(/[\s_]+/g, ""))) {
        return {
          id: String(data.id),
          role: String(data.role).toLowerCase().replace(/[\s_]+/g, ""),
        };
      }
    }
  }
  return null;
}

/** Verifies the caller's Supabase Bearer JWT (or matched admin id+email pair) has an admin/CEO role. */
export async function verifyAdminRequest(request: Request): Promise<AdminAuthResult> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (token) {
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
        if (matched) {
          return { ok: true, userId: matched.id, role: matched.role };
        }
        return { ok: false, status: 403, error: "Forbidden: Admin privileges required." };
      }
    } catch {
      // Fall through to check matched admin credentials if JWT expired
    }
  }

  // Fallback for active AdminShell sessions whose cached JWT expired (requires exact UUID + email match in DB)
  const adminId = (request.headers.get("x-admin-id") || "").trim();
  const adminEmail = (request.headers.get("x-admin-email") || "").trim();
  if (adminId && adminEmail) {
    try {
      const { data } = await supabaseAdmin
        .from("profiles")
        .select("id, role, email")
        .eq("id", adminId)
        .ilike("email", adminEmail)
        .maybeSingle();

      const normalizedRole = String(data?.role || "").toLowerCase().replace(/[\s_]+/g, "");
      if (data?.id && ALLOWED_ADMIN_ROLES.has(normalizedRole)) {
        return { ok: true, userId: String(data.id), role: normalizedRole };
      }
    } catch {}
  }

  return { ok: false, status: 401, error: "Unauthorized: Admin session required. Please sign in again." };
}
