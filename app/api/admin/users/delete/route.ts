import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://bcifyymjfktabtsmocnc.supabase.co";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";

function normalizeRole(role?: string | null) {
  return (role || "").toLowerCase().replace(/[\s_]+/g, "");
}

async function unlinkUserReferences(client: any, userId: string) {
  const ops = [
    () => client.from("jobs").update({ author_id: null }).eq("author_id", userId),
    () => client.from("companies").update({ created_by: null }).eq("created_by", userId),
    () => client.from("companies").update({ updated_by: null }).eq("updated_by", userId),
    () =>
      client
        .from("companies")
        .update({ claimed_by: null, is_claimed: false })
        .eq("claimed_by", userId),
    () =>
      client
        .from("company_claim_requests")
        .update({ reviewed_by: null })
        .eq("reviewed_by", userId),
    () => client.from("company_claim_requests").delete().eq("user_id", userId),
    () => client.from("saved_jobs").delete().eq("user_id", userId),
    () => client.from("favorite_companies").delete().eq("user_id", userId),
    () =>
      client
        .from("profile_likes")
        .delete()
        .or(`user_id.eq.${userId},profile_id.eq.${userId}`),
    () => client.from("candidate_education").delete().eq("user_id", userId),
    () => client.from("candidate_experience").delete().eq("user_id", userId),
    () => client.from("quiz_scores").update({ user_id: null }).eq("user_id", userId),
  ];

  for (const op of ops) {
    try {
      await op();
    } catch {
      // Ignore individual table errors if a table/column does not exist
    }
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, adminId } = body || {};

    if (!userId || typeof userId !== "string") {
      return NextResponse.json(
        { error: "Target userId is required." },
        { status: 400 }
      );
    }

    const authHeader = req.headers.get("authorization") || "";
    const accessToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

    // Build user-scoped client if caller sent a Supabase access token
    const callerClient = accessToken
      ? createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

    let verifiedAdminId = adminId || null;
    if (callerClient) {
      const { data: authUserData } = await callerClient.auth.getUser();
      if (authUserData?.user?.id) {
        verifiedAdminId = authUserData.user.id;
      }
    }

    if (!verifiedAdminId) {
      return NextResponse.json(
        { error: "Unauthorized: Admin session required." },
        { status: 401 }
      );
    }

    if (verifiedAdminId === userId) {
      return NextResponse.json(
        { error: "You cannot delete your own account." },
        { status: 400 }
      );
    }

    // Verify caller role
    const { data: callerProfile } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", verifiedAdminId)
      .maybeSingle();

    const callerRole = normalizeRole(callerProfile?.role);
    if (!["ceo", "superadmin", "admin"].includes(callerRole)) {
      return NextResponse.json(
        { error: "Forbidden: Only CEO or Super Admin can delete user accounts." },
        { status: 403 }
      );
    }

    // Check if target user exists
    const { data: targetProfile } = await supabaseAdmin
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .maybeSingle();

    if (!targetProfile) {
      return NextResponse.json({
        success: true,
        alreadyDeleted: true,
        message: "User profile was already removed.",
      });
    }

    if (normalizeRole(targetProfile.role) === "ceo") {
      return NextResponse.json(
        { error: "Cannot delete a CEO account." },
        { status: 403 }
      );
    }

    // 1. Unlink foreign references
    await unlinkUserReferences(callerClient || supabaseAdmin, userId);

    // 2. Attempt deletion via supabaseAdmin (works immediately if SUPABASE_SERVICE_ROLE_KEY is set)
    let deleted = false;
    const { data: adminDeleted, error: adminDelErr } = await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", userId)
      .select("id");

    if (!adminDelErr && adminDeleted && adminDeleted.length > 0) {
      deleted = true;
    }

    // 3. Fallback: Attempt via authenticated caller's client (works with RLS DELETE policy or RPC)
    if (!deleted && callerClient) {
      const { data: rpcRes, error: rpcErr } = await callerClient.rpc(
        "admin_delete_user_profile",
        { target_user_id: userId }
      );

      if (!rpcErr && rpcRes === true) {
        deleted = true;
      } else {
        const { data: clientDeleted, error: clientDelErr } = await callerClient
          .from("profiles")
          .delete()
          .eq("id", userId)
          .select("id");

        if (!clientDelErr && clientDeleted && clientDeleted.length > 0) {
          deleted = true;
        }
      }
    }

    // 4. Also remove from auth.users if service role key is available
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        await supabaseAdmin.auth.admin.deleteUser(userId);
      } catch (authDelErr) {
        console.warn("auth.admin.deleteUser warning:", authDelErr);
      }
    }

    if (!deleted) {
      return NextResponse.json(
        {
          error:
            "Database Row-Level Security (RLS) blocked deleting this user profile. Please apply the SQL migration (20261203_allow_admin_delete_profiles.sql) in Supabase or configure SUPABASE_SERVICE_ROLE_KEY.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      deletedId: userId,
      message: "User account permanently deleted.",
    });
  } catch (err: any) {
    console.error("Admin delete user error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to delete user." },
      { status: 500 }
    );
  }
}
