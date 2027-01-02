import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  DEFAULT_QUIZ_ARENA_CONFIG,
  QUIZ_ARENA_CONFIG_ID,
  sanitizeQuizArenaConfig,
} from "@/lib/quizConfig";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("about_us")
      .eq("id", QUIZ_ARENA_CONFIG_ID)
      .maybeSingle();

    if (data?.about_us) {
      const parsed = JSON.parse(data.about_us);
      return NextResponse.json(
        { success: true, config: sanitizeQuizArenaConfig(parsed) },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
  } catch {
    // Fall back cleanly to defaults
  }

  return NextResponse.json(
    { success: true, config: { ...DEFAULT_QUIZ_ARENA_CONFIG } },
    { headers: { "Cache-Control": "no-store" } }
  );
}
