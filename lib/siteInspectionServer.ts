import type { SupabaseClient } from "@supabase/supabase-js";
import { classifyPageArea } from "@/utils/analytics";
import { isInternalAdminRole, isPreservedEngagementAction } from "./analyticsRoles";
import { decodeUuid } from "@/utils/jobUrl";

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const msg = String(error.message || "").toLowerCase();
  return error.code === "42P01" || msg.includes("does not exist") || msg.includes("could not find the table");
}

function normalizePageArea(pagePath?: string | null, storedArea?: string | null): string {
  if (pagePath) {
    const derived = classifyPageArea(pagePath);
    if (derived !== "Other Pages") return derived;
  }
  return storedArea || "Other Pages";
}

function sortedEntries<T extends { total: number }>(map: Map<string, T>, limit = 25): T[] {
  return Array.from(map.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/**
 * Aggregates granular button/section clicks, funnels, and NATA/exam prep attempts
 * from Supabase tables (`site_events` and `exam_attempts`) with graceful schema fallback.
 */
export async function buildSiteInspectionAnalytics(
  sb: SupabaseClient,
  sinceDate: string | null,
  untilDate: string | null,
  periodCompaniesCreated = 0
) {
  // 1-3. Fetch site_events, exam_attempts, and page_visits concurrently with explicit column projections
  let eventsQuery = sb
    .from("site_events")
    .select("event_category, event_action, event_label, source, target_path, page_path, user_id, meta")
    .order("created_at", { ascending: false })
    .limit(20000);
  if (sinceDate) eventsQuery = eventsQuery.gte("created_at", sinceDate);
  if (untilDate) eventsQuery = eventsQuery.lte("created_at", untilDate);

  let examQuery = sb
    .from("exam_attempts")
    .select("id, attempt_token, exam_slug, exam_title, mode, player_type, user_id, display_name, status, total_questions, questions_answered, correct_count, accuracy, time_taken_seconds, timed_out, origin_channel, device_type, browser_name, entry_trigger, previous_path, started_at, completed_at")
    .order("started_at", { ascending: false })
    .limit(5000);
  if (sinceDate) examQuery = examQuery.gte("started_at", sinceDate);
  if (untilDate) examQuery = examQuery.lte("started_at", untilDate);

  let pvQuery = sb
    .from("page_visits")
    .select("id, user_id, visitor_id, session_id, visitor_type, visitor_name, user_profession, page_path, page_area, origin_channel, session_entry_channel, session_landing_path, previous_path, entry_trigger, referrer_domain, utm_source, utm_campaign, device_type, browser_name, os_name, is_entry_page, created_at")
    .order("created_at", { ascending: false })
    .limit(20000);
  if (sinceDate) pvQuery = pvQuery.gte("created_at", sinceDate);
  if (untilDate) pvQuery = pvQuery.lte("created_at", untilDate);

  const [
    { data: eventsData, error: eventsErr },
    { data: examData, error: examErr },
    { data: pvData, error: pvErr },
  ] = await Promise.all([eventsQuery, examQuery, pvQuery]);

  const siteEventsReady = !isMissingTableError(eventsErr);
  const rawEvents = siteEventsReady && Array.isArray(eventsData) ? eventsData : [];

  const examAttemptsReady = !isMissingTableError(examErr);
  const rawExamRows = examAttemptsReady && Array.isArray(examData) ? examData : [];

  const pageVisitsReady = !isMissingTableError(pvErr);
  const rawPvRows = pageVisitsReady && Array.isArray(pvData) ? pvData : [];

  // Enrich registered names/emails on exam attempts & page_visits and resolve internal staff roles
  const userIds = new Set<string>();
  rawEvents.forEach((e: any) => {
    if (e.user_id) userIds.add(e.user_id);
  });
  rawExamRows.forEach((r: any) => {
    if (r.user_id) userIds.add(r.user_id);
  });
  rawPvRows.forEach((p: any) => {
    if (p.user_id) userIds.add(p.user_id);
  });
  const profileMap = new Map<string, any>();
  if (userIds.size > 0) {
    const { data: profilesData } = await sb
      .from("profiles")
      .select("id, username, full_name, display_name, email, profession, role")
      .in("id", Array.from(userIds));
    (profilesData || []).forEach((p: any) => profileMap.set(p.id, p));
  }

  const isAdminUid = (uid?: string | null) =>
    Boolean(uid && isInternalAdminRole(profileMap.get(uid)?.role));

  // Exclude logged-in admin/CEO browsing & UI inspection noise; preserve likes/favorites/bookmarks/saves
  const events = rawEvents.filter(
    (ev: any) =>
      isPreservedEngagementAction(ev.event_category, ev.event_action, ev.event_label) ||
      (!String(ev.page_path || "").startsWith("/admin") && !isAdminUid(ev.user_id))
  );
  const examRows = rawExamRows.filter((r: any) => !isAdminUid(r.user_id));
  const pvRows = rawPvRows.filter(
    (p: any) => !String(p.page_path || "").startsWith("/admin") && !isAdminUid(p.user_id)
  );

  // Aggregation maps
  const navbarMap = new Map<string, { label: string; desktop: number; mobile: number; total: number }>();
  const footerMap = new Map<string, { label: string; targetPath: string; total: number }>();
  const homeCtaMap = new Map<string, { label: string; section: string; targetPath: string; total: number }>();
  const outboundMap = new Map<string, { label: string; targetPath: string; source: string; total: number }>();

  const registerPractice = {
    pageViews: 0,
    unauthBlocked: 0,
    tierBlocked: 0,
    duplicateMatch: 0,
    duplicateClaimClicked: 0,
    submitAttempts: 0,
    createdCount: periodCompaniesCreated,
  };

  const claimStudio = {
    loggedOutPrompts: 0,
    loggedOutLoginClicks: 0,
    loggedOutRegisterClicks: 0,
    claimClicks: 0,
    verifiedCount: 0,
  };

  const serviceMap = new Map<string, { service: string; ctaClicks: number; formOpens: number; formSubmits: number; total: number }>();
  const ensureService = (svc: string) => {
    const key = svc || "general";
    if (!serviceMap.has(key)) {
      serviceMap.set(key, { service: key, ctaClicks: 0, formOpens: 0, formSubmits: 0, total: 0 });
    }
    return serviceMap.get(key)!;
  };
  let directMailClicks = 0;
  let directPhoneClicks = 0;
  let directWhatsAppClicks = 0;

  const institutions = {
    directoryViews: 0,
    detailViews: 0,
    compareAdds: 0,
    compareModalOpens: 0,
    comparePageViews: 0,
    mapToggles: 0,
    filterUses: 0,
  };
  const instFilterMap = new Map<string, { label: string; total: number }>();

  const landmarks = {
    catalogViews: 0,
    detailViews: 0,
    filterUses: 0,
  };

  const examUi = {
    examListViews: 0,
    examDetailViews: 0,
    tabSwitches: 0,
    topicAnswers: 0,
    mockStarts: 0,
    mockFinishes: 0,
    officialLinkClicks: 0,
  };
  const examTabMap = new Map<string, { label: string; total: number }>();

  const community = {
    chatOpens: 0,
    chatLeads: 0,
    chatMessages: 0,
    companyFavorites: 0,
    companyWebsites: 0,
    newsFeedViews: 0,
    newsFeedClicks: 0,
    leaderboardViews: 0,
    badgesViews: 0,
    alertCardClicks: 0,
  };

  let navClicks = 0;
  let footerClicks = 0;
  let homeCtaClicks = 0;
  let outboundClicks = 0;
  let portfolioClicks = 0;

  events.forEach((ev: any) => {
    const cat = ev.event_category || "";
    const act = ev.event_action || "click";
    const lbl = ev.event_label || "unknown";
    const src = ev.source || "";
    const target = ev.target_path || "";

    if (cat === "nav") {
      navClicks += 1;
      const cur = navbarMap.get(lbl) || { label: lbl, desktop: 0, mobile: 0, total: 0 };
      if (src.includes("mobile")) cur.mobile += 1;
      else cur.desktop += 1;
      cur.total += 1;
      navbarMap.set(lbl, cur);
    } else if (cat === "footer") {
      footerClicks += 1;
      const cur = footerMap.get(lbl) || { label: lbl, targetPath: target, total: 0 };
      cur.total += 1;
      footerMap.set(lbl, cur);
    } else if (cat === "home_cta") {
      homeCtaClicks += 1;
      const key = `${src}::${lbl}`;
      const cur = homeCtaMap.get(key) || { label: lbl, section: src || "homepage", targetPath: target, total: 0 };
      cur.total += 1;
      homeCtaMap.set(key, cur);
    } else if (cat === "outbound") {
      outboundClicks += 1;
      if (lbl.toLowerCase().includes("portfolio") || target.includes("thecosmofolio")) {
        portfolioClicks += 1;
      }
      const key = `${lbl}::${src}`;
      const cur = outboundMap.get(key) || { label: lbl, targetPath: target, source: src || "site", total: 0 };
      cur.total += 1;
      outboundMap.set(key, cur);
    } else if (cat === "register_practice") {
      if (act === "view") registerPractice.pageViews += 1;
      else if (lbl === "unauth_blocked") registerPractice.unauthBlocked += 1;
      else if (lbl === "silver_tier_blocked") registerPractice.tierBlocked += 1;
      else if (lbl === "duplicate_firm_detected") registerPractice.duplicateMatch += 1;
      else if (lbl === "duplicate_claim_redirect") registerPractice.duplicateClaimClicked += 1;
      else if (lbl === "form_submit") registerPractice.submitAttempts += 1;
      else if (lbl === "practice_created") registerPractice.createdCount = Math.max(registerPractice.createdCount, 0) + 1;
    } else if (cat === "claim_studio") {
      if (lbl === "logged_out_prompt_shown") claimStudio.loggedOutPrompts += 1;
      else if (lbl === "logged_out_login_click") claimStudio.loggedOutLoginClicks += 1;
      else if (lbl === "logged_out_register_click") claimStudio.loggedOutRegisterClicks += 1;
      else if (lbl === "claim_button_click") claimStudio.claimClicks += 1;
      else if (lbl === "claim_otp_verified") claimStudio.verifiedCount += 1;
    } else if (cat === "contact_service") {
      if (lbl === "direct_email") directMailClicks += 1;
      else if (lbl === "direct_phone") directPhoneClicks += 1;
      else if (lbl === "direct_whatsapp") directWhatsAppClicks += 1;
      else {
        const svcName = ev.meta?.service || lbl;
        const entry = ensureService(svcName);
        if (act === "cta_click") entry.ctaClicks += 1;
        else if (act === "view") entry.formOpens += 1;
        else if (act === "submit") entry.formSubmits += 1;
        entry.total += 1;
      }
    } else if (cat === "institutions") {
      if (lbl === "directory_view") institutions.directoryViews += 1;
      else if (lbl === "college_detail_view") institutions.detailViews += 1;
      else if (lbl === "compare_add") institutions.compareAdds += 1;
      else if (lbl === "compare_modal_open") institutions.compareModalOpens += 1;
      else if (lbl === "compare_page_view") institutions.comparePageViews += 1;
      else if (lbl === "map_view_toggle") institutions.mapToggles += 1;
      else if (act === "filter") {
        institutions.filterUses += 1;
        const cur = instFilterMap.get(lbl) || { label: lbl, total: 0 };
        cur.total += 1;
        instFilterMap.set(lbl, cur);
      }
    } else if (cat === "landmarks") {
      if (lbl === "catalog_view") landmarks.catalogViews += 1;
      else if (lbl === "landmark_detail_view") landmarks.detailViews += 1;
      else if (act === "filter") landmarks.filterUses += 1;
    } else if (cat === "exam_ui") {
      if (lbl === "exams_hub_view") examUi.examListViews += 1;
      else if (lbl === "exam_detail_view") examUi.examDetailViews += 1;
      else if (act === "tab_switch") {
        examUi.tabSwitches += 1;
        const tabName = ev.meta?.tab || lbl;
        const cur = examTabMap.get(tabName) || { label: tabName, total: 0 };
        cur.total += 1;
        examTabMap.set(tabName, cur);
      } else if (lbl === "topic_answer_submit") examUi.topicAnswers += 1;
      else if (lbl === "mock_test_start") examUi.mockStarts += 1;
      else if (lbl === "mock_test_finish") examUi.mockFinishes += 1;
      else if (lbl === "official_url_click") examUi.officialLinkClicks += 1;
    } else if (cat === "company_profile") {
      if (act === "favorite") community.companyFavorites += 1;
      else if (act === "outbound") community.companyWebsites += 1;
    } else if (cat === "chat") {
      if (lbl === "chat_opened") community.chatOpens += 1;
      else if (lbl === "chat_contact_saved") community.chatLeads += 1;
      else if (lbl === "chat_message_sent") community.chatMessages += 1;
    } else if (cat === "community") {
      if (lbl === "news_feed_view") community.newsFeedViews += 1;
      else if (lbl === "news_feed_click") community.newsFeedClicks += 1;
      else if (lbl === "leaderboard_view") community.leaderboardViews += 1;
      else if (lbl === "badges_perks_view") community.badgesViews += 1;
      else if (lbl === "job_alerts_card_click") community.alertCardClicks += 1;
    }
  });

  // If `periodCompaniesCreated` came from real `companies` DB count, use max of DB count and event count
  const createdFromEvent = events.filter((e: any) => e.event_category === "register_practice" && e.event_label === "practice_created").length;
  registerPractice.createdCount = Math.max(periodCompaniesCreated, createdFromEvent);

  // Aggregate exam_attempts (identical pattern to quiz_attempts)
  const STALE_MS = 2 * 60 * 60 * 1000;
  const nowMs = Date.now();
  const normalizedExamAttempts = examRows.map((row: any) => {
    const profile = row.user_id ? profileMap.get(row.user_id) : null;
    const isRegistered = row.player_type === "registered" || Boolean(row.user_id);
    const displayName =
      profile?.full_name ||
      profile?.display_name ||
      profile?.username ||
      row.display_name ||
      (isRegistered ? "Registered Candidate" : "Guest Candidate");
    const startedMs = row.started_at ? new Date(row.started_at).getTime() : 0;
    let status: "completed" | "abandoned" | "in_progress" = "completed";
    if (row.status === "completed") status = "completed";
    else if (row.status === "abandoned") status = "abandoned";
    else status = startedMs > 0 && nowMs - startedMs > STALE_MS ? "abandoned" : "in_progress";

    return {
      id: String(row.id),
      attemptToken: row.attempt_token,
      examSlug: row.exam_slug,
      examTitle: row.exam_title || row.exam_slug?.toUpperCase(),
      mode: row.mode === "topic" ? "topic" : "mock",
      playerType: isRegistered ? ("registered" as const) : ("guest" as const),
      displayName,
      status,
      totalQuestions: Number(row.total_questions || 0),
      questionsAnswered: Number(row.questions_answered || 0),
      correctCount: Number(row.correct_count || 0),
      accuracy: Number(row.accuracy || 0),
      timeTakenSeconds: Number(row.time_taken_seconds || 0),
      timedOut: Boolean(row.timed_out),
      originChannel: row.origin_channel || "Direct / Typed URL",
      deviceType: row.device_type || "Unknown Device",
      browserName: row.browser_name || null,
      entryTrigger: row.entry_trigger || null,
      previousPath: row.previous_path || null,
      timestamp: row.completed_at || row.started_at,
    };
  });

  const examCompleted = normalizedExamAttempts.filter((a) => a.status === "completed");
  const examAbandoned = normalizedExamAttempts.filter((a) => a.status === "abandoned");
  const examTried = normalizedExamAttempts.length;
  const avgExamAccuracy =
    examCompleted.length > 0
      ? Math.round((examCompleted.reduce((sum, a) => sum + a.accuracy, 0) / examCompleted.length) * 10) / 10
      : 0;

  const examOriginMap = new Map<string, { channel: string; tried: number; completed: number }>();
  normalizedExamAttempts.forEach((a) => {
    const ch = a.originChannel || "Direct / Typed URL";
    const cur = examOriginMap.get(ch) || { channel: ch, tried: 0, completed: 0 };
    cur.tried += 1;
    if (a.status === "completed") cur.completed += 1;
    examOriginMap.set(ch, cur);
  });
  const examByOriginChannel = Array.from(examOriginMap.values()).sort((a, b) => b.tried - a.tried);

  // Aggregate page_visits into Area Attribution + Channel-to-Area Matrix + Browsers + Live Visitor Journeys
  const areaMap = new Map<
    string,
    {
      area: string;
      totalVisits: number;
      visitorSet: Set<string>;
      registeredVisits: number;
      guestVisits: number;
      mobileVisits: number;
      desktopVisits: number;
      originMap: Map<string, number>;
      triggerMap: Map<string, number>;
      deviceMap: Map<string, number>;
      browserMap: Map<string, number>;
      deviceOnlyMap: Map<string, number>;
      pageMap: Map<string, number>;
    }
  >();

  const channelAreaMap = new Map<
    string,
    {
      channel: string;
      totalVisits: number;
      areaCounts: Map<string, number>;
    }
  >();

  const overallBrowserMap = new Map<string, number>();
  const overallDeviceMap = new Map<string, number>();
  const pageRawMap = new Map<
    string,
    { visits: number; lastVisited: string | null; originMap: Map<string, number>; browserMap: Map<string, number> }
  >();
  const jobPageRawMap = new Map<
    string,
    { visits: number; lastVisited: string | null; originMap: Map<string, number>; browserMap: Map<string, number> }
  >();
  const uniqueVisitorSet = new Set<string>();
  let pvRegisteredVisits = 0;
  let pvGuestVisits = 0;
  let pvMobileVisits = 0;
  let pvDesktopVisits = 0;

  pvRows.forEach((pv: any) => {
    const area = normalizePageArea(pv.page_path, pv.page_area);
    const effChannel = pv.session_entry_channel || pv.origin_channel || "Direct / Typed URL";
    const vKey = pv.user_id ? `u:${pv.user_id}` : `g:${pv.visitor_id || pv.session_id}`;
    uniqueVisitorSet.add(vKey);

    const isReg = pv.visitor_type === "registered" || Boolean(pv.user_id);
    if (isReg) pvRegisteredVisits += 1;
    else pvGuestVisits += 1;

    const dev = pv.device_type || "Mobile Phone";
    const browser = pv.browser_name || "Browser";
    const isMob = dev.toLowerCase().includes("mobile") || dev.toLowerCase().includes("tablet");
    if (isMob) pvMobileVisits += 1;
    else pvDesktopVisits += 1;

    overallBrowserMap.set(browser, (overallBrowserMap.get(browser) || 0) + 1);
    overallDeviceMap.set(dev, (overallDeviceMap.get(dev) || 0) + 1);

    if (!areaMap.has(area)) {
      areaMap.set(area, {
        area,
        totalVisits: 0,
        visitorSet: new Set<string>(),
        registeredVisits: 0,
        guestVisits: 0,
        mobileVisits: 0,
        desktopVisits: 0,
        originMap: new Map<string, number>(),
        triggerMap: new Map<string, number>(),
        deviceMap: new Map<string, number>(),
        browserMap: new Map<string, number>(),
        deviceOnlyMap: new Map<string, number>(),
        pageMap: new Map<string, number>(),
      });
    }
    const aObj = areaMap.get(area)!;
    aObj.totalVisits += 1;
    aObj.visitorSet.add(vKey);
    if (isReg) aObj.registeredVisits += 1;
    else aObj.guestVisits += 1;
    if (isMob) aObj.mobileVisits += 1;
    else aObj.desktopVisits += 1;

    aObj.originMap.set(effChannel, (aObj.originMap.get(effChannel) || 0) + 1);
    const trigLabel =
      pv.entry_trigger ||
      (pv.previous_path ? `Navigated from ${pv.previous_path}` : effChannel);
    aObj.triggerMap.set(trigLabel, (aObj.triggerMap.get(trigLabel) || 0) + 1);
    const devLabel = pv.browser_name ? `${dev} (${pv.browser_name})` : dev;
    aObj.deviceMap.set(devLabel, (aObj.deviceMap.get(devLabel) || 0) + 1);
    aObj.browserMap.set(browser, (aObj.browserMap.get(browser) || 0) + 1);
    aObj.deviceOnlyMap.set(dev, (aObj.deviceOnlyMap.get(dev) || 0) + 1);
    aObj.pageMap.set(pv.page_path || "/", (aObj.pageMap.get(pv.page_path || "/") || 0) + 1);

    // Normalize clean path for page-by-page attribution across all sections
    const cleanP = (String(pv.page_path || "/").split("?")[0].replace(/\/+$/, "") || "/").toLowerCase();
    const rawCleanP = String(pv.page_path || "/").split("?")[0].replace(/\/+$/, "") || "/";
    if (!pageRawMap.has(cleanP)) {
      pageRawMap.set(cleanP, {
        visits: 0,
        lastVisited: pv.created_at || null,
        originMap: new Map<string, number>(),
        browserMap: new Map<string, number>(),
      });
    }
    const pRaw = pageRawMap.get(cleanP)!;
    pRaw.visits += 1;
    if (pv.created_at && (!pRaw.lastVisited || new Date(pv.created_at) > new Date(pRaw.lastVisited))) {
      pRaw.lastVisited = pv.created_at;
    }
    pRaw.originMap.set(effChannel, (pRaw.originMap.get(effChannel) || 0) + 1);
    pRaw.browserMap.set(browser, (pRaw.browserMap.get(browser) || 0) + 1);

    // Track per-job-post attribution for /jobs/[id] (Base62 or UUID) and /j/[id]
    let jobIdMatch = "";
    if (rawCleanP.startsWith("/jobs/") && !cleanP.startsWith("/jobs/city/") && !cleanP.startsWith("/jobs/state/")) {
      const seg = rawCleanP.slice(6).split("/")[0];
      jobIdMatch = decodeUuid(seg) || seg;
    } else if (rawCleanP.startsWith("/j/")) {
      jobIdMatch = rawCleanP.slice(3).split("/")[0];
    }
    if (jobIdMatch) {
      if (!jobPageRawMap.has(jobIdMatch)) {
        jobPageRawMap.set(jobIdMatch, {
          visits: 0,
          lastVisited: pv.created_at || null,
          originMap: new Map<string, number>(),
          browserMap: new Map<string, number>(),
        });
      }
      const jp = jobPageRawMap.get(jobIdMatch)!;
      jp.visits += 1;
      if (pv.created_at && (!jp.lastVisited || new Date(pv.created_at) > new Date(jp.lastVisited))) {
        jp.lastVisited = pv.created_at;
      }
      jp.originMap.set(effChannel, (jp.originMap.get(effChannel) || 0) + 1);
      jp.browserMap.set(browser, (jp.browserMap.get(browser) || 0) + 1);
    }

    // Channel -> Area matrix
    if (!channelAreaMap.has(effChannel)) {
      channelAreaMap.set(effChannel, {
        channel: effChannel,
        totalVisits: 0,
        areaCounts: new Map<string, number>(),
      });
    }
    const cObj = channelAreaMap.get(effChannel)!;
    cObj.totalVisits += 1;
    cObj.areaCounts.set(area, (cObj.areaCounts.get(area) || 0) + 1);
  });

  const toTopList = (m: Map<string, number>, limit = 8) =>
    Array.from(m.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  const areaAttribution = Array.from(areaMap.values())
    .map((a) => {
      const topOrigins = toTopList(a.originMap, 6);
      const topBrowsers = toTopList(a.browserMap, 8);
      return {
        area: a.area,
        totalVisits: a.totalVisits,
        uniqueVisitors: a.visitorSet.size,
        registeredVisits: a.registeredVisits,
        guestVisits: a.guestVisits,
        mobilePct: a.totalVisits > 0 ? Math.round((a.mobileVisits / a.totalVisits) * 100) : 0,
        topSource: topOrigins[0]?.label || "—",
        topBrowser: topBrowsers[0]?.label || "—",
        topOrigins,
        topTriggers: toTopList(a.triggerMap, 6),
        topDevices: toTopList(a.deviceMap, 6),
        topBrowsers,
        deviceBreakdown: toTopList(a.deviceOnlyMap, 4),
        topPages: toTopList(a.pageMap, 12),
      };
    })
    .sort((a, b) => b.totalVisits - a.totalVisits);

  const channelToAreaBreakdown = Array.from(channelAreaMap.values())
    .map((c) => ({
      channel: c.channel,
      totalVisits: c.totalVisits,
      areas: Array.from(c.areaCounts.entries())
        .map(([area, count]) => ({ area, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    }))
    .sort((a, b) => b.totalVisits - a.totalVisits);

  const recentVisitorJourneys = pvRows.slice(0, 200).map((pv: any) => {
    const prof = pv.user_id ? profileMap.get(pv.user_id) : null;
    const isReg = pv.visitor_type === "registered" || Boolean(pv.user_id);
    const who =
      prof?.display_name ||
      prof?.full_name ||
      prof?.username ||
      pv.visitor_name ||
      (isReg ? "Registered Member" : `Guest Visitor`);
    return {
      id: String(pv.id),
      who,
      visitorType: isReg ? ("registered" as const) : ("guest" as const),
      visitorProfession: prof?.profession || pv.user_profession || (isReg ? "Registered User" : "Unregistered Visitor"),
      area: normalizePageArea(pv.page_path, pv.page_area),
      pagePath: pv.page_path || "/",
      originChannel: pv.origin_channel || "Direct / Typed URL",
      sessionEntryChannel: pv.session_entry_channel || pv.origin_channel || "Direct / Typed URL",
      sessionLandingPath: pv.session_landing_path || pv.page_path || "/",
      previousPath: pv.previous_path || null,
      entryTrigger: pv.entry_trigger || null,
      referrerDomain: pv.referrer_domain || null,
      utmSource: pv.utm_source || null,
      utmCampaign: pv.utm_campaign || null,
      deviceType: pv.device_type || "Mobile Phone",
      browserName: pv.browser_name || "Browser",
      osName: pv.os_name || "",
      isEntryPage: Boolean(pv.is_entry_page),
      timestamp: pv.created_at,
    };
  });

  const topChannelEntry = channelToAreaBreakdown[0];
  const topAreaEntry = areaAttribution[0];

  const trafficSummary = {
    pageVisitsReady,
    totalPageVisits: pvRows.length,
    uniqueVisitors: uniqueVisitorSet.size,
    registeredVisits: pvRegisteredVisits,
    guestVisits: pvGuestVisits,
    mobileVisits: pvMobileVisits,
    desktopVisits: pvDesktopVisits,
    mobilePct: pvRows.length > 0 ? Math.round((pvMobileVisits / pvRows.length) * 100) : 0,
    topChannel: topChannelEntry ? topChannelEntry.channel : "None yet",
    topChannelCount: topChannelEntry ? topChannelEntry.totalVisits : 0,
    topArea: topAreaEntry ? topAreaEntry.area : "None yet",
    topAreaCount: topAreaEntry ? topAreaEntry.totalVisits : 0,
  };

  const byExamMap = new Map<string, { slug: string; title: string; tried: number; completed: number; abandoned: number; avgAccuracy: number; accSum: number }>();
  normalizedExamAttempts.forEach((a) => {
    const cur = byExamMap.get(a.examSlug) || { slug: a.examSlug, title: a.examTitle, tried: 0, completed: 0, abandoned: 0, avgAccuracy: 0, accSum: 0 };
    cur.tried += 1;
    if (a.status === "completed") {
      cur.completed += 1;
      cur.accSum += a.accuracy;
    } else if (a.status === "abandoned") {
      cur.abandoned += 1;
    }
    byExamMap.set(a.examSlug, cur);
  });
  const byExam = Array.from(byExamMap.values())
    .map((e) => ({
      slug: e.slug,
      title: e.title,
      tried: e.tried,
      completed: e.completed,
      abandoned: e.abandoned,
      avgAccuracy: e.completed > 0 ? Math.round((e.accSum / e.completed) * 10) / 10 : 0,
    }))
    .sort((a, b) => b.tried - a.tried);

  const pageVisitStatsByPath: Record<
    string,
    { visits: number; lastVisited: string | null; topSource: string; topBrowser: string }
  > = {};
  pageRawMap.forEach((v, pathKey) => {
    pageVisitStatsByPath[pathKey] = {
      visits: v.visits,
      lastVisited: v.lastVisited,
      topSource: toTopList(v.originMap, 1)[0]?.label || "—",
      topBrowser: toTopList(v.browserMap, 1)[0]?.label || "—",
    };
  });

  const jobVisitStats: Record<
    string,
    { visits: number; lastVisited: string | null; topSource: string; topBrowser: string }
  > = {};
  jobPageRawMap.forEach((v, id) => {
    jobVisitStats[id] = {
      visits: v.visits,
      lastVisited: v.lastVisited,
      topSource: toTopList(v.originMap, 1)[0]?.label || "—",
      topBrowser: toTopList(v.browserMap, 1)[0]?.label || "—",
    };
  });

  return {
    schemaReady: {
      siteEventsReady,
      examAttemptsReady,
      pageVisitsReady,
    },
    trafficSummary,
    areaAttribution,
    overallBrowsers: toTopList(overallBrowserMap, 10),
    overallDevices: toTopList(overallDeviceMap, 4),
    pageVisitStatsByPath,
    jobVisitStats,
    channelToAreaBreakdown,
    recentVisitorJourneys,
    summary: {
      totalTrackedEvents: events.length,
      navClicks,
      footerClicks,
      homeCtaClicks,
      outboundClicks,
      portfolioClicks,
      registerPracticeViews: registerPractice.pageViews,
      institutionsActions:
        institutions.directoryViews +
        institutions.detailViews +
        institutions.compareAdds +
        institutions.compareModalOpens +
        institutions.comparePageViews +
        institutions.mapToggles +
        institutions.filterUses,
      landmarksActions: landmarks.catalogViews + landmarks.detailViews + landmarks.filterUses,
      examActivityCount: examTried + examUi.examDetailViews + examUi.topicAnswers + examUi.examListViews,
    },
    navbarBreakdown: sortedEntries(navbarMap, 25),
    footerBreakdown: sortedEntries(footerMap, 25),
    homeCtaBreakdown: sortedEntries(homeCtaMap, 30),
    outboundBreakdown: sortedEntries(outboundMap, 25),
    registerPracticeFunnel: registerPractice,
    claimStudioFunnel: claimStudio,
    contactServices: {
      services: Array.from(serviceMap.values()).sort((a, b) => b.total - a.total),
      directMailClicks,
      directPhoneClicks,
      directWhatsAppClicks,
    },
    institutionsStats: {
      ...institutions,
      topFilters: sortedEntries(instFilterMap, 12),
    },
    landmarksStats: landmarks,
    chatAndCommunity: community,
    examAnalytics: {
      examAttemptsReady,
      totalTried: examTried,
      totalCompleted: examCompleted.length,
      abandoned: examAbandoned.length,
      registeredCount: normalizedExamAttempts.filter((a) => a.playerType === "registered").length,
      guestCount: normalizedExamAttempts.filter((a) => a.playerType === "guest").length,
      avgAccuracy: avgExamAccuracy,
      completionRate: examTried > 0 ? Math.round((examCompleted.length / examTried) * 100) : 0,
      uiStats: examUi,
      tabBreakdown: sortedEntries(examTabMap, 10),
      byExam,
      byOriginChannel: examByOriginChannel,
      recentAttempts: normalizedExamAttempts.slice(0, 30),
    },
  };
}
