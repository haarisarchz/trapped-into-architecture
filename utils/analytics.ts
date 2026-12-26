// Centralized Analytics Event Tracking & Universal Visitor Attribution Helpers
import { isInternalAdminRole, isPreservedEngagementAction } from "@/lib/analyticsRoles";

export { isInternalAdminRole, isPreservedEngagementAction };

export function trackEvent(eventName: string, params: Record<string, any> = {}) {
  if (typeof window !== "undefined") {
    try {
      const lower = String(eventName || "").toLowerCase();
      const preserve =
        lower === "save_click" ||
        lower.includes("bookmark") ||
        lower.includes("favorite") ||
        lower.includes("like");
      if (!preserve && isExcludedAdminVisitor()) return;
      if ((window as any).gtag) {
        (window as any).gtag("event", eventName, params);
      }
    } catch (e) {
      console.warn("Analytics event error:", e);
    }
  }
}

export function getAnalyticsActor(): {
  userId: string | null;
  visitorType: "registered" | "guest";
  displayName: string | null;
  userRole: string;
  userProfession: string | null;
  guestSessionId: string;
} {
  if (typeof window === "undefined") {
    return {
      userId: null,
      visitorType: "guest",
      displayName: null,
      userRole: "guest",
      userProfession: null,
      guestSessionId: "ssr",
    };
  }

  let userId: string | null = null;
  let displayName: string | null = null;
  let userRole = "guest";
  let userProfession: string | null = null;

  try {
    const rawUser = localStorage.getItem("currentUser");
    if (rawUser && rawUser !== "null") {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) {
        userId = String(parsed.id);
        displayName = parsed.displayName || parsed.fullName || parsed.full_name || parsed.username || null;
        userRole = parsed.role || "user";
        userProfession = parsed.profession || null;
      }
    }
  } catch {}

  let guestSessionId = "";
  try {
    guestSessionId = localStorage.getItem("tia_visitor_id") || localStorage.getItem("quiz_guest_id") || "";
    if (!guestSessionId) {
      guestSessionId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `g_${crypto.randomUUID()}`
          : `g_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem("tia_visitor_id", guestSessionId);
    }
  } catch {
    guestSessionId = `g_${Date.now()}`;
  }

  return {
    userId,
    visitorType: userId ? "registered" : "guest",
    displayName,
    userRole,
    userProfession,
    guestSessionId,
  };
}

export function isExcludedAdminVisitor(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.location.pathname.startsWith("/admin")) return true;
    const rawUser = localStorage.getItem("currentUser");
    if (rawUser && rawUser !== "null") {
      const user = JSON.parse(rawUser);
      if (isInternalAdminRole(user?.role)) return true;
    }
  } catch {}
  return false;
}

export function classifyPageArea(pathname: string): string {
  const p = (pathname || "/").split("?")[0].toLowerCase();
  if (p === "/" || p === "") return "Homepage";
  if (p.startsWith("/internships")) return "Internships";
  if (p.startsWith("/jobs") || p.startsWith("/j/")) return "Jobs";
  if (p.startsWith("/companies")) return "Companies";
  if (p.startsWith("/institutions") || p.startsWith("/compare-institutions")) return "Institutions";
  if (p.startsWith("/exams") || p.startsWith("/practice-exams")) return "Exam Resources";
  if (p.startsWith("/quizzes")) return "Quizzes";
  if (
    p.startsWith("/post-job") ||
    p.startsWith("/post-a-job") ||
    p.startsWith("/contact") ||
    p.startsWith("/subscriptions") ||
    p.startsWith("/unsubscribe") ||
    p.startsWith("/verify-") ||
    p.startsWith("/reset-password") ||
    p.startsWith("/unavailable") ||
    p.startsWith("/privacy-policy")
  ) {
    return "Buttons & Inquiries";
  }
  if (
    p.startsWith("/resources") ||
    p.startsWith("/landmarks") ||
    p.startsWith("/news-feed") ||
    p.startsWith("/leaderboard") ||
    p.startsWith("/badges-and-perks") ||
    p.startsWith("/about") ||
    p.startsWith("/career-advice") ||
    p.startsWith("/resume-tips") ||
    p.startsWith("/individuals") ||
    p.startsWith("/profile")
  ) {
    return "Resources & Community";
  }
  return "Other Pages";
}

export function parseDeviceInfo(): {
  deviceType: "Mobile Phone" | "Tablet" | "Laptop / Desktop";
  browserName: string;
  osName: string;
} {
  if (typeof navigator === "undefined") {
    return { deviceType: "Laptop / Desktop", browserName: "Unknown", osName: "Unknown" };
  }
  const ua = navigator.userAgent || "";
  const lower = ua.toLowerCase();

  const isTablet = /ipad|tablet|(android(?!.*mobile))/i.test(ua);
  const isMobile = /iphone|ipod|android.*mobile|windows phone|blackberry|mobile/i.test(lower);
  const deviceType = isTablet ? "Tablet" : isMobile ? "Mobile Phone" : "Laptop / Desktop";

  let osName = "Other OS";
  if (/iphone|ipad|ipod/i.test(lower)) osName = "iOS";
  else if (/android/i.test(lower)) osName = "Android";
  else if (/windows/i.test(lower)) osName = "Windows";
  else if (/mac os|macintosh/i.test(lower)) osName = "macOS";
  else if (/linux/i.test(lower)) osName = "Linux";

  let browserName = "Browser";
  if (/instagram/i.test(lower)) browserName = "Instagram App";
  else if (/fban|fbav/i.test(lower)) browserName = "Facebook App";
  else if (/whatsapp/i.test(lower)) browserName = "WhatsApp App";
  else if (/linkedinapp/i.test(lower)) browserName = "LinkedIn App";
  else if (/edg\//i.test(lower)) browserName = "Edge";
  else if (/opr\/|opera/i.test(lower)) browserName = "Opera";
  else if (/chrome|crios/i.test(lower)) browserName = "Chrome";
  else if (/firefox|fxios/i.test(lower)) browserName = "Firefox";
  else if (/safari/i.test(lower)) browserName = "Safari";

  return { deviceType, browserName, osName };
}

function classifyAiEngine(raw: string): string | null {
  const s = (raw || "").toLowerCase();
  if (!s) return null;
  if (s.includes("chatgpt") || s.includes("openai.com")) return "ChatGPT";
  if (s.includes("perplexity")) return "Perplexity AI";
  if (s.includes("claude.ai") || s.includes("anthropic")) return "Claude AI";
  if (s.includes("gemini.google") || s.includes("bard.google")) return "Google Gemini";
  if (s.includes("copilot.microsoft")) return "Microsoft Copilot";
  return null;
}

export function resolveTrafficChannel(
  referrerUrl: string,
  utmSource: string | null,
  uaLower: string
): { channel: string; referrerDomain: string | null } {
  let refDomain: string | null = null;
  if (referrerUrl) {
    try {
      const u = new URL(referrerUrl);
      refDomain = u.hostname.replace(/^www\./, "").toLowerCase();
    } catch {}
  }

  const currentHost =
    typeof window !== "undefined" ? window.location.hostname.replace(/^www\./, "").toLowerCase() : "";

  if (utmSource) {
    const s = utmSource.toLowerCase();
    const aiName = classifyAiEngine(s);
    if (aiName) return { channel: `AI Referral (${aiName})`, referrerDomain: refDomain };
    if (s.includes("whatsapp") || s === "wa") return { channel: "WhatsApp", referrerDomain: refDomain };
    if (s.includes("instagram") || s === "ig") return { channel: "Instagram", referrerDomain: refDomain };
    if (s.includes("linkedin") || s === "li") return { channel: "LinkedIn", referrerDomain: refDomain };
    if (s.includes("facebook") || s === "fb") return { channel: "Facebook", referrerDomain: refDomain };
    if (s.includes("telegram") || s === "tg") return { channel: "Telegram", referrerDomain: refDomain };
    if (s.includes("google_jobs")) return { channel: "Google Jobs", referrerDomain: refDomain };
    if (s.includes("google")) return { channel: "Google Search", referrerDomain: refDomain };
    if (s.includes("twitter") || s === "x") return { channel: "X / Twitter", referrerDomain: refDomain };
    if (s.includes("email") || s.includes("newsletter")) return { channel: "Email / Newsletter", referrerDomain: refDomain };
    return { channel: `Campaign (${utmSource})`, referrerDomain: refDomain };
  }

  if (uaLower.includes("whatsapp")) return { channel: "WhatsApp", referrerDomain: refDomain };
  if (uaLower.includes("instagram")) return { channel: "Instagram", referrerDomain: refDomain };
  if (uaLower.includes("linkedinapp")) return { channel: "LinkedIn", referrerDomain: refDomain };
  if (uaLower.includes("fban") || uaLower.includes("fbav")) return { channel: "Facebook", referrerDomain: refDomain };

  if (refDomain) {
    if (currentHost && (refDomain === currentHost || refDomain.endsWith(`.${currentHost}`))) {
      return { channel: "Internal Navigation", referrerDomain: refDomain };
    }
    const aiFromRef = classifyAiEngine(refDomain);
    if (aiFromRef) return { channel: `AI Referral (${aiFromRef})`, referrerDomain: refDomain };
    if (refDomain.includes("whatsapp") || refDomain === "wa.me") return { channel: "WhatsApp", referrerDomain: refDomain };
    if (refDomain.includes("instagram")) return { channel: "Instagram", referrerDomain: refDomain };
    if (refDomain.includes("google")) return { channel: "Google Search", referrerDomain: refDomain };
    if (refDomain.includes("bing.com") || refDomain.includes("duckduckgo") || refDomain.includes("yahoo.")) {
      return { channel: "Search Engine", referrerDomain: refDomain };
    }
    if (refDomain.includes("linkedin") || refDomain === "lnkd.in") return { channel: "LinkedIn", referrerDomain: refDomain };
    if (refDomain.includes("facebook") || refDomain === "fb.me") return { channel: "Facebook", referrerDomain: refDomain };
    if (refDomain.includes("t.co") || refDomain.includes("twitter") || refDomain === "x.com") {
      return { channel: "X / Twitter", referrerDomain: refDomain };
    }
    if (refDomain.includes("t.me") || refDomain.includes("telegram")) return { channel: "Telegram", referrerDomain: refDomain };
    if (refDomain.includes("youtube") || refDomain === "youtu.be") return { channel: "YouTube", referrerDomain: refDomain };
    return { channel: `Website (${refDomain})`, referrerDomain: refDomain };
  }

  return { channel: "Direct / Typed URL", referrerDomain: null };
}

const SESSION_ATTR_KEY = "tia_session_attribution_v1";
const LAST_TRIGGER_KEY = "tia_last_nav_trigger_v1";

export interface SessionAttribution {
  sessionId: string;
  sessionEntryChannel: string;
  sessionLandingPath: string;
  originChannel: string;
  referrerDomain: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  previousPath: string | null;
  entryTrigger: string | null;
  deviceType: string;
  browserName: string;
  osName: string;
}

export function setLastNavigationTrigger(triggerLabel: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      LAST_TRIGGER_KEY,
      JSON.stringify({ label: triggerLabel, at: Date.now(), from: window.location.pathname })
    );
  } catch {}
}

export function getSessionAttribution(overridePath?: string): SessionAttribution {
  const { deviceType, browserName, osName } = parseDeviceInfo();
  if (typeof window === "undefined") {
    return {
      sessionId: "ssr",
      sessionEntryChannel: "Direct / Typed URL",
      sessionLandingPath: "/",
      originChannel: "Direct / Typed URL",
      referrerDomain: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      previousPath: null,
      entryTrigger: null,
      deviceType,
      browserName,
      osName,
    };
  }

  const currentPath = overridePath || `${window.location.pathname}${window.location.search || ""}`;
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("utm_source");
  const utmMedium = params.get("utm_medium");
  const utmCampaign = params.get("utm_campaign");
  const refUrl = document.referrer || "";
  const uaLower = (navigator.userAgent || "").toLowerCase();

  const resolved = resolveTrafficChannel(refUrl, utmSource, uaLower);

  let stored: any = null;
  try {
    const raw = sessionStorage.getItem(SESSION_ATTR_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch {}

  let sessionId = stored?.sessionId;
  if (!sessionId) {
    sessionId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `ses_${crypto.randomUUID()}`
        : `ses_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  // Determine entry channel for the overall session
  let sessionEntryChannel = stored?.sessionEntryChannel || resolved.channel;
  let sessionLandingPath = stored?.sessionLandingPath || currentPath;

  // If a campaign UTM or external referrer shows up mid-session, refresh entry attribution
  if (stored && (utmSource || (resolved.channel !== "Internal Navigation" && resolved.channel !== "Direct / Typed URL"))) {
    sessionEntryChannel = resolved.channel;
  }

  // Read any CTA trigger clicked right before arriving here (within last 15s)
  let entryTrigger: string | null = null;
  try {
    const tRaw = sessionStorage.getItem(LAST_TRIGGER_KEY);
    if (tRaw) {
      const parsedT = JSON.parse(tRaw);
      if (parsedT?.label && Date.now() - Number(parsedT.at || 0) < 15000) {
        entryTrigger = parsedT.label;
      }
    }
  } catch {}

  if (!entryTrigger) {
    if (utmCampaign) entryTrigger = `Campaign: ${utmCampaign}`;
    else if (params.get("service")) entryTrigger = `Service Inquiry: ${params.get("service")}`;
    else if (params.get("search")) entryTrigger = `Search Filter: "${params.get("search")}"`;
    else if (stored?.lastPath && stored.lastPath !== currentPath) entryTrigger = `Came from ${stored.lastPath}`;
    else entryTrigger = resolved.channel === "Google Search" ? "Google Search Result" : `Opened via ${resolved.channel}`;
  }

  const previousPath = stored?.lastPath && stored.lastPath !== window.location.pathname ? stored.lastPath : null;

  const nextStored = {
    sessionId,
    sessionEntryChannel,
    sessionLandingPath,
    utmSource: utmSource || stored?.utmSource || null,
    utmMedium: utmMedium || stored?.utmMedium || null,
    utmCampaign: utmCampaign || stored?.utmCampaign || null,
    lastPath: window.location.pathname,
  };
  try {
    sessionStorage.setItem(SESSION_ATTR_KEY, JSON.stringify(nextStored));
  } catch {}

  return {
    sessionId,
    sessionEntryChannel,
    sessionLandingPath,
    originChannel: stored ? (utmSource ? resolved.channel : previousPath ? "Internal Navigation" : resolved.channel) : resolved.channel,
    referrerDomain: resolved.referrerDomain,
    // Record raw UTM tags only on hits that actually carried UTM query params (prevents internal clicks multiplying UTM counts)
    utmSource: utmSource || null,
    utmMedium: utmMedium || null,
    utmCampaign: utmCampaign || null,
    previousPath,
    entryTrigger,
    deviceType,
    browserName,
    osName,
  };
}

function postAnalyticsPayload(payload: Record<string, any>, useBeacon = false): void {
  if (typeof window === "undefined") return;
  const preserve =
    payload?.kind === "site_event" &&
    isPreservedEngagementAction(payload.eventCategory, payload.eventAction, payload.eventLabel);
  if (!preserve && isExcludedAdminVisitor()) return;
  try {
    const json = JSON.stringify(payload);
    if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([json], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/event", blob);
      return;
    }
    fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

let lastTrackedPathKey = "";
let lastTrackedAt = 0;

/**
 * Records a comprehensive page visit with Who, From Where, How, Why, and Which Area.
 */
export function trackPageVisit(pathname: string, search = ""): void {
  if (typeof window === "undefined") return;
  if (isExcludedAdminVisitor()) return;

  const fullPath = search ? `${pathname}?${search}` : pathname;
  const now = Date.now();
  if (fullPath === lastTrackedPathKey && now - lastTrackedAt < 2500) {
    return;
  }
  lastTrackedPathKey = fullPath;
  lastTrackedAt = now;

  const actor = getAnalyticsActor();
  const attr = getSessionAttribution(fullPath);
  const pageArea = classifyPageArea(pathname);
  const isEntryPage = !attr.previousPath;

  postAnalyticsPayload(
    {
      kind: "page_visit",
      sessionId: attr.sessionId,
      visitorId: actor.guestSessionId,
      userId: actor.userId,
      visitorType: actor.visitorType,
      visitorName: actor.displayName,
      userProfession: actor.userProfession,
      pagePath: pathname,
      pageArea,
      pageTitle: typeof document !== "undefined" ? document.title : null,
      referrerUrl: typeof document !== "undefined" ? document.referrer || null : null,
      referrerDomain: attr.referrerDomain,
      originChannel: attr.originChannel,
      sessionEntryChannel: attr.sessionEntryChannel,
      sessionLandingPath: attr.sessionLandingPath,
      previousPath: attr.previousPath,
      entryTrigger: attr.entryTrigger,
      utmSource: attr.utmSource,
      utmMedium: attr.utmMedium,
      utmCampaign: attr.utmCampaign,
      deviceType: attr.deviceType,
      browserName: attr.browserName,
      osName: attr.osName,
      isEntryPage,
    },
    false
  );
}

export interface SiteEventOptions {
  source?: string;
  targetPath?: string;
  meta?: Record<string, any>;
  gaEventName?: string;
  useBeacon?: boolean;
}

/**
 * Dual-tracks an event to Supabase (`site_events`) for instant dashboard inspection
 * and Google Analytics 4 (`gtag`). Never blocks navigation or throws errors.
 */
export function trackSiteEvent(
  eventCategory: string,
  eventAction: string,
  eventLabel: string,
  options: SiteEventOptions = {}
): void {
  if (typeof window === "undefined") return;
  const preserve = isPreservedEngagementAction(eventCategory, eventAction, eventLabel);
  if (!preserve && isExcludedAdminVisitor()) return;

  const actor = getAnalyticsActor();
  const pagePath = window.location.pathname || "/";

  if (options.targetPath && options.targetPath.startsWith("/")) {
    setLastNavigationTrigger(`${options.source || eventCategory}: ${eventLabel}`);
  }

  trackEvent(options.gaEventName || `${eventCategory}_${eventAction}`, {
    category: eventCategory,
    action: eventAction,
    label: eventLabel,
    source: options.source || pagePath,
    target_path: options.targetPath || undefined,
  });

  postAnalyticsPayload(
    {
      kind: "site_event",
      eventCategory,
      eventAction,
      eventLabel,
      source: options.source || pagePath,
      targetPath: options.targetPath || null,
      pagePath,
      visitorType: actor.visitorType,
      userId: actor.userId,
      guestSessionId: actor.guestSessionId,
      meta: options.meta || {},
    },
    Boolean(options.useBeacon)
  );
}

export function trackNavClick(
  label: string,
  location: "navbar_desktop" | "navbar_mobile" | "footer",
  targetPath?: string
): void {
  const category = location === "footer" ? "footer" : "nav";
  const readableLoc =
    location === "navbar_desktop" ? "Navbar (Desktop)" : location === "navbar_mobile" ? "Navbar (Mobile)" : "Footer";
  setLastNavigationTrigger(`${readableLoc} → ${label}`);
  trackSiteEvent(category, "click", label, {
    source: location,
    targetPath,
    gaEventName: location === "footer" ? "footer_nav_click" : "navbar_nav_click",
    useBeacon: true,
  });
}

export function trackHomeCta(
  section: string,
  label: string,
  targetPath?: string,
  meta?: Record<string, any>
): void {
  setLastNavigationTrigger(`Homepage → ${label}`);
  trackSiteEvent("home_cta", "click", label, {
    source: section,
    targetPath,
    meta,
    gaEventName: "home_cta_click",
    useBeacon: Boolean(targetPath),
  });
}

export function trackOutboundClick(label: string, url: string, source: string, meta?: Record<string, any>): void {
  trackSiteEvent("outbound", "click", label, {
    source,
    targetPath: url,
    meta,
    gaEventName: "outbound_link_click",
    useBeacon: true,
  });
}

export function sendExamAnalytics(payload: Record<string, any>, useBeacon = false): void {
  const attr = getSessionAttribution();
  postAnalyticsPayload(
    {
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
    },
    useBeacon
  );
}
