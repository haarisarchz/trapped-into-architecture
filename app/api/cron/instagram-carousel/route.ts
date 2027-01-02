import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { sanitizeInstagramHandle } from "@/utils/socialFormats";
import { loadSocialSwitches } from "@/app/api/admin/social-automation/route";

export type CarouselType = "job_summary" | "new_companies" | "resources" | "weekly_quiz";

interface CarouselLogEntry {
  id: string;
  date_ist: string;
  type: CarouselType;
  title: string;
  status: "published" | "failed" | "skipped";
  slide_count: number;
  ig_media_id?: string | null;
  fb_post_id?: string | null;
  error_message?: string | null;
  created_at: string;
}

interface CarouselState {
  single_feed_enabled: boolean;
  logs: CarouselLogEntry[];
  resource_cursor: number;
  last_published_by_type: Partial<Record<CarouselType, string>>;
  used_quiz_question_ids: string[];
}

const STATE_ROW_ID = "instagram_carousel_state";

const DAY_SCHEDULE_MAP: Record<number, { type: CarouselType; label: string; timeIst: string }> = {
  0: { type: "weekly_quiz", label: "Weekly Quiz Challenge", timeIst: "10:00 AM IST" },
  1: { type: "new_companies", label: "New Companies Listed", timeIst: "6:30 PM IST" },
  2: { type: "resources", label: "Resources Study Card", timeIst: "6:30 PM IST" },
  3: { type: "job_summary", label: "Job Summary (Sun–Wed)", timeIst: "6:30 PM IST" },
  4: { type: "resources", label: "Resources Study Card", timeIst: "6:30 PM IST" },
  5: { type: "new_companies", label: "New Companies Listed", timeIst: "6:30 PM IST" },
  6: { type: "job_summary", label: "Job Summary (Wed–Sat)", timeIst: "6:30 PM IST" },
};

const CURATED_RESOURCES = [
  {
    badge: "LANDMARK STUDY GUIDE",
    title: "Iconic Indian Modernist Masterworks",
    summary: "Key buildings every architecture student & NATA aspirant should study.",
    points: [
      "IIM Ahmedabad — Louis Kahn (Exposed Brick & Concrete)",
      "Sangath Studio, Ahmedabad — B.V. Doshi (Vaults & Courtyards)",
      "Gandhi Smarak Sangrahalaya — Charles Correa (Modular Grid)",
      "Lotus Temple, New Delhi — Fariborz Sahba (Expressionist Concrete)",
    ],
  },
  {
    badge: "EXAM & PORTFOLIO PREP",
    title: "NATA & B.Arch Portfolio Checklist",
    summary: "What top Indian architecture studios & colleges evaluate first.",
    points: [
      "Lead with 3–4 strongest studio & working drawing sheets",
      "Highlight spatial flow, climate response & section clarity",
      "Keep text concise — let plans, elevations & diagrams speak",
      "Practice visual recall on 60+ Landmarks & Architects on TIA",
    ],
  },
  {
    badge: "PRITZKER & GLOBAL MASTERS",
    title: "Pritzker Laureates Every Architect Should Know",
    summary: "Explore biographies, philosophies, and landmark works on our encyclopedia.",
    points: [
      "Balkrishna Doshi (2018) — Humanist & Climatic Architecture",
      "Tadao Ando (1995) — Light, Shadow & Exposed Concrete",
      "Zaha Hadid (2004) — Parametric & Fluid Spatial Geometry",
      "Peter Zumthor (2009) — Atmosphere, Materiality & Craft",
    ],
  },
  {
    badge: "STUDIO ESSENTIALS",
    title: "Top Skills Architecture Firms Hire For in India",
    summary: "Build fluency in these tools to stand out in studio applications.",
    points: [
      "BIM & Documentation: Autodesk Revit & AutoCAD",
      "3D Modeling & Parametric: Rhino 3D, SketchUp, Grasshopper",
      "Visualization: Enscape, Lumion, V-Ray & Twinmotion",
      "Presentation: Adobe InDesign, Photoshop & Illustrator",
    ],
  },
];

function getIstDateInfo() {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const istDate = new Date(istMs);
  const dateIst = istDate.toISOString().slice(0, 10);
  const dayOfWeek = istDate.getUTCDay();
  return { dateIst, dayOfWeek, nowIso: now.toISOString() };
}

