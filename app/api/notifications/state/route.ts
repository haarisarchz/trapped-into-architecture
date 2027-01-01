import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ ok: false, error: "userId required" }, { status: 400 });
  }

  try {
    const { data } = await supabaseAdmin
      .from("contact_inquiries")
      .select("id, message, created_at")
      .eq("subject", "USER_NOTIF_STATE")
      .eq("email", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data?.message) {
      return NextResponse.json({ ok: true, state: null });
    }

    return NextResponse.json({ ok: true, state: JSON.parse(data.message) });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, name, state } = body || {};
    if (!userId || !state) {
      return NextResponse.json({ ok: false, error: "userId and state required" }, { status: 400 });
    }

    const payloadStr = JSON.stringify(state);
    const { data: existing } = await supabaseAdmin
      .from("contact_inquiries")
      .select("id")
      .eq("subject", "USER_NOTIF_STATE")
      .eq("email", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.id) {
      await supabaseAdmin
        .from("contact_inquiries")
        .update({ message: payloadStr, is_read: true })
        .eq("id", existing.id);
    } else {
      await supabaseAdmin.from("contact_inquiries").insert([
        {
          name: name || "User",
          email: userId,
          subject: "USER_NOTIF_STATE",
          message: payloadStr,
          is_read: true,
        },
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Failed" }, { status: 500 });
  }
}
