export interface PlayedQuizMeta {
  quizId?: string;
  slug?: string;
  bestAccuracy?: number;
  bestPoints?: number;
  playedAt?: number;
}

const HISTORY_STORAGE_KEY = "ti2a_user_quiz_history_v1";
const SESSION_SEED_KEY = "ti2a_quiz_rec_seed";

export function getOrCreateQuizRecSeed(userId?: string | null, guestId?: string | null): string {
  if (userId) return `u_${userId}`;
  if (guestId) return `g_${guestId}`;
  if (typeof window !== "undefined") {
    try {
      let seed = sessionStorage.getItem(SESSION_SEED_KEY);
      if (!seed) {
        seed = "s_" + Math.random().toString(36).slice(2, 10);
        sessionStorage.setItem(SESSION_SEED_KEY, seed);
      }
      return seed;
    } catch (e) {}
  }
  return "default_seed";
}

export function getLocalPlayedQuizHistory(): Record<string, PlayedQuizMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch (e) {}
  return {};
}

export function recordPlayedQuiz(
  quizId?: string,
  slug?: string,
  accuracy?: number,
  points?: number
) {
  if (typeof window === "undefined" || (!quizId && !slug)) return;
  try {
    const history = getLocalPlayedQuizHistory();
    const now = Date.now();
    const keys = [quizId, slug].filter(Boolean) as string[];
    for (const k of keys) {
      const prev = history[k] || {};
      history[k] = {
        quizId: quizId || prev.quizId,
        slug: slug || prev.slug,
        bestAccuracy: Math.max(prev.bestAccuracy || 0, accuracy || 0),
        bestPoints: Math.max(prev.bestPoints || 0, points || 0),
        playedAt: now,
      };
    }
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch (e) {}
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getUserProfessionBonus(slug: string, profession?: string | null): number {
  if (!profession) return 0;
  const p = profession.toLowerCase();

  if (p.includes("student")) {
    if (slug === "architectural-styles-and-movements") return 34;
    if (slug === "master-architects-who-designed-it") return 28;
    if (slug === "where-in-the-world-guess-the-city-country") return 24;
    if (slug === "iconic-world-landmarks-guess-the-building") return 18;
    return 10;
  }

  if (p.includes("practising") || p.includes("principal") || p.includes("architect")) {
    if (slug === "architects-portfolio-match-celebrated-project-name") return 34;
    if (slug === "visual-recognition-match-architect-building-photo") return 30;
    if (slug === "the-visionaries-faces-of-architecture") return 26;
    if (slug === "master-architects-who-designed-it") return 20;
    return 12;
  }

  if (p.includes("academic") || p.includes("professor") || p.includes("faculty") || p.includes("scholar")) {
    if (slug === "architectural-styles-and-movements") return 34;
    if (slug === "the-visionaries-faces-of-architecture") return 30;
    if (slug === "where-in-the-world-guess-the-city-country") return 26;
    if (slug === "architects-portfolio-match-celebrated-project-name") return 22;
    return 10;
  }

  return 0;
}

export interface RecommendationContext {
  playedMap: Record<string, PlayedQuizMeta>;
  profession?: string | null;
  userSeed: string;
  maxGlobalPlays: number;
}

export function isQuizPlayedByUser(quiz: { id?: string; slug?: string }, playedMap: Record<string, PlayedQuizMeta>): boolean {
  if (!quiz) return false;
  return Boolean((quiz.id && playedMap[quiz.id]) || (quiz.slug && playedMap[quiz.slug]));
}

export function getPlayedQuizMeta(quiz: { id?: string; slug?: string }, playedMap: Record<string, PlayedQuizMeta>): PlayedQuizMeta | null {
  if (!quiz) return null;
  return (quiz.id && playedMap[quiz.id]) || (quiz.slug && playedMap[quiz.slug]) || null;
}

/**
 * Computes personalized recommendation score so:
 * 1) Quizzes NOT yet played by this user rank strongly above already-played quizzes.
 * 2) Less-played quizzes globally receive an underplayed discovery boost (avoiding #1 lock-in).
 * 3) Logged-in user's profession subtly prioritizes relevant quiz types.
 * 4) Per-user/session deterministic rotation diversifies which unplayed quiz appears #1 across visitors.
 */
export function getQuizRecommendationScore(
  quiz: { id?: string; slug?: string; quiz_scores?: Array<{ count?: number }> },
  ctx: RecommendationContext
): number {
  const slug = quiz.slug || "";
  const isPlayed = isQuizPlayedByUser(quiz, ctx.playedMap);
  const globalPlays = quiz.quiz_scores?.[0]?.count || 0;

  // 1. Unplayed priority (ensures user moves through all 7 quizzes)
  const unplayedScore = isPlayed ? 0 : 1000;

  // 2. Inverse global popularity fairness boost (lifts 28-37 play quizzes over 65+ play #1)
  const underplayedBoost = Math.max(0, ctx.maxGlobalPlays - globalPlays) * 1.5;

  // 3. Profession relevance boost
  const professionBoost = getUserProfessionBonus(slug, ctx.profession);

  // 4. Deterministic per-user/session rotation so different visitors get varied #1 suggestions
  const dayBucket = Math.floor(Date.now() / (1000 * 60 * 60 * 12)); // rotates every 12h for guests
  const rotationBoost = (deterministicHash(`${ctx.userSeed}:${dayBucket}:${slug}`) % 100) * 0.45;

  // For already played quizzes, slightly reward lower play counts or older attempts so replays vary too
  return unplayedScore + underplayedBoost + professionBoost + rotationBoost;
}
