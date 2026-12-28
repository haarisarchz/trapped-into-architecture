import { NextResponse } from "next/server";
import { getServerSupabase, resolveUserTier } from "@/lib/examServer";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug") || "nata";
    const topicId = searchParams.get("topicId") || "all";
    const supabase = getServerSupabase();

    const { data: exam } = await supabase.from("exam_resources").select("id, slug").eq("slug", slug).single();
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    const { tier: userTier } = await resolveUserTier(req, exam.id);

    let query = supabase
      .from("exam_questions")
      .select("*")
      .eq("exam_id", exam.id)
      .eq("verification_status", "verified")
      .neq("question_type", "drawing_prompt")
      .order("created_at", { ascending: true });

    if (topicId !== "all") {
      query = query.eq("syllabus_node_id", topicId);
    }

    const { data: allQs, error } = await query;
    if (error) throw error;

    const list = allQs || [];
    const freeList = list.filter((q) => q.access_tier === "free");
    const paidList = list.filter((q) => q.access_tier === "paid");

    if (userTier === "paid") {
      return NextResponse.json({
        userTier,
        totalAvailable: list.length,
        lockedCount: 0,
        questions: list,
      });
    }

    if (userTier === "registered_free") {
      // Cap registered free topic practice to 10 curated questions per topic (20 across all topics)
      const freeLimit = topicId === "all" ? 20 : 10;
      const freeSlice = freeList.slice(0, freeLimit);
      return NextResponse.json({
        userTier,
        totalAvailable: list.length,
        lockedCount: Math.max(0, list.length - freeSlice.length),
        questions: freeSlice,
      });
    }

    // Guest: max 3 free questions per topic (or up to 12 across all topics)
    const guestLimit = topicId === "all" ? 12 : 3;
    const guestSlice = freeList.slice(0, guestLimit);
    return NextResponse.json({
      userTier,
      totalAvailable: list.length,
      lockedCount: list.length - guestSlice.length,
      questions: guestSlice,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load practice questions";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
