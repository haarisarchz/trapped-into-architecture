import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getTodayIstDateStr } from "@/lib/dailyQuiz";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const todayIst = getTodayIstDateStr();
    const istMidnightIso = new Date(`${todayIst}T00:00:00+05:30`).toISOString();

    // 1. Live Push Subscribers from push_subscriptions
    let totalSubscribers = 0;
    let guestSubscribers = 0;
    let registeredSubscribers = 0;
    let quizEnabled = 0;
    let jobsEnabled = 0;

    try {
      const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("user_id, allow_quizzes, allow_jobs");

      for (const s of subs || []) {
        totalSubscribers += 1;
        if (s.user_id) registeredSubscribers += 1;
        else guestSubscribers += 1;
        if (s.allow_quizzes) quizEnabled += 1;
        if (s.allow_jobs) jobsEnabled += 1;
      }
    } catch {
      // Table may not exist yet
    }

    // 2. Funnel events from quiz_analytics_events (total + today IST)
    let promptShown = 0;
    let promptAllow = 0;
    let promptDismiss = 0;
    let notifOpened = 0;
    let cardShown = 0;
    let answersTotal = 0;
    let answersToday = 0;
    let limitsReached = 0;
    let scorecardShares = 0;

    try {
      const { data: events } = await supabaseAdmin
        .from("quiz_analytics_events")
        .select("event_type, created_at")
        .eq("quiz_slug", "daily-quick-quiz")
        .order("created_at", { ascending: false })
        .limit(2000);

      for (const ev of events || []) {
        const isToday = ev.created_at && ev.created_at >= istMidnightIso;
        switch (ev.event_type) {
          case "push_prompt_shown":
            promptShown += 1;
            break;
          case "push_prompt_allow":
            promptAllow += 1;
            break;
          case "push_prompt_dismiss":
            promptDismiss += 1;
            break;
          case "quick_quiz_notif_opened":
            notifOpened += 1;
            break;
          case "quick_quiz_card_shown":
            cardShown += 1;
            break;
          case "quick_quiz_answer":
            answersTotal += 1;
            if (isToday) answersToday += 1;
            break;
          case "quick_quiz_limit_reached":
            limitsReached += 1;
            break;
          case "quick_quiz_scorecard_shared":
            scorecardShares += 1;
            break;
        }
      }
    } catch {
      // Ignore if table unavailable
    }

    return NextResponse.json({
      ok: true,
      subscribers: {
        total: totalSubscribers,
        guests: guestSubscribers,
        registered: registeredSubscribers,
        quizEnabled,
        jobsEnabled,
      },
      funnel: {
        promptShown,
        promptAllow,
        promptDismiss,
        allowRatePct: promptShown > 0 ? Math.round((promptAllow / promptShown) * 100) : 0,
        notifOpened,
        cardShown,
        answersTotal,
        answersToday,
        limitsReached,
        scorecardShares,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load push summary" },
      { status: 500 }
    );
  }
}
