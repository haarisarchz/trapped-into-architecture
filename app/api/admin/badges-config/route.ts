import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { DEFAULT_BADGES_AND_PERKS_CONFIG, mergeBadgesConfig } from "@/lib/badgesAndPerksConfig";

async function verifyAdminCaller(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { ok: false as const, status: 401, error: "Authentication required." };
  }
  const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
  if (authErr || !authData?.user) {
    return { ok: false as const, status: 401, error: "Invalid session." };
  }
  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("role, full_name, username")
    .eq("id", authData.user.id)
    .maybeSingle();
  const role = (prof?.role || "").toLowerCase().replace(/[\s_]+/g, "");
  if (!["ceo", "superadmin"].includes(role)) {
    return { ok: false as const, status: 403, error: "CEO or Super Admin access required." };
  }
  return {
    ok: true as const,
    adminName: prof?.full_name || prof?.username || authData.user.email || "Admin",
  };
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminCaller(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const { data, error } = await supabaseAdmin
    .from("site_settings")
    .select("value, updated_at, updated_by")
    .eq("key", "badges_and_perks")
    .maybeSingle();

  const needsMigration = Boolean(
    error?.message && /relation .* does not exist|Could not find the table/i.test(error.message)
  );

  return NextResponse.json({
    success: true,
    needsMigration,
    config: mergeBadgesConfig(!error ? (data?.value as any) : null),
    updatedAt: data?.updated_at || null,
    updatedBy: data?.updated_by || null,
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminCaller(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const nextConfig =
    body?.action === "reset"
      ? DEFAULT_BADGES_AND_PERKS_CONFIG
      : mergeBadgesConfig(body?.config);

  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: "badges_and_perks",
      value: nextConfig,
      updated_by: auth.adminName,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, config: nextConfig });
}
