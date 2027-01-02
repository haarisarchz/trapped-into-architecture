import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { notifyIndexNow } from "@/lib/indexnow";
import { generateJobUrl } from "@/utils/jobUrl";
import { sendPushToCeo } from "@/lib/pushCeo";
import { verifyAdminRequest } from "@/lib/adminAuth";

const SITE = "https://trappedintoarchitecture.com";

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }
  try {
    const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const [{ data: activeJobs }, { data: quizQuestions }, { data: diamondPros }] =
      await Promise.all([
        supabaseAdmin
          .from("jobs")
          .select("id, title, company_name, city, state, slug, posted_date, created_at")
          .in("status", ["published", "active"])
          .order("posted_date", { ascending: false })
          .limit(30),
        supabaseAdmin
          .from("quiz_questions")
          .select("id, question_text, image_url, options")
          .limit(60),
        supabaseAdmin
          .from("profiles")
          .select("username, salutation, full_name, display_name, profession, badge_tier")
          .in("badge_tier", ["diamond", "platinum"])
          .eq("display_profile_publicly", true)
          .limit(10),
      ]);

    const jobs = activeJobs || [];
    const recentJobs = jobs.filter(
      (j: any) => (j.posted_date || j.created_at || "") >= yesterdayIso
    );
    const sampleJobs = recentJobs.length > 0 ? recentJobs : jobs.slice(0, 5);

    // Top cities summary
    const cityCounts: Record<string, number> = {};
    jobs.forEach((j: any) => {
      const c = String(j.city || "").trim();
      if (c) cityCounts[c] = (cityCounts[c] || 0) + 1;
    });
    const topCities = Object.entries(cityCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([c, n]) => `${c} (${n})`);

    // Today's quiz teaser (IST day rotation)
    const istNow = new Date(Date.now() + 330 * 60 * 1000);
    const dayIndex = Math.floor(istNow.getTime() / (24 * 60 * 60 * 1000));
    const qList = (quizQuestions || []).filter((q: any) => q.question_text);
    const todayQuiz = qList.length > 0 ? qList[dayIndex % qList.length] : null;

    // Top firms
    const firmNames = Array.from(
      new Set(jobs.map((j: any) => String(j.company_name || "").trim()).filter(Boolean))
    ).slice(0, 5);

    // Featured professionals
    const featuredPros = (diamondPros || [])
      .slice(0, 4)
      .map((p: any) => {
        const name = (p.full_name || p.display_name || p.username || "").trim();
        const sal = (p.salutation || "Ar.").trim();
        return name.toLowerCase().startsWith(sal.toLowerCase()) ? name : `${sal} ${name}`;
      });

    // 1. WhatsApp / Telegram Daily Jobs Teaser
    const jobLines = sampleJobs
      .slice(0, 4)
      .map((j: any) => `• ${j.title}${j.city ? ` — ${j.city}` : ""}`)
      .join("\n");

    const whatsappJobsPost = [
      `🏛️ *Today's Architecture & Design Openings on TI2A*`,
      ``,
      jobLines || `• New Architect & Interior Designer openings live now`,
      topCities.length > 0 ? `\n📍 Top hiring cities: ${topCities.join(", ")}` : "",
      ``,
      `👉 View all ${jobs.length}+ verified openings & apply directly:`,
      `${SITE}/jobs`,
    ]
      .filter(Boolean)
      .join("\n");

    // 2. Instagram Reel / YouTube Shorts / WhatsApp Quiz Teaser
    const quizQuestionLine = todayQuiz?.question_text
      ? `"${todayQuiz.question_text}"`
      : `"Can you identify this iconic architectural landmark in 5 seconds?"`;

    const quizSocialPost = [
      `⚡ *5:30 PM Architecture Quiz Challenge!*`,
      ``,
      `❓ ${quizQuestionLine}`,
      ``,
      `Think you know the answer? Play today's 5-minute Quick Daily Quiz & share your scorecard!`,
      `👉 ${SITE}/quizzes/quick-daily`,
      ``,
      `#ArchitectureQuiz #ArchitectsOfIndia #BArch #NATA #GATEArchitecture #TrappedIntoArchitecture`,
    ].join("\n");

    // 3. LinkedIn Weekly Firms & Professionals Spotlight
    const linkedinPost = [
      `🚀 Architecture Hiring & Verified Talent Spotlight on Trapped Into Architecture (TI2A)`,
      ``,
      firmNames.length > 0
        ? `🏢 Studios actively hiring: ${firmNames.join(" • ")}`
        : `🏢 Verified architecture studios hiring across India`,
      featuredPros.length > 0
        ? `💎 Featured Verified Professionals: ${featuredPros.join(", ")}`
        : "",
      ``,
      `Whether you're a Principal Architect hiring your next studio team or an Architect/Student looking for verified roles:`,
      `🔗 Browse Jobs: ${SITE}/jobs`,
      `🔗 Browse Verified Professionals: ${SITE}/professionals`,
      ``,
      `#ArchitectureJobs #InteriorDesignJobs #IndianArchitects #ArchitectureCareers #TI2A`,
    ]
      .filter(Boolean)
      .join("\n");

    // 4. Quora / Reddit / College Outreach Template
    const communityPost = [
      `If you're preparing for NATA / JEE Paper 2 / GATE Architecture or looking for verified B.Arch internships and studio jobs in India, you can explore Trapped Into Architecture (TI2A):`,
      ``,
      `• Verified Architecture Jobs & Internships: ${SITE}/jobs`,
      `• Compare B.Arch Colleges & NIRF Rankings: ${SITE}/compare-institutions`,
      `• Free Practice Exams & Daily Quick Quizzes: ${SITE}/quizzes/quick-daily`,
      `• Verified Architects Directory: ${SITE}/professionals`,
    ].join("\n");

    return NextResponse.json({
      success: true,
      stats: {
        activeJobsCount: jobs.length,
        recent24hCount: recentJobs.length,
        topCities,
        firmNames,
        featuredPros,
      },
      posts: {
        whatsappJobsPost,
        quizSocialPost,
        linkedinPost,
        communityPost,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to generate growth kit" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "indexnow") {
      const { data: latestJobs } = await supabaseAdmin
        .from("jobs")
        .select("id, title, company_name, city, slug")
        .in("status", ["published", "active"])
        .order("posted_date", { ascending: false })
        .limit(20);

      const urls = [
        "/",
        "/jobs",
        "/professionals",
        "/companies",
        "/institutions",
        "/quizzes",
        "/quizzes/quick-daily",
        "/exams",
        "/resources",
        "/resources/landmarks",
        "/resources/architects",
        "/resources/awards",
        "/resources/awards/pritzker-prize",
        "/resources/awards/royal-gold-medal",
        "/resources/awards/aia-gold-medal",
        "/resources/awards/praemium-imperiale",
        "/resources/countries/india",
        "/resources/countries/united-states",
        "/resources/countries/united-kingdom",
        "/resources/countries/japan",
        ...(latestJobs || []).map((j: any) => generateJobUrl(j)),
      ];

      await notifyIndexNow(urls);
      return NextResponse.json({
        success: true,
        pingedCount: urls.length,
        message: `Pinged Bing/ChatGPT/Yandex IndexNow for ${urls.length} URLs.`,
      });
    }

    if (action === "send_ceo_reminder") {
      const result = await sendPushToCeo({
        title: "📢 TI2A Growth Reminder",
        body: "Today's 1-click WhatsApp, LinkedIn & Quiz posts are ready. Tap to copy & share!",
        url: "/admin/growth",
        tag: "ceo-growth-nudge",
      });
      return NextResponse.json({
        success: true,
        sent: result.sent,
        message:
          result.sent > 0
            ? `Growth reminder sent to ${result.sent} CEO device(s).`
            : "No active CEO push subscription found — enable CEO Alerts in Profile Settings first.",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Action failed" },
      { status: 500 }
    );
  }
}