async function loadState(): Promise<CarouselState> {
  const { data } = await supabaseAdmin
    .from("site_settings")
    .select("about_us")
    .eq("id", STATE_ROW_ID)
    .maybeSingle();

  if (data?.about_us) {
    try {
      const parsed = JSON.parse(data.about_us);
      return {
        single_feed_enabled: Boolean(parsed.single_feed_enabled),
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        resource_cursor: Number(parsed.resource_cursor || 0),
        last_published_by_type: parsed.last_published_by_type || {},
        used_quiz_question_ids: Array.isArray(parsed.used_quiz_question_ids) ? parsed.used_quiz_question_ids : [],
      };
    } catch {}
  }

  return {
    single_feed_enabled: false,
    logs: [],
    resource_cursor: 0,
    last_published_by_type: {},
    used_quiz_question_ids: [],
  };
}

async function saveState(state: CarouselState): Promise<void> {
  const trimmed: CarouselState = {
    ...state,
    logs: state.logs.slice(0, 40),
    used_quiz_question_ids: state.used_quiz_question_ids.slice(-60),
  };
  await supabaseAdmin.from("site_settings").upsert(
    {
      id: STATE_ROW_ID,
      about_us: JSON.stringify(trimmed),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
}

function buildSlideUrl(baseUrl: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params);
  return `${baseUrl}/api/social/carousel-slide?${qs.toString()}`;
}

async function buildCarouselContent(
  type: CarouselType,
  baseUrl: string,
  state: CarouselState,
  nowIso: string
) {
  const slideUrls: string[] = [];
  const mentionHandles: string[] = [];
  let title = "";
  let caption = "";
  let nextCursor = state.resource_cursor;
  let newQuizIds: string[] = [];
  let emptyReason: string | null = null;

  // Default fallback window = 4 days ago if this type has never been published yet
  const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString();

  if (type === "job_summary") {
    const windowStart = state.last_published_by_type.job_summary || fourDaysAgo;
    const { data: recentJobs } = await supabaseAdmin
      .from("jobs")
      .select("id, firm_name, position, city, state, experience, employment_type, company_id, posted_date")
      .eq("status", "published")
      .gt("posted_date", windowStart)
      .lte("posted_date", nowIso)
      .order("posted_date", { ascending: false })
      .limit(30);

    const firmGroups = new Map<string, any[]>();
    for (const j of recentJobs || []) {
      const key = (j.firm_name || "Unknown").trim().toLowerCase();
      if (!firmGroups.has(key)) firmGroups.set(key, []);
      firmGroups.get(key)!.push(j);
    }

    const batches = Array.from(firmGroups.values()).slice(0, 5);
    if (batches.length === 0) {
      emptyReason = `No new published jobs found between ${windowStart.slice(0, 10)} and ${nowIso.slice(0, 10)}.`;
      return { title: "Job Summary (No New Jobs)", caption: "", slideUrls, mentionHandles, nextCursor, newQuizIds, emptyReason };
    }

    const totalSlides = batches.length + 2;
    title = `Architecture Studios Hiring (${batches.length} Firms)`;

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cover",
        tag: "JOB SUMMARY",
        title: "Architecture Studios Hiring Now",
        subtitle: `${batches.length} verified firms & open roles added since last roundup`,
        footer: "SWIPE TO VIEW OPENINGS →",
      })
    );

    const companyIds = batches.map((b) => b[0]?.company_id).filter(Boolean);
    const handleMap = new Map<string, string>();
    if (companyIds.length > 0) {
      const { data: comps } = await supabaseAdmin
        .from("companies")
        .select("id, instagram")
        .in("id", companyIds);
      for (const c of comps || []) {
        const h = sanitizeInstagramHandle(c.instagram);
        if (h) handleMap.set(c.id, h);
      }
    }

    batches.forEach((group, idx) => {
      const lead = group[0];
      const loc = [lead.city, lead.state].filter(Boolean).join(", ") || "India";
      const positions = group.map((g) => g.position).filter(Boolean).slice(0, 5);
      const exp = Array.isArray(lead.experience) ? lead.experience.join(", ") : lead.experience || "";
      const handle = lead.company_id ? handleMap.get(lead.company_id) : null;
      if (handle && !mentionHandles.includes(handle)) mentionHandles.push(handle);

      slideUrls.push(
        buildSlideUrl(baseUrl, {
          kind: "job",
          firm: lead.firm_name || "Architecture Studio",
          location: loc,
          positions: positions.join(" || "),
          exp: String(exp || ""),
          idx: String(idx + 2),
          tot: String(totalSlides),
        })
      );
    });

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cta",
        title: "Apply Directly on Our Website",
        subtitle: "Browse all active architecture jobs & internships across India.",
      })
    );

    const mentionsLine = mentionHandles.length > 0 ? `\n\nFeatured Studios: ${mentionHandles.map((h) => `@${h}`).join(" ")}` : "";
    caption = `🏛️ Architecture Studios Hiring Now!\n\nSwipe through ${batches.length} studios with new openings since our last summary.${mentionsLine}\n\n👉 Visit www.trappedintoarchitecture.com/jobs (or tap link in bio) to apply directly!\n\n#ArchitectureJobsIndia #ArchitectJobs #ArchitectureCareers #HiringArchitects #TrappedIntoArchitecture`;
  } else if (type === "new_companies") {
    const windowStart = state.last_published_by_type.new_companies || fourDaysAgo;
    const { data: companies } = await supabaseAdmin
      .from("companies")
      .select("id, firm_name, city, state, organization_type, principal_architect, instagram, created_at")
      .eq("is_active", true)
      .gt("created_at", windowStart)
      .lte("created_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(5);

    const list = (companies || []).slice(0, 5);
    if (list.length === 0) {
      emptyReason = `No new companies listed between ${windowStart.slice(0, 10)} and ${nowIso.slice(0, 10)}.`;
      return { title: "New Companies (None Added)", caption: "", slideUrls, mentionHandles, nextCursor, newQuizIds, emptyReason };
    }

    const totalSlides = list.length + 2;
    title = `New Studios Listed on TIA (${list.length} Practices)`;

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cover",
        tag: "NEW STUDIOS",
        title: "New Architecture Studios Listed",
        subtitle: "Discover newly listed design practices & studios across India",
        footer: "SWIPE TO EXPLORE STUDIOS →",
      })
    );

    list.forEach((comp, idx) => {
      const loc = [comp.city, comp.state].filter(Boolean).join(", ") || "India";
      const handle = sanitizeInstagramHandle(comp.instagram) || "";
      if (handle && !mentionHandles.includes(handle)) mentionHandles.push(handle);

      slideUrls.push(
        buildSlideUrl(baseUrl, {
          kind: "company",
          firm: comp.firm_name || "Architecture Studio",
          location: loc,
          orgType: comp.organization_type || "Architecture & Design Practice",
          principal: comp.principal_architect || "",
          handle,
          idx: String(idx + 2),
          tot: String(totalSlides),
        })
      );
    });

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cta",
        title: "Explore Verified Studios",
        subtitle: "Discover firms, projects & open vacancies on Trapped Into Architecture.",
      })
    );

    const mentionsLine = mentionHandles.length > 0 ? `\n\nStudios Featured: ${mentionHandles.map((h) => `@${h}`).join(" ")}` : "";
    caption = `🏢 New Architecture Studios Listed on Trapped Into Architecture!\n\nSwipe to discover ${list.length} newly added practices across India.${mentionsLine}\n\n👉 Explore studio profiles & register your practice at www.trappedintoarchitecture.com/companies!\n\n#IndianArchitects #ArchitectureStudios #ArchitectureFirmsIndia #DesignPractices #TrappedIntoArchitecture`;
  } else if (type === "weekly_quiz") {
    const { data: questions } = await supabaseAdmin
      .from("quiz_questions")
      .select("id, question_text, options")
      .limit(40);

    const pool = (questions || []).filter((q) => Array.isArray(q.options) && q.options.length >= 2);
    const freshPool = pool.filter((q) => !state.used_quiz_question_ids.includes(q.id));
    const sourcePool = freshPool.length >= 3 ? freshPool : pool;
    const picked = sourcePool.sort(() => 0.5 - Math.random()).slice(0, 3);
    newQuizIds = picked.map((q) => q.id);
    const totalSlides = picked.length + 2;
    title = "Weekly Architecture Quiz Challenge";

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cover",
        tag: "WEEKLY QUIZ",
        title: "Sunday Architecture Quiz",
        subtitle: `${picked.length} quick questions — comment your answers below!`,
        footer: "SWIPE TO PLAY →",
      })
    );

    picked.forEach((q, idx) => {
      slideUrls.push(
        buildSlideUrl(baseUrl, {
          kind: "quiz",
          quizTitle: `QUESTION ${idx + 1}`,
          question: q.question_text || "Architecture Challenge",
          options: (q.options || []).slice(0, 4).join(" || "),
          idx: String(idx + 2),
          tot: String(totalSlides),
        })
      );
    });

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cta",
        title: "Play Full Visual Quizzes",
        subtitle: "Test your recall across 60+ Landmarks, Master Architects & Styles!",
      })
    );

    caption = `🧠 Sunday Architecture Quiz Challenge!\n\nSwipe through ${picked.length} questions and drop your answers (A, B, C, or D) in the comments below! 👇\n\n👉 Play full interactive quizzes & climb the leaderboard at www.trappedintoarchitecture.com/quizzes!\n\n#ArchitectureQuiz #ArchitectureStudents #NATA2026 #ArchitectLife #TrappedIntoArchitecture`;
  } else {
    // resources
    const item = CURATED_RESOURCES[state.resource_cursor % CURATED_RESOURCES.length];
    nextCursor = (state.resource_cursor + 1) % CURATED_RESOURCES.length;
    title = item.title;

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cover",
        tag: item.badge,
        title: item.title,
        subtitle: item.summary,
        footer: "SWIPE & SAVE THIS GUIDE 📌",
      })
    );

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "resource",
        badge: item.badge,
        title: item.title,
        summary: item.summary,
        points: item.points.join(" || "),
        idx: "2",
        tot: "3",
      })
    );

    slideUrls.push(
      buildSlideUrl(baseUrl, {
        kind: "cta",
        title: "Explore Free Study Library",
        subtitle: "60+ Landmark Guides, 39 Master Architects, NATA Prep & COA Comparisons.",
      })
    );

    caption = `📚 ${item.title}\n\n${item.summary}\n\n📌 Save this post for studio & exam prep!\n👉 Explore our free Architecture Resources Hub at www.trappedintoarchitecture.com/resources!\n\n#ArchitectureStudents #NATA #ArchitectureResources #ArchitecturalStudy #TrappedIntoArchitecture`;
  }

  return { title, caption, slideUrls, mentionHandles, nextCursor, newQuizIds, emptyReason };
}

