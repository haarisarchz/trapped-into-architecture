import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const { companyId, companyName, requesterUserId, memberUsername, position } =
      await req.json();

    if (!companyId || !requesterUserId || !memberUsername?.trim()) {
      return NextResponse.json(
        { error: "Company ID, requester ID, and member @username are required." },
        { status: 400 }
      );
    }

    // 1. Verify requester is company owner or platform admin
    const [{ data: company }, { data: reqProf }] = await Promise.all([
      supabaseAdmin
        .from("companies")
        .select("id, firm_name, claimed_by")
        .eq("id", companyId)
        .maybeSingle(),
      supabaseAdmin
        .from("profiles")
        .select("id, role")
        .eq("id", requesterUserId)
        .maybeSingle(),
    ]);

    if (!company) {
      return NextResponse.json({ error: "Studio not found." }, { status: 404 });
    }

    const reqRole = String(reqProf?.role || "").toLowerCase().replace(/[\s_]+/g, "");
    const isAdmin = ["ceo", "admin", "superadmin", "jobadmin"].includes(reqRole);
    const isOwner = company.claimed_by === requesterUserId;

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: "Only the verified studio owner or admin can link team members." },
        { status: 403 }
      );
    }

    // 2. Find target profile by username
    const cleanHandle = memberUsername.trim().replace(/^@+/, "").toLowerCase();
    const { data: targetProf } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, username, avatar_url, role, headline, badge_tier")
      .ilike("username", cleanHandle)
      .maybeSingle();

    if (!targetProf) {
      return NextResponse.json(
        { error: `No registered user found with username @${cleanHandle}.` },
        { status: 404 }
      );
    }

    // 3. Check if already linked
    const { data: existing } = await supabaseAdmin
      .from("profile_experiences")
      .select("id")
      .eq("user_id", targetProf.id)
      .eq("company_id", companyId)
      .maybeSingle();

    if (existing) {
      const { data: updated, error: updErr } = await supabaseAdmin
        .from("profile_experiences")
        .update({
          position: position?.trim() || "Architect",
          is_current: true,
        })
        .eq("id", existing.id)
        .select("id, position, is_current, start_date, end_date, user_id")
        .single();
      if (updErr) throw updErr;
      return NextResponse.json({
        success: true,
        member: { ...updated, profiles: targetProf },
      });
    }

    const { data: inserted, error: insErr } = await supabaseAdmin
      .from("profile_experiences")
      .insert([
        {
          user_id: targetProf.id,
          company_id: companyId,
          firm_name: companyName || company.firm_name,
          position: position?.trim() || "Architect",
          is_current: true,
          country: "India",
        },
      ])
      .select("id, position, is_current, start_date, end_date, user_id")
      .single();

    if (insErr) throw insErr;

    return NextResponse.json({
      success: true,
      member: { ...inserted, profiles: targetProf },
    });
  } catch (err: any) {
    console.error("Team link error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to link team member." },
      { status: 500 }
    );
  }
}
