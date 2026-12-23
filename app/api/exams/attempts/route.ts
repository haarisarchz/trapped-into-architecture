import { NextResponse } from "next/server";
import { getServerSupabase, resolveUserTier } from "@/lib/examServer";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug") || "nata";
    const supabase = getServerSupabase();

    const { data: exam } = await supabase.from("exam_resources").select("id").eq("slug", slug).single();
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    const { userId } = await resolveUserTier(req, exam.id);
    if (!userId) {
      return NextResponse.json({ attempts: [] });
    }

    const { data: attempts, error } = await supabase
      .from("exam_attempts")
      .select("id, mode, score, max_score, total_questions, time_taken_seconds, details_json, created_at")
      .eq("exam_id", exam.id)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(15);

    if (error) throw error;
    return NextResponse.json({ attempts: attempts || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load attempts";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
