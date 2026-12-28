import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export type UserTier = "guest" | "bronze" | "silver" | "gold" | "paid";

export function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return createClient(url, key);
}

/**
 * Hashes client IP for privacy-safe soft guest rate limiting (coaching/hostel Wi-Fi friendly).
 */
export function getHashedClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
  const rawIp = forwarded.split(",")[0].trim();
  const salt = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.slice(0, 16) || "ti2a-exam-salt";
  return crypto.createHash("sha256").update(`${rawIp}:${salt}`).digest("hex").slice(0, 24);
}

const guestIpStarts = new Map<string, { count: number; resetAt: number }>();

export function checkSoftGuestMockGuard(req: Request): { allowed: boolean; remaining: number } {
  const key = getHashedClientIp(req);
  const now = Date.now();
  const windowMs = 24 * 60 * 60 * 1000;
  const maxStarts = 10; // Soft limit: stops automated abuse without blocking shared coaching/college Wi-Fi
  const entry = guestIpStarts.get(key);
  if (!entry || now > entry.resetAt) {
    guestIpStarts.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxStarts - 1 };
  }
  if (entry.count >= maxStarts) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: maxStarts - entry.count };
}

export async function resolveUserTier(req: Request, examId: string): Promise<{ tier: UserTier; userId: string | null }> {
  const supabase = getServerSupabase();
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  let userId: string | null = null;
  if (token) {
    const { data } = await supabase.auth.getUser(token);
    if (data?.user?.id) userId = data.user.id;
  }

  if (!userId) return { tier: "guest", userId: null };

  // Fetch profile role & badge_tier
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, badge_tier")
    .eq("id", userId)
    .maybeSingle();

  const normalizedRole = (profile?.role || "").toLowerCase().replace(/[\s_]+/g, "");
  if (normalizedRole === "ceo") {
    return { tier: "paid", userId };
  }

  // Check active paid entitlement
  const { data: ents } = await supabase
    .from("exam_entitlements")
    .select("scope, exam_id, status, expires_at")
    .eq("user_id", userId)
    .eq("status", "active");

  const now = Date.now();
  const hasPaid = (ents || []).some((e) => {
    const notExpired = !e.expires_at || new Date(e.expires_at).getTime() > now;
    return notExpired && (e.scope === "all_access" || e.exam_id === examId);
  });

  if (hasPaid) return { tier: "paid", userId };

  const badge = (profile?.badge_tier || "bronze").toLowerCase();
  if (badge === "gold" || badge === "platinum" || badge === "diamond") {
    return { tier: "gold", userId };
  }
  if (badge === "silver") {
    return { tier: "silver", userId };
  }
  return { tier: "bronze", userId };
}

export function canAccessPaper(userTier: UserTier, paperTier: string): boolean {
  if (paperTier === "free_guest") return true;
  if (paperTier === "bronze" || paperTier === "free_registered") return userTier !== "guest";
  if (paperTier === "silver") return userTier === "silver" || userTier === "gold" || userTier === "paid";
  if (paperTier === "gold") return userTier === "gold" || userTier === "paid";
  if (paperTier === "paid") return userTier === "paid";
  return false;
}

export function isCorrectAnswer(
  q: { question_type: string; answer_json: { correct?: string; correct_set?: string[]; exact?: number; min?: number; max?: number } },
  userAns: { single?: string; multi?: string[]; nat?: string } | undefined
): boolean {
  if (!userAns) return false;
  if (q.question_type === "mcq" || q.question_type === "spatial_svg") {
    return Boolean(userAns.single) && userAns.single === q.answer_json?.correct;
  }
  if (q.question_type === "msq") {
    const expected = [...(q.answer_json?.correct_set || [])].sort().join(",");
    const actual = [...(userAns.multi || [])].sort().join(",");
    return expected.length > 0 && expected === actual;
  }
  if (q.question_type === "nat") {
    if (!userAns.nat || !String(userAns.nat).trim()) return false;
    const num = Number(userAns.nat);
    const min = Number(q.answer_json?.min ?? q.answer_json?.exact);
    const max = Number(q.answer_json?.max ?? q.answer_json?.exact);
    return Number.isFinite(num) && num >= min && num <= max;
  }
  return false;
}

/**
 * Deterministic fallback builder when `exam_papers` SQL migration hasn't been run yet.
 */