async function publishInstagramCarousel(slideUrls: string[], caption: string) {
  const igAccountId = process.env.INSTAGRAM_ACCOUNT_ID;
  const token = process.env.FACEBOOK_ACCESS_TOKEN;
  if (!igAccountId || !token) {
    throw new Error("Missing Instagram credentials (INSTAGRAM_ACCOUNT_ID / FACEBOOK_ACCESS_TOKEN).");
  }

  const childIds: string[] = [];
  for (const url of slideUrls) {
    const childRes = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_url: url,
        is_carousel_item: true,
        access_token: token,
      }),
    });
    if (!childRes.ok) {
      throw new Error(`IG slide container error: ${await childRes.text()}`);
    }
    const childJson = await childRes.json();
    if (childJson?.id) childIds.push(childJson.id);
  }

  if (childIds.length < 2) {
    throw new Error("Instagram Carousel requires at least 2 slides.");
  }

  await new Promise((r) => setTimeout(r, 5000));

  const parentRes = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
      access_token: token,
    }),
  });
  if (!parentRes.ok) {
    throw new Error(`IG parent carousel error: ${await parentRes.text()}`);
  }
  const { id: creationId } = await parentRes.json();

  await new Promise((r) => setTimeout(r, 6000));

  let pubRes = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      creation_id: creationId,
      access_token: token,
    }),
  });

  if (!pubRes.ok) {
    const errText = await pubRes.text();
    if (errText.includes("9007")) {
      await new Promise((r) => setTimeout(r, 5000));
      pubRes = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creation_id: creationId, access_token: token }),
      });
      if (!pubRes.ok) throw new Error(await pubRes.text());
    } else {
      throw new Error(errText);
    }
  }

  const pubJson = await pubRes.json();
  return pubJson?.id || creationId;
}

