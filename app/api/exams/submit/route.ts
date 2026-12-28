import { NextResponse } from "next/server";
import { getServerSupabase, isCorrectAnswer, resolveUserTier } from "@/lib/examServer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      slug = "nata",
      paperId = "topic_practice",
      mode = "mock_test",
      questionIds = [],
      answers = {},
      timeTakenSeconds = 0,
      totalMarks = 120,
    } = body;

    const supabase = getServerSupabase();
    const { data: exam } = await supabase.from("exam_resources").select("id").eq("slug", slug).single();
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    const { userId } = await resolveUserTier(req, exam.id);

    const [{ data: qs }, { data: nodes }] = await Promise.all([
      supabase.from("exam_questions").select("*").in("id", questionIds),
      supabase.from("exam_syllabus_nodes").select("id, title").eq("exam_id", exam.id),
    ]);

    const nodeTitles = Object.fromEntries((nodes || []).map((n) => [n.id, n.title]));
    const qById = Object.fromEntries((qs || []).map((q) => [q.id, q]));

    let correctCount = 0;
    let attemptedCount = 0;
    let rawMarks = 0;
    let rawMaxMarks = 0;
    let negativeDeduction = 0;
    const isGate = slug === "gate" || slug === "gate-ar";
    const topicStats: Record<string, { title: string; correct: number; total: number }> = {};
    const review: Record<string, unknown>[] = [];

    for (const qid of questionIds) {
      const q = qById[qid];
      if (!q) continue;
      const ans = answers[qid];
      const hasVal =
        Boolean(ans?.single) ||
        Boolean(ans?.multi && ans.multi.length > 0) ||
        Boolean(ans?.nat && String(ans.nat).trim());
      if (hasVal) attemptedCount++;

      const qMarks = Number(q.marks) || 1;
      rawMaxMarks += qMarks;

      const ok = isCorrectAnswer(q, ans);
      if (ok) {
        correctCount++;
        rawMarks += qMarks;
      } else if (hasVal && isGate && q.question_type === "mcq") {
        // GATE AR official negative marking: -1/3 for 1-mark MCQ, -2/3 for 2-mark MCQ; 0 for MSQ/NAT
        const pen = qMarks / 3;
        rawMarks -= pen;
        negativeDeduction += pen;
      }

      const tId = q.syllabus_node_id || "general";
      if (!topicStats[tId]) {
        topicStats[tId] = { title: nodeTitles[tId] || "General", correct: 0, total: 0 };
      }
      topicStats[tId].total++;
      if (ok) topicStats[tId].correct++;

      review.push({
        id: q.id,
        stem: q.stem,
        question_type: q.question_type,
        svg_spec: q.svg_spec,
        media_url: q.media_url,
        options_json: q.options_json,
        answer_json: q.answer_json,
        explanation_md: q.explanation_md,
        userAnswer: ans || null,
        isCorrect: ok,
      });
    }

    const scaledMarks =
      rawMaxMarks > 0
        ? Number(Math.max(0, (rawMarks / rawMaxMarks) * totalMarks).toFixed(1))
        : 0;

    await supabase.from("exam_attempts").insert({
      exam_id: exam.id,
      user_id: userId,
      mode,
      score: scaledMarks,
      max_score: totalMarks,
      total_questions: review.length,
      time_taken_seconds: timeTakenSeconds,
      details_json: { paperId, correctCount, attemptedCount, negativeDeduction: Number(negativeDeduction.toFixed(2)), topicStats },
    });

    return NextResponse.json({
      correctCount,
      attemptedCount,
      totalQuestions: review.length,
      scaledMarks,
      maxMarks: totalMarks,
      negativeDeduction: Number(negativeDeduction.toFixed(2)),
      topicBreakdown: Object.values(topicStats),
      review,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to grade submission";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
