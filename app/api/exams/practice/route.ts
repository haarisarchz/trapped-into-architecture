import { NextResponse } from "next/server";
import { getServerSupabase, resolveUserTier, UserTier } from "@/lib/examServer";

/**
 * Returns the per-section free question cap for a given tier.
 * For NATA (6 sections): Guest ~50 (~8/sec), Bronze ~100 (~17/sec), Silver ~150 (25/sec), Gold 200 (~33-34/sec).
 * For smaller banks (e.g. 10 free/sec in GATE/IGBC/LEED): scales cleanly within available free items.
 */
function sliceFreePoolByTier<T extends { syllabus_node_id?: string | null }>(
  freeList: T[],
  tier: UserTier,
  topicId: string
): T[] {
  const byTopic = new Map<string, T[]>();
  for (const q of freeList) {
    const key = q.syllabus_node_id || "general";
    if (!byTopic.has(key)) byTopic.set(key, []);
    byTopic.get(key)!.push(q);
  }

  const ratioByTier: Record<Exclude<UserTier, "paid">, number> = {
    guest: 0.23,   // ~50 of 222 (~8 per section on NATA)
    bronze: 0.45,  // ~100 of 222 (~16-17 per section on NATA)
    silver: 0.68,  // ~150 of 222 (25 per section on NATA)
    gold: 0.90,    // 200 of 222 (~33-34 per section on NATA)
  };

  if (tier === "paid") return freeList;
  const ratio = ratioByTier[tier];

  if (topicId !== "all") {
    const cap = Math.max(3, Math.round(freeList.length * ratio));
    return freeList.slice(0, cap);
  }

  const combined: T[] = [];
  for (const [, group] of byTopic) {
    const cap = Math.max(3, Math.round(group.length * ratio));
    combined.push(...group.slice(0, cap));
  }
  return combined;
}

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

    // Fetch Part A drawing prompts server-side so the client never queries exam_questions directly
    let drawingPrompts: Record<string, unknown>[] = [];
    if (topicId === "all") {
      const { data: prompts } = await supabase
        .from("exam_questions")
        .select("*")
        .eq("exam_id", exam.id)
        .eq("question_type", "drawing_prompt")
        .order("created_at", { ascending: true });
      drawingPrompts = prompts || [];
    }

    if (userTier === "paid") {
      return NextResponse.json({
        userTier,
        totalAvailable: list.length,
        lockedCount: 0,
        questions: list,
        drawingPrompts,
      });
    }

    const freeList = list.filter((q) => q.access_tier === "free");
    const allowedSlice = sliceFreePoolByTier(freeList, userTier, topicId);

    return NextResponse.json({
      userTier,
      totalAvailable: list.length,
      lockedCount: Math.max(0, list.length - allowedSlice.length),
      questions: allowedSlice,
      drawingPrompts,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load practice questions";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
