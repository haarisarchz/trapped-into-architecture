import { NextResponse } from "next/server";
import { buildFallbackPapers, canAccessPaper, getServerSupabase, resolveUserTier } from "@/lib/examServer";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug") || "nata";
    const supabase = getServerSupabase();

    const { data: exam } = await supabase
      .from("exam_resources")
      .select("id, slug, short_name, exam_pattern_json")
      .eq("slug", slug)
      .single();
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    const { tier: userTier } = await resolveUserTier(req, exam.id);

    const { data: dbPapers, error } = await supabase
      .from("exam_papers")
      .select("id, slug, title, paper_type, access_tier, duration_mins, total_marks, question_count, price_inr, syllabus_node_id")
      .eq("exam_id", exam.id)
      .eq("is_published", true)
      .order("sort_order", { ascending: true });

    if (!error && dbPapers && dbPapers.length > 0) {
      return NextResponse.json({
        userTier,
        papers: dbPapers.map((p) => ({ ...p, unlocked: canAccessPaper(userTier, p.access_tier) })),
      });
    }

    const fallback = await buildFallbackPapers(exam, true);
    return NextResponse.json({
      userTier,
      papers: fallback.map(({ questions: _q, ...meta }) => ({
        ...meta,
        unlocked: canAccessPaper(userTier, meta.access_tier),
      })),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load papers";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
