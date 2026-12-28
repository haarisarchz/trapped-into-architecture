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
      if (topicId === "all") {
        // Return up to ~15 free questions per section (proportional to section size, ~100 total for NATA)
        // in a single payload so switching sections in Practice is 0ms instant!
        const byTopic = new Map<string, typeof freeList>();
        for (const q of freeList) {
          const key = q.syllabus_node_id || "general";
          if (!byTopic.has(key)) byTopic.set(key, []);
          byTopic.get(key)!.push(q);
        }
        const combined: typeof freeList = [];
        for (const [, group] of byTopic) {
          const cap = group.length >= 40 ? 18 : 15;
          combined.push(...group.slice(0, cap));
        }
        return NextResponse.json({
          userTier,
          totalAvailable: list.length,
          lockedCount: Math.max(0, list.length - combined.length),
          questions: combined,
        });
      }
      const freeLimit = freeList.length >= 40 ? 18 : 15;
      const freeSlice = freeList.slice(0, freeLimit);
      return NextResponse.json({
        userTier,
        totalAvailable: list.length,
        lockedCount: Math.max(0, list.length - freeSlice.length),
        questions: freeSlice,
      });
    }

    // Guest: max 3 free questions per topic (returned across all topics in one load for instant switching)
    if (topicId === "all") {
      const byTopic = new Map<string, typeof freeList>();
      for (const q of freeList) {
        const key = q.syllabus_node_id || "general";
        if (!byTopic.has(key)) byTopic.set(key, []);
        byTopic.get(key)!.push(q);
      }
      const combined: typeof freeList = [];
      for (const [, group] of byTopic) {
        combined.push(...group.slice(0, 3));
      }
      return NextResponse.json({
        userTier,
        totalAvailable: list.length,
        lockedCount: Math.max(0, list.length - combined.length),
        questions: combined,
      });
    }
    const guestSlice = freeList.slice(0, 3);
    return NextResponse.json({
      userTier,
      totalAvailable: list.length,
      lockedCount: Math.max(0, list.length - guestSlice.length),
      questions: guestSlice,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load practice questions";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
