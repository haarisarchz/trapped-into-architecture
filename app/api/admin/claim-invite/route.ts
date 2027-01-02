import { NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { appendUtm } from "@/utils/utm";
import { verifyAdminRequest } from "@/lib/adminAuth";
import { GENERAL_ADMIN_ROLES } from "@/lib/adminRoles";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminRequest(req, GENERAL_ADMIN_ROLES);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { companyId, studioName, email, subject, body, claimUrl: rawClaimUrl } = await req.json();
    const claimUrl = rawClaimUrl ? appendUtm(rawClaimUrl, "email", "outreach", "claim_invite") : rawClaimUrl;

    const cleanEmail = (email || "").trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return NextResponse.json({ error: "Valid recipient email is required." }, { status: 400 });
    }
    if (!subject || !body) {
      return NextResponse.json({ error: "Subject and message body are required." }, { status: 400 });
    }

    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      "Trapped Into Architecture <notifications@trappedintoarchitecture.com>";

    if (resend) {
      const htmlBody = `
        <!DOCTYPE html>
        <html>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #0f172a;">
          <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0;">
            <div style="margin-bottom: 20px;">
              <strong style="font-size: 18px; color: #000000;">Trapped Into Architecture</strong>
            </div>
            <div style="font-size: 14px; line-height: 1.7; color: #334155; white-space: pre-line;">${body
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")}</div>
            ${
              claimUrl
                ? `<div style="margin-top: 24px;">
                    <a href="${claimUrl}" style="display: inline-block; background: #000000; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 22px; border-radius: 12px;">
                      Claim ${studioName || "Your Studio"} →
                    </a>
                  </div>`
                : ""
            }
          </div>
        </body>
        </html>
      `;

      const { error: sendErr } = await resend.emails.send({
        from: fromEmail,
        to: cleanEmail,
        subject,
        html: htmlBody,
      });

      if (sendErr) {
        return NextResponse.json({ error: sendErr.message || "Resend failed." }, { status: 500 });
      }
    }

    // Log in contact_inquiries for Sent Mails -> Claim Studio tracking
    await supabaseAdmin.from("contact_inquiries").insert([
      {
        name: studioName || "Studio",
        email: cleanEmail,
        subject: "CLAIM_STUDIO_INVITE_SENT",
        message: `Claim Studio Invitation sent to ${studioName || cleanEmail}\nClaim link: ${claimUrl || ""}\n\n${body}`,
        status: "replied",
      },
    ]);

    return NextResponse.json({ success: true, companyId });
  } catch (err: any) {
    console.error("Claim invite error:", err);
    return NextResponse.json({ error: err.message || "Failed to send claim invitation." }, { status: 500 });
  }
}
