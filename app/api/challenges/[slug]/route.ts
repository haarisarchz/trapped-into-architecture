import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const { data: challenge, error } = await supabaseAdmin
      .from("micro_challenges")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error || !challenge) {
      return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
    }

    const { data: attempts } = await supabaseAdmin
      .from("micro_challenge_attempts")
      .select("completed, is_correct, moves_used, time_taken_seconds")
      .eq("challenge_id", challenge.id);

    const list = attempts || [];
    const completedList = list.filter((a: any) => a.completed);
    const bestMoves = completedList.reduce(
      (min: number | null, a: any) =>
        a.moves_used > 0 && (min === null || a.moves_used < min) ? a.moves_used : min,
      null
    );

    return NextResponse.json({
      success: true,
      challenge,
      stats: {
        totalPlays: list.length,
        completions: completedList.length,
        bestMoves,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load challenge" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json().catch(() => ({}));

    const { data: challenge } = await supabaseAdmin
      .from("micro_challenges")
      .select("id")
      .eq("slug", slug)
      .single();

    if (!challenge) {
      return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
    }

    const { error } = await supabaseAdmin.from("micro_challenge_attempts").insert({
      challenge_id: challenge.id,
      user_id: body?.userId || null,
      guest_session_id: body?.guestSessionId || null,
      source_channel: body?.sourceChannel || "direct",
      completed: Boolean(body?.completed),
      is_correct: typeof body?.isCorrect === "boolean" ? body.isCorrect : null,
      moves_used: Number(body?.movesUsed || 0),
      time_taken_seconds: Number(body?.timeTakenSeconds || 0),
      score: Number(body?.score || 0),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to record attempt" },
      { status: 500 }
    );
  }
}
