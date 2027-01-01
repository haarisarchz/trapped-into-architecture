import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sub = body?.subscription;
    const userId = body?.userId || null;
    const prefs = body?.preferences || {};

    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return NextResponse.json(
        { error: "Invalid push subscription payload" },
        { status: 400 }
      );
    }

    const ua = req.headers.get("user-agent") || null;

    // Prune older stale endpoints for the same user & browser to prevent duplicate fan-out
    if (userId && ua) {
      try {
        await supabaseAdmin
          .from("push_subscriptions")
          .delete()
          .eq("user_id", userId)
          .eq("user_agent", ua)
          .neq("endpoint", sub.endpoint);
      } catch {}
    }

    const row = {
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_id: userId,
      allow_quizzes: prefs.allow_quizzes ?? true,
      quiz_rate: prefs.quiz_rate ?? "daily",
      allow_jobs: prefs.allow_jobs ?? false,
      job_rate: prefs.job_rate ?? "off",
      preferred_quiz_hour_ist: prefs.preferred_quiz_hour_ist ?? 17,
      preferred_job_hour_ist: prefs.preferred_job_hour_ist ?? 19,
      user_agent: ua,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .upsert(row, { onConflict: "endpoint" });

    if (error) {
      const msg = error.message || "";
      if (error.code === "42P01" || msg.includes("push_subscriptions")) {
        return NextResponse.json({
          ok: true,
          localFallback: true,
          note: "push_subscriptions table not migrated yet; saved locally in browser.",
        });
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to save push subscription" },
      { status: 500 }
    );
  }
}
