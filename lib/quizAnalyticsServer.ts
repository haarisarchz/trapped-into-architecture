import type { SupabaseClient } from "@supabase/supabase-js";
import { isInternalAdminRole } from "./analyticsRoles";
import { fetchAllSupabaseRows } from "./supabasePagination";

export interface QuizAttemptNormalized {
  id: string;
  displayName: string;
  playerType: "registered" | "guest";
  userRole: string;
  userEmail: string | null;
  profession: string | null;
  quizId: string | null;
  quizTitle: string;
  quizSlug: string;
  difficulty: string;
  gameMode: "challenge" | "practice";
  status: "completed" | "abandoned" | "in_progress";
  questionsAnswered: number;
  lastQuestionIndex: number;
  totalQuestions: number;
  score: number;
  accuracy: number;
  points: number;
  cluesUsed: number;
  timeTakenSeconds: number;
  timedOut: boolean;
  timestamp: string;
  sourceTable: "attempts" | "historical_scores";
  originChannel?: string | null;
  deviceType?: string | null;
  browserName?: string | null;
  entryTrigger?: string | null;
  previousPath?: string | null;
}

const REG_STEP_ORDER: Record<string, number> = {
  prompt_shown: 1,
  prompt_dismissed: 2,
  form_opened: 3,
  form_started: 4,
  validation_failed: 5,
  submit_clicked: 6,
  auth_failed: 7,
  account_created: 8,
  email_verified: 9,
};

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const msg = String(error.message || "").toLowerCase();
  return error.code === "42P01" || msg.includes("does not exist") || msg.includes("could not find the table");
}

