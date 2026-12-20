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

/** Verifies the caller's Supabase Bearer JWT and checks for an admin/CEO profile role. */
export async function verifyAdminRequest(request: Request): Promise<AdminAuthResult> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized: Admin session token required." };
  }

  try {
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser();
    if (userErr || !userData?.user?.id) {
      return { ok: false, status: 401, error: "Unauthorized: Invalid or expired session." };
    }

    const { data: profile, error: profErr } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (profErr) {
      return { ok: false, status: 403, error: "Forbidden: Unable to verify admin privileges." };
    }

    const normalizedRole = String(profile?.role || "").toLowerCase().replace(/[\s_]+/g, "");
    if (!ALLOWED_ADMIN_ROLES.has(normalizedRole)) {
      return { ok: false, status: 403, error: "Forbidden: Admin privileges required." };
    }

    return { ok: true, userId: userData.user.id, role: normalizedRole };
  } catch {
    return { ok: false, status: 401, error: "Unauthorized: Session verification failed." };
  }
}
