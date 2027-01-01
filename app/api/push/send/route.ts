import { NextRequest, NextResponse } from "next/server";
import * as webpush from "web-push";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getTodayIstDateStr } from "@/lib/dailyQuiz";
import { GET as runWeeklyDigest } from "@/app/api/cron/weekly-digest/route";
import { GET as runVerificationNudge } from "@/app/api/cron/verification-nudge/route";
import { sendPushToCeo } from "@/lib/pushCeo";

type PushMode = "test_quiz" | "daily_quiz" | "daily_jobs" | "weekly_reg_nudge";

function configureVapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    return false;
  }
  webpush.setVapidDetails(
    "mailto:notifications@trappedintoarchitecture.com",
    publicKey,
    privateKey
  );
  return true;
}

async function buildPayload(mode: PushMode) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";

  if (mode === "daily_jobs") {
    let jobCount = 0;
    let jobSummary = "New architecture jobs posted today. Tap to browse →";
    try {
      const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabaseAdmin
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .gte("created_at", sinceIso);

      if (typeof count === "number" && count > 0) {
        jobCount = count;
        jobSummary = `${count} new ${count === 1 ? "job" : "jobs"} posted today. Tap to browse →`;
      }
    } catch {
      // Fallback generic summary
    }

    return {
      title: "💼 Today's Architecture Jobs",
      body: jobSummary,
      image: `${siteUrl}/api/og/jobs-push?count=${jobCount}`,
      url: "/jobs",
      tag: "ti2a-daily-jobs",
      autoCloseMs: 20000,
    };
  }

  if (mode === "weekly_reg_nudge") {
    return {
      title: "🏅 Unlock Unlimited Quizzes & Architect Tiers",
      body: "Create your free TI2A profile in 30 seconds to play unlimited quizzes and save your rank.",
      url: "/register?source=push_nudge",
      tag: "ti2a-weekly-nudge",
    };
  }

  // test_quiz or daily_quiz (rotates daily across BOTH text-based and image-based questions)
  let pickedId = "";
  let questionText = "Which architect famously designed Fallingwater?";
  let imageUrl = `${siteUrl}/api/og/quiz-push?${new URLSearchParams({
    q: questionText,
    a: "Frank Lloyd Wright",
    b: "Le Corbusier",
    c: "Mies van der Rohe",
  }).toString()}`;

  try {
    const { data: questions } = await supabaseAdmin
      .from("quiz_questions")
      .select("id, question_text, media_url, options")
      .eq("question_type", "choose")
      .limit(200);

    const validQuestions = (questions || []).filter(
      (q: any) =>
        q?.question_text &&
        Array.isArray(q?.options) &&
        q.options.length >= 2
    );

    if (validQuestions.length > 0) {
      const dateStr = getTodayIstDateStr();
      let hash = 0;
      for (let i = 0; i < dateStr.length; i++) {
        hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
      }
      const picked = validQuestions[hash % validQuestions.length];
      pickedId = String(picked.id || "");
      questionText = String(picked.question_text).trim().slice(0, 115);

      let mediaAbsUrl = "";
      if (picked.media_url) {
        const rawMedia = String(picked.media_url).trim();
        mediaAbsUrl = rawMedia.startsWith("http")
          ? rawMedia
          : `${siteUrl}${rawMedia.startsWith("/") ? "" : "/"}${rawMedia}`;
      }

      const allTextOpts = picked.options.every((opt: any) => {
        const s = String(opt || "").trim();
        return s.length > 0 && !s.startsWith("/") && !s.startsWith("http");
      });

      const params = new URLSearchParams({ q: questionText });
      if (mediaAbsUrl) params.set("img", mediaAbsUrl);
      if (allTextOpts) {
        params.set("a", String(picked.options[0] || "").slice(0, 26));
        params.set("b", String(picked.options[1] || "").slice(0, 26));
        params.set("c", String(picked.options[2] || "").slice(0, 26));
      } else {
        params.set("visual", "1");
      }
      imageUrl = `${siteUrl}/api/og/quiz-push?${params.toString()}`;
    }
  } catch {
    // Fallback sample question
  }

  const quizTitles = [
    "🏛️ Play Today's Quiz",
    "🏛️ Have you completed today's quiz?",
    "🏛️ Quiz Challenge • TI2A",
  ];
  const todayStr = getTodayIstDateStr();
  const dayNum = Number(todayStr.split("-")[2] || "1");
  const dayIdx = dayNum % quizTitles.length;

  return {
    title:
      mode === "test_quiz"
        ? "⚡ TI2A Quick Quiz (Test)"
        : quizTitles[dayIdx],
    body: "Tap to Play Now →",
    image: imageUrl,
    url: pickedId ? `/quizzes/quick-daily?quick=1&qid=${encodeURIComponent(pickedId)}` : "/quizzes/quick-daily?quick=1",
    tag: "ti2a-daily-quiz",
    requireInteraction: true,
  };
}

