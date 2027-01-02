import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/adminAuth";
import {
  DEFAULT_QUIZ_ARENA_CONFIG,
  QUIZ_ARENA_CONFIG_ID,
  QuizArenaConfig,
  sanitizeQuizArenaConfig,
} from "@/lib/quizConfig";
import { DAILY_QUIZ_SLUG, getTodayIstDateStr, getCurrentWeekStartIstStr, getIstDayRangeUtcIso, getIstWeekRangeUtcIso } from "@/lib/dailyQuiz";

async function loadQuizArenaConfig(): Promise<QuizArenaConfig> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("about_us")
      .eq("id", QUIZ_ARENA_CONFIG_ID)
      .maybeSingle();

    if (data?.about_us) {
      return sanitizeQuizArenaConfig(JSON.parse(data.about_us));
    }
  } catch {}
  return { ...DEFAULT_QUIZ_ARENA_CONFIG };
}

export async function GET(req: Request) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const config = await loadQuizArenaConfig();
  return NextResponse.json({ success: true, config });
}

export async function POST(req: Request) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const current = await loadQuizArenaConfig();
    const updated = sanitizeQuizArenaConfig({ ...current, ...(body?.config || body) });

    const { error } = await supabaseAdmin.from("site_settings").upsert(
      {
        id: QUIZ_ARENA_CONFIG_ID,
        about_us: JSON.stringify(updated),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, config: updated });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Invalid payload" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope"); // "challenge_current" | "challenge_all"

    const { data: dailyQuizRow } = await supabaseAdmin
      .from("quizzes")
      .select("id")
      .eq("slug", DAILY_QUIZ_SLUG)
      .maybeSingle();

    if (!dailyQuizRow?.id) {
      return NextResponse.json({ success: true, deleted: 0 });
    }

    if (scope === "challenge_current") {
      const cfg = await loadQuizArenaConfig();
      const range =
        cfg.challengeCadence === "daily"
          ? getIstDayRangeUtcIso(getTodayIstDateStr())
          : getIstWeekRangeUtcIso(getCurrentWeekStartIstStr());

      const { error, count } = await supabaseAdmin
        .from("quiz_scores")
        .delete({ count: "exact" })
        .eq("quiz_id", dailyQuizRow.id)
        .gte("created_at", range.startIso)
        .lte("created_at", range.endIso);

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, deleted: count || 0 });
    }

    if (scope === "challenge_all") {
      const { error, count } = await supabaseAdmin
        .from("quiz_scores")
        .delete({ count: "exact" })
        .eq("quiz_id", dailyQuizRow.id);

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, deleted: count || 0 });
    }

    return NextResponse.json({ success: false, error: "Invalid scope" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to reset scores" },
      { status: 500 }
    );
  }
}
