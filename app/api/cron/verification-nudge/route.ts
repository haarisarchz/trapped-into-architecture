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
          <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f1f5f9; padding:24px; color:#0f172a;">
            <div style="max-width:540px; margin:0 auto; background:#ffffff; border-radius:20px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 10px 30px rgba(15,23,42,0.06);">
              <div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%); padding:26px 28px; color:#ffffff;">
                <div style="font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#94a3b8; margin-bottom:6px;">Trapped Into Architecture</div>
                <h2 style="margin:0; font-size:20px; font-weight:800; line-height:1.3;">Hi ${firstName}, your profile is almost Silver! ✨</h2>
              </div>
              <div style="padding:24px 28px;">
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:16px; padding:18px; margin-bottom:20px;">
                  <div style="font-size:15px; font-weight:800; color:#0f172a;">${user.full_name || "Architect"}</div>
                  <div style="font-size:12px; color:#64748b; margin-bottom:12px;">Current Tier: <strong style="color:#b45309;">Bronze</strong> → Next: <strong>Silver</strong></div>
                  <div style="border-top:1px solid #e2e8f0; padding-top:12px; font-size:13px;">
                    <div style="margin-bottom:6px;"><strong>Email Verification:</strong> ${emailStatus}</div>
                    <div><strong>Phone / WhatsApp Verification:</strong> ${phoneStatus}</div>
                  </div>
                </div>
                <p style="font-size:13px; line-height:1.6; color:#475569; margin:0 0 18px 0;">
                  Verify your pending details to unlock <strong>Silver Member</strong> (Smart Apply, Auto-Mail &amp; Studio Claiming). As you complete more of your profile, you'll level up through <strong>Gold, Platinum &amp; Diamond</strong>—unlocking even more exclusive features!
                </p>
                <div style="text-align:center;">
                  <a href="${siteUrl}/profile" style="display:inline-block; background:#0f172a; color:#ffffff; text-decoration:none; font-weight:700; font-size:13px; padding:13px 26px; border-radius:12px;">
                    Complete Verification &amp; Unlock Silver →
                  </a>
                </div>
              </div>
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