export async function buildQuizAnalytics(
  sb: SupabaseClient,
  sinceDate: string | null,
  untilDate: string | null
) {
  const nowMs = Date.now();
  const STALE_STARTED_MS = 2 * 60 * 60 * 1000; // 2 hours

  // 1-4. Fetch quizzes catalog, attempts, scores, and registration funnel concurrently (paginated to prevent 1k row cap)
  const buildAttemptsQuery = (from: number, to: number) => {
    let q = sb
      .from("quiz_attempts")
      .select("id, user_id, player_type, quiz_id, quiz_slug, quiz_title, started_at, completed_at, status, total_questions, score, accuracy, points, clues_used, time_taken_seconds, timed_out, questions_answered, last_question_index, display_name, guest_session_id, user_role, difficulty, game_mode, origin_channel, device_type, browser_name, entry_trigger, previous_path")
      .order("started_at", { ascending: false })
      .range(from, to);
    if (sinceDate) q = q.gte("started_at", sinceDate);
    if (untilDate) q = q.lte("started_at", untilDate);
    return q;
  };

  const buildScoresQuery = (from: number, to: number) => {
    let q = sb
      .from("quiz_scores")
      .select("id, quiz_id, user_id, guest_session_id, display_name, score, total_questions, points, difficulty, time_taken_seconds, created_at")
      .order("created_at", { ascending: false })
      .range(from, to);
    if (sinceDate) q = q.gte("created_at", sinceDate);
    if (untilDate) q = q.lte("created_at", untilDate);
    return q;
  };

  const buildRegQuery = (from: number, to: number) => {
    let q = sb
      .from("quiz_registration_funnel")
      .select("id, user_id, entry_source, quiz_slug, quiz_title, highest_step, last_field_touched, drop_reason, completed, email_verified, scores_claimed, registered_name, profession, created_at, updated_at")
      .order("created_at", { ascending: false })
      .range(from, to);
    if (sinceDate) q = q.gte("created_at", sinceDate);
    if (untilDate) q = q.lte("created_at", untilDate);
    return q;
  };

  const [
    { data: quizzesCatalog },
    { data: attemptsData, error: attemptsErr },
    { data: scoresData },
    { data: regFunnelData, error: regErr },
  ] = await Promise.all([
    sb
      .from("quizzes")
      .select("id, slug, title, category, is_published")
      .order("created_at", { ascending: true }),
    fetchAllSupabaseRows(buildAttemptsQuery, 1000, 50000),
    fetchAllSupabaseRows(buildScoresQuery, 1000, 50000),
    fetchAllSupabaseRows(buildRegQuery, 1000, 20000),
  ]);

  const quizById = new Map<string, any>();
  const quizBySlug = new Map<string, any>();
  (quizzesCatalog || []).forEach((q: any) => {
    if (q.id) quizById.set(q.id, q);
    if (q.slug) quizBySlug.set(q.slug, q);
  });

  const quizAttemptsReady = !isMissingTableError(attemptsErr);
  const quizRegFunnelReady = !isMissingTableError(regErr);

  // 5. Collect all referenced user_ids to enrich Registered Player names/emails/roles
  const userIds = new Set<string>();
  (attemptsData || []).forEach((a: any) => { if (a.user_id) userIds.add(a.user_id); });
  (scoresData || []).forEach((s: any) => { if (s.user_id) userIds.add(s.user_id); });
  (regFunnelData || []).forEach((r: any) => { if (r.user_id) userIds.add(r.user_id); });

  const profileMap = new Map<string, any>();
  if (userIds.size > 0) {
    const { data: profilesData } = await sb
      .from("profiles")
      .select("id, username, full_name, display_name, email, profession, role")
      .in("id", Array.from(userIds));
    (profilesData || []).forEach((p: any) => profileMap.set(p.id, p));
  }

  // 6. Normalize attempts from quiz_attempts
  const normalizedAttempts: QuizAttemptNormalized[] = [];
  const completedAttemptKeys: Array<{
    quizId: string | null;
    identity: string;
    points: number;
    timeMs: number;
  }> = [];

  (attemptsData || []).forEach((a: any) => {
    const prof = a.user_id ? profileMap.get(a.user_id) : null;
    if (isInternalAdminRole(prof?.role || a.user_role)) return;
    const isRegistered = Boolean(a.user_id || a.player_type === "registered");
    const qMeta = (a.quiz_id && quizById.get(a.quiz_id)) || (a.quiz_slug && quizBySlug.get(a.quiz_slug));
    const startedMs = a.started_at ? new Date(a.started_at).getTime() : nowMs;

    let status: "completed" | "abandoned" | "in_progress" = "in_progress";
    if (a.status === "completed") {
      status = "completed";
    } else if (a.status === "abandoned" || nowMs - startedMs > STALE_STARTED_MS) {
      status = "abandoned";
    }

    const totalQ = Math.max(1, Number(a.total_questions || 20));
    const score = Number(a.score || 0);
    const accuracy =
      a.accuracy !== null && a.accuracy !== undefined
        ? Number(a.accuracy)
        : status === "completed"
        ? Math.round((score / totalQ) * 1000) / 10
        : 0;

    const displayName =
      prof?.display_name ||
      prof?.full_name ||
      prof?.username ||
      a.display_name ||
      (isRegistered ? "Registered Player" : `Guest (${String(a.guest_session_id || "anon").slice(-5)})`);

    const identity = a.user_id ? `u:${a.user_id}` : `g:${a.guest_session_id || displayName}`;

    if (status === "completed") {
      completedAttemptKeys.push({
        quizId: a.quiz_id || qMeta?.id || null,
        identity,
        points: Number(a.points || 0),
        timeMs: a.completed_at ? new Date(a.completed_at).getTime() : startedMs,
      });
    }

    normalizedAttempts.push({
      id: a.id,
      displayName,
      playerType: isRegistered ? "registered" : "guest",
      userRole: prof?.role || a.user_role || (isRegistered ? "user" : "guest"),
      userEmail: null,
      profession: prof?.profession || null,
      quizId: a.quiz_id || qMeta?.id || null,
      quizTitle: qMeta?.title || a.quiz_title || a.quiz_slug || "Architecture Quiz",
      quizSlug: qMeta?.slug || a.quiz_slug || "",
      difficulty: a.difficulty || "medium",
      gameMode: a.game_mode === "practice" ? "practice" : "challenge",
      status,
      questionsAnswered: Number(a.questions_answered || (status === "completed" ? totalQ : 0)),
      lastQuestionIndex: Math.max(1, Number(a.last_question_index || (status === "completed" ? totalQ : 1))),
      totalQuestions: totalQ,
      score,
      accuracy,
      points: Number(a.points || 0),
      cluesUsed: Number(a.clues_used || 0),
      timeTakenSeconds: Number(a.time_taken_seconds || 0),
      timedOut: Boolean(a.timed_out),
      timestamp: a.completed_at || a.started_at || new Date().toISOString(),
      sourceTable: "attempts",
      originChannel: a.origin_channel || null,
      deviceType: a.device_type || null,
      browserName: a.browser_name || null,
      entryTrigger: a.entry_trigger || null,
      previousPath: a.previous_path || null,
    });
  });

  // 7. Merge historical quiz_scores rows that do not duplicate a quiz_attempts completion
  (scoresData || []).forEach((s: any) => {
    const prof = s.user_id ? profileMap.get(s.user_id) : null;
    if (isInternalAdminRole(prof?.role)) return;
    const scoreMs = s.created_at ? new Date(s.created_at).getTime() : 0;
    const identity = s.user_id ? `u:${s.user_id}` : `g:${s.guest_session_id || s.display_name}`;
    const duplicate = completedAttemptKeys.some(
      (k) =>
        k.quizId === s.quiz_id &&
        k.identity === identity &&
        k.points === Number(s.points || 0) &&
        Math.abs(k.timeMs - scoreMs) < 5 * 60 * 1000
    );
    if (duplicate) return;

    const isRegistered = Boolean(s.user_id);
    const qMeta = s.quiz_id ? quizById.get(s.quiz_id) : null;
    const totalQ = Math.max(1, Number(s.total_questions || 20));
    const score = Number(s.score || 0);
    const accuracy = Math.round((score / totalQ) * 1000) / 10;

    const displayName =
      prof?.display_name ||
      prof?.full_name ||
      prof?.username ||
      s.display_name ||
      (isRegistered ? "Registered Player" : "Guest User");

    normalizedAttempts.push({
      id: `hist_${s.id}`,
      displayName,
      playerType: isRegistered ? "registered" : "guest",
      userRole: prof?.role || (isRegistered ? "user" : "guest"),
      userEmail: null,
      profession: prof?.profession || null,
      quizId: s.quiz_id || null,
      quizTitle: qMeta?.title || "Architecture Quiz",
      quizSlug: qMeta?.slug || "",
      difficulty: s.difficulty || "medium",
      gameMode: "challenge",
      status: "completed",
      questionsAnswered: totalQ,
      lastQuestionIndex: totalQ,
      totalQuestions: totalQ,
      score,
      accuracy,
      points: Number(s.points || 0),
      cluesUsed: 0,
      timeTakenSeconds: Number(s.time_taken_seconds || 0),
      timedOut: false,
      timestamp: s.created_at || new Date().toISOString(),
      sourceTable: "historical_scores",
    });
  });

  normalizedAttempts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // 8. Compute Quiz Summary KPIs
  const completedList = normalizedAttempts.filter((a) => a.status === "completed");
  const abandonedList = normalizedAttempts.filter((a) => a.status === "abandoned");
  const inProgressList = normalizedAttempts.filter((a) => a.status === "in_progress");

  const totalTried = normalizedAttempts.length;
  const totalCompleted = completedList.length;
  const totalAbandoned = abandonedList.length;
  const inProgress = inProgressList.length;
  const completionRate = totalTried > 0 ? Math.round((totalCompleted / totalTried) * 100) : 0;

  const registeredTried = normalizedAttempts.filter((a) => a.playerType === "registered").length;
  const registeredCompleted = completedList.filter((a) => a.playerType === "registered").length;
  const guestTried = normalizedAttempts.filter((a) => a.playerType === "guest").length;
  const guestCompleted = completedList.filter((a) => a.playerType === "guest").length;

  const avgAccuracy =
    totalCompleted > 0
      ? Math.round((completedList.reduce((acc, a) => acc + a.accuracy, 0) / totalCompleted) * 10) / 10
      : 0;
  const avgPoints =
    totalCompleted > 0
      ? Math.round(completedList.reduce((acc, a) => acc + a.points, 0) / totalCompleted)
      : 0;
  const bestPoints =
    totalCompleted > 0 ? Math.max(...completedList.map((a) => a.points)) : 0;
  const avgTimeSeconds =
    totalCompleted > 0
      ? Math.round(completedList.reduce((acc, a) => acc + a.timeTakenSeconds, 0) / totalCompleted)
      : 0;

  const challengeCount = normalizedAttempts.filter((a) => a.gameMode === "challenge").length;
  const practiceCount = normalizedAttempts.filter((a) => a.gameMode === "practice").length;

  // 9. Gameplay Drop-Off Funnel & Where Players Stopped
  const answeredQ1Count = normalizedAttempts.filter(
    (a) => a.status === "completed" || a.questionsAnswered >= 1
  ).length;
  const halfwayCount = normalizedAttempts.filter(
    (a) => a.status === "completed" || a.questionsAnswered >= Math.ceil(a.totalQuestions * 0.5)
  ).length;

  const stoppedBeforeQ1 = abandonedList.filter((a) => a.questionsAnswered === 0).length;
  const stoppedEarly = abandonedList.filter((a) => a.questionsAnswered >= 1 && a.lastQuestionIndex <= 5).length;
  const stoppedMid = abandonedList.filter(
    (a) => a.questionsAnswered >= 1 && a.lastQuestionIndex > 5 && a.lastQuestionIndex <= 12
  ).length;
  const stoppedNearEnd = abandonedList.filter((a) => a.questionsAnswered >= 1 && a.lastQuestionIndex > 12).length;

  const gameplayDropoff = {
    steps: [
      { label: "Tried to Play (Started)", count: totalTried, pct: totalTried > 0 ? 100 : 0 },
      {
        label: "Answered Q1+",
        count: answeredQ1Count,
        pct: totalTried > 0 ? Math.round((answeredQ1Count / totalTried) * 100) : 0,
      },
      {
        label: "Reached Halfway (50%+)",
        count: halfwayCount,
        pct: totalTried > 0 ? Math.round((halfwayCount / totalTried) * 100) : 0,
      },
      { label: "Finished & Scored", count: totalCompleted, pct: completionRate },
    ],
    stoppedAtBuckets: [
      { label: "Exited Before Answering Q1", count: stoppedBeforeQ1 },
      { label: "Stopped Early (Q1–Q5)", count: stoppedEarly },
      { label: "Stopped Mid-Game (Q6–Q12)", count: stoppedMid },
      { label: "Stopped Near End (Q13+)", count: stoppedNearEnd },
    ],
  };

  // 10. Per-Quiz Breakdown ("Which Game They Played")
  const perQuizMap = new Map<
    string,
    {
      quizId: string | null;
      slug: string;
      title: string;
      category: string;
      tried: number;
      completed: number;
      abandoned: number;
      registeredCount: number;
      guestCount: number;
      scoreSum: number;
      totalQSum: number;
      accuracySum: number;
      pointsSum: number;
      bestPoints: number;
      timeSum: number;
    }
  >();

  (quizzesCatalog || []).forEach((q: any) => {
    if (!q.is_published) return;
    perQuizMap.set(q.slug || q.id, {
      quizId: q.id,
      slug: q.slug || "",
      title: q.title || "Architecture Quiz",
      category: q.category || "Architecture",
      tried: 0,
      completed: 0,
      abandoned: 0,
      registeredCount: 0,
      guestCount: 0,
      scoreSum: 0,
      totalQSum: 0,
      accuracySum: 0,
      pointsSum: 0,
      bestPoints: 0,
      timeSum: 0,
    });
  });

  normalizedAttempts.forEach((a) => {
    const key = a.quizSlug || a.quizId || a.quizTitle;
    if (!perQuizMap.has(key)) {
      perQuizMap.set(key, {
        quizId: a.quizId,
        slug: a.quizSlug,
        title: a.quizTitle,
        category: "Architecture",
        tried: 0,
        completed: 0,
        abandoned: 0,
        registeredCount: 0,
        guestCount: 0,
        scoreSum: 0,
        totalQSum: 0,
        accuracySum: 0,
        pointsSum: 0,
        bestPoints: 0,
        timeSum: 0,
      });
    }
    const row = perQuizMap.get(key)!;
    row.tried++;
    if (a.playerType === "registered") row.registeredCount++;
    else row.guestCount++;

    if (a.status === "completed") {
      row.completed++;
      row.scoreSum += a.score;
      row.totalQSum += a.totalQuestions;
      row.accuracySum += a.accuracy;
      row.pointsSum += a.points;
      if (a.points > row.bestPoints) row.bestPoints = a.points;
      row.timeSum += a.timeTakenSeconds;
    } else if (a.status === "abandoned") {
      row.abandoned++;
    }
  });

  const byQuiz = Array.from(perQuizMap.values())
    .map((q) => ({
      quizId: q.quizId,
      slug: q.slug,
      title: q.title,
      category: q.category,
      tried: q.tried,
      completed: q.completed,
      abandoned: q.abandoned,
      completionRate: q.tried > 0 ? Math.round((q.completed / q.tried) * 100) : 0,
      registeredCount: q.registeredCount,
      guestCount: q.guestCount,
      avgScore: q.completed > 0 ? Math.round((q.scoreSum / q.completed) * 10) / 10 : 0,
      avgTotal: q.completed > 0 ? Math.round(q.totalQSum / q.completed) : 20,
      avgAccuracy: q.completed > 0 ? Math.round((q.accuracySum / q.completed) * 10) / 10 : 0,
      avgPoints: q.completed > 0 ? Math.round(q.pointsSum / q.completed) : 0,
      bestPoints: q.bestPoints,
      avgTimeSeconds: q.completed > 0 ? Math.round(q.timeSum / q.completed) : 0,
    }))
    .sort((a, b) => (b.tried - a.tried) || (b.completed - a.completed));

  // 11. Quiz-to-Registration Funnel Breakdown
  const regRows = (regFunnelData || []).filter(
    (r: any) => !isInternalAdminRole(r.user_id ? profileMap.get(r.user_id)?.role : null)
  );
  const rankOf = (step: string) => REG_STEP_ORDER[step] || 0;

  const totalEntered = regRows.length;
  const totalPromptShown = regRows.filter((r: any) => rankOf(r.highest_step) >= 1 && r.entry_source === "guest_gate_modal").length;
  const totalPromptDismissed = regRows.filter((r: any) => r.highest_step === "prompt_dismissed").length;
  const totalFormOpened = regRows.filter((r: any) => rankOf(r.highest_step) >= 3).length;
  const totalFormStarted = regRows.filter((r: any) => rankOf(r.highest_step) >= 4).length;
  const totalSubmitClicked = regRows.filter((r: any) => rankOf(r.highest_step) >= 6).length;
  const totalCreated = regRows.filter((r: any) => r.completed || rankOf(r.highest_step) >= 8).length;
  const totalVerified = regRows.filter((r: any) => r.email_verified || r.highest_step === "email_verified").length;
  const totalScoresClaimed = regRows.filter((r: any) => r.scores_claimed).length;

  const sourceStatsMap = new Map<string, { source: string; label: string; entered: number; openedForm: number; created: number; verified: number }>();
  const SOURCE_LABELS: Record<string, string> = {
    guest_gate_modal: "2-Game Guest Limit Popup",
    scorecard_claim: "Scorecard Register & Save Banner",
    scorecard_solutions: "Unlock Photo Answers Paywall",
    quizzes_banner: "Quizzes Hub Claim Score Banner",
    quiz_page_navbar: "Navbar Register (While on Quiz)",
    pending_quiz_claim: "Returning Guest Claim",
    quiz_guest_return: "Guest Player Later Signup",
    other: "Other Quiz Entry",
  };

  const dropReasonsMap = new Map<string, number>();

  regRows.forEach((r: any) => {
    const src = r.entry_source || "other";
    if (!sourceStatsMap.has(src)) {
      sourceStatsMap.set(src, {
        source: src,
        label: SOURCE_LABELS[src] || src,
        entered: 0,
        openedForm: 0,
        created: 0,
        verified: 0,
      });
    }
    const st = sourceStatsMap.get(src)!;
    st.entered++;
    if (rankOf(r.highest_step) >= 3) st.openedForm++;
    if (r.completed || rankOf(r.highest_step) >= 8) st.created++;
    if (r.email_verified || r.highest_step === "email_verified") st.verified++;

    if (!r.completed && rankOf(r.highest_step) < 8) {
      const reason =
        r.drop_reason ||
        (r.last_field_touched
          ? `Stopped at field: ${r.last_field_touched}`
          : r.highest_step === "prompt_shown"
          ? "Saw 2-Game Gate Popup (No click)"
          : r.highest_step === "form_opened"
          ? "Opened Register Form (Didn't type)"
          : "Abandoned signup flow");
      dropReasonsMap.set(reason, (dropReasonsMap.get(reason) || 0) + 1);
    }
  });

  const regBySource = Array.from(sourceStatsMap.values())
    .map((s) => ({
      ...s,
      conversionRate: s.entered > 0 ? Math.round((s.created / s.entered) * 100) : 0,
    }))
    .sort((a, b) => b.entered - a.entered);

  const dropReasons = Array.from(dropReasonsMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const recentJourneys = regRows.slice(0, 60).map((r: any) => {
    const prof = r.user_id ? profileMap.get(r.user_id) : null;
    const isCompleted = Boolean(r.completed || rankOf(r.highest_step) >= 8);
    return {
      id: r.id,
      entrySource: r.entry_source || "other",
      entryLabel: SOURCE_LABELS[r.entry_source] || r.entry_source || "Quiz",
      quizSlug: r.quiz_slug || "",
      quizTitle: r.quiz_title || (r.quiz_slug && quizBySlug.get(r.quiz_slug)?.title) || "Architecture Quizzes",
      highestStep: r.highest_step,
      lastFieldTouched: r.last_field_touched || null,
      dropReason: isCompleted ? null : r.drop_reason || (r.last_field_touched ? `Stopped at ${r.last_field_touched}` : null),
      completed: isCompleted,
      emailVerified: Boolean(r.email_verified || r.highest_step === "email_verified"),
      scoresClaimed: Boolean(r.scores_claimed),
      registeredName: prof?.display_name || prof?.full_name || r.registered_name || null,
      registeredEmail: null,
      profession: prof?.profession || r.profession || null,
      timestamp: r.updated_at || r.created_at,
    };
  });

  const registrationFunnel = {
    totalEntered,
    totalPromptShown,
    totalPromptDismissed,
    totalFormOpened,
    totalFormStarted,
    totalSubmitClicked,
    totalCreated,
    totalVerified,
    totalScoresClaimed,
    conversionRate: totalEntered > 0 ? Math.round((totalCreated / totalEntered) * 100) : 0,
    steps: [
      { label: "Quiz Reg Prompt / Entry", count: totalEntered, pct: totalEntered > 0 ? 100 : 0 },
      { label: "Opened Register Form", count: totalFormOpened, pct: totalEntered > 0 ? Math.round((totalFormOpened / totalEntered) * 100) : 0 },
      { label: "Started Typing Form", count: totalFormStarted, pct: totalEntered > 0 ? Math.round((totalFormStarted / totalEntered) * 100) : 0 },
      { label: "Clicked Register Submit", count: totalSubmitClicked, pct: totalEntered > 0 ? Math.round((totalSubmitClicked / totalEntered) * 100) : 0 },
      { label: "Account Created", count: totalCreated, pct: totalEntered > 0 ? Math.round((totalCreated / totalEntered) * 100) : 0 },
      { label: "Email Verified (OTP)", count: totalVerified, pct: totalEntered > 0 ? Math.round((totalVerified / totalEntered) * 100) : 0 },
    ],
    bySource: regBySource,
    dropReasons,
    recentJourneys,
  };

  const originMap = new Map<string, { channel: string; tried: number; completed: number; registered: number; guest: number }>();
  const deviceMap = new Map<string, { device: string; count: number }>();

  normalizedAttempts.forEach((a) => {
    const ch = a.originChannel || "Direct / Not Tracked";
    const cur = originMap.get(ch) || { channel: ch, tried: 0, completed: 0, registered: 0, guest: 0 };
    cur.tried += 1;
    if (a.status === "completed") cur.completed += 1;
    if (a.playerType === "registered") cur.registered += 1;
    else cur.guest += 1;
    originMap.set(ch, cur);

    const dev = a.deviceType || "Unknown Device";
    const dCur = deviceMap.get(dev) || { device: dev, count: 0 };
    dCur.count += 1;
    deviceMap.set(dev, dCur);
  });

  const byOriginChannel = Array.from(originMap.values()).sort((a, b) => b.tried - a.tried);
  const byDevice = Array.from(deviceMap.values()).sort((a, b) => b.count - a.count);

  return {
    tablesReady: {
      quizAttempts: quizAttemptsReady,
      quizRegistrationFunnel: quizRegFunnelReady,
    },
    summary: {
      totalTried,
      totalCompleted,
      totalAbandoned,
      inProgress,
      completionRate,
      registeredTried,
      registeredCompleted,
      guestTried,
      guestCompleted,
      avgAccuracy,
      avgPoints,
      bestPoints,
      avgTimeSeconds,
      challengeCount,
      practiceCount,
    },
    gameplayDropoff,
    byQuiz,
    byOriginChannel,
    byDevice,
    recentAttempts: normalizedAttempts.slice(0, 150),
    registrationFunnel,
  };
}
