import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/examServer";

export async function POST(req: Request) {
  try {
    const { questionId, reason = "User reported issue" } = await req.json();
    if (!questionId) return NextResponse.json({ error: "Missing questionId" }, { status: 400 });

    const supabase = getServerSupabase();
    const { error } = await supabase
      .from("exam_questions")
      .update({ verification_status: "flagged", verification_notes: String(reason).slice(0, 200) })
      .eq("id", questionId);

    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Flag failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
