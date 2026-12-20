import { getQuestionDifficulty } from "@/lib/quizDifficulty";

export const DAILY_QUIZ_SLUG = "daily-quiz";
export const DAILY_QUIZ_QUESTION_COUNT = 15;
export const DAILY_QUIZ_TIMER_SECONDS = 15 * 30; // 7 min 30 sec (30s per question)
export const DAILY_QUIZ_GUEST_KEY = "ti2a_daily_quiz_guest_played_dates";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getIstShiftedDate(date: Date = new Date()): Date {
  return new Date(date.getTime() + IST_OFFSET_MS);
}

/** Returns current YYYY-MM-DD in Indian Standard Time (IST, UTC+05:30). */
export function getTodayIstDateStr(date: Date = new Date()): string {
  const ist = getIstShiftedDate(date);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Returns yesterday's YYYY-MM-DD in IST. */
export function getYesterdayIstDateStr(date: Date = new Date()): string {
  return getTodayIstDateStr(new Date(date.getTime() - 24 * 60 * 60 * 1000));
}

/** Returns Sunday YYYY-MM-DD of the current Sunday–Saturday week in IST. */
export function getCurrentWeekStartIstStr(date: Date = new Date()): string {
  const ist = getIstShiftedDate(date);
  const dow = ist.getUTCDay(); // 0 = Sunday
  const sundayUtc = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - dow));
  const y = sundayUtc.getUTCFullYear();
  const m = String(sundayUtc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(sundayUtc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Returns Sunday YYYY-MM-DD of the previous Sunday–Saturday week in IST. */
export function getPreviousWeekStartIstStr(date: Date = new Date()): string {
  return getCurrentWeekStartIstStr(new Date(date.getTime() - 7 * 24 * 60 * 60 * 1000));
}

/** Converts an IST Sunday YYYY-MM-DD into a 7-day UTC ISO range (Sun 00:00 IST -> Sat 23:59:59 IST). */
export function getIstWeekRangeUtcIso(weekStartStr: string): { startIso: string; endIso: string } {
  const [y, m, d] = weekStartStr.split("-").map((n) => parseInt(n, 10));
  const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(y, m - 1, d + 6, 23, 59, 59, 999) - IST_OFFSET_MS;
  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  };
}

/** Returns a human-friendly Sunday–Saturday label, e.g. "Dec 6 – Dec 12". */
export function getIstWeekLabel(weekStartStr: string): string {
  const [y, m, d] = weekStartStr.split("-").map((n) => parseInt(n, 10));
  const start = new Date(Date.UTC(y, m - 1, d));
  const end = new Date(Date.UTC(y, m - 1, d + 6));
  const fmt = (dt: Date) =>
    dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${fmt(start)} – ${fmt(end)}`;
}

/** Converts an IST YYYY-MM-DD string into UTC ISO start/end boundaries for DB filtering. */
export function getIstDayRangeUtcIso(dateStr: string): { startIso: string; endIso: string } {
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS;
  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  };
}

/**
 * Returns UTC ISO start timestamp for Overall Leaderboard periods in IST:
 * - weekly: Sunday 00:00:00 IST of current week
 * - monthly: 1st of current month 00:00:00 IST
 * - yearly: Jan 1st of current year 00:00:00 IST
 */
export function getIstPeriodStartIso(period: "weekly" | "monthly" | "yearly", now: Date = new Date()): string {
  const ist = getIstShiftedDate(now);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();

  if (period === "weekly") {
    const dow = ist.getUTCDay(); // 0 = Sunday
    const sundayUtcMs = Date.UTC(y, m, d - dow, 0, 0, 0, 0) - IST_OFFSET_MS;
    return new Date(sundayUtcMs).toISOString();
  }
  if (period === "monthly") {
    const firstUtcMs = Date.UTC(y, m, 1, 0, 0, 0, 0) - IST_OFFSET_MS;
    return new Date(firstUtcMs).toISOString();
  }
  const jan1UtcMs = Date.UTC(y, 0, 1, 0, 0, 0, 0) - IST_OFFSET_MS;
  return new Date(jan1UtcMs).toISOString();
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  const rand = mulberry32(hashString(seedStr));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getDayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  return Math.floor(Date.UTC(y, m - 1, d) / (24 * 60 * 60 * 1000));
}

/**
 * Deterministically picks `targetCount` (default 15) Medium-balanced questions
 * distributed equally across ALL published non-daily quizzes (automatically includes
 * any new quizzes added in the future).
 */
export function buildDailyQuizQuestions<
  Q extends {
    id: string;
    quiz_id: string;
    correct_answer?: string;
    question_text?: string;
    accepted_aliases?: string[];
  },
  Z extends { id: string; slug: string; title?: string; is_published?: boolean }
>(allQuizzes: Z[], allQuestions: Q[], dateStr: string, targetCount: number = DAILY_QUIZ_QUESTION_COUNT): Q[] {
  const activeQuizzes = [...(allQuizzes || [])]
    .filter((q) => q.slug !== DAILY_QUIZ_SLUG && q.is_published !== false)
    .sort((a, b) => a.slug.localeCompare(b.slug));

  if (activeQuizzes.length === 0 || !allQuestions || allQuestions.length === 0) return [];

  const n = activeQuizzes.length;
  const basePerQuiz = Math.floor(targetCount / n);
  const remainder = targetCount % n;
  const dayIdx = Math.abs(getDayIndex(dateStr));

  // Rotate which quizzes get the +1 remainder slot each day
  const counts = activeQuizzes.map((_, idx) => {
    const rotatedPos = (idx - (dayIdx % n) + n) % n;
    return basePerQuiz + (rotatedPos < remainder ? 1 : 0);
  });

  const selected: Q[] = [];
  const usedIds = new Set<string>();

  activeQuizzes.forEach((quiz, idx) => {
    const want = counts[idx];
    if (want <= 0) return;

    const pool = allQuestions.filter((q) => q.quiz_id === quiz.id);
    const fiftyPool: Q[] = [];
    const popPool: Q[] = [];
    const masterPool: Q[] = [];

    for (const q of pool) {
      const textToMatch = q.correct_answer || q.question_text || "";
      const diff = getQuestionDifficulty(textToMatch, q.accepted_aliases);
      if (diff === "50-50") fiftyPool.push(q);
      else if (diff === "master") masterPool.push(q);
      else popPool.push(q);
    }

    const s50 = seededShuffle(fiftyPool, `${dateStr}:${quiz.slug}:50`);
    const sPop = seededShuffle(popPool, `${dateStr}:${quiz.slug}:pop`);
    const sMas = seededShuffle(masterPool, `${dateStr}:${quiz.slug}:mas`);

    // Medium blend: prioritize 50-50, then alternate master & popular
    const ordered: Q[] = [...s50];
    const maxRem = Math.max(sPop.length, sMas.length);
    for (let i = 0; i < maxRem; i++) {
      if (i < sMas.length) ordered.push(sMas[i]);
      if (i < sPop.length) ordered.push(sPop[i]);
    }

    let picked = 0;
    for (const q of ordered) {
      if (picked >= want) break;
      if (!usedIds.has(q.id)) {
        usedIds.add(q.id);
        selected.push(q);
        picked++;
      }
    }
  });

  // Safety top-up if any quiz had fewer questions than expected
  if (selected.length < targetCount) {
    const rest = seededShuffle(
      allQuestions.filter((q) => !usedIds.has(q.id)),
      `${dateStr}:topup`
    );
    for (const q of rest) {
      if (selected.length >= targetCount) break;
      usedIds.add(q.id);
      selected.push(q);
    }
  }

  return seededShuffle(selected, `${dateStr}:final-order`);
}

const DAILY_SEED_USERNAMES = [
  "ar.kavya",
  "studio.minimal",
  "rohan_arch",
  "meera.spatial",
  "vikram_b.arch",
  "ananya.design",
  "kabir_tectonics",
  "nisha.urban",
  "dev_blueprint",
  "tanya.arch",
  "ar.aditi_sharma",
  "karthik.studio",
  "shreya_bim",
  "ar.prateek_j",
  "divya.krishnan",
  "ar.farhan_ali",
  "pallavi.spatial",
  "varun.tectonic",
  "isha_verma.arch",
  "manav_atelier",
  "ritu.landscape",
  "ar.siddharth_v",
  "tanvi_desai.arch",
  "ar.sanjay_nair",
  "zoya.designlab",
  "neha_forms",
  "ar.tarun_kapoor",
  "pooja.sundaram",
  "samir_b.arch",
  "ar.rohan_mehta",
  "aarti.heritage",
  "nikhil_vault",
  "kiran.archstudio",
  "sneha_parametric",
  "ar.deepak_rao",
  "riya.urbanism",
  "arjun_cantilever",
  "maya.facade",
  "pranav_sketch",
  "lakshmi.arch",
];

/**
 * Generates 5 deterministic seeded leaderboard entries for a given Daily Quiz date
 * so every Daily Leaderboard always has at least 5 encouraging entries.
 */
export function getDailySeededLeaderboardEntries(dateStr: string) {
  const pickedNames = seededShuffle(DAILY_SEED_USERNAMES, `${dateStr}:lb-names`).slice(0, 5);
  const rand = mulberry32(hashString(`${dateStr}:lb-scores`));
  const baseCorrects = [12, 11, 9, 8, 6];

  return pickedNames.map((name, i) => {
    const score = baseCorrects[i];
    const jitter = Math.floor(rand() * 3) * 100 - 100; // -100, 0, +100
    const points = Math.max(600, score * 300 + jitter);
    const timeTaken = 190 + i * 35 + Math.floor(rand() * 25);
    return {
      id: `daily-seed-${dateStr}-${i}`,
      display_name: name,
      user_id: null,
      guest_session_id: null,
      points,
      score,
      total_questions: DAILY_QUIZ_QUESTION_COUNT,
      difficulty: "medium",
      time_taken_seconds: timeTaken,
      is_seeded: true,
    };
  });
}

/**
 * Generates 5 deterministic seeded leaderboard entries for overall period leaderboards
 * (weekly / monthly / yearly) so standings never appear empty right after an IST period reset.
 */
export function getPeriodSeededLeaderboardEntries(
  period: "weekly" | "monthly" | "yearly",
  periodKey: string
) {
  const pickedNames = seededShuffle(DAILY_SEED_USERNAMES, `${period}:${periodKey}:lb-names`).slice(0, 5);
  const rand = mulberry32(hashString(`${period}:${periodKey}:lb-scores`));
  const multiplier = period === "yearly" ? 3 : period === "monthly" ? 2 : 1;
  const baseCorrects = [18, 15, 13, 10, 8].map((n) => n * multiplier);
  const totalQ = 20 * multiplier;

  return pickedNames.map((name, i) => {
    const score = baseCorrects[i];
    const jitter = Math.floor(rand() * 3) * 120 - 120;
    const points = Math.max(800, score * 260 + jitter);
    const quizzesCount = Math.min(7, (period === "yearly" ? 4 : period === "monthly" ? 3 : 2) + (i < 2 ? 1 : 0));
    const timeTaken = (220 + i * 40 + Math.floor(rand() * 30)) * multiplier;
    return {
      id: `${period}-seed-${periodKey}-${i}`,
      display_name: name,
      user_id: null,
      guest_session_id: null,
      points,
      score,
      total_questions: totalQ,
      quizzes_count: quizzesCount,
      difficulty: "medium",
      time_taken_seconds: timeTaken,
      is_seeded: true,
    };
  });
}

/**
 * Keeps at least `targetPoolSize` entries by filling remaining slots with seeded entries.
 * Each real entry replaces one seeded entry (1-for-1) until `targetPoolSize` real entries exist.
 */
export function mergeRealWithSeededEntries<
  T extends { display_name?: string | null },
  S extends { display_name?: string | null }
>(realEntries: T[], seededEntries: S[], targetPoolSize = 5): Array<T | S> {
  if (realEntries.length >= targetPoolSize) {
    return realEntries;
  }
  const existingNames = new Set(
    realEntries.map((e) => (e.display_name || "").toLowerCase())
  );
  const needed = targetPoolSize - realEntries.length;
  const remainingSeeded = seededEntries
    .filter((s) => !existingNames.has((s.display_name || "").toLowerCase()))
    .slice(0, needed);
  return [...realEntries, ...remainingSeeded];
}