async function publishFacebookMultiPhoto(slideUrls: string[], caption: string) {
  const pageId = process.env.FACEBOOK_PAGE_ID;
  const token = process.env.FACEBOOK_ACCESS_TOKEN;
  if (!pageId || !token) {
    throw new Error("Missing Facebook credentials (FACEBOOK_PAGE_ID / FACEBOOK_ACCESS_TOKEN).");
  }

  const attachedMedia: { media_fbid: string }[] = [];
  for (const url of slideUrls) {
    const uploadRes = await fetch(`https://graph.facebook.com/v19.0/${pageId}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        published: false,
        access_token: token,
      }),
    });
    if (!uploadRes.ok) {
      throw new Error(`FB photo upload error: ${await uploadRes.text()}`);
    }
    const uploadJson = await uploadRes.json();
    if (uploadJson?.id) {
      attachedMedia.push({ media_fbid: uploadJson.id });
    }
  }

  const feedRes = await fetch(`https://graph.facebook.com/v19.0/${pageId}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: caption,
      attached_media: attachedMedia,
      access_token: token,
    }),
  });

  if (!feedRes.ok) {
    throw new Error(`FB feed post error: ${await feedRes.text()}`);
  }
  const feedJson = await feedRes.json();
  return feedJson?.id || "published";
}

