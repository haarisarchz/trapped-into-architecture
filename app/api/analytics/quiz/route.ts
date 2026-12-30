import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminActor } from "@/lib/adminAnalyticsExclusion";

export const dynamic = "force-dynamic";

const STEP_RANK: Record<string, number> = {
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

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";
  return createClient(url, key);
}

export async function POST(request: Request) {
  try {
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
    const { kind } = body;

    if (kind === "attempt_start") {
      const {
        attemptToken,
        quizId,
        quizSlug,
        quizTitle,
        userId,
        guestSessionId,
        playerType,
        displayName,
        userRole,
        gameMode,
        difficulty,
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

      if (!attemptToken || !quizSlug) {
        return NextResponse.json({ ok: false, error: "Missing attemptToken or quizSlug" }, { status: 400 });
      }

      if (await isAdminActor(sb, userId, userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const basePayload: Record<string, any> = {
        attempt_token: attemptToken,
        quiz_id: quizId || null,
        quiz_slug: quizSlug,
        quiz_title: quizTitle || quizSlug,
        user_id: userId || null,
        guest_session_id: guestSessionId || null,
        player_type: playerType === "registered" || userId ? "registered" : "guest",
        display_name: displayName || null,
        user_role: userRole || (userId ? "user" : "guest"),
        game_mode: gameMode || "challenge",
        difficulty: difficulty || "medium",
        total_questions: Number(totalQuestions) || 20,
        questions_answered: 0,
        last_question_index: 1,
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

      let { error } = await sb.from("quiz_attempts").upsert(fullPayload, { onConflict: "attempt_token" });
      if (error && String(error.message || "").toLowerCase().includes("column")) {
        const retry = await sb.from("quiz_attempts").upsert(basePayload, { onConflict: "attempt_token" });
        error = retry.error;
      }

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "attempt_progress" || kind === "attempt_abandon") {
      const { attemptToken, questionsAnswered, lastQuestionIndex, timeTakenSeconds } = body;
      if (!attemptToken) {
        return NextResponse.json({ ok: false }, { status: 400 });
      }

      if (await isAdminActor(sb, body.userId, body.userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const { data: existing } = await sb
        .from("quiz_attempts")
        .select("status, questions_answered, last_question_index")
        .eq("attempt_token", attemptToken)
        .maybeSingle();

      // Never overwrite a completed attempt with progress/abandon
      if (existing?.status === "completed") {
        return NextResponse.json({ ok: true, skipped: "already_completed" });
      }

      const nextAnswered = Math.max(Number(existing?.questions_answered || 0), Number(questionsAnswered || 0));
      const nextLastQ = Math.max(Number(existing?.last_question_index || 1), Number(lastQuestionIndex || 1));

      const updateFields: Record<string, any> = {
        questions_answered: nextAnswered,
        last_question_index: nextLastQ,
        updated_at: new Date().toISOString(),
      };
      if (typeof timeTakenSeconds === "number" && timeTakenSeconds >= 0) {
        updateFields.time_taken_seconds = Math.round(timeTakenSeconds);
      }
      if (kind === "attempt_abandon") {
        updateFields.status = "abandoned";
      }

      const { error } = await sb
        .from("quiz_attempts")
        .update(updateFields)
        .eq("attempt_token", attemptToken);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "attempt_complete") {
      const {
        attemptToken,
        userId,
        displayName,
        userRole,
        questionsAnswered,
        lastQuestionIndex,
        score,
        accuracy,
        points,
        cluesUsed,
        timeTakenSeconds,
        timedOut,
      } = body;

      if (!attemptToken) {
        return NextResponse.json({ ok: false }, { status: 400 });
      }

      if (await isAdminActor(sb, userId, userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const updateFields: Record<string, any> = {
        status: "completed",
        questions_answered: Number(questionsAnswered || 0),
        last_question_index: Number(lastQuestionIndex || questionsAnswered || 1),
        score: Number(score || 0),
        accuracy: Number(accuracy || 0),
        points: Number(points || 0),
        clues_used: Number(cluesUsed || 0),
        time_taken_seconds: Number(timeTakenSeconds || 0),
        timed_out: Boolean(timedOut),
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (userId) {
        updateFields.user_id = userId;
        updateFields.player_type = "registered";
      }
      if (displayName) updateFields.display_name = displayName;
      if (userRole) updateFields.user_role = userRole;

      const { error } = await sb
        .from("quiz_attempts")
        .update(updateFields)
        .eq("attempt_token", attemptToken);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "registration_funnel") {
      const {
        funnelToken,
        guestSessionId,
        quizSlug,
        quizTitle,
        entrySource,
        step,
        completed,
        emailVerified,
        scoresClaimed,
        lastFieldTouched,
        dropReason,
        userId,
        registeredName,
        registeredEmail,
        profession,
      } = body;

      if (!funnelToken || !step) {
        return NextResponse.json({ ok: false }, { status: 400 });
      }

      if (await isAdminActor(sb, userId, body.userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const { data: existing } = await sb
        .from("quiz_registration_funnel")
        .select("*")
        .eq("funnel_token", funnelToken)
        .maybeSingle();

      const prevRank = existing ? STEP_RANK[existing.highest_step] || 0 : 0;
      const newRank = STEP_RANK[step] || 0;
      const highestStep = newRank >= prevRank ? step : existing.highest_step;

      const payload: Record<string, any> = {
        funnel_token: funnelToken,
        guest_session_id: guestSessionId || existing?.guest_session_id || null,
        quiz_slug: quizSlug || existing?.quiz_slug || null,
        quiz_title: quizTitle || existing?.quiz_title || null,
        entry_source: entrySource || existing?.entry_source || "other",
        highest_step: highestStep,
        completed: Boolean(completed || existing?.completed),
        email_verified: Boolean(emailVerified || existing?.email_verified),
        scores_claimed: Boolean(scoresClaimed || existing?.scores_claimed),
        last_field_touched: lastFieldTouched || existing?.last_field_touched || null,
        drop_reason:
          completed || existing?.completed
            ? null
            : dropReason !== undefined
            ? dropReason
            : existing?.drop_reason || null,
        user_id: userId || existing?.user_id || null,
        registered_name: registeredName || existing?.registered_name || null,
        registered_email: registeredEmail || existing?.registered_email || null,
        profession: profession || existing?.profession || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await sb
        .from("quiz_registration_funnel")
        .upsert(payload, { onConflict: "funnel_token" });

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "quick_push_event") {
      const { eventType, questionId, userId, userRole, metadata } = body;
      if (!eventType) {
        return NextResponse.json({ ok: false, error: "Missing eventType" }, { status: 400 });
      }
      if (await isAdminActor(sb, userId, userRole)) {
        return NextResponse.json({ ok: true, skipped: "admin" });
      }

      const { error } = await sb.from("quiz_analytics_events").insert([
        {
          quiz_slug: "daily-quick-quiz",
          question_id: questionId || null,
          event_type: String(eventType),
          metadata: {
            ...(metadata || {}),
            user_id: userId || null,
          },
        },
      ]);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 200 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Unknown event kind" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Server error" }, { status: 500 });
  }
}
