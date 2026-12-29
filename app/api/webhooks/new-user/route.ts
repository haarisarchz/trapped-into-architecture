import { NextResponse } from "next/server";
import { notifyCeo } from "@/lib/notifyCeo";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    const record = payload?.record || payload;

    if (!record || !record.id || !record.email) {
      return NextResponse.json({ error: "Invalid profile webhook payload" }, { status: 400 });
    }

    const email = String(record.email).trim().toLowerCase();

    // Deduplicate: skip if NEW_USER_REGISTERED was already logged for this email
    const { data: existing } = await supabaseAdmin
      .from("contact_inquiries")
      .select("id")
      .eq("subject", "NEW_USER_REGISTERED")
      .eq("email", email)
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json({ success: true, skipped: "already_notified" });
    }

    const result = await notifyCeo({
      type: "USER_REGISTRATION",
      data: {
        userId: record.id,
        fullName: record.full_name || record.display_name || record.username || "New User",
        username: record.username || "",
        email,
        phone: record.phone || null,
        profession: record.profession || "Architect",
      },
    });

    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    console.error("Webhook /api/webhooks/new-user error:", err);
    return NextResponse.json({ error: err.message || "Webhook failed" }, { status: 500 });
  }
}