async function executeSend(mode: PushMode, directSub?: any, targetEndpoint?: string) {
  const configured = configureVapid();
  if (!configured) {
    return NextResponse.json(
      { error: "VAPID keys are not configured in environment variables." },
      { status: 500 }
    );
  }

  const payload = await buildPayload(mode);
  const payloadStr = JSON.stringify(payload);

  const subscriptionsToSend: Array<{ endpoint: string; keys: { p256dh: string; auth: string } }> = [];

  if (directSub?.endpoint && directSub?.keys?.p256dh && directSub?.keys?.auth) {
    subscriptionsToSend.push({
      endpoint: directSub.endpoint,
      keys: {
        p256dh: directSub.keys.p256dh,
        auth: directSub.keys.auth,
      },
    });
  } else {
    let query = supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, user_id, allow_quizzes, allow_jobs");

    if (targetEndpoint) {
      query = query.eq("endpoint", targetEndpoint);
    } else if (mode === "daily_quiz") {
      query = query.eq("allow_quizzes", true);
    } else if (mode === "daily_jobs") {
      query = query.eq("allow_jobs", true);
    } else if (mode === "weekly_reg_nudge") {
      query = query.is("user_id", null).eq("allow_quizzes", false);
    }

    const { data, error } = await query;
    if (error) {
      const msg = error.message || "";
      if (error.code === "42P01" || msg.includes("push_subscriptions")) {
        return NextResponse.json({
          ok: true,
          sent: 0,
          note: "push_subscriptions table not migrated yet. Pass subscription object directly for local testing.",
          payload,
        });
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    for (const row of data || []) {
      if (row.endpoint && row.p256dh && row.auth) {
        subscriptionsToSend.push({
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        });
      }
    }
  }

  let sent = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];

  await Promise.all(
    subscriptionsToSend.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, payloadStr);
        sent += 1;
      } catch (err: any) {
        failed += 1;
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.length > 0) {
    try {
      await supabaseAdmin
        .from("push_subscriptions")
        .delete()
        .in("endpoint", expiredEndpoints);
    } catch {
      // Ignore cleanup error if table doesn't exist
    }
  }

  return NextResponse.json({
    ok: true,
    mode,
    sent,
    failed,
    cleanedExpired: expiredEndpoints.length,
    payload,
  });
}

function isAuthorizedBroadcast(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (cronSecret) {
    return authHeader === `Bearer ${cronSecret}`;
  }
  // In production, never allow unauthenticated broadcasts if CRON_SECRET is unset
  return process.env.NODE_ENV !== "production";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const mode = (body?.mode || "test_quiz") as PushMode;
    const hasDirectSub = Boolean(
      body?.subscription?.endpoint &&
        body?.subscription?.keys?.p256dh &&
        body?.subscription?.keys?.auth
    );

    // Self-test push to the caller's own device subscription is allowed without CRON_SECRET.
    // Any broadcast or DB-targeted send requires CRON_SECRET.
    if (!(mode === "test_quiz" && hasDirectSub) && !isAuthorizedBroadcast(req)) {
      return NextResponse.json(
        { error: "Unauthorized: CRON_SECRET required for broadcast push." },
        { status: 401 }
      );
    }

    return await executeSend(mode, body?.subscription, body?.endpoint);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to send push notification" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedBroadcast(req)) {
    return NextResponse.json(
      { error: "Unauthorized: CRON_SECRET required for broadcast push." },
      { status: 401 }
    );
  }
  const mode = (req.nextUrl.searchParams.get("mode") || "daily_quiz") as PushMode;
  const todayIst = getTodayIstDateStr();
  const dedupSubject = `PUSH_SENT_${mode.toUpperCase()}_${todayIst}`;

  // Prevent duplicate cron delivery on the same IST day
  try {
    const { data: alreadySent } = await supabaseAdmin
      .from("contact_inquiries")
      .select("id")
      .eq("subject", dedupSubject)
      .limit(1);
    if (alreadySent && alreadySent.length > 0) {
      return NextResponse.json({ ok: true, skipped: "already_sent_today", mode, date: todayIst });
    }
    await supabaseAdmin.from("contact_inquiries").insert([
      {
        name: "System Cron",
        email: "cron@trappedintoarchitecture.com",
        subject: dedupSubject,
        message: `Dispatched ${mode} push for ${todayIst}`,
        is_read: true,
      },
    ]);
  } catch {}

  const primaryResponse = await executeSend(mode);

  // Combine secondary schedules inside the 2 Vercel Hobby crons:
  // 1) Daily with daily_quiz: run 24h verification email nudge.
  // 2) On Sundays (IST), daily_quiz also sends weekly_reg_nudge to unregistered guests.
  // 3) On 1st & 15th (IST), daily_jobs also runs the fortnightly email weekly-digest.
  const istNow = new Date(Date.now() + 330 * 60 * 1000);
  const istDayOfWeek = istNow.getUTCDay(); // 0 = Sunday
  const istDayOfMonth = istNow.getUTCDate();

  if (mode === "daily_quiz") {
    await runVerificationNudge().catch(() => null);
    await sendPushToCeo({
      title: "📢 5:30 PM Quiz Growth Ready",
      body: "1-click copy today's Quick Quiz post for WhatsApp, Instagram & Shorts!",
      url: "/admin/growth",
      tag: "ceo-growth-nudge",
    }).catch(() => null);
    if (istDayOfWeek === 0) {
      await executeSend("weekly_reg_nudge").catch(() => null);
    }
  }
  if (mode === "daily_jobs" && (istDayOfWeek === 2 || istDayOfWeek === 5)) {
    // Twice a week (Tuesday & Friday at 7:30 PM IST)
    await sendPushToCeo({
      title: "📢 7:30 PM Jobs Growth Ready",
      body: "Twice-weekly Jobs & LinkedIn Spotlight post is ready to copy & share!",
      url: "/admin/growth",
      tag: "ceo-growth-nudge",
    }).catch(() => null);
  }
  if (mode === "daily_jobs" && (istDayOfMonth === 1 || istDayOfMonth === 15)) {
    await runWeeklyDigest(req).catch(() => null);
  }

  return primaryResponse;
}
