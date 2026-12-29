import { NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  try {
    const now = Date.now();
    const twentyFourHoursAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

    // Find users registered between 24h and 7d ago who haven't verified both email & phone
    const { data: candidates, error } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, email_verified, phone_verified, created_at")
      .lte("created_at", twentyFourHoursAgo)
      .gte("created_at", sevenDaysAgo)
      .or("email_verified.eq.false,phone_verified.eq.false");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!candidates || candidates.length === 0) {
      return NextResponse.json({ success: true, sent: 0, message: "No unverified users due for nudge." });
    }

    // Check who already received a verification nudge
    const emails = candidates.map((c: any) => (c.email || "").toLowerCase()).filter(Boolean);
    const { data: alreadyNudged } = await supabaseAdmin
      .from("contact_inquiries")
      .select("email")
      .eq("subject", "VERIFICATION_NUDGE_SENT")
      .in("email", emails);

    const nudgedSet = new Set((alreadyNudged || []).map((r: any) => (r.email || "").toLowerCase()));

    const resendKey = process.env.RESEND_API_KEY;
    const resend = resendKey ? new Resend(resendKey) : null;
    const fromEmail = process.env.RESEND_FROM_EMAIL || "Trapped Into Architecture <onboarding@resend.dev>";
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";

    let sentCount = 0;

    for (const user of candidates) {
      const email = (user.email || "").trim().toLowerCase();
      if (!email || nudgedSet.has(email)) continue;

      const emailStatus = user.email_verified ? "✅ Verified" : "❌ Pending";
      const phoneStatus = user.phone_verified ? "✅ Verified" : "❌ Pending";
      const firstName = (user.full_name || "Architect").split(" ")[0];

      if (resend) {
        const html = `
          <!DOCTYPE html>
          <html>
          <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
            <div style="max-width:560px; margin:0 auto; background:#ffffff; border-radius:18px; padding:28px; border:1px solid #e2e8f0;">
              <h2 style="margin:0 0 12px 0; font-size:18px; color:#0f172a;">Hi ${firstName}, unlock your Silver Member badge!</h2>
              <p style="font-size:14px; line-height:1.6; color:#334155; margin:0 0 16px 0;">
                You're just a quick step away from unlocking <strong>Silver Member</strong> benefits (Smart Apply, Auto-Mail &amp; Studio Claiming) on Trapped Into Architecture:
              </p>
              <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 16px; font-size:13px; margin-bottom:20px;">
                <div><strong>Email Verification:</strong> ${emailStatus}</div>
                <div style="margin-top:6px;"><strong>Phone / WhatsApp Verification:</strong> ${phoneStatus}</div>
              </div>
              <a href="${siteUrl}/profile" style="display:inline-block; background:#000000; color:#ffffff; text-decoration:none; font-weight:700; font-size:13px; padding:12px 22px; border-radius:10px;">
                Complete Verification →
              </a>
            </div>
          </body>
          </html>
        `;

        await resend.emails.send({
          from: fromEmail,
          to: email,
          subject: "[Ti2A] Complete your verification to unlock Silver Member benefits",
          html,
        });
      }

      await supabaseAdmin.from("contact_inquiries").insert([
        {
          name: user.full_name || "Architect",
          email,
          subject: "VERIFICATION_NUDGE_SENT",
          message: `24h verification nudge sent (Email: ${emailStatus}, Phone: ${phoneStatus})`,
          is_read: true,
        },
      ]);

      sentCount++;
    }

    return NextResponse.json({ success: true, sent: sentCount });
  } catch (err: any) {
    console.error("Verification nudge cron error:", err);
    return NextResponse.json({ error: err.message || "Cron failed" }, { status: 500 });
  }
}