export async function buildFallbackPapers(
  exam: {
    id: string;
    slug: string;
    short_name?: string;
    exam_pattern_json?: { duration_mins?: number; total_marks?: number };
  },
  metaOnly = false
) {
  const examId = exam.id;
  const label = exam.short_name || exam.slug.toUpperCase();
  const durationMins = exam.exam_pattern_json?.duration_mins || 90;
  const totalMarks = exam.exam_pattern_json?.total_marks || 100;

  const supabase = getServerSupabase();
  const selectCols = metaOnly
    ? "id, syllabus_node_id, question_type, access_tier"
    : "*";
  const [{ data: nodes }, { data: qs }] = await Promise.all([
    supabase
      .from("exam_syllabus_nodes")
      .select("id, node_type, title")
      .eq("exam_id", examId)
      .neq("node_type", "part_a")
      .order("sort_order", { ascending: true }),
    supabase
      .from("exam_questions")
      .select(selectCols)
      .eq("exam_id", examId)
      .eq("verification_status", "verified")
      .neq("question_type", "drawing_prompt")
      .order("created_at", { ascending: true }),
  ]);

  const all = (qs || []) as Record<string, any>[];
  const freeNcqs = all.filter((q) => q.access_tier === "free" && q.question_type === "nat");
  const freeMcqs = all.filter((q) => q.access_tier === "free" && q.question_type !== "nat");
  const paidNcqs = all.filter((q) => q.access_tier === "paid" && q.question_type === "nat");
  const paidMcqs = all.filter((q) => q.access_tier === "paid" && q.question_type !== "nat");

  const papers: {
    id: string;
    slug: string;
    title: string;
    paper_type: "full_mock" | "section_paper";
    access_tier: "free_guest" | "bronze" | "silver" | "gold" | "paid";
    duration_mins: number;
    total_marks: number;
    question_count: number;
    price_inr: number;
    syllabus_node_id: string | null;
    questions: typeof all;
  }[] = [];

  if (exam.slug === "nata") {
    const freeMockTiers: ("free_guest" | "bronze" | "silver" | "gold")[] = [
      "free_guest",
      "bronze",
      "silver",
      "gold",
    ];
    for (let m = 0; m < 4; m++) {
      const list = [...freeMcqs.slice(m * 42, (m + 1) * 42), ...freeNcqs.slice(m * 8, (m + 1) * 8)];
      if (list.length >= 20) {
        papers.push({
          id: `nata-full-mock-${m + 1}`,
          slug: `nata-full-mock-${m + 1}`,
          title: `NATA Part B Full Mock Paper ${m + 1}`,
          paper_type: "full_mock",
          access_tier: freeMockTiers[m] || "gold",
          duration_mins: 90,
          total_marks: 120,
          question_count: list.length,
          price_inr: 0,
          syllabus_node_id: null,
          questions: list,
        });
      }
    }
    for (let m = 0; m < 4; m++) {
      const list = [...paidMcqs.slice(m * 42, (m + 1) * 42), ...paidNcqs.slice(m * 8, (m + 1) * 8)];
      if (list.length >= 20) {
        papers.push({
          id: `nata-full-mock-${m + 5}`,
          slug: `nata-full-mock-${m + 5}`,
          title: `NATA Part B Full Mock Paper ${m + 5} (Advanced)`,
          paper_type: "full_mock",
          access_tier: "paid",
          duration_mins: 90,
          total_marks: 120,
          question_count: list.length,
          price_inr: 49,
          syllabus_node_id: null,
          questions: list,
        });
      }
    }
  } else {
    const freeAll = all.filter((q) => q.access_tier === "free");
    const paidAll = all.filter((q) => q.access_tier === "paid");
    const freeMockTiers: ("free_guest" | "bronze" | "silver" | "gold")[] = [
      "free_guest",
      "bronze",
      "silver",
      "gold",
    ];
    const freeChunk = Math.max(10, Math.floor(freeAll.length / 4));
    const paidChunk = Math.max(10, Math.floor(paidAll.length / 4));

    for (let m = 0; m < 4; m++) {
      const list = freeAll.slice(m * freeChunk, (m + 1) * freeChunk);
      if (list.length >= 10) {
        papers.push({
          id: `${exam.slug}-mock-${m + 1}`,
          slug: `${exam.slug}-mock-${m + 1}`,
          title: `${label} Full Mock Paper ${m + 1}`,
          paper_type: "full_mock",
          access_tier: freeMockTiers[m] || "gold",
          duration_mins: durationMins,
          total_marks: totalMarks,
          question_count: list.length,
          price_inr: 0,
          syllabus_node_id: null,
          questions: list,
        });
      }
    }
    for (let m = 0; m < 4; m++) {
      const list = paidAll.slice(m * paidChunk, (m + 1) * paidChunk);
      if (list.length >= 10) {
        papers.push({
          id: `${exam.slug}-mock-${m + 5}`,
          slug: `${exam.slug}-mock-${m + 5}`,
          title: `${label} Full Mock Paper ${m + 5} (Advanced)`,
          paper_type: "full_mock",
          access_tier: "paid",
          duration_mins: durationMins,
          total_marks: totalMarks,
          question_count: list.length,
          price_inr: 49,
          syllabus_node_id: null,
          questions: list,
        });
      }
    }
  }

  // Section-wise papers: 1st = bronze, 2nd–3rd = silver (total 3), 4th–6th = gold (total 6); 0 for guests
  (nodes || []).forEach((node, idx) => {
    const topicFree = all.filter((q) => q.syllabus_node_id === node.id && q.access_tier === "free").slice(0, 25);
    const topicPaid = all.filter((q) => q.syllabus_node_id === node.id && q.access_tier === "paid").slice(0, 25);
    const sectionFreeTier: "bronze" | "silver" | "gold" =
      idx === 0 ? "bronze" : idx <= 2 ? "silver" : "gold";

    if (topicFree.length > 0) {
      papers.push({
        id: `section-${node.id.slice(0, 8)}-free`,
        slug: `section-${node.id.slice(0, 8)}-free`,
        title: `${node.title} — Practice Paper 1`,
        paper_type: "section_paper",
        access_tier: sectionFreeTier,
        duration_mins: 25,
        total_marks: topicFree.length * 2,
        question_count: topicFree.length,
        price_inr: 0,
        syllabus_node_id: node.id,
        questions: topicFree,
      });
    }
    if (topicPaid.length > 0) {
      papers.push({
        id: `section-${node.id.slice(0, 8)}-paid`,
        slug: `section-${node.id.slice(0, 8)}-paid`,
        title: `${node.title} — Advanced Paper 2`,
        paper_type: "section_paper",
        access_tier: "paid",
        duration_mins: 25,
        total_marks: topicPaid.length * 2,
        question_count: topicPaid.length,
        price_inr: 29,
        syllabus_node_id: node.id,
        questions: topicPaid,
      });
    }
  });

  return papers;
}
