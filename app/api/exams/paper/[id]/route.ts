import { NextResponse } from "next/server";
import { buildFallbackPapers, canAccessPaper, checkSoftGuestMockGuard, getServerSupabase, resolveUserTier } from "@/lib/examServer";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id: paperId } = await context.params;
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug") || "nata";
    const mode = searchParams.get("mode") === "study" ? "study" : "exam";

    const supabase = getServerSupabase();
    const { data: exam } = await supabase
      .from("exam_resources")
      .select("id, slug, short_name, exam_pattern_json")
      .eq("slug", slug)
      .single();
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    const { tier: userTier } = await resolveUserTier(req, exam.id);

    if (userTier === "guest") {
      const guard = checkSoftGuestMockGuard(req);
      if (!guard.allowed) {
        return NextResponse.json(
          {
            locked: true,
            requiredTier: "bronze",
            userTier,
            error: "Guest preview limit reached for this network today. Sign in free to continue!",
          },
          { status: 429 }
        );
      }
    }

    // Try DB exam_papers first
    let paperMeta: Record<string, unknown> | null = null;
    let rawQuestions: Record<string, unknown>[] = [];

    const { data: dbPaper, error: dbErr } = await supabase
      .from("exam_papers")
      .select("*")
      .eq("exam_id", exam.id)
      .or(`id.eq.${paperId},slug.eq.${paperId}`)
      .maybeSingle();

    if (!dbErr && dbPaper) {
      paperMeta = dbPaper;
      if (!canAccessPaper(userTier, dbPaper.access_tier)) {
        return NextResponse.json({ locked: true, requiredTier: dbPaper.access_tier, userTier }, { status: 403 });
      }
      const { data: links } = await supabase
        .from("exam_paper_questions")
        .select("order_index, exam_questions(*)")
        .eq("paper_id", dbPaper.id)
        .order("order_index", { ascending: true });
      rawQuestions = (links || []).map((l) => l.exam_questions as unknown as Record<string, unknown>).filter(Boolean);
    } else {
      const fallback = await buildFallbackPapers(exam);
      const found = fallback.find((p) => p.id === paperId || p.slug === paperId);
      if (!found) return NextResponse.json({ error: "Paper not found" }, { status: 404 });
      if (!canAccessPaper(userTier, found.access_tier)) {
        return NextResponse.json({ locked: true, requiredTier: found.access_tier, userTier }, { status: 403 });
      }
      const { questions, ...meta } = found;
      paperMeta = meta;
      rawQuestions = questions;
    }

    // Study mode exposes answers only to registered/paid users; exam mode ALWAYS strips answers
    const includeAnswers = mode === "study" && userTier !== "guest";
    const sanitized = rawQuestions.map((q) => {
      if (includeAnswers) return q;
      const { answer_json: _a, explanation_md: _e, ...rest } = q;
      return rest;
    });

    return NextResponse.json({ paper: paperMeta, userTier, mode, questions: sanitized });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load paper";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
