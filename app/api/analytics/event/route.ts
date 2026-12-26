import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminActor, isPreservedEngagementAction } from "@/lib/adminAnalyticsExclusion";

export const dynamic = "force-dynamic";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";
  return createClient(url, key);
}

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|bingpreview|headlesschrome|phantomjs|python-requests|curl\/|wget\/|lighthouse|pagespeed|petalbot|semrush|ahrefs|mj12bot/i;

export async function POST(request: Request) {
  try {
    const userAgent = request.headers.get("user-agent") || "";
    if (BOT_UA_PATTERN.test(userAgent)) {
      return NextResponse.json({ ok: true, skipped: "bot" });
    }

    const rawText = await request.text();
    if (!rawText) {
      return NextResponse.json({ ok: false, error: "Empty body" }, { status: 400 });
    }

    let body: any;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    const sb = getSupabaseClient();
    const kind = body.kind || "site_event";

    if (kind === "page_visit") {
      const {
        sessionId,
        visitorId,
        userId,
        visitorType,
        visitorName,
        userProfession,
        pagePath,
        pageArea,
        pageTitle,
        referrerUrl,
        referrerDomain,
        originChannel,
        sessionEntryChannel,
        sessionLandingPath,
        previousPath,
        entryTrigger,
        utmSource,
        utmMedium,
        utmCampaign,
        deviceType,
        browserName,
        osName,
        isEntryPage,
      } = body;

      if (!sessionId || !pagePath || !pageArea) {
        return NextResponse.json({ ok: false, error: "Missing sessionId, pagePath or pageArea" }, { status: 400 });
      }

      if (String(pagePath).startsWith("/admin") || (await isAdminActor(sb, userId, body.userRole))) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const { error } = await sb.from("page_visits").insert({
        session_id: String(sessionId).slice(0, 120),
        visitor_id: visitorId ? String(visitorId).slice(0, 120) : null,
        user_id: userId || null,
        visitor_type: visitorType === "registered" || userId ? "registered" : "guest",
        visitor_name: visitorName ? String(visitorName).slice(0, 120) : null,
        user_profession: userProfession ? String(userProfession).slice(0, 120) : null,
        page_path: String(pagePath).slice(0, 400),
        page_area: String(pageArea).slice(0, 100),
        page_title: pageTitle ? String(pageTitle).slice(0, 200) : null,
        referrer_url: referrerUrl ? String(referrerUrl).slice(0, 500) : null,
        referrer_domain: referrerDomain ? String(referrerDomain).slice(0, 160) : null,
        origin_channel: String(originChannel || "Direct / Typed URL").slice(0, 100),
        session_entry_channel: sessionEntryChannel ? String(sessionEntryChannel).slice(0, 100) : null,
        session_landing_path: sessionLandingPath ? String(sessionLandingPath).slice(0, 300) : null,
        previous_path: previousPath ? String(previousPath).slice(0, 300) : null,
        entry_trigger: entryTrigger ? String(entryTrigger).slice(0, 250) : null,
        utm_source: utmSource ? String(utmSource).slice(0, 100) : null,
        utm_medium: utmMedium ? String(utmMedium).slice(0, 100) : null,
        utm_campaign: utmCampaign ? String(utmCampaign).slice(0, 150) : null,
        device_type: String(deviceType || "Mobile Phone").slice(0, 60),
        browser_name: browserName ? String(browserName).slice(0, 60) : null,
        os_name: osName ? String(osName).slice(0, 60) : null,
        is_entry_page: Boolean(isEntryPage),
      });

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "site_event") {
      const {
        eventCategory,
        eventAction,
        eventLabel,
        source,
        targetPath,
        pagePath,
        visitorType,
        userId,
        guestSessionId,
        meta,
      } = body;

      if (!eventCategory || !eventLabel) {
        return NextResponse.json({ ok: false, error: "Missing eventCategory or eventLabel" }, { status: 400 });
      }

      if (
        !isPreservedEngagementAction(eventCategory, eventAction, eventLabel) &&
        (String(pagePath || "").startsWith("/admin") || (await isAdminActor(sb, userId, body.userRole)))
      ) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const { error } = await sb.from("site_events").insert({
        event_category: String(eventCategory).slice(0, 80),
        event_action: String(eventAction || "click").slice(0, 60),
        event_label: String(eventLabel).slice(0, 160),
        source: source ? String(source).slice(0, 120) : null,
        target_path: targetPath ? String(targetPath).slice(0, 500) : null,
        page_path: pagePath ? String(pagePath).slice(0, 300) : null,
        visitor_type: visitorType === "registered" || userId ? "registered" : "guest",
        user_id: userId || null,
        guest_session_id: guestSessionId ? String(guestSessionId).slice(0, 120) : null,
        meta: meta && typeof meta === "object" ? meta : {},
      });

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "exam_start") {
      const {
        attemptToken,
        examSlug,
        examTitle,
        userId,
        guestSessionId,
        playerType,
        displayName,
        userRole,
        mode,
        topicCategory,
        totalQuestions,
        originChannel,
        referrerDomain,
        sessionLandingPath,
        previousPath,
        entryTrigger,
        deviceType,
        browserName,
        osName,
        utmSource,
        utmCampaign,
      } = body;

      if (!attemptToken || !examSlug) {
        return NextResponse.json({ ok: false, error: "Missing attemptToken or examSlug" }, { status: 400 });
      }

      if (await isAdminActor(sb, userId, userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const basePayload: Record<string, any> = {
        attempt_token: attemptToken,
        exam_slug: examSlug,
        exam_title: examTitle || examSlug.toUpperCase(),
        user_id: userId || null,
        guest_session_id: guestSessionId || null,
        player_type: playerType === "registered" || userId ? "registered" : "guest",
        display_name: displayName || null,
        user_role: userRole || (userId ? "user" : "guest"),
        mode: mode === "topic" ? "topic" : "mock",
        topic_category: topicCategory || null,
        total_questions: Number(totalQuestions) || 0,
        questions_answered: 0,
        correct_count: 0,
        accuracy: 0,
        time_taken_seconds: 0,
        status: "started",
        started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const fullPayload = {
        ...basePayload,
        origin_channel: originChannel || null,
        referrer_domain: referrerDomain || null,
        session_landing_path: sessionLandingPath || null,
        previous_path: previousPath || null,
        entry_trigger: entryTrigger || null,
        device_type: deviceType || null,
        browser_name: browserName || null,
        os_name: osName || null,
        utm_source: utmSource || null,
        utm_campaign: utmCampaign || null,
      };

      let { error } = await sb.from("exam_attempts").upsert(fullPayload, { onConflict: "attempt_token" });
      if (error && String(error.message || "").toLowerCase().includes("column")) {
        const retry = await sb.from("exam_attempts").upsert(basePayload, { onConflict: "attempt_token" });
        error = retry.error;
      }

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "exam_progress" || kind === "exam_abandon") {
      const { attemptToken, questionsAnswered, correctCount, accuracy, timeTakenSeconds } = body;
      if (!attemptToken) {
        return NextResponse.json({ ok: false }, { status: 400 });
      }

      if (await isAdminActor(sb, body.userId, body.userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const { data: existing } = await sb
        .from("exam_attempts")
        .select("status, questions_answered, correct_count")
        .eq("attempt_token", attemptToken)
        .maybeSingle();

      if (existing?.status === "completed") {
        return NextResponse.json({ ok: true, skipped: "already_completed" });
      }

      const updateFields: Record<string, any> = {
        questions_answered: Math.max(Number(existing?.questions_answered || 0), Number(questionsAnswered || 0)),
        correct_count: Math.max(Number(existing?.correct_count || 0), Number(correctCount || 0)),
        updated_at: new Date().toISOString(),
      };
      if (typeof accuracy === "number") updateFields.accuracy = Math.round(accuracy * 10) / 10;
      if (typeof timeTakenSeconds === "number" && timeTakenSeconds >= 0) {
        updateFields.time_taken_seconds = Math.round(timeTakenSeconds);
      }
      if (kind === "exam_abandon") {
        updateFields.status = "abandoned";
      }

      const { error } = await sb
        .from("exam_attempts")
        .update(updateFields)
        .eq("attempt_token", attemptToken);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "exam_complete") {
      const {
        attemptToken,
        userId,
        displayName,
        userRole,
        questionsAnswered,
        totalQuestions,
        correctCount,
        accuracy,
        timeTakenSeconds,
        timedOut,
      } = body;

      if (!attemptToken) {
        return NextResponse.json({ ok: false }, { status: 400 });
      }

      if (await isAdminActor(sb, body.userId, body.userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const updateFields: Record<string, any> = {
        status: "completed",
        questions_answered: Number(questionsAnswered || 0),
        correct_count: Number(correctCount || 0),
        accuracy: Number(accuracy || 0),
        time_taken_seconds: Number(timeTakenSeconds || 0),
        timed_out: Boolean(timedOut),
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (typeof totalQuestions === "number" && totalQuestions > 0) {
        updateFields.total_questions = totalQuestions;
      }
      if (userId) {
        updateFields.user_id = userId;
        updateFields.player_type = "registered";
      }
      if (displayName) updateFields.display_name = displayName;
      if (userRole) updateFields.user_role = userRole;

      const { error } = await sb
        .from("exam_attempts")
        .update(updateFields)
        .eq("attempt_token", attemptToken);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Unknown kind" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Server error" }, { status: 500 });
  }
}
