import { NextResponse } from "next/server";
import { GoogleAuth } from "google-auth-library";
import { createClient } from "@supabase/supabase-js";
import { decodeUuid } from "@/utils/jobUrl";
import { verifyAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getISTParts(date: Date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth(); // 0-indexed
  const day = ist.getUTCDate();
  const isoDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, isoDate };
}

function shiftISODate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  return new Date(utc).toISOString().split("T")[0];
}

function parseDaysParam(raw: string | null): string {
  const cleaned = (raw || "today").trim().toLowerCase();
  if (cleaned === "today") return "today";
  if (cleaned === "24h" || cleaned === "1d") return "1";
  if (cleaned === "1y") return "365";
  if (cleaned === "all" || cleaned === "lifetime") return "lifetime";
  if (cleaned === "this_month" || cleaned === "last_month" || cleaned === "1h") return cleaned;
  // Handle "3d", "7d", etc.
  if (/^\d+d$/.test(cleaned)) return cleaned.slice(0, -1);
  return cleaned;
}

export async function GET(request: Request) {
  try {
    const adminAuth = await verifyAdminRequest(request);
    if (!adminAuth.ok) {
      return NextResponse.json({ connected: false, error: adminAuth.error }, { status: adminAuth.status });
    }
    const { searchParams } = new URL(request.url);
    const daysParam = parseDaysParam(searchParams.get("days"));
    const siteUrlParam =
      searchParams.get("siteUrl") ||
      process.env.GSC_SITE_URL ||
      "sc-domain:trappedintoarchitecture.com";

    const credentialsEnv = process.env.GA_SERVICE_ACCOUNT;
    if (!credentialsEnv) {
      return NextResponse.json({
        connected: false,
        error: "GA_SERVICE_ACCOUNT credentials are not configured in environment variables.",
      });
    }

    let credentials: any;
    try {
      credentials = JSON.parse(credentialsEnv);
    } catch {
      try {
        const decoded = Buffer.from(credentialsEnv, "base64").toString("utf-8");
        credentials = JSON.parse(decoded);
      } catch {
        return NextResponse.json({
          connected: false,
          error: "GA_SERVICE_ACCOUNT format is invalid.",
        });
      }
    }

    const clientEmail = credentials.client_email || "";
    const projectId = credentials.project_id || "";

    const now = new Date();
    const nowMs = now.getTime();
    const { year: istYear, month: istMonth, day: istDay, isoDate: todayIST } = getISTParts(now);

    const isHourly1h = daysParam === "1h";
    const isHourlyToday = daysParam === "today";
    const isHourly24h = daysParam === "1";
    const isHourlyMode = isHourly1h || isHourlyToday || isHourly24h;

    let startDate = "";
    let endDate = "";
    let windowLabel = "";

    if (isHourlyMode) {
      // Wide date window covering yesterday PT through tomorrow UTC to catch all hourly buckets
      startDate = shiftISODate(todayIST, -2);
      endDate = shiftISODate(todayIST, 1);
      windowLabel = isHourly1h
        ? "Last 1 Hour (Fresh Hourly Stream)"
        : isHourlyToday
        ? "Today (Since 12:00 AM IST)"
        : "Last 24 Hours (Hourly Stream)";
    } else if (daysParam === "this_month") {
      startDate = `${istYear}-${String(istMonth + 1).padStart(2, "0")}-01`;
      endDate = todayIST;
      windowLabel = `This Month (${startDate} to ${endDate})`;
    } else if (daysParam === "last_month") {
      const prevFirst = new Date(Date.UTC(istYear, istMonth - 1, 1));
      const prevLast = new Date(Date.UTC(istYear, istMonth, 0));
      const py = prevFirst.getUTCFullYear();
      const pm = String(prevFirst.getUTCMonth() + 1).padStart(2, "0");
      const pLastDay = String(prevLast.getUTCDate()).padStart(2, "0");
      startDate = `${py}-${pm}-01`;
      endDate = `${py}-${pm}-${pLastDay}`;
      windowLabel = `Last Month (${startDate} to ${endDate})`;
    } else if (daysParam === "lifetime") {
      // Google Search Console retains up to 16 months (~480 days) of data
      endDate = todayIST;
      startDate = shiftISODate(todayIST, -480);
      windowLabel = `All Time (16-Month GSC History: ${startDate} to ${endDate})`;
    } else {
      let numDays = parseInt(daysParam, 10);
      if (isNaN(numDays) || numDays <= 0) {
        numDays = 30;
      }
      // GSC startDate and endDate are inclusive, so N days = [today - (N - 1), today]
      endDate = todayIST;
      startDate = shiftISODate(todayIST, -(Math.max(1, numDays) - 1));
      windowLabel = `Last ${numDays} Days (${startDate} to ${endDate})`;
    }

    const auth = new GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/webmasters.readonly"],
    });

    const client = await auth.getClient();

    const siteCandidates = [
      siteUrlParam,
      "sc-domain:trappedintoarchitecture.com",
      "https://trappedintoarchitecture.com/",
      "https://trappedintoarchitecture.com",
      "https://www.trappedintoarchitecture.com/",
    ];
    const uniqueCandidates = Array.from(new Set(siteCandidates.filter(Boolean)));

    const runGscQuery = async (testUrl: string, body: Record<string, any>) => {
      const encodedSite = encodeURIComponent(testUrl);
      const res: any = await client.request({
        url: `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`,
        method: "POST",
        data: body,
      });
      return res?.data;
    };

    let successfulSiteUrl = "";
    let lastError = "";
    let queryRows: Array<{
      query: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
    }> = [];
    let pageRows: Array<{
      page: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
    }> = [];
    let siteTotalClicks: number | null = null;
    let siteTotalImpressions: number | null = null;
    let siteAvgPosition: number | null = null;
    let hourlyNote = "";

    // Find a valid accessible GSC property first
    let hourlyQueryData: any = null;
    let dailyQueryData: any = null;

    if (isHourlyMode) {
      for (const testUrl of uniqueCandidates) {
        try {
          const res = await runGscQuery(testUrl, {
            startDate,
            endDate,
            dimensions: ["HOUR", "query"],
            dataState: "HOURLY_ALL",
            rowLimit: 5000,
            searchType: "web",
          });
          if (res) {
            hourlyQueryData = res;
            successfulSiteUrl = testUrl;
            break;
          }
        } catch (err: any) {
          lastError = err?.message || String(err);
        }
      }

      if (successfulSiteUrl) {
        const cutoffMs = isHourlyToday
          ? Date.UTC(istYear, istMonth, istDay, 0, 0, 0, 0) - IST_OFFSET_MS
          : nowMs - (isHourly1h ? 1 : 24) * 60 * 60 * 1000;
        const isHourInWindow = (isoHourKey: string) => {
          const ts = new Date(isoHourKey).getTime();
          if (isNaN(ts)) return false;
          // An hourly bucket [ts, ts + 1h) overlaps our window
          return ts + 3600_000 > cutoffMs && ts <= nowMs;
        };

        const [hourlyTotalsData, hourlyPageData] = await Promise.all([
          runGscQuery(successfulSiteUrl, {
            startDate,
            endDate,
            dimensions: ["HOUR"],
            dataState: "HOURLY_ALL",
            rowLimit: 500,
            searchType: "web",
          }).catch(() => null),
          runGscQuery(successfulSiteUrl, {
            startDate,
            endDate,
            dimensions: ["HOUR", "page"],
            dataState: "HOURLY_ALL",
            rowLimit: 5000,
            searchType: "web",
          }).catch(() => null),
        ]);

        // Aggregate site totals across matching hour buckets
        if (hourlyTotalsData?.rows) {
          let totClicks = 0;
          let totImps = 0;
          let weightedPos = 0;
          hourlyTotalsData.rows.forEach((row: any) => {
            if (!isHourInWindow(row.keys?.[0])) return;
            const c = row.clicks || 0;
            const imp = row.impressions || 0;
            totClicks += c;
            totImps += imp;
            weightedPos += (row.position || 0) * imp;
          });
          siteTotalClicks = totClicks;
          siteTotalImpressions = totImps;
          siteAvgPosition = totImps > 0 ? Math.round((weightedPos / totImps) * 10) / 10 : 0;
        }

        // Aggregate queries across matching hour buckets
        const qAgg = new Map<string, { clicks: number; impressions: number; weightedPos: number }>();
        (hourlyQueryData?.rows || []).forEach((row: any) => {
          const hrKey = row.keys?.[0];
          const q = row.keys?.[1] || "";
          if (!q || !isHourInWindow(hrKey)) return;
          const prev = qAgg.get(q) || { clicks: 0, impressions: 0, weightedPos: 0 };
          const imp = row.impressions || 0;
          prev.clicks += row.clicks || 0;
          prev.impressions += imp;
          prev.weightedPos += (row.position || 0) * imp;
          qAgg.set(q, prev);
        });

        queryRows = Array.from(qAgg.entries())
          .map(([query, stat]) => ({
            query,
            clicks: stat.clicks,
            impressions: stat.impressions,
            ctr: stat.impressions > 0 ? Math.round((stat.clicks / stat.impressions) * 1000) / 10 : 0,
            position: stat.impressions > 0 ? Math.round((stat.weightedPos / stat.impressions) * 10) / 10 : 0,
          }))
          .sort((a, b) => (b.clicks - a.clicks) || (b.impressions - a.impressions))
          .slice(0, 100);

        // Aggregate pages across matching hour buckets
        const pAgg = new Map<string, { clicks: number; impressions: number; weightedPos: number }>();
        (hourlyPageData?.rows || []).forEach((row: any) => {
          const hrKey = row.keys?.[0];
          const pg = row.keys?.[1] || "";
          if (!pg || !isHourInWindow(hrKey)) return;
          const prev = pAgg.get(pg) || { clicks: 0, impressions: 0, weightedPos: 0 };
          const imp = row.impressions || 0;
          prev.clicks += row.clicks || 0;
          prev.impressions += imp;
          prev.weightedPos += (row.position || 0) * imp;
          pAgg.set(pg, prev);
        });

        pageRows = Array.from(pAgg.entries())
          .map(([page, stat]) => ({
            page,
            clicks: stat.clicks,
            impressions: stat.impressions,
            ctr: stat.impressions > 0 ? Math.round((stat.clicks / stat.impressions) * 1000) / 10 : 0,
            position: stat.impressions > 0 ? Math.round((stat.weightedPos / stat.impressions) * 10) / 10 : 0,
          }))
          .sort((a, b) => (b.clicks - a.clicks) || (b.impressions - a.impressions))
          .slice(0, 100);

        if ((isHourly1h || isHourlyToday) && (siteTotalImpressions === 0 || siteTotalImpressions === null) && queryRows.length === 0) {
          hourlyNote = isHourlyToday
            ? "No Google Search impressions reported yet since 12:00 AM IST (GSC hourly stream may lag 1–3 hours)."
            : "No Google Search impressions reported in the last 60 minutes (GSC hourly stream may lag 1–3 hours).";
        }
      } else {
        // Fallback check if property is connected with standard daily query
        for (const testUrl of uniqueCandidates) {
          try {
            const testDaily = await runGscQuery(testUrl, {
              startDate: todayIST,
              endDate: todayIST,
              dimensions: ["query"],
              dataState: "all",
              rowLimit: isHourly1h ? 1 : 100,
              searchType: "web",
            });
            if (testDaily) {
              successfulSiteUrl = testUrl;
              if (isHourly1h) {
                // Never show 24h/multi-day data for 1h if HOURLY_ALL wasn't supported
                siteTotalClicks = 0;
                siteTotalImpressions = 0;
                siteAvgPosition = 0;
                hourlyNote = "GSC hourly granularity is unavailable for this property; 1h window cannot reuse 24h daily aggregates.";
              } else {
                // 24h or Today fallback
                const fallbackDate = isHourlyToday ? todayIST : shiftISODate(todayIST, -1);
                startDate = fallbackDate;
                endDate = fallbackDate;
                windowLabel = isHourlyToday ? `Today (${todayIST})` : `Last 24 Hours / Latest Day (${fallbackDate})`;
                const [qFallback, pFallback, totFallback] = await Promise.all([
                  runGscQuery(testUrl, { startDate, endDate, dimensions: ["query"], dataState: "all", rowLimit: 100, searchType: "web" }).catch(() => null),
                  runGscQuery(testUrl, { startDate, endDate, dimensions: ["page"], dataState: "all", rowLimit: 100, searchType: "web" }).catch(() => null),
                  runGscQuery(testUrl, { startDate, endDate, dimensions: [], dataState: "all", searchType: "web" }).catch(() => null),
                ]);
                queryRows = (qFallback?.rows || []).map((row: any) => ({
                  query: row.keys?.[0] || "",
                  clicks: row.clicks || 0,
                  impressions: row.impressions || 0,
                  ctr: Math.round((row.ctr || 0) * 1000) / 10,
                  position: Math.round((row.position || 0) * 10) / 10,
                }));
                pageRows = (pFallback?.rows || []).map((row: any) => ({
                  page: row.keys?.[0] || "",
                  clicks: row.clicks || 0,
                  impressions: row.impressions || 0,
                  ctr: Math.round((row.ctr || 0) * 1000) / 10,
                  position: Math.round((row.position || 0) * 10) / 10,
                }));
                const tRow = totFallback?.rows?.[0];
                if (tRow) {
                  siteTotalClicks = tRow.clicks || 0;
                  siteTotalImpressions = tRow.impressions || 0;
                  siteAvgPosition = Math.round((tRow.position || 0) * 10) / 10;
                }
              }
              break;
            }
          } catch (err: any) {
            lastError = err?.message || String(err);
          }
        }
      }
    } else {
      // Standard Daily / Multi-Day / Monthly / Lifetime queries with fresh `dataState: "all"`
      const dataState = daysParam === "last_month" ? "final" : "all";
      for (const testUrl of uniqueCandidates) {
        try {
          const res = await runGscQuery(testUrl, {
            startDate,
            endDate,
            dimensions: ["query"],
            dataState,
            rowLimit: 100,
            searchType: "web",
          });
          if (res) {
            dailyQueryData = res;
            successfulSiteUrl = testUrl;
            break;
          }
        } catch (err: any) {
          lastError = err?.message || String(err);
        }
      }

      if (successfulSiteUrl) {
        const [pageRes, totalsRes] = await Promise.all([
          runGscQuery(successfulSiteUrl, {
            startDate,
            endDate,
            dimensions: ["page"],
            dataState,
            rowLimit: 100,
            searchType: "web",
          }).catch(() => null),
          runGscQuery(successfulSiteUrl, {
            startDate,
            endDate,
            dimensions: [],
            dataState,
            searchType: "web",
          }).catch(() => null),
        ]);

        queryRows = (dailyQueryData?.rows || []).map((row: any) => ({
          query: row.keys?.[0] || "",
          clicks: row.clicks || 0,
          impressions: row.impressions || 0,
          ctr: Math.round((row.ctr || 0) * 1000) / 10,
          position: Math.round((row.position || 0) * 10) / 10,
        }));

        pageRows = (pageRes?.rows || []).map((row: any) => ({
          page: row.keys?.[0] || "",
          clicks: row.clicks || 0,
          impressions: row.impressions || 0,
          ctr: Math.round((row.ctr || 0) * 1000) / 10,
          position: Math.round((row.position || 0) * 10) / 10,
        }));

        const tRow = totalsRes?.rows?.[0];
        if (tRow) {
          siteTotalClicks = tRow.clicks || 0;
          siteTotalImpressions = tRow.impressions || 0;
          siteAvgPosition = Math.round((tRow.position || 0) * 10) / 10;
        }
      }
    }

    if (!successfulSiteUrl) {
      const isPermissionErr =
        lastError.toLowerCase().includes("permission") ||
        lastError.toLowerCase().includes("403") ||
        lastError.toLowerCase().includes("not found") ||
        lastError.toLowerCase().includes("forbidden");
      const isApiDisabled =
        lastError.toLowerCase().includes("has not been used in project") ||
        lastError.toLowerCase().includes("disabled") ||
        lastError.toLowerCase().includes("enable");

      return NextResponse.json({
        connected: false,
        clientEmail,
        projectId,
        error: lastError,
        isPermissionErr,
        isApiDisabled,
        siteUrl: siteUrlParam,
      });
    }

    // Query Supabase for human-readable Job & Company titles
    const jobLookup = new Map<string, string>();
    const companyLookup = new Map<string, string>();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const sb = createClient(supabaseUrl, supabaseAnonKey);
        const [jobsRes, companiesRes] = await Promise.all([
          sb.from("jobs").select("id, position, firm_name, city").limit(1000),
          sb.from("companies").select("slug, firm_name").limit(500),
        ]);

        if (jobsRes.data) {
          jobsRes.data.forEach((j: any) => {
            const title = [
              j.position || "Architecture Role",
              j.firm_name ? `at ${j.firm_name}` : "",
              j.city ? `(${j.city})` : "",
            ]
              .filter(Boolean)
              .join(" ");
            jobLookup.set(j.id, title);
          });
        }

        if (companiesRes.data) {
          companiesRes.data.forEach((c: any) => {
            if (c.slug) {
              const name =
                c.firm_name ||
                c.slug
                  .split("-")
                  .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
                  .join(" ");
              companyLookup.set(c.slug.toLowerCase(), `${name} (Company Profile)`);
            }
          });
        }
      } catch (err) {
        console.warn("Supabase lookup error in GSC route:", err);
      }
    }

    const resolvePageTitle = (rawUrl: string): string => {
      let path = rawUrl;
      try {
        const u = new URL(rawUrl);
        path = u.pathname;
      } catch {}

      const cleanPath = (path || "").replace(/\/+$/, "") || "/";

      if (cleanPath === "/" || cleanPath === "") return "Home Page (trappedintoarchitecture.com)";
      if (cleanPath === "/jobs") return "Jobs Board (All Architecture Jobs)";
      if (cleanPath === "/internships") return "Internships Board (Architecture Internships)";
      if (cleanPath === "/post-job") return "Post a Job";
      if (cleanPath.startsWith("/admin")) return "Admin Portal";

      if (cleanPath.startsWith("/jobs/")) {
        const seg = cleanPath.replace("/jobs/", "").split("/")[0].split("?")[0];
        const uuid = decodeUuid(seg) || seg;
        if (jobLookup.has(uuid)) return jobLookup.get(uuid)!;
        if (jobLookup.has(seg)) return jobLookup.get(seg)!;
        return `Job Post (${seg.length > 12 ? seg.slice(0, 10) + "…" : seg})`;
      }

      if (cleanPath.startsWith("/companies/")) {
        const slug = cleanPath.replace("/companies/", "").split("/")[0].split("?")[0].toLowerCase();
        if (companyLookup.has(slug)) return companyLookup.get(slug)!;
        const formatted = slug
          .split("-")
          .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
        return `${formatted} (Company Profile)`;
      }

      const formatted = cleanPath
        .replace(/^\//, "")
        .split("-")
        .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      return formatted || rawUrl;
    };

    const keywords = queryRows;
    const pages = pageRows.map((p) => {
      let path = p.page;
      try {
        path = new URL(p.page).pathname;
      } catch {}
      return {
        page: p.page,
        path: path || p.page,
        title: resolvePageTitle(p.page),
        clicks: p.clicks,
        impressions: p.impressions,
        ctr: p.ctr,
        position: p.position,
      };
    });

    const fallbackClicks = keywords.reduce((sum, k) => sum + k.clicks, 0);
    const fallbackImpressions = keywords.reduce((sum, k) => sum + k.impressions, 0);
    const totalClicks = siteTotalClicks !== null ? siteTotalClicks : fallbackClicks;
    const totalImpressions = siteTotalImpressions !== null ? siteTotalImpressions : fallbackImpressions;
    const avgCtr = totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 1000) / 10 : 0;
    const avgPosition =
      siteAvgPosition !== null && siteTotalImpressions !== null && siteTotalImpressions > 0
        ? siteAvgPosition
        : keywords.length > 0
        ? Math.round((keywords.reduce((sum, k) => sum + k.position, 0) / keywords.length) * 10) / 10
        : 0;

    return NextResponse.json({
      connected: true,
      clientEmail,
      projectId,
      siteUrl: successfulSiteUrl,
      timeframe: daysParam,
      windowLabel,
      hourlyNote: hourlyNote || undefined,
      startDate,
      endDate,
      totals: {
        clicks: totalClicks,
        impressions: totalImpressions,
        ctr: `${avgCtr}%`,
        position: avgPosition,
      },
      keywords,
      pages,
    });
  } catch (error: any) {
    console.error("GSC API error:", error);
    return NextResponse.json(
      {
        connected: false,
        error: error.message || "Failed to fetch Google Search Console data",
      },
      { status: 500 }
    );
  }
}
