export type ChallengeCadence = "weekly" | "daily";
export type ChallengeDifficulty = "easy" | "medium" | "hard";

export interface QuizArenaConfig {
  challengeEnabled: boolean;
  challengeCadence: ChallengeCadence;
  challengeTitle: string;
  challengeQuestionCount: number;
  challengeTimerSeconds: number;
  challengeDifficulty: ChallengeDifficulty;
  guestChallengeLimit: number; // 1 = 1 free play for guests, 0 = unlimited
  leaderboardEnabled: boolean;
  seededFallbackEnabled: boolean;
  showOverallWeekly: boolean;
  showOverallMonthly: boolean;
  showOverallYearly: boolean;
  includeChallengeInOverall: boolean;
}

export const QUIZ_ARENA_CONFIG_ID = "quiz_arena_config";

export const DEFAULT_QUIZ_ARENA_CONFIG: QuizArenaConfig = {
  challengeEnabled: true,
  challengeCadence: "weekly",
  challengeTitle: "Weekly Challenge",
  challengeQuestionCount: 15,
  challengeTimerSeconds: 450,
  challengeDifficulty: "medium",
  guestChallengeLimit: 1,
  leaderboardEnabled: true,
  seededFallbackEnabled: true,
  showOverallWeekly: true,
  showOverallMonthly: true,
  showOverallYearly: true,
  includeChallengeInOverall: false,
};

export function sanitizeQuizArenaConfig(raw: any): QuizArenaConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_QUIZ_ARENA_CONFIG };
  }

  const cadence: ChallengeCadence = raw.challengeCadence === "daily" ? "daily" : "weekly";
  const diff: ChallengeDifficulty =
    raw.challengeDifficulty === "easy" || raw.challengeDifficulty === "hard"
      ? raw.challengeDifficulty
      : "medium";

  const qCountNum = Number(raw.challengeQuestionCount);
  const challengeQuestionCount = Number.isFinite(qCountNum)
    ? Math.max(5, Math.min(30, Math.round(qCountNum)))
    : DEFAULT_QUIZ_ARENA_CONFIG.challengeQuestionCount;

  const timerNum = Number(raw.challengeTimerSeconds);
  const challengeTimerSeconds = Number.isFinite(timerNum)
    ? Math.max(60, Math.min(1800, Math.round(timerNum)))
    : DEFAULT_QUIZ_ARENA_CONFIG.challengeTimerSeconds;

  const guestLimitNum = Number(raw.guestChallengeLimit);
  const guestChallengeLimit = Number.isFinite(guestLimitNum)
    ? Math.max(0, Math.min(10, Math.round(guestLimitNum)))
    : DEFAULT_QUIZ_ARENA_CONFIG.guestChallengeLimit;

  const defaultTitle = cadence === "daily" ? "Daily Quiz" : "Weekly Challenge";
  const rawTitle = typeof raw.challengeTitle === "string" ? raw.challengeTitle.trim() : "";

  return {
    challengeEnabled: typeof raw.challengeEnabled === "boolean" ? raw.challengeEnabled : DEFAULT_QUIZ_ARENA_CONFIG.challengeEnabled,
    challengeCadence: cadence,
    challengeTitle: rawTitle || defaultTitle,
    challengeQuestionCount,
    challengeTimerSeconds,
    challengeDifficulty: diff,
    guestChallengeLimit,
    leaderboardEnabled: typeof raw.leaderboardEnabled === "boolean" ? raw.leaderboardEnabled : DEFAULT_QUIZ_ARENA_CONFIG.leaderboardEnabled,
    seededFallbackEnabled: typeof raw.seededFallbackEnabled === "boolean" ? raw.seededFallbackEnabled : DEFAULT_QUIZ_ARENA_CONFIG.seededFallbackEnabled,
    showOverallWeekly: typeof raw.showOverallWeekly === "boolean" ? raw.showOverallWeekly : DEFAULT_QUIZ_ARENA_CONFIG.showOverallWeekly,
    showOverallMonthly: typeof raw.showOverallMonthly === "boolean" ? raw.showOverallMonthly : DEFAULT_QUIZ_ARENA_CONFIG.showOverallMonthly,
    showOverallYearly: typeof raw.showOverallYearly === "boolean" ? raw.showOverallYearly : DEFAULT_QUIZ_ARENA_CONFIG.showOverallYearly,
    includeChallengeInOverall: typeof raw.includeChallengeInOverall === "boolean" ? raw.includeChallengeInOverall : DEFAULT_QUIZ_ARENA_CONFIG.includeChallengeInOverall,
  };
}

export function formatTimerLabel(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}
