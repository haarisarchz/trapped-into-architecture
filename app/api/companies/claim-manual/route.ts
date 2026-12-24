import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { notifyCeo } from "@/lib/notifyCeo";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      companyId,
      companySlug,
      companyName,
      userId,
      fullName,
      workEmail,
      phoneNumber,
      designation,
      verificationNotes,
    } = body;

    if (!companySlug && !companyId) {
      return NextResponse.json({ error: "Company identifier is required." }, { status: 400 });
    }
    if (!fullName?.trim() || !phoneNumber?.trim()) {
      return NextResponse.json(
        { error: "Full name and WhatsApp / phone number are required for manual review." },
        { status: 400 }
      );
    }

    const { error: insertErr } = await supabaseAdmin.from("company_claim_requests").insert([
      {
        company_id: companyId || null,
        company_slug: companySlug,
        company_name: companyName,
        user_id: userId || null,
        requester_name: fullName.trim(),
        work_email: (workEmail || "").trim() || null,
        phone_number: phoneNumber.trim(),
        designation: designation || "Principal Architect",
        verification_notes: verificationNotes || "Manual / WhatsApp verification requested",
        status: "pending",
      },
    ]);

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    // Notify CEO
    try {
      await notifyCeo({
        type: "STUDIO_CLAIM_REQUEST",
        data: {
          studioName: companyName,
          studioSlug: companySlug,
          requesterName: fullName.trim(),
          workEmail: (workEmail || "").trim(),
          phoneNumber: phoneNumber.trim(),
          designation: designation || "Principal Architect",
          verificationNotes: verificationNotes || "Manual / WhatsApp verification requested",
        },
      });
    } catch {}

    // Check personal account readiness (45% + email + phone verified)
    let checks = {
      completionPercentage: 20,
      isEmailVerified: false,
      isPhoneVerified: false,
    };
    if (userId) {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("completion_percentage, badge_tier, is_email_verified, is_phone_verified")
        .eq("id", userId)
        .maybeSingle();

      if (prof) {
        const tier = String(prof.badge_tier || "").toLowerCase();
        const isHighTier = ["silver", "gold", "platinum", "diamond"].includes(tier);
        checks = {
          completionPercentage: isHighTier
            ? Math.max(prof.completion_percentage || 0, 45)
            : prof.completion_percentage || 20,
          isEmailVerified: Boolean(prof.is_email_verified),
          isPhoneVerified: Boolean(prof.is_phone_verified),
        };
      }
    }

    return NextResponse.json({
      success: true,
      pendingAccountVerification: !(
        checks.isEmailVerified &&
        checks.isPhoneVerified &&
        checks.completionPercentage >= 45
      ),
      checks,
    });
  } catch (err: any) {
    console.error("Manual claim error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to submit claim request." },
      { status: 500 }
    );
  }
}
