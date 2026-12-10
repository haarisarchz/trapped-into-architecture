// Centralized Analytics Event Tracking Helpers (GA4 + Supabase Instant Site Inspection)

export function trackEvent(eventName: string, params: Record<string, any> = {}) {
  if (typeof window !== "undefined") {
    try {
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
  guestSessionId: string;
} {
  if (typeof window === "undefined") {
    return {
      userId: null,
      visitorType: "guest",
      displayName: null,
      userRole: "guest",
      guestSessionId: "ssr",
    };
  }

  let userId: string | null = null;
  let displayName: string | null = null;
  let userRole = "guest";

  try {
    const rawUser = localStorage.getItem("currentUser");
    if (rawUser && rawUser !== "null") {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) {
        userId = String(parsed.id);
        displayName = parsed.displayName || parsed.fullName || parsed.full_name || parsed.username || null;
        userRole = parsed.role || "user";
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
    guestSessionId,
  };
}

function postAnalyticsPayload(payload: Record<string, any>, useBeacon = false): void {
  if (typeof window === "undefined") return;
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

  const actor = getAnalyticsActor();
  const pagePath = window.location.pathname || "/";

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
  postAnalyticsPayload(payload, useBeacon);
}