async function executeCarouselPublish(targetType: CarouselType, state: CarouselState) {
  const { dateIst, nowIso } = getIstDateInfo();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";
  const built = await buildCarouselContent(targetType, baseUrl, state, nowIso);

  if (built.emptyReason) {
    const skippedEntry: CarouselLogEntry = {
      id: `${dateIst}_${targetType}_${Date.now()}`,
      date_ist: dateIst,
      type: targetType,
      title: built.title,
      status: "skipped",
      slide_count: 0,
      error_message: built.emptyReason,
      created_at: nowIso,
    };
    state.logs.unshift(skippedEntry);
    await saveState(state);
    return { skipped: true, entry: skippedEntry };
  }

  let igMediaId: string | null = null;
  let fbPostId: string | null = null;
  const errors: string[] = [];

  try {
    igMediaId = await publishInstagramCarousel(built.slideUrls, built.caption);
  } catch (err: any) {
    errors.push(`IG: ${err?.message || "Failed"}`);
  }

  try {
    fbPostId = await publishFacebookMultiPhoto(built.slideUrls, built.caption);
  } catch (err: any) {
    errors.push(`FB: ${err?.message || "Failed"}`);
  }

  const anySuccess = Boolean(igMediaId || fbPostId);
  const status: "published" | "failed" = anySuccess ? "published" : "failed";

  const entry: CarouselLogEntry = {
    id: `${dateIst}_${targetType}_${Date.now()}`,
    date_ist: dateIst,
    type: targetType,
    title: built.title,
    status,
    slide_count: built.slideUrls.length,
    ig_media_id: igMediaId,
    fb_post_id: fbPostId,
    error_message: errors.length > 0 ? errors.join(" | ") : null,
    created_at: nowIso,
  };

  state.logs.unshift(entry);
  if (anySuccess) {
    state.last_published_by_type[targetType] = nowIso;
    if (targetType === "resources") {
      state.resource_cursor = built.nextCursor;
    }
    if (targetType === "weekly_quiz" && built.newQuizIds.length > 0) {
      state.used_quiz_question_ids.push(...built.newQuizIds);
    }
  }
  await saveState(state);

  return { skipped: false, entry, status };
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const switches = await loadSocialSwitches();
    if (!switches.carousel_autopilot) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "7-Day Carousel Autopilot is currently turned OFF in Social Automation settings.",
      });
    }

    const { dateIst, dayOfWeek } = getIstDateInfo();
    const todayPlan = DAY_SCHEDULE_MAP[dayOfWeek];
    const state = await loadState();

    const alreadyPublishedToday = state.logs.some(
      (l) => l.date_ist === dateIst && l.status === "published"
    );
    if (alreadyPublishedToday) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: `Carousel already published today (${dateIst}).`,
      });
    }

    const result = await executeCarouselPublish(todayPlan.type, state);
    if (!result.skipped && result.status === "failed") {
      return NextResponse.json(
        { success: false, error: result.entry.error_message, entry: result.entry },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Cron error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, type, enabled } = body || {};
    const state = await loadState();
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";
    const { nowIso } = getIstDateInfo();

    if (action === "status") {
      return NextResponse.json({
        success: true,
        single_feed_enabled: state.single_feed_enabled,
        logs: state.logs,
        schedule: DAY_SCHEDULE_MAP,
        last_published_by_type: state.last_published_by_type,
      });
    }

    if (action === "toggle_single_feed") {
      state.single_feed_enabled = Boolean(enabled);
      await saveState(state);
      return NextResponse.json({
        success: true,
        single_feed_enabled: state.single_feed_enabled,
      });
    }

    const targetType: CarouselType =
      type === "job_summary" || type === "new_companies" || type === "resources" || type === "weekly_quiz"
        ? type
        : "job_summary";

    if (action === "preview") {
      const built = await buildCarouselContent(targetType, baseUrl, state, nowIso);
      if (built.emptyReason) {
        return NextResponse.json({ success: false, error: built.emptyReason }, { status: 200 });
      }
      return NextResponse.json({
        success: true,
        type: targetType,
        title: built.title,
        caption: built.caption,
        slideUrls: built.slideUrls,
      });
    }

    if (action === "publish") {
      const result = await executeCarouselPublish(targetType, state);
      if (result.skipped) {
        return NextResponse.json({ success: false, error: result.entry.error_message, entry: result.entry });
      }
      if (result.status === "failed") {
        return NextResponse.json({ success: false, error: result.entry.error_message, entry: result.entry }, { status: 500 });
      }
      return NextResponse.json({ success: true, entry: result.entry });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Server error" }, { status: 500 });
  }
}
