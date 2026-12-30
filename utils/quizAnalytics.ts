// Shared Client Telemetry Helper for Quiz Attempts & Quiz-to-Registration Funnel
import { getAnalyticsActor, getSessionAttribution, isExcludedAdminVisitor, trackEvent } from "./analytics";

export interface QuizRegContext {
  funnelToken: string;
  entrySource: string;
  quizSlug?: string | null;
  quizTitle?: string | null;
  guestSessionId?: string | null;
}

const REG_CONTEXT_KEY = "tia_quiz_reg_funnel";

export function generateTrackingToken(prefix = "trk"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sendQuizAnalytics(payload: Record<string, any>, useBeacon = false): void {
  if (typeof window === "undefined") return;
  if (isExcludedAdminVisitor()) return;
  try {
    let enriched = payload;
    if (payload?.kind === "attempt_start") {
      const attr = getSessionAttribution();
      enriched = {
        ...payload,
        originChannel: payload.originChannel || attr.sessionEntryChannel,
        referrerDomain: payload.referrerDomain || attr.referrerDomain,
        sessionLandingPath: payload.sessionLandingPath || attr.sessionLandingPath,
        previousPath: payload.previousPath || attr.previousPath,
        entryTrigger: payload.entryTrigger || attr.entryTrigger,
        deviceType: payload.deviceType || attr.deviceType,
        browserName: payload.browserName || attr.browserName,
        osName: payload.osName || attr.osName,
        utmSource: payload.utmSource || attr.utmSource,
        utmCampaign: payload.utmCampaign || attr.utmCampaign,
      };
    }
    const json = JSON.stringify(enriched);
    if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([json], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/quiz", blob);
      return;
    }
    fetch("/api/analytics/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Telemetry must never interrupt gameplay or signup
  }
}

export function getActiveQuizRegContext(): QuizRegContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(REG_CONTEXT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function startQuizRegContext(params: {
  entrySource: string;
  quizSlug?: string | null;
  quizTitle?: string | null;
  guestSessionId?: string | null;
}): QuizRegContext {
  const existing = getActiveQuizRegContext();
  const context: QuizRegContext = {
    funnelToken: existing?.funnelToken || generateTrackingToken("qreg"),
    entrySource: params.entrySource || existing?.entrySource || "other",
    quizSlug: params.quizSlug || existing?.quizSlug || null,
    quizTitle: params.quizTitle || existing?.quizTitle || null,
    guestSessionId:
      params.guestSessionId ||
      existing?.guestSessionId ||
      (typeof window !== "undefined" ? localStorage.getItem("quiz_guest_id") : null),
  };
  try {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(REG_CONTEXT_KEY, JSON.stringify(context));
    }
  } catch {}
  return context;
}

export function clearQuizRegContext(): void {
  try {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(REG_CONTEXT_KEY);
    }
  } catch {}
}

export function trackQuizRegStep(
  step: string,
  extra: Partial<{
    entrySource: string;
    quizSlug: string | null;
    quizTitle: string | null;
    guestSessionId: string | null;
    completed: boolean;
    emailVerified: boolean;
    scoresClaimed: boolean;
    lastFieldTouched: string | null;
    dropReason: string | null;
    userId: string | null;
    registeredName: string | null;
    registeredEmail: string | null;
    profession: string | null;
  }> = {},
  useBeacon = false
): QuizRegContext | null {
  if (typeof window === "undefined") return null;
  let ctx = getActiveQuizRegContext();

  // Auto-detect if user is registering from a quiz page or has pending guest quiz plays
  if (!ctx) {
    const path = window.location.pathname || "";
    const onQuizPage = path.startsWith("/quizzes");
    const hasPendingAttempt = Boolean(localStorage.getItem("pending_quiz_attempt"));
    const guestPlays = parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10);

    if (!onQuizPage && !hasPendingAttempt && guestPlays <= 0 && !extra.entrySource) {
      return null;
    }

    let pendingSlug: string | null = null;
    let pendingTitle: string | null = null;
    try {
      const pRaw = localStorage.getItem("pending_quiz_attempt");
      if (pRaw) {
        const p = JSON.parse(pRaw);
        pendingSlug = p?.slug || null;
        pendingTitle = p?.quizTitle || null;
      }
    } catch {}

    ctx = startQuizRegContext({
      entrySource:
        extra.entrySource ||
        (onQuizPage ? "quiz_page_navbar" : hasPendingAttempt ? "pending_quiz_claim" : "quiz_guest_return"),
      quizSlug: extra.quizSlug ?? pendingSlug ?? (path.startsWith("/quizzes/") ? path.replace("/quizzes/", "").split("/")[0] : null),
      quizTitle: extra.quizTitle ?? pendingTitle ?? null,
      guestSessionId: extra.guestSessionId || localStorage.getItem("quiz_guest_id"),
    });
  } else if (extra.entrySource || extra.quizSlug || extra.quizTitle) {
    ctx = startQuizRegContext({
      entrySource: extra.entrySource || ctx.entrySource,
      quizSlug: extra.quizSlug ?? ctx.quizSlug,
      quizTitle: extra.quizTitle ?? ctx.quizTitle,
      guestSessionId: extra.guestSessionId ?? ctx.guestSessionId,
    });
  }

  sendQuizAnalytics(
    {
      kind: "registration_funnel",
      funnelToken: ctx.funnelToken,
      guestSessionId: ctx.guestSessionId,
      quizSlug: ctx.quizSlug,
      quizTitle: ctx.quizTitle,
      entrySource: ctx.entrySource,
      step,
      ...extra,
    },
    useBeacon
  );

  return ctx;
}

export function trackQuickPushEvent(
  eventType:
    | "push_prompt_shown"
    | "push_prompt_allow"
    | "push_prompt_dismiss"
    | "quick_quiz_notif_opened"
    | "quick_quiz_card_shown"
    | "quick_quiz_answer"
    | "quick_quiz_limit_reached"
    | "quick_quiz_scorecard_shared",
  metadata: Record<string, any> = {},
  questionId?: string | null
): void {
  if (typeof window === "undefined") return;
  const actor = getAnalyticsActor();
  trackEvent(eventType, {
    ...metadata,
    visitor_type: actor.visitorType,
  });
  sendQuizAnalytics({
    kind: "quick_push_event",
    eventType,
    questionId: questionId || null,
    userId: actor.userId,
    userRole: actor.userRole,
    metadata: {
      ...metadata,
      visitorType: actor.visitorType,
    },
  });
}
