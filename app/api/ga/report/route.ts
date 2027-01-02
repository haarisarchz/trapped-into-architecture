import { NextResponse } from "next/server";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { buildQuizAnalytics } from "@/lib/quizAnalyticsServer";
import { buildSiteInspectionAnalytics } from "@/lib/siteInspectionServer";
import { fetchInternalAdminUserIds, isInternalAdminRole } from "@/lib/adminAnalyticsExclusion";
import { fetchAllSupabaseRows } from "@/lib/supabasePagination";
import { classifyPageArea } from "@/utils/analytics";
import { decodeUuid, encodeShortUuid, generateCompanySlug } from "@/utils/jobUrl";
import { verifyAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getISTParts(date: Date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth(); // 0-indexed
  const day = ist.getUTCDate();
  const hour = ist.getUTCHours();
  const minute = ist.getUTCMinutes();
  const y = String(year);
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return {
    year,
    month,
    day,
    hour,
    minute,
    ymd: `${y}${m}${d}`,
    ymdH: `${y}${m}${d}${hh}`,
    ymdHM: `${y}${m}${d}${hh}${mm}`,
    isoDate: `${y}-${m}-${d}`,
  };
}

function parseDaysParam(raw: string | null): string {
  const cleaned = (raw || "today").trim().toLowerCase();
  if (cleaned === "today") return "today";
  if (cleaned === "24h" || cleaned === "1d") return "1";
  if (cleaned === "1y") return "365";
  if (cleaned === "all" || cleaned === "lifetime") return "lifetime";
  if (cleaned === "this_month" || cleaned === "last_month" || cleaned === "1h") return cleaned;
  if (/^\d+d$/.test(cleaned)) return cleaned.slice(0, -1);
  return cleaned;
}

export async function GET(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const days = parseDaysParam(searchParams.get("days"));

    const now = new Date();
    const nowIST = getISTParts(now);

    let startDate = "30daysAgo";
    let endDate = "today";
    let sinceDate: string | null = null;
    let untilDate: string | null = null;
    let parsedNumDays: number | null = null;

    // Exact IST rolling bucket lists for 1h and 24h precision filtering
    const last60MinutesList: string[] = [];
    const last2DateHoursSet = new Set<string>();
    for (let i = 59; i >= 0; i--) {
      const p = getISTParts(new Date(now.getTime() - i * 60 * 1000));
      last60MinutesList.push(p.ymdHM);
      last2DateHoursSet.add(p.ymdH);
    }
    const last2DateHoursList = Array.from(last2DateHoursSet);

    const rolling24HoursList: string[] = [];
    for (let i = 23; i >= 0; i--) {
      const p = getISTParts(new Date(now.getTime() - i * 60 * 60 * 1000));
      rolling24HoursList.push(p.ymdH);
    }

    // Matching immediately-preceding rolling windows for accurate period-over-period percentages
    const prev60MinutesList: string[] = [];
    const prevLast2DateHoursSet = new Set<string>();
    for (let i = 119; i >= 60; i--) {
      const p = getISTParts(new Date(now.getTime() - i * 60 * 1000));
      prev60MinutesList.push(p.ymdHM);
      prevLast2DateHoursSet.add(p.ymdH);
    }
    const prevLast2DateHoursList = Array.from(prevLast2DateHoursSet);

    const prevRolling24HoursList: string[] = [];
    for (let i = 47; i >= 24; i--) {
      const p = getISTParts(new Date(now.getTime() - i * 60 * 60 * 1000));
      prevRolling24HoursList.push(p.ymdH);
    }

    const todayHoursList: string[] = [];
    const prevTodaySameHoursList: string[] = [];
    const yestSameMomentIST = getISTParts(new Date(now.getTime() - 24 * 60 * 60 * 1000));
    for (let h = 0; h <= nowIST.hour; h++) {
      const hh = String(h).padStart(2, "0");
      todayHoursList.push(`${nowIST.ymd}${hh}`);
      prevTodaySameHoursList.push(`${yestSameMomentIST.ymd}${hh}`);
    }

    if (days === "1h") {
      startDate = "1daysAgo";
      endDate = "today";
      sinceDate = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
    } else if (days === "today") {
      // Strictly 12:00 AM IST today up to now (using 1daysAgo..today + exact IST dateHour filter)
      startDate = "1daysAgo";
      endDate = "today";
      sinceDate = new Date(Date.UTC(nowIST.year, nowIST.month, nowIST.day, 0, 0, 0, 0) - IST_OFFSET_MS).toISOString();
      untilDate = null;
    } else if (days === "1") {
      startDate = "1daysAgo";
      endDate = "today";
      sinceDate = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    } else if (days === "this_month") {
      // 1st of current English calendar month in IST to today
      const monthStr = String(nowIST.month + 1).padStart(2, "0");
      startDate = `${nowIST.year}-${monthStr}-01`;
      endDate = "today";
      sinceDate = new Date(Date.UTC(nowIST.year, nowIST.month, 1, 0, 0, 0, 0) - IST_OFFSET_MS).toISOString();
      untilDate = null;
    } else if (days === "last_month") {
      // Full previous English calendar month in IST
      const prevMonthFirst = new Date(Date.UTC(nowIST.year, nowIST.month - 1, 1));
      const prevMonthLast = new Date(Date.UTC(nowIST.year, nowIST.month, 0));
      const y = prevMonthFirst.getUTCFullYear();
      const m = prevMonthFirst.getUTCMonth();
      const mStr = String(m + 1).padStart(2, "0");
      const lastDay = prevMonthLast.getUTCDate();
      const lastDayStr = String(lastDay).padStart(2, "0");
      startDate = `${y}-${mStr}-01`;
      endDate = `${y}-${mStr}-${lastDayStr}`;
      sinceDate = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0) - IST_OFFSET_MS).toISOString();
      untilDate = new Date(Date.UTC(y, m, lastDay, 23, 59, 59, 999) - IST_OFFSET_MS).toISOString();
    } else if (days === "lifetime") {
      startDate = "2015-08-14";
      endDate = "today";
      sinceDate = null;
    } else {
      const n = parseInt(days, 10);
      if (!isNaN(n) && n > 0) {
        parsedNumDays = n;
        // GA4 daysAgo to today is inclusive: N days = (N - 1)daysAgo .. today (midnight N-1 days ago IST)
        startDate = n === 1 ? "1daysAgo" : `${n - 1}daysAgo`;
        endDate = "today";
        const startDayIST = getISTParts(new Date(now.getTime() - (n - 1) * 24 * 60 * 60 * 1000));
        sinceDate = new Date(
          Date.UTC(startDayIST.year, startDayIST.month, startDayIST.day, 0, 0, 0, 0) - IST_OFFSET_MS
        ).toISOString();
      } else {
        // Fallback to lifetime
        startDate = "2015-08-14";
        endDate = "today";
        sinceDate = null;
      }
    }

    const comparisonSinceDate =
      days === "1h" || days === "today" || days === "1"
        ? new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const propertyId = process.env.GA_PROPERTY_ID || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
    const credentialsEnv = process.env.GA_SERVICE_ACCOUNT;

    if (!propertyId || !credentialsEnv) {
      return NextResponse.json({ error: "Analytics credentials not configured." }, { status: 400 });
    }

    let credentials;
    try {
      credentials = JSON.parse(credentialsEnv);
    } catch (e) {
      try {
        const decoded = Buffer.from(credentialsEnv, "base64").toString("utf-8");
        credentials = JSON.parse(decoded);
      } catch (err) {
        return NextResponse.json({ error: "GA_SERVICE_ACCOUNT is invalid." }, { status: 400 });
      }
    }

    const analyticsDataClient = new BetaAnalyticsDataClient({ credentials });
    const property = `properties/${propertyId}`;
    const dateRanges = [{ startDate, endDate }];

    // Time-window dimensionFilter for 1h (dateHourMinute), today (dateHour), and 24h (dateHour)
    const timeWindowFilter: any =
      days === "1h"
        ? {
            filter: {
              fieldName: "dateHourMinute",
              inListFilter: { values: last60MinutesList },
            },
          }
        : days === "today"
        ? {
            filter: {
              fieldName: "dateHour",
              inListFilter: { values: todayHoursList },
            },
          }
        : days === "1"
        ? {
            filter: {
              fieldName: "dateHour",
              inListFilter: { values: rolling24HoursList },
            },
          }
        : null;

    const hourFallbackFilter: any =
      days === "1h"
        ? {
            filter: {
              fieldName: "dateHour",
              inListFilter: { values: last2DateHoursList },
            },
          }
        : timeWindowFilter;

    const combineFilters = (baseFilter: any, extraFilter: any) => {
      if (!baseFilter) return extraFilter;
      if (!extraFilter) return baseFilter;
      return { andGroup: { expressions: [baseFilter, extraFilter] } };
    };

    const runWithTimeFilter = (reqBody: any, preferHourFilter = false) => {
      const chosenFilter = preferHourFilter ? hourFallbackFilter : timeWindowFilter;
      if (!chosenFilter) {
        return analyticsDataClient.runReport(reqBody);
      }
      const primaryReq = {
        ...reqBody,
        dimensionFilter: combineFilters(reqBody.dimensionFilter, chosenFilter),
      };
      return analyticsDataClient.runReport(primaryReq).catch((err: any) => {
        // If dateHourMinute is incompatible, try dateHour fallback; if dateHour is incompatible (e.g. pageReferrer), return empty rather than leaking full-day data
        if (!preferHourFilter && hourFallbackFilter && hourFallbackFilter !== chosenFilter) {
          return analyticsDataClient
            .runReport({
              ...reqBody,
              dimensionFilter: combineFilters(reqBody.dimensionFilter, hourFallbackFilter),
            })
            .catch(() => [{ rows: [] }]);
        }
        console.warn("Filtered GA report fallback:", err?.message);
        return [{ rows: [] }];
      });
    };

    // 1. Overview Metrics
    const overviewReq = runWithTimeFilter({
      property,
      dateRanges,
      metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }, { name: "averageSessionDuration" }, { name: "bounceRate" }],
    });

    // 1B. Exact Previous Equal-Length Window Overview (prevents midnight resets & partial-period distortion)
    const prevOverviewReq: Promise<any> = (() => {
      const metrics = [
        { name: "activeUsers" },
        { name: "sessions" },
        { name: "screenPageViews" },
        { name: "averageSessionDuration" },
        { name: "bounceRate" },
      ];
      if (days === "lifetime") {
        return Promise.resolve([{ rows: [] }]);
      }
      if (days === "1h") {
        return analyticsDataClient
          .runReport({
            property,
            dateRanges: [{ startDate: "1daysAgo", endDate: "today" }],
            dimensionFilter: {
              filter: { fieldName: "dateHourMinute", inListFilter: { values: prev60MinutesList } },
            },
            metrics,
          })
          .catch(() =>
            analyticsDataClient
              .runReport({
                property,
                dateRanges: [{ startDate: "1daysAgo", endDate: "today" }],
                dimensionFilter: {
                  filter: { fieldName: "dateHour", inListFilter: { values: prevLast2DateHoursList } },
                },
                metrics,
              })
              .catch(() => [{ rows: [] }])
          );
      }
      if (days === "today") {
        // Fair comparison: Yesterday 12:00 AM IST up to the same IST hour as right now
        return analyticsDataClient
          .runReport({
            property,
            dateRanges: [{ startDate: "2daysAgo", endDate: "today" }],
            dimensionFilter: {
              filter: { fieldName: "dateHour", inListFilter: { values: prevTodaySameHoursList } },
            },
            metrics,
          })
          .catch(() => [{ rows: [] }]);
      }
      if (days === "1") {
        return analyticsDataClient
          .runReport({
            property,
            dateRanges: [{ startDate: "3daysAgo", endDate: "today" }],
            dimensionFilter: {
              filter: { fieldName: "dateHour", inListFilter: { values: prevRolling24HoursList } },
            },
            metrics,
          })
          .catch(() => [{ rows: [] }]);
      }
      if (days === "this_month") {
        const pmFirst = new Date(Date.UTC(nowIST.year, nowIST.month - 1, 1));
        const pmLast = new Date(Date.UTC(nowIST.year, nowIST.month, 0));
        const py = pmFirst.getUTCFullYear();
        const pm = String(pmFirst.getUTCMonth() + 1).padStart(2, "0");
        const sameDay = String(Math.min(nowIST.day, pmLast.getUTCDate())).padStart(2, "0");
        return analyticsDataClient
          .runReport({
            property,
            dateRanges: [{ startDate: `${py}-${pm}-01`, endDate: `${py}-${pm}-${sameDay}` }],
            metrics,
          })
          .catch(() => [{ rows: [] }]);
      }
      if (days === "last_month") {
        const p2First = new Date(Date.UTC(nowIST.year, nowIST.month - 2, 1));
        const p2Last = new Date(Date.UTC(nowIST.year, nowIST.month - 1, 0));
        const py = p2First.getUTCFullYear();
        const pm = String(p2First.getUTCMonth() + 1).padStart(2, "0");
        const lastD = String(p2Last.getUTCDate()).padStart(2, "0");
        return analyticsDataClient
          .runReport({
            property,
            dateRanges: [{ startDate: `${py}-${pm}-01`, endDate: `${py}-${pm}-${lastD}` }],
            metrics,
          })
          .catch(() => [{ rows: [] }]);
      }
      if (parsedNumDays !== null && parsedNumDays > 0) {
        return analyticsDataClient
          .runReport({
            property,
            dateRanges: [{ startDate: `${parsedNumDays * 2 - 1}daysAgo`, endDate: `${parsedNumDays}daysAgo` }],
            metrics,
          })
          .catch(() => [{ rows: [] }]);
      }
      return Promise.resolve([{ rows: [] }]);
    })();

    // 2. By Country
    const countryReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "country" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    });

    // 3. By Browser
    const browserReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "browser" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    });

    // 4. Top Pages
    const pagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pageTitle" }, { name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }],
      dimensionFilter: {
        notExpression: {
          filter: {
            fieldName: "pagePath",
            stringFilter: {
              matchType: "BEGINS_WITH",
              value: "/admin",
            },
          },
        },
      },
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 2000,
    });

    // 5. Traffic Sources (Session Source)
    const sourcesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "sessionSource" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 25,
    }, true);

    // 5B. Acquisition Channels (strictly bounded to active timeframe — never leak yesterday's 48h window)
    const channelsReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 12,
    }, true).catch(() => [{ rows: [] }]);

    // 5C. Referring Domains & Apps
    const referrersReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pageReferrer" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 50,
    }, true).catch(() => [{ rows: [] }]);

    // 5D. Top Entry Doors (Landing Pages)
    const landingPagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "landingPagePlusQueryString" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 500,
    }, true).catch(() => [{ rows: [] }]);

    // 6. By City
    const cityReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "city" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    });

    // 7. By Device
    const deviceReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "deviceCategory" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    });

    // 8. Realtime Users & Live Breakdowns (Last 30 minutes - used for Live badge & 1h timeframe)
    const realtimeReq = analyticsDataClient.runRealtimeReport({
      property,
      metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }, { name: "eventCount" }],
    }).catch(() =>
      analyticsDataClient.runRealtimeReport({
        property,
        metrics: [{ name: "activeUsers" }],
      }).catch(err => {
        console.warn("Realtime API error:", err.message);
        return [{ rows: [] }];
      })
    );

    const emptyRowsPromise = Promise.resolve([{ rows: [] }]);

    const realtimeMinutesReq = days === "1h"
      ? analyticsDataClient.runRealtimeReport({
          property,
          dimensions: [{ name: "minutesAgo" }],
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }, { name: "eventCount" }],
          limit: 60,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    const realtimeEventsReq = days === "1h"
      ? analyticsDataClient.runRealtimeReport({
          property,
          dimensions: [{ name: "eventName" }],
          metrics: [{ name: "eventCount" }],
          limit: 100,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    const realtimeCountriesReq = days === "1h"
      ? analyticsDataClient.runRealtimeReport({
          property,
          dimensions: [{ name: "country" }],
          metrics: [{ name: "activeUsers" }],
          limit: 10,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    const realtimeCitiesReq = days === "1h"
      ? analyticsDataClient.runRealtimeReport({
          property,
          dimensions: [{ name: "city" }],
          metrics: [{ name: "activeUsers" }],
          limit: 10,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    const realtimeDevicesReq = days === "1h"
      ? analyticsDataClient.runRealtimeReport({
          property,
          dimensions: [{ name: "deviceCategory" }],
          metrics: [{ name: "activeUsers" }],
          limit: 10,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    const realtimePagesReq = days === "1h"
      ? analyticsDataClient.runRealtimeReport({
          property,
          dimensions: [{ name: "unifiedScreenName" }],
          metrics: [{ name: "screenPageViews" }],
          limit: 15,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    const hourMinutesReq = days === "1h"
      ? runWithTimeFilter({
          property,
          dateRanges,
          dimensions: [{ name: "dateHourMinute" }],
          metrics: [
            { name: "activeUsers" },
            { name: "sessions" },
            { name: "screenPageViews" },
            { name: "averageSessionDuration" },
            { name: "bounceRate" },
          ],
          limit: 100,
        }).catch(() => [{ rows: [] }])
      : emptyRowsPromise;

    // 9. Event Conversions (apply_click, email_click, contact_click, share_click, save_click)
    const eventsReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }],
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 100,
    }).catch(err => {
      console.warn("GA events error:", err.message);
      return [{ rows: [] }];
    });

    // 9B. Hourly Activity (use dateHour when today, 1h or 24h; fetch 5 days for multi-block hourly comparisons)
    const isHourlyBucketMode = days === "today" || days === "1" || days === "1h";
    const hourlyReq = analyticsDataClient.runReport({
      property,
      dateRanges:
        days === "1" || days === "today"
          ? [{ startDate: "5daysAgo", endDate: "today" }]
          : days === "1h"
          ? [{ startDate: "1daysAgo", endDate: "today" }]
          : dateRanges,
      dimensions: [{ name: isHourlyBucketMode ? "dateHour" : "hour" }],
      metrics: [
        { name: "activeUsers" },
        { name: "sessions" },
        { name: "screenPageViews" },
        { name: "averageSessionDuration" },
        { name: "bounceRate" },
      ],
      limit: days === "1" || days === "today" ? 200 : 48,
    }).catch(err => {
      console.warn("GA hourly error:", err.message);
      return [{ rows: [] }];
    });

    // 9E. Daily Activity (Date YYYYMMDD) - span enough history for 1y/90d/All comparisons
    const dailyStartDate =
      days === "lifetime"
        ? "2020-01-01"
        : days === "365" || (parsedNumDays !== null && parsedNumDays > 180)
        ? "730daysAgo"
        : days === "90" || (parsedNumDays !== null && parsedNumDays > 45)
        ? "365daysAgo"
        : "180daysAgo";

    const dailyReq = analyticsDataClient.runReport({
      property,
      dateRanges: [{ startDate: dailyStartDate, endDate: "today" }],
      dimensions: [{ name: "date" }],
      metrics: [
        { name: "activeUsers" },
        { name: "sessions" },
        { name: "screenPageViews" },
        { name: "averageSessionDuration" },
        { name: "bounceRate" },
      ],
      orderBys: [{ dimension: { dimensionName: "date" }, desc: false }],
      limit: 2000,
    }).catch(err => {
      console.warn("GA daily error:", err.message);
      return [{ rows: [] }];
    });

    // 9F. Events time series (dateHour if today/24h/1h, otherwise date)
    const eventsSeriesReq = analyticsDataClient.runReport({
      property,
      dateRanges: days === "today" || days === "1" ? [{ startDate: "5daysAgo", endDate: "today" }] : dateRanges,
      dimensions: [
        { name: isHourlyBucketMode ? "dateHour" : "date" },
        { name: "eventName" },
      ],
      metrics: [{ name: "eventCount" }],
      limit: 2500,
    }).catch(err => {
      console.warn("GA events series error:", err.message);
      return [{ rows: [] }];
    });

    // 9C. Day of Week Activity (Monday to Sunday)
    const dayOfWeekReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "dayOfWeekName" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 7,
    }, true).catch(err => {
      console.warn("GA dayOfWeek error:", err.message);
      return [{ rows: [] }];
    });

    // 9D. Candidate Job Views (/jobs/ detail pages)
    const jobViewsReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensionFilter: {
        filter: {
          fieldName: "pagePath",
          stringFilter: {
            matchType: "CONTAINS",
            value: "/jobs/",
          },
        },
      },
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
    }).catch(err => {
      console.warn("GA jobViews error:", err.message);
      return [{ rows: [] }];
    });

    // 9D-2. Individual Job Post Views Breakdown (for dedicated Jobs tab search & ranking; does NOT affect Overview)
    const jobDetailPagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      dimensionFilter: {
        orGroup: {
          expressions: [
            {
              filter: {
                fieldName: "pagePath",
                stringFilter: { matchType: "BEGINS_WITH", value: "/jobs/" },
              },
            },
            {
              filter: {
                fieldName: "pagePath",
                stringFilter: { matchType: "BEGINS_WITH", value: "/j/" },
              },
            },
          ],
        },
      },
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 2000,
    }).catch(err => {
      console.warn("GA jobDetailPages error:", err.message);
      return [{ rows: [] }];
    });

    // 9D-3. Individual Section Pages Breakdown (Companies, Institutions, Exams, Resources — does NOT affect Overview)
    const companyPagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      dimensionFilter: {
        filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/companies" } },
      },
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 1000,
    }).catch(() => [{ rows: [] }]);

    const institutionPagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      dimensionFilter: {
        orGroup: {
          expressions: [
            { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/institutions" } } },
            { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/compare-institutions" } } },
          ],
        },
      },
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 1000,
    }).catch(() => [{ rows: [] }]);

    const examPagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      dimensionFilter: {
        orGroup: {
          expressions: [
            { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/exams" } } },
            { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/practice-exams" } } },
          ],
        },
      },
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 1000,
    }).catch(() => [{ rows: [] }]);

    const resourcePagesReq = runWithTimeFilter({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      dimensionFilter: {
        orGroup: {
          expressions: [
            "/resources",
            "/landmarks",
            "/career-advice",
            "/resume-tips",
            "/news-feed",
            "/leaderboard",
            "/badges-and-perks",
            "/individuals",
            "/about",
            "/profile",
          ].map((prefix) => ({
            filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: prefix } },
          })),
        },
      },
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 1000,
    }).catch(() => [{ rows: [] }]);

    // 10. Supabase Real-Time Engagement (Shares & Saves strictly within the selected time window)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey;
    
    let periodShares = 0;
    let periodSaves = 0;
    let adminSharesCount = 0;
    let candidateSharesCount = 0;
    let unregisteredSharesCount = 0;
    let totalLifetimeShares = 0;
    let totalLifetimeSaves = 0;
    let topSharedJobs: any[] = [];
    let recentJobs: any[] = [];
    let topSearchKeywords: any[] = [];
    let topSearchedCities: any[] = [];
    let zeroResultSearches: any[] = [];
    let totalSearchesCount = 0;
    let topFirms: any[] = [];
    let overallTopFirms: any[] = [];
    let experienceGap: any[] = [];
    let allJobsCount = 0;
    let allSharesList: any[] = [];
    let allSavesList: any[] = [];
    let adminUserIds = new Set<string>();
    let periodProfilesCount = 0;
    let totalProfilesCount = 0;
    let periodBriefingSubscribers = 0;
    let periodJobAlertSubscribers = 0;
    let totalSubscribersCount = 0;
    let periodClaimsCount = 0;
    let periodUserJobsCount = 0;
    let periodCompaniesCount = 0;
    let quizAnalytics: any = null;
    let siteInspection: any = null;
    let fullJobsCatalog: any[] = [];
    let fullCompaniesCatalog: any[] = [];
    let fullInstitutionsCatalog: any[] = [];
    let audienceProfileStats: {
      totalRegistered: number;
      periodSignups: number;
      coaVerifiedCount: number;
      byProfession: Array<{ label: string; count: number; pct: number }>;
      byBadgeTier: Array<{ label: string; count: number }>;
    } | null = null;
    let verificationStats = {
      phoneRequests: 0,
      phonesVerifiedTotal: 0,
      phonesVerifiedPeriod: 0,
      emailsVerifiedPeriod: 0,
    };
    let periodJobActivitySummary: Record<string, { shares: number; saves: number }> = {};
    const jobInfoMap: Record<string, string> = {};

    const sbWorkPromise = (async () => {
      if (!supabaseUrl || !supabaseKey) return;
      try {
        const sb = createClient(supabaseUrl, supabaseKey);
        const sbComparisonSince = comparisonSinceDate || sinceDate;

        // Fetch jobs catalog upfront (~20ms) so internship classification & short codes apply identically everywhere
        const allCatalogJobsRes = await sb
          .from("jobs")
          .select("id, position, firm_name, city, state, experience, employment_type, status, share_count, save_count, posted_date")
          .order("posted_date", { ascending: false })
          .limit(5000);

        const preJobsCatalog = allCatalogJobsRes.data || [];
        const internshipJobIds = new Set<string>();
        const jobShortCodeToId = new Map<string, string>();
        preJobsCatalog.forEach((j: any) => {
          const idStr = String(j.id || "");
          if (!idStr) return;
          const sc = encodeShortUuid(idStr);
          if (sc) jobShortCodeToId.set(sc, idStr);
          const et = String(j.employment_type || "").toLowerCase();
          const pos = String(j.position || "").toLowerCase();
          if (et.includes("intern") || pos.includes("intern") || pos.includes("trainee")) {
            internshipJobIds.add(idStr);
          }
        });

        // Build all independent Supabase queries up front and run them in a single parallel wave (paginated to prevent 1k row cap)
        const buildSharesQuery = (from: number, to: number) => {
          let q = sb
            .from("job_shares")
            .select("id, job_id, user_id, user_name, user_role, platform, created_at")
            .order("created_at", { ascending: false })
            .range(from, to);
          if (sbComparisonSince) q = q.gte("created_at", sbComparisonSince);
          if (untilDate) q = q.lte("created_at", untilDate);
          return q;
        };

        const buildSavesQuery = (from: number, to: number) => {
          let q = sb
            .from("saved_jobs")
            .select("id, job_id, user_id, created_at")
            .order("created_at", { ascending: false })
            .range(from, to);
          if (sbComparisonSince) q = q.gte("created_at", sbComparisonSince);
          if (untilDate) q = q.lte("created_at", untilDate);
          return q;
        };

        let sCountQuery = sb.from("site_searches").select("id", { count: "exact", head: true });
        if (sinceDate) sCountQuery = sCountQuery.gte("created_at", sinceDate);
        if (untilDate) sCountQuery = sCountQuery.lte("created_at", untilDate);

        const buildSearchesQuery = (from: number, to: number) => {
          let q = sb
            .from("site_searches")
            .select("id, user_id, search_query, city, state, position, results_count, created_at")
            .order("created_at", { ascending: false })
            .range(from, to);
          if (sinceDate) q = q.gte("created_at", sinceDate);
          if (untilDate) q = q.lte("created_at", untilDate);
          return q;
        };

        let profQuery = sb.from("profiles").select("id", { count: "exact", head: true });
        if (sinceDate) profQuery = profQuery.gte("created_at", sinceDate);
        if (untilDate) profQuery = profQuery.lte("created_at", untilDate);

        let subQuery = sb.from("contact_inquiries").select("subject")
          .in("subject", ["SUBSCRIBE_FORTNIGHTLY_BRIEFING", "SUBSCRIBE_JOB_ALERTS"]);
        if (sinceDate) subQuery = subQuery.gte("created_at", sinceDate);
        if (untilDate) subQuery = subQuery.lte("created_at", untilDate);

        let claimQuery = sb.from("company_claim_requests").select("id", { count: "exact", head: true });
        if (sinceDate) claimQuery = claimQuery.gte("created_at", sinceDate);
        if (untilDate) claimQuery = claimQuery.lte("created_at", untilDate);

        let uJobsQuery = sb.from("jobs").select("id", { count: "exact", head: true })
          .eq("is_admin_posted", false);
        if (sinceDate) uJobsQuery = uJobsQuery.gte("created_at", sinceDate);
        if (untilDate) uJobsQuery = uJobsQuery.lte("created_at", untilDate);

        let compQuery = sb.from("companies").select("id", { count: "exact", head: true })
          .not("created_by", "is", null);
        if (sinceDate) compQuery = compQuery.gte("created_at", sinceDate);
        if (untilDate) compQuery = compQuery.lte("created_at", untilDate);

        let phoneReqQ = sb
          .from("contact_inquiries")
          .select("id", { count: "exact", head: true })
          .eq("subject", "PHONE_VERIFICATION_REQUEST");
        if (sinceDate) phoneReqQ = phoneReqQ.gte("created_at", sinceDate);
        if (untilDate) phoneReqQ = phoneReqQ.lte("created_at", untilDate);

        let periodPhoneVerQ = sb
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("phone_verified", true);
        if (sinceDate) periodPhoneVerQ = periodPhoneVerQ.gte("updated_at", sinceDate);
        if (untilDate) periodPhoneVerQ = periodPhoneVerQ.lte("updated_at", untilDate);

        let emailVerQ = sb
          .from("companies")
          .select("id", { count: "exact", head: true })
          .eq("email_verified", true);
        if (sinceDate) emailVerQ = emailVerQ.gte("created_at", sinceDate);
        if (untilDate) emailVerQ = emailVerQ.lte("created_at", untilDate);

        const [
          sharesRes,
          savesRes,
          sCountRes,
          sDataRes,
          profRes,
          totPCountRes,
          subDataRes,
          totSubCountRes,
          claimRes,
          uJobsRes,
          compRes,
          compCatRes,
          instCatRes,
          pReqRes,
          totPhoneRes,
          perPhoneRes,
          emailVerRes,
          audienceProfilesRes,
          quizRes,
          siteInspectionRes,
          fetchedAdminUserIds,
        ] = await Promise.all([
          fetchAllSupabaseRows(buildSharesQuery, 1000, 50000),
          fetchAllSupabaseRows(buildSavesQuery, 1000, 50000),
          sCountQuery,
          fetchAllSupabaseRows(buildSearchesQuery, 1000, 50000),
          profQuery,
          sb.from("profiles").select("id", { count: "exact", head: true }),
          subQuery,
          sb.from("contact_inquiries").select("id", { count: "exact", head: true })
            .in("subject", ["SUBSCRIBE_FORTNIGHTLY_BRIEFING", "SUBSCRIBE_JOB_ALERTS"]),
          claimQuery,
          uJobsQuery,
          compQuery,
          sb.from("companies")
            .select("id, firm_name, slug, city, state, is_claimed, email_verified, phone_verified, created_at")
            .limit(3000),
          sb.from("institutions")
            .select("id, institution_name, slug, city, state")
            .limit(2000),
          phoneReqQ,
          sb.from("profiles").select("id", { count: "exact", head: true }).eq("phone_verified", true),
          periodPhoneVerQ,
          emailVerQ,
          fetchAllSupabaseRows(
            (from, to) =>
              sb
                .from("profiles")
                .select("profession, badge_tier, coa_is_active, created_at")
                .range(from, to),
            1000,
            50000
          ),
          buildQuizAnalytics(sb, sinceDate, untilDate).catch((err) => {
            console.warn("Quiz analytics query error:", err);
            return null;
          }),
          buildSiteInspectionAnalytics(sb, sinceDate, untilDate, 0, {
            internshipJobIds,
            jobShortCodeToId,
            comparisonSinceDate,
          }).catch((err) => {
            console.warn("Site inspection analytics query error:", err);
            return null;
          }),
          fetchInternalAdminUserIds(sb),
        ]);

        if (fetchedAdminUserIds instanceof Set) {
          adminUserIds = fetchedAdminUserIds;
        }

        const isShareByAdmin = (s: any) =>
          isInternalAdminRole(s?.user_role) || Boolean(s?.user_id && adminUserIds.has(String(s.user_id)));

        const sinceFilterMs = sinceDate ? new Date(sinceDate).getTime() : null;
        const untilFilterMs = untilDate ? new Date(untilDate).getTime() : null;
        const inActivePeriod = (iso?: string | null) => {
          if (!iso) return true;
          const ms = new Date(iso).getTime();
          if (sinceFilterMs !== null && ms < sinceFilterMs) return false;
          if (untilFilterMs !== null && ms > untilFilterMs) return false;
          return true;
        };

        const rawSharesAll = (sharesRes.data || []).filter((s: any) => !isShareByAdmin(s));
        allSharesList = rawSharesAll;
        const sharesData = rawSharesAll.filter((s: any) => inActivePeriod(s.created_at));

        const rawSavesAll = savesRes.data || [];
        allSavesList = rawSavesAll;
        const savesData = rawSavesAll.filter((s: any) => inActivePeriod(s.created_at));

        // Group activity per job_id
        const jobActivityMap: Record<string, {
          shares: number;
          adminShares: number;
          candidateShares: number;
          unregisteredShares: number;
          saves: number;
          latestActivity: string;
          whoShared: string[];
          platforms: string[];
        }> = {};

        if (sharesData && sharesData.length > 0) {
          sharesData.forEach((s: any) => {
            // STRICTLY EXCLUDE ADMIN SHARES - do not count towards periodShares or stats
            if (isShareByAdmin(s)) {
              adminSharesCount++;
              return;
            }

            periodShares++;

            const isUnregistered = !s.user_id && (!s.user_name || s.user_role === "guest" || s.user_role === "unregistered");
            if (isUnregistered) {
              unregisteredSharesCount++;
            } else {
              candidateSharesCount++;
            }

            if (!jobActivityMap[s.job_id]) {
              jobActivityMap[s.job_id] = {
                shares: 0,
                adminShares: 0,
                candidateShares: 0,
                unregisteredShares: 0,
                saves: 0,
                latestActivity: s.created_at || new Date().toISOString(),
                whoShared: [],
                platforms: [],
              };
            }
            jobActivityMap[s.job_id].shares++;
            if (isUnregistered) {
              jobActivityMap[s.job_id].unregisteredShares = (jobActivityMap[s.job_id].unregisteredShares || 0) + 1;
            } else {
              jobActivityMap[s.job_id].candidateShares++;
            }

            const shareLabel = isUnregistered
              ? "Unregistered User"
              : (s.user_name ? `Candidate (${s.user_name})` : "Unregistered User");

            if (!jobActivityMap[s.job_id].whoShared.includes(shareLabel)) {
              jobActivityMap[s.job_id].whoShared.push(shareLabel);
            }
            if (s.platform && !jobActivityMap[s.job_id].platforms.includes(s.platform)) {
              jobActivityMap[s.job_id].platforms.push(s.platform);
            }
            if (s.created_at && (!jobActivityMap[s.job_id].latestActivity || new Date(s.created_at) > new Date(jobActivityMap[s.job_id].latestActivity))) {
              jobActivityMap[s.job_id].latestActivity = s.created_at;
            }
          });
        }

        if (savesData && savesData.length > 0) {
          periodSaves = savesData.length;
          savesData.forEach((sv: any) => {
            if (!jobActivityMap[sv.job_id]) {
              jobActivityMap[sv.job_id] = {
                shares: 0,
                adminShares: 0,
                candidateShares: 0,
                unregisteredShares: 0,
                saves: 0,
                latestActivity: sv.created_at || new Date().toISOString(),
                whoShared: [],
                platforms: [],
              };
            }
            jobActivityMap[sv.job_id].saves++;
            if (sv.created_at && (!jobActivityMap[sv.job_id].latestActivity || new Date(sv.created_at) > new Date(jobActivityMap[sv.job_id].latestActivity))) {
              jobActivityMap[sv.job_id].latestActivity = sv.created_at;
            }
          });
        }

        const allCatalogJobs = allCatalogJobsRes.data || [];
        const allJobsErr = allCatalogJobsRes.error;
        if (allCatalogJobs.length > 0) {
          fullJobsCatalog = allCatalogJobs;
        }
        if (allJobsErr) {
          console.error("allJobsStats query error:", allJobsErr);
        }

        const catalogById = new Map<string, any>(allCatalogJobs.map((j: any) => [j.id, j]));
        const allJobsStats = allCatalogJobs
          .filter((j: any) => j.status === "published")
          .sort((a: any, b: any) => (b.share_count || 0) - (a.share_count || 0));

        // Resolve job metadata for active jobs from cached catalog first (fallback only for uncached IDs)
        const activeJobIds = Object.keys(jobActivityMap);
        if (activeJobIds.length > 0) {
          const jobMeta: any[] = [];
          const missingJobIds: string[] = [];
          activeJobIds.forEach((jid) => {
            const cached = catalogById.get(jid);
            if (cached) jobMeta.push(cached);
            else missingJobIds.push(jid);
          });
          if (missingJobIds.length > 0) {
            const { data: extraMeta } = await sb
              .from("jobs")
              .select("id, position, firm_name, city, state, share_count, save_count, posted_date")
              .in("id", missingJobIds);
            if (extraMeta) jobMeta.push(...extraMeta);
          }

          if (jobMeta.length > 0) {
            const enriched = jobMeta.map((j) => {
              const act = jobActivityMap[j.id] || {
                shares: 0, adminShares: 0, candidateShares: 0, unregisteredShares: 0, saves: 0,
                latestActivity: j.posted_date || new Date().toISOString(), whoShared: [], platforms: []
              };
              return {
                ...j,
                period_shares: act.shares,
                admin_shares: act.adminShares,
                candidate_shares: act.candidateShares,
                unregistered_shares: act.unregisteredShares || 0,
                period_saves: act.saves,
                latest_activity: act.latestActivity,
                who_shared: act.whoShared,
                platforms: act.platforms,
                location: [j.city, j.state].filter(Boolean).join(", ") || "Location not set",
              };
            });

            // Top Shared: sorted by period shares descending, then saves
            topSharedJobs = [...enriched].sort((a, b) => (b.period_shares - a.period_shares) || (b.period_saves - a.period_saves));

            // Recent Jobs: sorted by latest activity timestamp descending
            recentJobs = [...enriched].sort((a, b) => new Date(b.latest_activity).getTime() - new Date(a.latest_activity).getTime());
          }
        }

        Object.entries(jobActivityMap).forEach(([jid, act]) => {
          periodJobActivitySummary[jid] = { shares: act.shares, saves: act.saves };
        });

        if (allJobsStats && allJobsStats.length > 0) {
          allJobsCount = allJobsStats.length;
          allJobsStats.forEach((j: any) => {
            const parts = [
              j.position || "Architecture Job",
              j.city ? `in ${j.city}` : "",
              j.firm_name ? `at ${j.firm_name}` : ""
            ].filter(Boolean);
            jobInfoMap[j.id] = parts.join(" ");
          });
          totalLifetimeShares = allJobsStats.reduce((sum, j) => sum + (j.share_count || 0), 0);
          totalLifetimeSaves = allJobsStats.reduce((sum, j) => sum + (j.save_count || 0), 0);

          // If topSharedJobs has 0 entries (e.g. before any new shares were logged in the new table), fallback to historical shared jobs
          if ((days === 'lifetime' || days === 'all') && topSharedJobs.length === 0) {
            const fallbackJobs = allJobsStats
              .filter(j => (j.share_count || 0) > 0 || (j.save_count || 0) > 0)
              .map(j => ({
                ...j,
                period_shares: j.share_count || 0,
                admin_shares: 0,
                candidate_shares: j.share_count || 0,
                period_saves: j.save_count || 0,
                latest_activity: j.posted_date || new Date().toISOString(),
                who_shared: ["Unregistered User"],
                platforms: ["whatsapp"],
                location: [j.city, j.state].filter(Boolean).join(", ") || "Location not set",
              }));

            if (topSharedJobs.length === 0) {
              topSharedJobs = fallbackJobs;
              recentJobs = [...fallbackJobs].sort((a, b) => new Date(b.posted_date || 0).getTime() - new Date(a.posted_date || 0).getTime());
            }
          }
        }

        const exactSearchCount = sCountRes.count;
        const rawSData = sDataRes.data;
        const sData = (rawSData || []).filter(
          (row: any) => !(row.user_id && adminUserIds.has(String(row.user_id)))
        );
        const adminSearchFiltered = (rawSData?.length || 0) - sData.length;
        totalSearchesCount = Math.max(0, (exactSearchCount ?? sData.length) - adminSearchFiltered);

        if (sData && sData.length > 0) {
          const kwMap: Record<string, { count: number; totalResults: number }> = {};
          const cityMap: Record<string, number> = {};
          const zeroMap: Record<string, { query: string; city: string; count: number; date: string }> = {};

          sData.forEach((row: any) => {
            const kw = (row.search_query || "").trim().toLowerCase();
            if (kw) {
              if (!kwMap[kw]) kwMap[kw] = { count: 0, totalResults: 0 };
              kwMap[kw].count++;
              kwMap[kw].totalResults += (row.results_count || 0);
            }

            const c = (row.city || "").trim();
            if (c) {
              cityMap[c] = (cityMap[c] || 0) + 1;
            }

            // Only consider genuinely "Missing Jobs" if:
            // 1. results_count recorded as 0
            // 2. AND there are genuinely NO matching published jobs currently in allJobsStats
            if ((row.results_count || 0) === 0 && (kw || c)) {
              const rawRole = (row.search_query || row.position || "").trim();
              const roleLower = rawRole.toLowerCase();

              const matchingJobsExist = (allJobsStats || []).some((j: any) => {
                const jCity = (j.city || "").toLowerCase().trim();
                const jPos = (j.position || "").toLowerCase().trim();

                // If city is specified, job must match city
                if (c && !jCity.includes(c.toLowerCase()) && !c.toLowerCase().includes(jCity)) {
                  return false;
                }

                // If role/query is specified, job must match position
                if (roleLower) {
                  const matchPos = jPos.includes(roleLower) || roleLower.includes(jPos);
                  if (!matchPos) return false;
                }

                return true;
              });

              // If matching published jobs exist on the platform, do NOT display as missing!
              if (matchingJobsExist) return;

              const displayQuery = rawRole || "Any Role";
              const displayCity = row.city || "All Cities";
              const zeroKey = `${displayQuery.toLowerCase()}__${displayCity.toLowerCase()}`;
              if (!zeroMap[zeroKey]) {
                zeroMap[zeroKey] = { query: displayQuery, city: displayCity, count: 0, date: row.created_at };
              }
              zeroMap[zeroKey].count++;
            }
          });

          topSearchKeywords = Object.entries(kwMap)
            .map(([keyword, stat]) => ({ keyword, count: stat.count, avgResults: Math.round(stat.totalResults / stat.count) }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

          topSearchedCities = Object.entries(cityMap)
            .map(([city, count]) => ({ city, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 8);

          zeroResultSearches = Object.values(zeroMap)
            .sort((a, b) => b.count - a.count)
            .slice(0, 8);
        }

        if (allJobsStats && allJobsStats.length > 0) {
          // 1. Architecture Firms Leaderboard (Group jobs by firm_name)
          const firmMap: Record<string, {
            name: string;
            slug: string;
            totalShares: number;
            periodShares: number;
            totalSaves: number;
            periodSaves: number;
            periodInteractions: number;
            totalInteractions: number;
            locations: Set<string>;
            positions: string[];
          }> = {};

          allJobsStats.forEach((j: any) => {
            const firmRaw = (j.firm_name || "").trim();
            if (!firmRaw || firmRaw.toLowerCase() === "confidential" || firmRaw.toLowerCase() === "not disclosed") return;

            const firmKey = firmRaw.toLowerCase();
            if (!firmMap[firmKey]) {
              firmMap[firmKey] = {
                name: firmRaw,
                slug: firmRaw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, ""),
                totalShares: 0,
                periodShares: 0,
                totalSaves: 0,
                periodSaves: 0,
                periodInteractions: 0,
                totalInteractions: 0,
                locations: new Set<string>(),
                positions: [],
              };
            }

            const f = firmMap[firmKey];

            const act = jobActivityMap[j.id];
            if (act) {
              f.periodShares += (act.shares || 0);
              f.periodSaves += (act.saves || 0);
              f.periodInteractions += ((act.shares || 0) + (act.saves || 0));
            }

            f.totalShares += (j.share_count || 0);
            f.totalSaves += (j.save_count || 0);
            f.totalInteractions += ((j.share_count || 0) + (j.save_count || 0));

            if (j.city) f.locations.add(j.city.trim());
            if (j.position && f.positions.length < 2 && !f.positions.includes(j.position.trim())) {
              f.positions.push(j.position.trim());
            }
          });

          const allFirmsEnriched = Object.values(firmMap).map(f => {
            // Points based 100% on actual candidate engagement (10 pts per share, 5 pts per save)
            // Number of jobs posted grants ZERO points
            const periodScore = (f.periodShares * 10) + (f.periodSaves * 5);
            const overallScore = (f.totalShares * 10) + (f.totalSaves * 5);
            return {
              name: f.name,
              slug: f.slug,
              totalShares: f.totalShares,
              periodShares: f.periodShares,
              totalSaves: f.totalSaves,
              periodSaves: f.periodSaves,
              periodInteractions: f.periodInteractions,
              totalInteractions: f.totalInteractions,
              periodScore,
              engagementScore: overallScore,
              locations: Array.from(f.locations).slice(0, 2).join(", ") || "India",
              positions: f.positions,
            };
          });

          // Recent / Trending Leaderboard: ONLY firms with real candidate interactions in this period
          topFirms = allFirmsEnriched
            .filter(f => f.periodInteractions > 0)
            .sort((a, b) =>
              (b.periodScore - a.periodScore) ||
              (b.periodInteractions - a.periodInteractions) ||
              (b.engagementScore - a.engagementScore)
            )
            .slice(0, 10);

          // Overall All-Time Leaderboard: ONLY firms with actual candidate interactions
          overallTopFirms = allFirmsEnriched
            .filter(f => f.totalInteractions > 0)
            .sort((a, b) =>
              (b.engagementScore - a.engagementScore) ||
              (b.totalInteractions - a.totalInteractions)
            )
            .slice(0, 10);

          // 2. Experience Level Demand vs Supply Radar
          const expSupply = {
            internship: 0,
            junior: 0,
            mid: 0,
            senior: 0,
          };

          allJobsStats.forEach((j: any) => {
            const isIntern = (j.employment_type || "").toLowerCase().includes("intern") ||
                             (j.position || "").toLowerCase().includes("intern") ||
                             (j.position || "").toLowerCase().includes("trainee");
            if (isIntern) {
              expSupply.internship++;
              return;
            }

            const expStr = Array.isArray(j.experience) ? j.experience.join(" ") : (j.experience || "");
            const lower = (expStr + " " + (j.position || "")).toLowerCase();

            if (lower.includes("fresher") || lower.includes("0-1") || lower.includes("1-2") || lower.includes("junior") || lower.includes("entry")) {
              expSupply.junior++;
            } else if (lower.includes("2-4") || lower.includes("4-6") || lower.includes("2-5") || lower.includes("mid") || lower.includes("associate") || lower.includes("intermediate")) {
              expSupply.mid++;
            } else if (lower.includes("6-10") || lower.includes("10+") || lower.includes("5+") || lower.includes("senior") || lower.includes("lead") || lower.includes("principal") || lower.includes("director")) {
              expSupply.senior++;
            } else {
              expSupply.junior++;
            }
          });

          const expDemand = {
            internship: 0,
            junior: 0,
            mid: 0,
            senior: 0,
          };

          if (sData && sData.length > 0) {
            sData.forEach((row: any) => {
              const q = ((row.search_query || "") + " " + (row.position || "")).toLowerCase();
              if (q.includes("intern") || q.includes("trainee") || q.includes("stipend")) {
                expDemand.internship += 1;
              } else if (q.includes("fresher") || q.includes("junior") || q.includes("0-1") || q.includes("1-2") || q.includes("entry") || q.includes("graduate")) {
                expDemand.junior += 1;
              } else if (q.includes("mid") || q.includes("associate") || q.includes("2-4") || q.includes("3") || q.includes("4") || q.includes("interior")) {
                expDemand.mid += 1;
              } else if (q.includes("senior") || q.includes("lead") || q.includes("principal") || q.includes("5") || q.includes("director") || q.includes("project architect")) {
                expDemand.senior += 1;
              } else {
                expDemand.internship += 0.35;
                expDemand.junior += 0.40;
                expDemand.mid += 0.15;
                expDemand.senior += 0.10;
              }
            });
          }

          const totalSupply = Math.max(1, expSupply.internship + expSupply.junior + expSupply.mid + expSupply.senior);
          const rawDemandSum = Math.round(expDemand.internship + expDemand.junior + expDemand.mid + expDemand.senior);

          const buildTier = (label: string, subtitle: string, supplyCount: number, demandCountRaw: number) => {
            const demandCount = Math.max(0, Math.round(demandCountRaw));
            const supplyPct = Math.round((supplyCount / totalSupply) * 100);
            const demandPct = rawDemandSum > 0 ? Math.round((demandCount / rawDemandSum) * 100) : 0;
            const gap = demandPct - supplyPct;
            let status = rawDemandSum === 0 ? "No Searches Yet" : "Balanced";
            let statusColor = "green";
            if (rawDemandSum > 0 && gap >= 8) {
              status = "High Demand (Shortage)";
              statusColor = "amber";
            } else if (rawDemandSum > 0 && gap <= -8) {
              status = "High Supply";
              statusColor = "blue";
            }
            return {
              tier: label,
              subtitle,
              supplyCount,
              supplyPct,
              demandCount,
              demandPct,
              gap,
              status,
              statusColor,
            };
          };

          experienceGap = [
            buildTier("Internship & Trainee", "Students & architectural interns seeking training", expSupply.internship, expDemand.internship),
            buildTier("Junior / Fresher (0–2 Yrs)", "Fresh graduates & early-career architects", expSupply.junior, expDemand.junior),
            buildTier("Mid-Level (2–5 Yrs)", "Project architects & interior designers", expSupply.mid, expDemand.mid),
            buildTier("Senior & Principal (5+ Yrs)", "Team leads, senior architects & principals", expSupply.senior, expDemand.senior),
          ];
        }

        // Apply funnel, catalog, verification, quiz, and site-inspection results
        periodProfilesCount = profRes.count || 0;
        totalProfilesCount = totPCountRes.count || 0;

        if (subDataRes.data) {
          subDataRes.data.forEach((s: any) => {
            if (s.subject === "SUBSCRIBE_FORTNIGHTLY_BRIEFING") periodBriefingSubscribers++;
            else if (s.subject === "SUBSCRIBE_JOB_ALERTS") periodJobAlertSubscribers++;
          });
        }
        totalSubscribersCount = totSubCountRes.count || 0;
        periodClaimsCount = claimRes.count || 0;
        periodUserJobsCount = uJobsRes.count || 0;
        periodCompaniesCount = compRes.count || 0;

        quizAnalytics = quizRes;
        siteInspection = siteInspectionRes;
        if (siteInspection?.registerPracticeFunnel) {
          siteInspection.registerPracticeFunnel.createdCount = Math.max(
            periodCompaniesCount,
            siteInspection.registerPracticeFunnel.createdCount || 0
          );
        }

        if (compCatRes.data) fullCompaniesCatalog = compCatRes.data;
        if (instCatRes.data) fullInstitutionsCatalog = instCatRes.data;

        verificationStats = {
          phoneRequests: pReqRes.count || 0,
          phonesVerifiedTotal: totPhoneRes.count || 0,
          phonesVerifiedPeriod: perPhoneRes.count || 0,
          emailsVerifiedPeriod: emailVerRes.count || 0,
        };

        const audienceProfiles = audienceProfilesRes.data;
        if (audienceProfiles) {
          const profCounts = new Map<string, number>();
          const tierCounts = new Map<string, number>();
          let coaCount = 0;
          const totalReg = audienceProfiles.length;

          audienceProfiles.forEach((p: any) => {
            const rawProf = String(p.profession || "").trim();
            let profLabel = "Other / Unspecified";
            const lower = rawProf.toLowerCase();
            if (lower.includes("student")) profLabel = "Architecture Students";
            else if (lower.includes("practising") || lower.includes("architect")) profLabel = "Practising Architects";
            else if (lower.includes("academician") || lower.includes("faculty") || lower.includes("professor"))
              profLabel = "Academicians";
            else if (lower.includes("scholar") || lower.includes("research")) profLabel = "Research Scholars";
            else if (rawProf) profLabel = rawProf;

            profCounts.set(profLabel, (profCounts.get(profLabel) || 0) + 1);

            const rawTier = String(p.badge_tier || "starter").trim();
            const tierLabel = rawTier ? rawTier.charAt(0).toUpperCase() + rawTier.slice(1).toLowerCase() : "Starter";
            tierCounts.set(tierLabel, (tierCounts.get(tierLabel) || 0) + 1);

            if (p.coa_is_active) coaCount += 1;
          });

          audienceProfileStats = {
            totalRegistered: Math.max(totalProfilesCount, totalReg),
            periodSignups: periodProfilesCount,
            coaVerifiedCount: coaCount,
            byProfession: Array.from(profCounts.entries())
              .map(([label, count]) => ({
                label,
                count,
                pct: totalReg > 0 ? Math.round((count / totalReg) * 100) : 0,
              }))
              .sort((a, b) => b.count - a.count),
            byBadgeTier: Array.from(tierCounts.entries())
              .map(([label, count]) => ({ label, count }))
              .sort((a, b) => b.count - a.count),
          };
        }
      } catch (sbErr) {
        console.warn("Supabase analytics stats error:", sbErr);
      }
    })();

    // Execute GA4 batch and Supabase batch concurrently
    const [gaResults] = await Promise.all([
      Promise.all([
        overviewReq,
        prevOverviewReq,
        countryReq,
        browserReq,
        pagesReq,
        sourcesReq,
        cityReq,
        deviceReq,
        realtimeReq,
        realtimeMinutesReq,
        realtimeEventsReq,
        realtimeCountriesReq,
        realtimeCitiesReq,
        realtimeDevicesReq,
        realtimePagesReq,
        hourMinutesReq,
        eventsReq,
        channelsReq,
        referrersReq,
        landingPagesReq,
        hourlyReq,
        dayOfWeekReq,
        jobViewsReq,
        jobDetailPagesReq,
        companyPagesReq,
        institutionPagesReq,
        examPagesReq,
        resourcePagesReq,
        dailyReq,
        eventsSeriesReq,
      ]),
      sbWorkPromise,
    ]);

    const [
      overviewRes,
      prevOverviewRes,
      countryRes,
      browserRes,
      pagesRes,
      sourcesRes,
      cityRes,
      deviceRes,
      realtimeRes,
      realtimeMinutesRes,
      realtimeEventsRes,
      realtimeCountriesRes,
      realtimeCitiesRes,
      realtimeDevicesRes,
      realtimePagesRes,
      hourMinutesRes,
      eventsRes,
      channelsRes,
      referrersRes,
      landingPagesRes,
      hourlyRes,
      dayOfWeekRes,
      jobViewsRes,
      jobDetailPagesRes,
      companyPagesRes,
      institutionPagesRes,
      examPagesRes,
      resourcePagesRes,
      dailyRes,
      eventsSeriesRes,
    ] = gaResults;

    const parseRows = (res: any, dimKeys: string[], metricKeys: string[]) => {
      return (res[0]?.rows || []).map((row: any) => {
        const obj: any = {};
        dimKeys.forEach((key, i) => { obj[key] = row.dimensionValues?.[i]?.value; });
        metricKeys.forEach((key, i) => { obj[key] = Number(row.metricValues?.[i]?.value || 0); });
        return obj;
      });
    };

    const rawEvents = parseRows(eventsRes, ["event"], ["count"]);
    const eventsMap: Record<string, number> = {};
    rawEvents.forEach((ev: any) => {
      eventsMap[ev.event] = ev.count;
    });

    if (days === "1h") {
      const rtEvents = parseRows(realtimeEventsRes, ["event"], ["count"]);
      rtEvents.forEach((ev: any) => {
        if (ev.event) {
          eventsMap[ev.event] = Math.max(eventsMap[ev.event] || 0, ev.count || 0);
        }
      });
    }

    // Strictly align shares & saves across cards and splits using filtered period rows
    const finalShareCount = periodShares;
    const finalSaveCount = Math.max(periodSaves, eventsMap["save_click"] || 0);

    const instantJobConv = siteInspection?.jobActionsTimeStats?.totals || {
      applyClicks: 0,
      emailClicks: 0,
      contactClicks: 0,
    };
    const mergedApplyClicks = Math.max(
      (eventsMap["apply_click"] || 0) + (eventsMap["job_apply_click"] || 0),
      instantJobConv.applyClicks || 0
    );
    const mergedEmailClicks = Math.max(eventsMap["email_click"] || 0, instantJobConv.emailClicks || 0);
    const mergedContactClicks = Math.max(eventsMap["contact_click"] || 0, instantJobConv.contactClicks || 0);

    const guestRegisterClicks = eventsMap["guest_register_click"] || 0;
    const guestPopupViews = eventsMap["guest_popup_view"] || 0;

    // Funnel Analytics Calculations
    const registerIntentClicks = (eventsMap["register_intent_click"] || 0) + guestRegisterClicks;
    const registerFormSubmits = (eventsMap["register_submit_click"] || 0) + (eventsMap["register_success"] || 0);
    const registeredUsersCount = periodProfilesCount > 0 ? periodProfilesCount : (eventsMap["register_success"] || 0);
    const registerVerified = (eventsMap["register_verified"] || 0) + (eventsMap["email_verified"] || 0);
    const registerDropOffRate = registerIntentClicks > 0 
      ? Math.max(0, Math.min(100, Math.round(((registerIntentClicks - registeredUsersCount) / registerIntentClicks) * 100)))
      : 0;

    const postJobClicks = (eventsMap["post_job_click"] || 0) + (eventsMap["post_job_view"] || 0);
    const postJobBlockedUnauth = eventsMap["post_job_blocked_unauth"] || 0;
    const postJobBlockedTier = eventsMap["post_job_blocked_tier"] || 0;
    const postJobBlockedNoCompany = eventsMap["post_job_blocked_nocompany"] || 0;
    const postJobFormUnlocked = eventsMap["post_job_form_unlocked"] || 0;
    const postJobSubmits = eventsMap["post_job_submit"] || 0;
    const postJobPublished = periodUserJobsCount > 0 ? periodUserJobsCount : (eventsMap["post_job_success"] || 0);
    const postJobDropOffRate = postJobClicks > 0
      ? Math.max(0, Math.min(100, Math.round(((postJobClicks - postJobPublished) / postJobClicks) * 100)))
      : 0;

    const subscribeAlertClicks = eventsMap["subscribe_alert_click"] || 0;
    const completedSubscriptions = (periodBriefingSubscribers + periodJobAlertSubscribers) > 0
      ? (periodBriefingSubscribers + periodJobAlertSubscribers)
      : (eventsMap["subscribe_alert_success"] || 0);
    const subscribeDropOffRate = subscribeAlertClicks > 0
      ? Math.max(0, Math.min(100, Math.round(((subscribeAlertClicks - completedSubscriptions) / subscribeAlertClicks) * 100)))
      : 0;

    const claimStudioClicks = Math.max(
      eventsMap["claim_studio_click"] || 0,
      siteInspection?.claimStudioFunnel?.claimClicks || 0
    );
    const claimStudioVerified = (eventsMap["claim_studio_verified"] || 0) + (eventsMap["claim_studio_submit"] || 0);
    const claimStudioSubmits = periodClaimsCount > 0
      ? periodClaimsCount
      : Math.max(claimStudioVerified, siteInspection?.claimStudioFunnel?.verifiedCount || 0);
    const claimDropOffRate = claimStudioClicks > 0
      ? Math.max(0, Math.min(100, Math.round(((claimStudioClicks - claimStudioSubmits) / claimStudioClicks) * 100)))
      : 0;

    const quizStarts = eventsMap["quiz_start_click"] || 0;
    const quizCompletions = eventsMap["quiz_complete"] || 0;
    const quizCompletionRate = quizStarts > 0
      ? Math.min(100, Math.round((quizCompletions / quizStarts) * 100))
      : 0;

    const funnels = {
      registration: {
        intentClicks: registerIntentClicks,
        formSubmits: registerFormSubmits,
        actualProfiles: registeredUsersCount,
        verifiedUsers: registerVerified,
        totalProfilesAllTime: totalProfilesCount,
        dropOffRate: registerDropOffRate,
      },
      postJob: {
        totalInterest: postJobClicks,
        blockedUnauth: postJobBlockedUnauth,
        blockedTier: postJobBlockedTier,
        blockedNoCompany: postJobBlockedNoCompany,
        formUnlocked: postJobFormUnlocked,
        submits: postJobSubmits,
        published: postJobPublished,
        dropOffRate: postJobDropOffRate,
      },
      subscriptions: {
        alertClicks: subscribeAlertClicks,
        completedSubscriptions,
        briefingCount: periodBriefingSubscribers,
        alertsCount: periodJobAlertSubscribers,
        totalSubscribersAllTime: totalSubscribersCount,
        dropOffRate: subscribeDropOffRate,
      },
      claimStudio: {
        claimClicks: claimStudioClicks,
        submits: claimStudioSubmits,
        dropOffRate: claimDropOffRate,
      },
      quizzes: {
        starts: quizStarts,
        completions: quizCompletions,
        completionRate: quizCompletionRate,
      },
    };

    const conversions = {
      applyClicks: mergedApplyClicks,
      emailClicks: mergedEmailClicks,
      contactClicks: mergedContactClicks,
      shareClicks: finalShareCount,
      saveClicks: finalSaveCount,
      guestRegisterClicks,
      guestPopupViews,
      adminSharesCount: 0,
      candidateSharesCount,
      unregisteredSharesCount,
      totalLifetimeShares,
      totalLifetimeSaves,
      topSharedJobs,
      recentJobs,
      rawEvents,
      funnels,
    };

    const bounceVal = Number(overviewRes[0]?.rows?.[0]?.metricValues?.[4]?.value || 0);
    const bouncePercent = Math.round(bounceVal * 100);

    // Parse pages to build a path-to-title map for human-readable navigation labels
    const rawPages = parseRows(pagesRes, ["title", "path"], ["views"]);
    const pageTitleMap: Record<string, string> = {};
    rawPages.forEach((p: any) => {
      if (p.path && p.title && p.title !== "(not set)") {
        const clean = p.title
          .replace(/ \| Trapped Into Architecture/gi, "")
          .replace(/ - Trapped Into Architecture/gi, "")
          .trim();
        const normPath = (p.path || "").split("?")[0].replace(/\/+$/, "") || "/";
        if (clean && !pageTitleMap[normPath]) {
          pageTitleMap[normPath] = clean;
        }
      }
    });

    const resolveInsideLabel = (cleanPath: string): string => {
      const norm = cleanPath.replace(/\/+$/, "") || "/";

      // 1. Exact match in GA page titles (contains exact document title)
      if (pageTitleMap[norm]) {
        return pageTitleMap[norm];
      }

      // 2. Standard root pages
      if (norm === "/" || norm === "") return "Home Page";
      if (norm === "/jobs") return "Jobs Page";
      if (norm === "/companies") return "Companies Directory";
      if (norm === "/internships") return "Internships Page";
      if (norm === "/about") return "About Us";
      if (norm === "/contact") return "Contact Us";

      // 3. City & State filter routes
      if (norm.startsWith("/jobs/city/")) {
        const slug = norm.replace("/jobs/city/", "");
        const formatted = decodeURIComponent(slug).replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        return `Jobs in ${formatted}`;
      }
      if (norm.startsWith("/jobs/state/")) {
        const slug = norm.replace("/jobs/state/", "");
        const formatted = decodeURIComponent(slug).replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        return `Jobs in ${formatted}`;
      }

      // 4. Specific Job Details by ID (/jobs/[id])
      if (norm.startsWith("/jobs/")) {
        const jobId = norm.replace("/jobs/", "").trim();
        if (jobInfoMap[jobId]) {
          return jobInfoMap[jobId];
        }
        if (pageTitleMap[`/jobs/${jobId}`]) {
          return pageTitleMap[`/jobs/${jobId}`];
        }
        return `Job Listing (${jobId.slice(0, 8)}...)`;
      }

      // 5. Company Details by slug (/companies/[slug])
      if (norm.startsWith("/companies/")) {
        const slug = norm.replace("/companies/", "").trim();
        const formatted = decodeURIComponent(slug).replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        return `${formatted} Profile`;
      }

      return norm;
    };

    // Process referrers and classify into Outside vs Inside, strictly excluding /admin
    const rawReferrers = parseRows(referrersRes, ["referrer"], ["users"]);

    const isInternal = (url: string) => {
      if (!url) return false;
      const lower = url.toLowerCase();
      return lower.includes("trappedintoarchitecture.com") || lower.includes("localhost") || lower.startsWith("/");
    };

    const insideAggMap: Record<string, { label: string; path: string; users: number }> = {};
    const outsideRefMap: Record<string, { label: string; referrer: string; users: number; category: string }> = {};
    const outsideSrcMap: Record<string, { label: string; referrer: string; sessions: number; category: string }> = {};

    const normalizeExternalSource = (rawInput: string, isReferrerUrl = false): { label: string; category: string } => {
      const raw = (rawInput || "").trim();
      const lower = raw.toLowerCase();
      if (!raw || raw === "(direct)" || raw === "(empty)" || lower === "direct" || lower.includes("direct / typed")) {
        return { label: "Direct / Bookmark / Typing URL", category: "direct" };
      }
      if (lower.includes("whatsapp")) {
        const label =
          lower.includes("web.whatsapp") || lower.includes("desktop")
            ? "WhatsApp Web (Desktop)"
            : "WhatsApp (Mobile App)";
        return { label, category: "whatsapp" };
      }
      if (lower.includes("facebook") || lower.includes("fb.me")) {
        const label =
          lower.includes("m.facebook") || lower.includes("lm.facebook") || lower.includes("mobile")
            ? "Facebook (Mobile App)"
            : "Facebook (Desktop / Web)";
        return { label, category: "facebook" };
      }
      if (lower.includes("instagram")) {
        return { label: "Instagram (Bio / Story Link)", category: "instagram" };
      }
      if (lower.includes("linkedin") || lower === "in" || lower.includes("lnkd.in")) {
        const label =
          lower.includes("android-app") || lower.includes("m.linkedin")
            ? "LinkedIn (Mobile App)"
            : "LinkedIn";
        return { label, category: "linkedin" };
      }
      if (lower.includes("chatgpt") || lower.includes("openai")) {
        return { label: "ChatGPT (AI Referral)", category: "ai" };
      }
      if (lower.includes("perplexity")) {
        return { label: "Perplexity AI (AI Referral)", category: "ai" };
      }
      if (lower.includes("claude.ai") || lower.includes("anthropic")) {
        return { label: "Claude AI (AI Referral)", category: "ai" };
      }
      if (lower.includes("google")) {
        return { label: "Google Organic Search", category: "google" };
      }
      if (lower.includes("twitter") || lower.includes("t.co") || lower.includes("x.com")) {
        return { label: "X / Twitter", category: "twitter" };
      }
      if (isReferrerUrl && (raw.startsWith("http://") || raw.startsWith("https://"))) {
        try {
          const u = new URL(raw);
          return { label: u.hostname.replace(/^www\./, ""), category: "website" };
        } catch (_) {}
      }
      return { label: raw, category: "website" };
    };

    rawReferrers.forEach((r: any) => {
      const raw = (r.referrer || "").trim();
      const users = Number(r.users) || 0;
      const lower = raw.toLowerCase();

      // STRICT EXCLUSION: Never count any admin link or navigation
      if (lower.includes("/admin") || lower.includes("admin/") || lower.includes("add-job")) {
        return;
      }

      if (isInternal(raw) && raw && raw !== "(direct)" && raw !== "(empty)") {
        let path = raw;
        try {
          if (raw.startsWith("http://") || raw.startsWith("https://")) {
            const u = new URL(raw);
            path = u.pathname;
          }
        } catch (_) {}

        if (path.toLowerCase().includes("admin")) return;

        const cleanPath = path.split("?")[0].replace(/\/+$/, "") || "/";
        const label = resolveInsideLabel(cleanPath);

        if (!insideAggMap[cleanPath]) {
          insideAggMap[cleanPath] = { label, path: cleanPath, users: 0 };
        }
        insideAggMap[cleanPath].users += users;
      } else {
        const { label, category } = normalizeExternalSource(raw, true);
        const key = label.toLowerCase();
        if (!outsideRefMap[key]) {
          outsideRefMap[key] = { referrer: raw || "(direct)", label, users: 0, category };
        }
        outsideRefMap[key].users += users;
      }
    });

    // Session sources (sessions metric) — merged safely with Math.max against referrers so activeUsers + sessions are NEVER double-counted
    if (sourcesRes[0]?.rows && sourcesRes[0].rows.length > 0) {
      const rawSources = parseRows(sourcesRes, ["source"], ["sessions"]);
      rawSources.forEach((s: any) => {
        const src = (s.source || "").toLowerCase();
        if (src.includes("admin") || src === "(not set)") return;
        const sessions = Number(s.sessions) || 0;
        if (sessions <= 0) return;

        const { label, category } = normalizeExternalSource(s.source, false);
        const key = label.toLowerCase();
        if (!outsideSrcMap[key]) {
          outsideSrcMap[key] = { referrer: s.source, label, sessions: 0, category };
        }
        outsideSrcMap[key].sessions += sessions;
      });
    }

    // Merge live session channels from page_visits so Today/1h/24h never wait on GA4 processing lag
    const outsideCombinedMap: Record<string, { label: string; referrer: string; users: number; category: string }> = {};
    const allOutsideKeys = new Set<string>([
      ...Object.keys(outsideRefMap),
      ...Object.keys(outsideSrcMap),
    ]);
    allOutsideKeys.forEach((key) => {
      const ref = outsideRefMap[key];
      const src = outsideSrcMap[key];
      const base = src || ref;
      outsideCombinedMap[key] = {
        referrer: src?.referrer || ref?.referrer || base.label,
        label: base.label,
        category: base.category,
        // Use session-level primary count when available, taking max rather than adding users + sessions
        users: Math.max(src?.sessions || 0, ref?.users || 0),
      };
    });

    const liveChannelsMap: Record<string, number> = siteInspection?.channelsBySession || {};
    Object.entries(liveChannelsMap).forEach(([chName, count]) => {
      const val = Number(count || 0);
      if (val <= 0) return;
      const { label, category } = normalizeExternalSource(chName, false);
      const key = label.toLowerCase();
      if (!outsideCombinedMap[key]) {
        outsideCombinedMap[key] = { referrer: chName, label, users: val, category };
      } else {
        outsideCombinedMap[key].users = Math.max(outsideCombinedMap[key].users, val);
      }
    });

    const outsideReferrers = Object.values(outsideCombinedMap).sort((a, b) => b.users - a.users);
    const insideReferrers = Object.values(insideAggMap).sort((a, b) => b.users - a.users);

    // Merge GA4 landingPages with live page_visits session entry paths (removes 10-row limit & lag)
    const entryMap = new Map<string, number>();
    parseRows(landingPagesRes, ["path"], ["sessions"]).forEach((p: any) => {
      const clean = String(p.path || "/").split("?")[0].split("#")[0].replace(/\/+$/, "").toLowerCase() || "/";
      if (clean.includes("admin") || clean.startsWith("/api")) return;
      entryMap.set(clean, (entryMap.get(clean) || 0) + (Number(p.sessions) || 0));
    });
    Object.entries(siteInspection?.entriesByPath || {}).forEach(([clean, sbCount]) => {
      if (clean.includes("admin") || clean.startsWith("/api")) return;
      entryMap.set(clean, Math.max(entryMap.get(clean) || 0, Number(sbCount) || 0));
    });
    const cleanLandingPages = Array.from(entryMap.entries())
      .map(([path, sessions]) => ({ path, sessions }))
      .filter((p) => p.sessions > 0)
      .sort((a, b) => b.sessions - a.sessions);

    // Parse Hourly & Daily & Events Time Series
    const rawHourly = parseRows(hourlyRes, [isHourlyBucketMode ? "dateHour" : "hour"], ["activeUsers", "sessions", "screenPageViews", "averageSessionDuration", "bounceRate"]);
    const rawDaily = parseRows(dailyRes, ["date"], ["activeUsers", "sessions", "screenPageViews", "averageSessionDuration", "bounceRate"]);
    const rawEventsSeries = parseRows(eventsSeriesRes, [isHourlyBucketMode ? "dateHour" : "date", "eventName"], ["eventCount"]);

    const hourMap: Record<number, number> = {};
    const hourlyDataMap: Record<number, any> = {};
    const dateHourMap: Record<string, any> = {};

    rawHourly.forEach((h: any) => {
      if (isHourlyBucketMode && h.dateHour) {
        dateHourMap[h.dateHour] = h;
        const hr = parseInt(String(h.dateHour).slice(8, 10), 10);
        if (!isNaN(hr)) {
          hourMap[hr] = (hourMap[hr] || 0) + Number(h.activeUsers || 0);
          hourlyDataMap[hr] = h;
        }
      } else {
        const hr = parseInt(h.hour, 10);
        if (!isNaN(hr)) {
          hourMap[hr] = (hourMap[hr] || 0) + Number(h.activeUsers || 0);
          hourlyDataMap[hr] = h;
        }
      }
    });

    const full24Hours = Array.from({ length: 24 }, (_, i) => {
      const paddedHour = i.toString().padStart(2, "0");
      const h12 = i === 0 ? 12 : i > 12 ? i - 12 : i;
      const ampm = i >= 12 ? "PM" : "AM";
      return {
        hour: paddedHour,
        label: `${h12} ${ampm}`,
        users: hourMap[i] || 0,
      };
    });

    // Map events by time bucket (dateHour or date)
    const eventsSeriesMap: Record<string, Record<string, number>> = {};
    rawEventsSeries.forEach((r: any) => {
      const key = isHourlyBucketMode ? r.dateHour : r.date;
      if (key) {
        if (!eventsSeriesMap[key]) eventsSeriesMap[key] = {};
        const evName = r.eventName || "";
        eventsSeriesMap[key][evName] = (eventsSeriesMap[key][evName] || 0) + (Number(r.eventCount) || 0);
      }
    });

    // Supabase shares & saves indexed in IST by hour, dateHour (YYYYMMDDHH), and date (YYYYMMDD)
    const sbSharesByHour: Record<number, number> = {};
    const sbSavesByHour: Record<number, number> = {};
    const sbSharesByDateHour: Record<string, number> = {};
    const sbSavesByDateHour: Record<string, number> = {};
    const sbSharesByDate: Record<string, number> = {};
    const sbSavesByDate: Record<string, number> = {};

    (allSharesList || []).forEach((s: any) => {
      if (s.created_at) {
        const p = getISTParts(new Date(s.created_at));
        sbSharesByHour[p.hour] = (sbSharesByHour[p.hour] || 0) + 1;
        sbSharesByDateHour[p.ymdH] = (sbSharesByDateHour[p.ymdH] || 0) + 1;
        sbSharesByDate[p.ymd] = (sbSharesByDate[p.ymd] || 0) + 1;
      }
    });

    (allSavesList || []).forEach((s: any) => {
      if (s.created_at) {
        const p = getISTParts(new Date(s.created_at));
        sbSavesByHour[p.hour] = (sbSavesByHour[p.hour] || 0) + 1;
        sbSavesByDateHour[p.ymdH] = (sbSavesByDateHour[p.ymdH] || 0) + 1;
        sbSavesByDate[p.ymd] = (sbSavesByDate[p.ymd] || 0) + 1;
      }
    });

    // Construct chartSeries based on chosen timeframe
    let chartIntervalType: "minute" | "hour" | "day" | "month" = "day";
    let chartItems: Array<{
      label: string;
      fullLabel: string;
      activeUsers: number;
      sessions: number;
      pageViews: number;
      avgSessionDuration: number;
      bounceRate: number;
      totalActions: number;
      applyClicks: number;
      emailClicks: number;
      contactClicks: number;
      shareClicks: number;
      saveClicks: number;
    }> = [];

    const monthNamesShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const dayNamesShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    const sbPvByDateHour: Record<string, { visits: number; sessions: number; visitors: number }> =
      siteInspection?.pvIntervalByDateHour || {};
    const sbPvByDate: Record<string, { visits: number; sessions: number; visitors: number }> =
      siteInspection?.pvIntervalByDate || {};
    const sbPvByMinAgo: Record<number, { visits: number; sessions: number; visitors: number }> =
      siteInspection?.pvIntervalByMinAgo || {};
    const sbJobConvByDateHour: Record<string, { apply: number; email: number; contact: number }> =
      siteInspection?.jobActionsTimeStats?.byDateHour || {};
    const sbJobConvByDate: Record<string, { apply: number; email: number; contact: number }> =
      siteInspection?.jobActionsTimeStats?.byDate || {};

    // Helper to build one aggregated bucket from a list of IST YYYYMMDD dates (accumulating sums cleanly across multi-day/month blocks)
    const buildDailyBucketItem = (dateList: string[], label: string, fullLabel: string) => {
      let users = 0, sessions = 0, views = 0;
      let durWeightedSum = 0, bounceWeightedSum = 0, gaSessionWeight = 0, durFallbackSum = 0, bounceFallbackSum = 0, dataDays = 0;
      let apply = 0, email = 0, contact = 0, shares = 0, saves = 0;

      dateList.forEach((ymd) => {
        const dailyRow = rawDaily.find((r: any) => r.date === ymd);
        const sbPv = sbPvByDate[ymd];
        const gaUsers = Number(dailyRow?.activeUsers || 0);
        const gaSess = Number(dailyRow?.sessions || 0);
        const gaViews = Number(dailyRow?.screenPageViews || 0);

        users += Math.max(gaUsers, sbPv?.visitors || 0);
        sessions += Math.max(gaSess, sbPv?.sessions || 0);
        views += Math.max(gaViews, sbPv?.visits || 0);

        if (dailyRow) {
          const dDur = Number(dailyRow.averageSessionDuration || 0);
          const dBounce = Number(dailyRow.bounceRate || 0);
          if (gaSess > 0) {
            durWeightedSum += dDur * gaSess;
            bounceWeightedSum += dBounce * gaSess;
            gaSessionWeight += gaSess;
          } else {
            durFallbackSum += dDur;
            bounceFallbackSum += dBounce;
            dataDays++;
          }
        }
        const ev = eventsSeriesMap[ymd] || {};
        const sbConv = sbJobConvByDate[ymd] || { apply: 0, email: 0, contact: 0 };
        apply += Math.max((ev["apply_click"] || 0) + (ev["job_apply_click"] || 0), sbConv.apply);
        email += Math.max(ev["email_click"] || 0, sbConv.email);
        contact += Math.max(ev["contact_click"] || 0, sbConv.contact);
        shares += Math.max(ev["share_click"] || 0, sbSharesByDate[ymd] || 0);
        saves += Math.max(ev["save_click"] || 0, sbSavesByDate[ymd] || 0);
      });

      const duration =
        gaSessionWeight > 0
          ? Math.round(durWeightedSum / gaSessionWeight)
          : dataDays > 0
          ? Math.round(durFallbackSum / dataDays)
          : 0;
      const bounce =
        gaSessionWeight > 0
          ? Math.round((bounceWeightedSum / gaSessionWeight) * 100)
          : dataDays > 0
          ? Math.round((bounceFallbackSum / dataDays) * 100)
          : 0;

      return {
        label,
        fullLabel,
        activeUsers: users,
        sessions,
        pageViews: views,
        avgSessionDuration: duration,
        bounceRate: bounce,
        totalActions: apply + email + contact + shares + saves,
        applyClicks: apply,
        emailClicks: email,
        contactClicks: contact,
        shareClicks: shares,
        saveClicks: saves,
      };
    };

    if (days === "1h") {
      chartIntervalType = "minute";
      // Parse real minute-level data from Realtime (0-29m ago) + Core dateHourMinute (-59m to -30m) + Live Supabase page_visits
      const rtMinuteRows = parseRows(realtimeMinutesRes, ["minutesAgo"], ["activeUsers", "screenPageViews", "eventCount"]);
      const rtByMinAgo: Record<number, { users: number; views: number; events: number }> = {};
      rtMinuteRows.forEach((r: any) => {
        const m = parseInt(r.minutesAgo, 10);
        if (!isNaN(m)) {
          rtByMinAgo[m] = {
            users: Number(r.activeUsers || 0),
            views: Number(r.screenPageViews || 0),
            events: Number(r.eventCount || 0),
          };
        }
      });

      const processedMinRows = parseRows(hourMinutesRes, ["dateHourMinute"], ["activeUsers", "sessions", "screenPageViews", "averageSessionDuration", "bounceRate"]);
      const processedByYmdHM: Record<string, any> = {};
      processedMinRows.forEach((r: any) => {
        if (r.dateHourMinute) processedByYmdHM[r.dateHourMinute] = r;
      });

      // 12 consecutive 5-minute buckets over the last 60 minutes (oldest -55m to Now)
      for (let i = 11; i >= 0; i--) {
        const minAgoEnd = i * 5;
        const minAgoStart = minAgoEnd + 4;
        const label = minAgoEnd === 0 ? "Now" : `-${minAgoEnd}m`;
        const fullLabel = minAgoEnd === 0 ? "Last 5 mins" : `${minAgoStart}–${minAgoEnd} mins ago`;

        const windowStart = new Date(now.getTime() - (i + 1) * 5 * 60 * 1000);
        const windowEnd = new Date(now.getTime() - i * 5 * 60 * 1000);
        const windowShares = (allSharesList || []).filter((s: any) => {
          const t = new Date(s.created_at).getTime();
          return t >= windowStart.getTime() && t <= windowEnd.getTime();
        }).length;
        const windowSaves = (allSavesList || []).filter((s: any) => {
          const t = new Date(s.created_at).getTime();
          return t >= windowStart.getTime() && t <= windowEnd.getTime();
        }).length;

        let procUsers = 0, procSessions = 0, procViews = 0, procDurSum = 0, procBounceSum = 0, procCount = 0;
        let rtUsers = 0, rtViews = 0;
        let sbUsers = 0, sbSessions = 0, sbViews = 0;

        for (let mAgo = minAgoEnd; mAgo <= minAgoStart; mAgo++) {
          const p = getISTParts(new Date(now.getTime() - mAgo * 60 * 1000));
          const pr = processedByYmdHM[p.ymdHM];
          if (pr) {
            procUsers += Number(pr.activeUsers || 0);
            procSessions += Number(pr.sessions || 0);
            procViews += Number(pr.screenPageViews || 0);
            procDurSum += Number(pr.averageSessionDuration || 0);
            procBounceSum += Number(pr.bounceRate || 0);
            procCount++;
          }
          if (mAgo < 30 && rtByMinAgo[mAgo]) {
            rtUsers = Math.max(rtUsers, rtByMinAgo[mAgo].users);
            rtViews += rtByMinAgo[mAgo].views;
          }
          if (sbPvByMinAgo[mAgo]) {
            sbUsers = Math.max(sbUsers, sbPvByMinAgo[mAgo].visitors);
            sbSessions = Math.max(sbSessions, sbPvByMinAgo[mAgo].sessions);
            sbViews += sbPvByMinAgo[mAgo].visits;
          }
        }

        const users = Math.max(procUsers, rtUsers, sbUsers);
        const sessions = Math.max(procSessions, rtUsers, sbSessions);
        const views = Math.max(procViews, rtViews, sbViews);
        const avgDuration = procCount > 0 ? Math.round(procDurSum / procCount) : 0;
        const bounce = procCount > 0 ? Math.round((procBounceSum / procCount) * 100) : 0;

        chartItems.push({
          label,
          fullLabel,
          activeUsers: users,
          sessions,
          pageViews: views,
          avgSessionDuration: avgDuration,
          bounceRate: bounce,
          totalActions: windowShares + windowSaves,
          applyClicks: 0,
          emailClicks: 0,
          contactClicks: 0,
          shareClicks: windowShares,
          saveClicks: windowSaves,
        });
      }
    } else if (days === "today") {
      chartIntervalType = "hour";
      // Strictly 12:00 AM IST today up to the current IST hour (instant Supabase + GA4 merged)
      for (let h = 0; h <= nowIST.hour; h++) {
        const padded = String(h).padStart(2, "0");
        const ymdH = `${nowIST.ymd}${padded}`;
        const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
        const ampm = h >= 12 ? "PM" : "AM";
        const hourlyRow = dateHourMap[ymdH] || {};
        const sbPv = sbPvByDateHour[ymdH];

        const users = Math.max(Number(hourlyRow.activeUsers || 0), sbPv?.visitors || 0);
        const sessions = Math.max(Number(hourlyRow.sessions || 0), sbPv?.sessions || 0);
        const views = Math.max(Number(hourlyRow.screenPageViews || 0), sbPv?.visits || 0);
        const duration = Number(hourlyRow.averageSessionDuration || 0);
        const bounce = Math.round(Number(hourlyRow.bounceRate || 0) * 100);

        const ev = eventsSeriesMap[ymdH] || {};
        const sbConv = sbJobConvByDateHour[ymdH] || { apply: 0, email: 0, contact: 0 };
        const apply = Math.max((ev["apply_click"] || 0) + (ev["job_apply_click"] || 0), sbConv.apply);
        const email = Math.max(ev["email_click"] || 0, sbConv.email);
        const contact = Math.max(ev["contact_click"] || 0, sbConv.contact);
        const shares = Math.max(ev["share_click"] || 0, sbSharesByDateHour[ymdH] || 0);
        const saves = Math.max(ev["save_click"] || 0, sbSavesByDateHour[ymdH] || 0);
        const actions = apply + email + contact + shares + saves;

        chartItems.push({
          label: `${padded}:00`,
          fullLabel: `Today, ${h12}:00 ${ampm} IST`,
          activeUsers: users,
          sessions,
          pageViews: views,
          avgSessionDuration: duration,
          bounceRate: bounce,
          totalActions: actions,
          applyClicks: apply,
          emailClicks: email,
          contactClicks: contact,
          shareClicks: shares,
          saveClicks: saves,
        });
      }
    } else if (days === "1") {
      chartIntervalType = "hour";
      // Rolling 24 chronological hours in IST (now - 23h to now, instant Supabase + GA4 merged)
      for (let i = 23; i >= 0; i--) {
        const targetTime = new Date(now.getTime() - i * 60 * 60 * 1000);
        const p = getISTParts(targetTime);
        const h = p.hour;
        const padded = String(h).padStart(2, "0");
        const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
        const ampm = h >= 12 ? "PM" : "AM";
        const hourlyRow = dateHourMap[p.ymdH] || {};
        const sbPv = sbPvByDateHour[p.ymdH];

        const users = Math.max(Number(hourlyRow.activeUsers || 0), sbPv?.visitors || 0);
        const sessions = Math.max(Number(hourlyRow.sessions || 0), sbPv?.sessions || 0);
        const views = Math.max(Number(hourlyRow.screenPageViews || 0), sbPv?.visits || 0);
        const duration = Number(hourlyRow.averageSessionDuration || 0);
        const bounce = Math.round(Number(hourlyRow.bounceRate || 0) * 100);

        const ev = eventsSeriesMap[p.ymdH] || {};
        const sbConv = sbJobConvByDateHour[p.ymdH] || { apply: 0, email: 0, contact: 0 };
        const apply = Math.max((ev["apply_click"] || 0) + (ev["job_apply_click"] || 0), sbConv.apply);
        const email = Math.max(ev["email_click"] || 0, sbConv.email);
        const contact = Math.max(ev["contact_click"] || 0, sbConv.contact);
        const shares = Math.max(ev["share_click"] || 0, sbSharesByDateHour[p.ymdH] || 0);
        const saves = Math.max(ev["save_click"] || 0, sbSavesByDateHour[p.ymdH] || 0);
        const actions = apply + email + contact + shares + saves;

        chartItems.push({
          label: `${padded}:00`,
          fullLabel: `${monthNamesShort[p.month]} ${p.day}, ${h12}:00 ${ampm}`,
          activeUsers: users,
          sessions,
          pageViews: views,
          avgSessionDuration: duration,
          bounceRate: bounce,
          totalActions: actions,
          applyClicks: apply,
          emailClicks: email,
          contactClicks: contact,
          shareClicks: shares,
          saveClicks: saves,
        });
      }
    } else if (days === "this_month") {
      chartIntervalType = "day";
      const totalDays = nowIST.day;
      const curMonthName = monthNamesShort[nowIST.month];
      const yStr = String(nowIST.year);
      const mStr = String(nowIST.month + 1).padStart(2, "0");

      for (let d = 1; d <= totalDays; d++) {
        const ymd = `${yStr}${mStr}${String(d).padStart(2, "0")}`;
        chartItems.push(buildDailyBucketItem([ymd], `${curMonthName} ${d}`, `${curMonthName} ${d}, ${nowIST.year}`));
      }
    } else if (days === "last_month") {
      chartIntervalType = "day";
      const prevMonthFirst = new Date(Date.UTC(nowIST.year, nowIST.month - 1, 1));
      const prevMonthLast = new Date(Date.UTC(nowIST.year, nowIST.month, 0));
      const py = prevMonthFirst.getUTCFullYear();
      const pm = prevMonthFirst.getUTCMonth();
      const totalDays = prevMonthLast.getUTCDate();
      const prevMonthName = monthNamesShort[pm];
      const pmStr = String(pm + 1).padStart(2, "0");

      for (let d = 1; d <= totalDays; d++) {
        const ymd = `${py}${pmStr}${String(d).padStart(2, "0")}`;
        chartItems.push(buildDailyBucketItem([ymd], `${prevMonthName} ${d}`, `${prevMonthName} ${d}, ${py}`));
      }
    } else if (parsedNumDays !== null && parsedNumDays <= 45) {
      chartIntervalType = "day";
      // Handles 3d, 7d, 14d, 30d, or any custom day window <= 45 days chronologically in IST
      for (let i = parsedNumDays - 1; i >= 0; i--) {
        const targetDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const p = getISTParts(targetDate);
        const dow = new Date(Date.UTC(p.year, p.month, p.day)).getUTCDay();
        const label =
          parsedNumDays <= 7
            ? `${dayNamesShort[dow]} ${p.day}`
            : parsedNumDays <= 14
            ? `${monthNamesShort[p.month]} ${p.day}`
            : `${p.day}`;
        const fullLabel = `${dayNamesShort[dow]}, ${monthNamesShort[p.month]} ${p.day}`;
        chartItems.push(buildDailyBucketItem([p.ymd], label, fullLabel));
      }
    } else if (parsedNumDays !== null && parsedNumDays <= 120) {
      chartIntervalType = "day";
      // Aggregate 2-day pairs across the N-day window (e.g. 90d = 45 bars) so all days count
      for (let i = parsedNumDays - 1; i >= 0; i -= 2) {
        const d1 = getISTParts(new Date(now.getTime() - i * 24 * 60 * 60 * 1000));
        const dates = [d1.ymd];
        if (i - 1 >= 0) {
          const d2 = getISTParts(new Date(now.getTime() - (i - 1) * 24 * 60 * 60 * 1000));
          dates.push(d2.ymd);
        }
        const label = `${d1.month + 1}/${d1.day}`;
        const fullLabel = `${monthNamesShort[d1.month]} ${d1.day}`;
        chartItems.push(buildDailyBucketItem(dates, label, fullLabel));
      }
    } else if (parsedNumDays !== null) {
      chartIntervalType = "month";
      // Rolling calendar months covering the N-day span (e.g. 365d -> last 12 months chronologically)
      const numMonths = Math.max(1, Math.min(24, Math.round(parsedNumDays / 30)));
      for (let mOffset = numMonths - 1; mOffset >= 0; mOffset--) {
        const targetMonth = new Date(Date.UTC(nowIST.year, nowIST.month - mOffset, 1));
        const y = targetMonth.getUTCFullYear();
        const m = targetMonth.getUTCMonth();
        const mStr = String(m + 1).padStart(2, "0");
        const ymPrefix = `${y}${mStr}`;
        const datesInM: string[] = [];
        const maxD = mOffset === 0 ? nowIST.day : new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        for (let d = 1; d <= maxD; d++) {
          datesInM.push(`${ymPrefix}${String(d).padStart(2, "0")}`);
        }
        chartItems.push(buildDailyBucketItem(datesInM, monthNamesShort[m], `${monthNamesShort[m]} ${y}`));
      }
    } else {
      // Lifetime / All: chronological YYYY-MM months from all historical daily data
      chartIntervalType = "month";
      if (rawDaily.length > 0) {
        const groupedMonths: Record<string, string[]> = {};
        rawDaily.forEach((r: any) => {
          if (r.date && r.date.length === 8) {
            const ym = `${r.date.slice(0, 4)}-${r.date.slice(4, 6)}`;
            if (!groupedMonths[ym]) groupedMonths[ym] = [];
            groupedMonths[ym].push(r.date);
          }
        });

        Object.keys(groupedMonths)
          .sort()
          .forEach((ym) => {
            const [yStr, mStr] = ym.split("-");
            const mIdx = parseInt(mStr, 10) - 1;
            const mLabel = monthNamesShort[mIdx] ? `${monthNamesShort[mIdx]} '${yStr.slice(2)}` : ym;
            const fullLbl = monthNamesShort[mIdx] ? `${monthNamesShort[mIdx]} ${yStr}` : ym;
            chartItems.push(buildDailyBucketItem(groupedMonths[ym], mLabel, fullLbl));
          });
      }
    }

    // Compute Real Period-over-Period Comparison Points purely from Live GA4 & Supabase Data
    let comparisonItems: Array<{
      label: string;
      fullLabel: string;
      isCurrent: boolean;
      activeUsers: number;
      sessions: number;
      pageViews: number;
      avgSessionDuration: number;
      bounceRate: number;
      totalActions: number;
      applyClicks: number;
      emailClicks: number;
      contactClicks: number;
      shareClicks: number;
      saveClicks: number;
    }> = [];

    const aggregateDates = (dateList: string[], lbl: string, fullLbl: string, isCur: boolean) => ({
      ...buildDailyBucketItem(dateList, lbl, fullLbl),
      isCurrent: isCur,
    });

    if (days === "1h") {
      // Compare 5 recent rolling 1-hour slots in IST (merging instant Supabase page_visits on 0-119m slots)
      for (let offset = 4; offset >= 0; offset--) {
        const p = getISTParts(new Date(now.getTime() - offset * 60 * 60 * 1000));
        const h12 = p.hour === 0 ? 12 : p.hour > 12 ? p.hour - 12 : p.hour;
        const ampm = p.hour >= 12 ? "PM" : "AM";
        const hourlyRow = dateHourMap[p.ymdH] || {};
        let sbSlotUsers = 0, sbSlotSessions = 0, sbSlotViews = 0;
        if (offset === 0 || offset === 1) {
          const minStart = offset * 60;
          const minEnd = minStart + 59;
          for (let m = minStart; m <= minEnd; m++) {
            const bm = sbPvByMinAgo[m];
            if (bm) {
              sbSlotUsers = Math.max(sbSlotUsers, bm.visitors);
              sbSlotSessions = Math.max(sbSlotSessions, bm.sessions);
              sbSlotViews += bm.visits;
            }
          }
        }

        const ev = eventsSeriesMap[p.ymdH] || {};
        const sbConv = sbJobConvByDateHour[p.ymdH] || { apply: 0, email: 0, contact: 0 };
        const apply = Math.max((ev["apply_click"] || 0) + (ev["job_apply_click"] || 0), sbConv.apply);
        const email = Math.max(ev["email_click"] || 0, sbConv.email);
        const contact = Math.max(ev["contact_click"] || 0, sbConv.contact);
        const shares = Math.max(ev["share_click"] || 0, sbSharesByDateHour[p.ymdH] || 0);
        const saves = Math.max(ev["save_click"] || 0, sbSavesByDateHour[p.ymdH] || 0);

        comparisonItems.push({
          label: offset === 0 ? "Current 1h" : offset === 1 ? "Prev 1h" : `-${offset}h`,
          fullLabel: `${h12}:00 ${ampm}`,
          isCurrent: offset === 0,
          activeUsers: Math.max(Number(hourlyRow.activeUsers || 0), sbSlotUsers),
          sessions: Math.max(Number(hourlyRow.sessions || 0), sbSlotSessions),
          pageViews: Math.max(Number(hourlyRow.screenPageViews || 0), sbSlotViews),
          avgSessionDuration: Number(hourlyRow.averageSessionDuration || 0),
          bounceRate: Math.round(Number(hourlyRow.bounceRate || 0) * 100),
          totalActions: apply + email + contact + shares + saves,
          applyClicks: apply,
          emailClicks: email,
          contactClicks: contact,
          shareClicks: shares,
          saveClicks: saves,
        });
      }
    } else if (days === "today") {
      // Compare last 5 calendar days strictly up to the current IST hour (12 AM - Now vs same hours on prior days)
      for (let dAgo = 4; dAgo >= 0; dAgo--) {
        const dayParts = getISTParts(new Date(now.getTime() - dAgo * 24 * 60 * 60 * 1000));
        let bUsers = 0, bSessions = 0, bViews = 0, bDurWeighted = 0, bBounceWeighted = 0, bSessWeight = 0, bDurFallback = 0, bBounceFallback = 0, bHoursWithData = 0;
        let bApply = 0, bEmail = 0, bContact = 0, bShares = 0, bSaves = 0;

        for (let h = 0; h <= nowIST.hour; h++) {
          const ymdH = `${dayParts.ymd}${String(h).padStart(2, "0")}`;
          const hrRow = dateHourMap[ymdH];
          const sbPv = sbPvByDateHour[ymdH];
          const gaU = Number(hrRow?.activeUsers || 0);
          const gaS = Number(hrRow?.sessions || 0);
          const gaV = Number(hrRow?.screenPageViews || 0);
          bUsers += Math.max(gaU, sbPv?.visitors || 0);
          bSessions += Math.max(gaS, sbPv?.sessions || 0);
          bViews += Math.max(gaV, sbPv?.visits || 0);
          if (hrRow) {
            const hDur = Number(hrRow.averageSessionDuration || 0);
            const hBnc = Number(hrRow.bounceRate || 0);
            if (gaS > 0) {
              bDurWeighted += hDur * gaS;
              bBounceWeighted += hBnc * gaS;
              bSessWeight += gaS;
            } else {
              bDurFallback += hDur;
              bBounceFallback += hBnc;
              bHoursWithData++;
            }
          }
          const ev = eventsSeriesMap[ymdH] || {};
          const sbConv = sbJobConvByDateHour[ymdH] || { apply: 0, email: 0, contact: 0 };
          bApply += Math.max((ev["apply_click"] || 0) + (ev["job_apply_click"] || 0), sbConv.apply);
          bEmail += Math.max(ev["email_click"] || 0, sbConv.email);
          bContact += Math.max(ev["contact_click"] || 0, sbConv.contact);
          bShares += Math.max(ev["share_click"] || 0, sbSharesByDateHour[ymdH] || 0);
          bSaves += Math.max(ev["save_click"] || 0, sbSavesByDateHour[ymdH] || 0);
        }

        const lbl = dAgo === 0 ? "Today" : dAgo === 1 ? "Yesterday" : `${monthNamesShort[dayParts.month]} ${dayParts.day}`;
        const fullLbl = `${lbl} (12 AM–${nowIST.hour === 0 ? "12 AM" : nowIST.hour > 12 ? `${nowIST.hour - 12} PM` : `${nowIST.hour === 12 ? "12 PM" : `${nowIST.hour} AM`}`})`;
        comparisonItems.push({
          label: lbl,
          fullLabel: fullLbl,
          isCurrent: dAgo === 0,
          activeUsers: bUsers,
          sessions: bSessions,
          pageViews: bViews,
          avgSessionDuration: bSessWeight > 0 ? Math.round(bDurWeighted / bSessWeight) : bHoursWithData > 0 ? Math.round(bDurFallback / bHoursWithData) : 0,
          bounceRate: bSessWeight > 0 ? Math.round((bBounceWeighted / bSessWeight) * 100) : bHoursWithData > 0 ? Math.round((bBounceFallback / bHoursWithData) * 100) : 0,
          totalActions: bApply + bEmail + bContact + bShares + bSaves,
          applyClicks: bApply,
          emailClicks: bEmail,
          contactClicks: bContact,
          shareClicks: bShares,
          saveClicks: bSaves,
        });
      }
    } else if (days === "1") {
      // 24 Hours: Compare 5 consecutive rolling 24-hour blocks (instant Supabase + GA4 merged)
      for (let block = 4; block >= 0; block--) {
        let bUsers = 0, bSessions = 0, bViews = 0, bDurWeighted = 0, bBounceWeighted = 0, bSessWeight = 0, bDurFallback = 0, bBounceFallback = 0, bHoursWithData = 0;
        let bApply = 0, bEmail = 0, bContact = 0, bShares = 0, bSaves = 0;
        const startHourAgo = block * 24 + 23;
        const endHourAgo = block * 24;

        for (let hAgo = startHourAgo; hAgo >= endHourAgo; hAgo--) {
          const p = getISTParts(new Date(now.getTime() - hAgo * 60 * 60 * 1000));
          const hrRow = dateHourMap[p.ymdH];
          const sbPv = sbPvByDateHour[p.ymdH];
          const gaU = Number(hrRow?.activeUsers || 0);
          const gaS = Number(hrRow?.sessions || 0);
          const gaV = Number(hrRow?.screenPageViews || 0);
          bUsers += Math.max(gaU, sbPv?.visitors || 0);
          bSessions += Math.max(gaS, sbPv?.sessions || 0);
          bViews += Math.max(gaV, sbPv?.visits || 0);
          if (hrRow) {
            const hDur = Number(hrRow.averageSessionDuration || 0);
            const hBnc = Number(hrRow.bounceRate || 0);
            if (gaS > 0) {
              bDurWeighted += hDur * gaS;
              bBounceWeighted += hBnc * gaS;
              bSessWeight += gaS;
            } else {
              bDurFallback += hDur;
              bBounceFallback += hBnc;
              bHoursWithData++;
            }
          }
          const ev = eventsSeriesMap[p.ymdH] || {};
          const sbConv = sbJobConvByDateHour[p.ymdH] || { apply: 0, email: 0, contact: 0 };
          bApply += Math.max((ev["apply_click"] || 0) + (ev["job_apply_click"] || 0), sbConv.apply);
          bEmail += Math.max(ev["email_click"] || 0, sbConv.email);
          bContact += Math.max(ev["contact_click"] || 0, sbConv.contact);
          bShares += Math.max(ev["share_click"] || 0, sbSharesByDateHour[p.ymdH] || 0);
          bSaves += Math.max(ev["save_click"] || 0, sbSavesByDateHour[p.ymdH] || 0);
        }

        const pEnd = getISTParts(new Date(now.getTime() - endHourAgo * 60 * 60 * 1000));
        const lbl = block === 0 ? "Current 24h" : block === 1 ? "Prev 24h" : `-${block}x 24h`;
        const fullLbl = block === 0 ? "Rolling last 24h" : `24h ending ${monthNamesShort[pEnd.month]} ${pEnd.day}`;
        comparisonItems.push({
          label: lbl,
          fullLabel: fullLbl,
          isCurrent: block === 0,
          activeUsers: bUsers,
          sessions: bSessions,
          pageViews: bViews,
          avgSessionDuration: bSessWeight > 0 ? Math.round(bDurWeighted / bSessWeight) : bHoursWithData > 0 ? Math.round(bDurFallback / bHoursWithData) : 0,
          bounceRate: bSessWeight > 0 ? Math.round((bBounceWeighted / bSessWeight) * 100) : bHoursWithData > 0 ? Math.round((bBounceFallback / bHoursWithData) * 100) : 0,
          totalActions: bApply + bEmail + bContact + bShares + bSaves,
          applyClicks: bApply,
          emailClicks: bEmail,
          contactClicks: bContact,
          shareClicks: bShares,
          saveClicks: bSaves,
        });
      }
    } else if (days === "this_month") {
      for (let mOffset = 4; mOffset >= 0; mOffset--) {
        const targetMonthDate = new Date(Date.UTC(nowIST.year, nowIST.month - mOffset, 1));
        const y = targetMonthDate.getUTCFullYear();
        const m = targetMonthDate.getUTCMonth();
        const mStr = String(m + 1).padStart(2, "0");
        const mName = monthNamesShort[m];
        const datesInMonth: string[] = [];
        const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        // Compare equal month-to-date day count on Current vs Prev month for fair % delta
        const maxD =
          mOffset === 0 || mOffset === 1 ? Math.min(nowIST.day, daysInMonth) : daysInMonth;
        for (let d = 1; d <= maxD; d++) {
          datesInMonth.push(`${y}${mStr}${String(d).padStart(2, "0")}`);
        }
        const lbl = mOffset === 0 ? `${mName} (MTD)` : mOffset === 1 ? `${mName} (Prev MTD)` : mName;
        comparisonItems.push(aggregateDates(datesInMonth, lbl, `${mName} ${y}`, mOffset === 0));
      }
    } else if (days === "last_month") {
      const prevMonthBase = new Date(Date.UTC(nowIST.year, nowIST.month - 1, 1));
      for (let mOffset = 4; mOffset >= 0; mOffset--) {
        const targetMonthDate = new Date(Date.UTC(prevMonthBase.getUTCFullYear(), prevMonthBase.getUTCMonth() - mOffset, 1));
        const y = targetMonthDate.getUTCFullYear();
        const m = targetMonthDate.getUTCMonth();
        const mStr = String(m + 1).padStart(2, "0");
        const mName = monthNamesShort[m];
        const datesInMonth: string[] = [];
        const lastDayOfM = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        for (let d = 1; d <= lastDayOfM; d++) {
          datesInMonth.push(`${y}${mStr}${String(d).padStart(2, "0")}`);
        }
        comparisonItems.push(aggregateDates(datesInMonth, mOffset === 0 ? `${mName} (Last)` : mName, `${mName} ${y}`, mOffset === 0));
      }
    } else if (parsedNumDays !== null && parsedNumDays <= 100) {
      // Compare consecutive N-day blocks (e.g. 3d, 7d, 14d, 30d, 90d)
      const numBlocks = parsedNumDays >= 60 ? 4 : 5;
      for (let p = numBlocks - 1; p >= 0; p--) {
        const datesInPeriod: string[] = [];
        for (let d = parsedNumDays - 1; d >= 0; d--) {
          const pt = getISTParts(new Date(now.getTime() - (p * parsedNumDays + d) * 24 * 60 * 60 * 1000));
          datesInPeriod.push(pt.ymd);
        }
        const lbl = p === 0 ? `Current ${parsedNumDays}d` : p === 1 ? `Prev ${parsedNumDays}d` : `-${p}x`;
        const fullLbl = `${parsedNumDays}-day block (${p === 0 ? "current" : `-${p * parsedNumDays}d`})`;
        comparisonItems.push(aggregateDates(datesInPeriod, lbl, fullLbl, p === 0));
      }
    } else {
      // 1 Year / Lifetime: Compare last 6 active months if within ~1 year, or calendar years if multi-year
      const activeYears = new Set(rawDaily.map((r: any) => String(r.date || "").slice(0, 4)).filter(Boolean));
      if (activeYears.size >= 2) {
        for (let yOffset = 4; yOffset >= 0; yOffset--) {
          const targetYear = nowIST.year - yOffset;
          const yearPrefix = targetYear.toString();
          const datesInYear = rawDaily.filter((r: any) => r.date && r.date.startsWith(yearPrefix)).map((r: any) => r.date);
          comparisonItems.push(aggregateDates(datesInYear, yearPrefix, `Year ${yearPrefix}`, yOffset === 0));
        }
      } else {
        for (let mOffset = 5; mOffset >= 0; mOffset--) {
          const tMonth = new Date(Date.UTC(nowIST.year, nowIST.month - mOffset, 1));
          const y = tMonth.getUTCFullYear();
          const m = tMonth.getUTCMonth();
          const mStr = String(m + 1).padStart(2, "0");
          const datesInMonth: string[] = [];
          const maxD = mOffset === 0 ? nowIST.day : new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
          for (let d = 1; d <= maxD; d++) {
            datesInMonth.push(`${y}${mStr}${String(d).padStart(2, "0")}`);
          }
          comparisonItems.push(aggregateDates(datesInMonth, monthNamesShort[m], `${monthNamesShort[m]} ${y}`, mOffset === 0));
        }
      }
    }

    const chartSeries = {
      timeframe: days,
      intervalType: chartIntervalType,
      items: chartItems,
      comparison: comparisonItems,
    };

    // Parse Day of Week (Monday to Sunday in standard sequence)
    const rawDayOfWeek = parseRows(dayOfWeekRes, ["day"], ["users"]);
    const dayMap: Record<string, number> = {};
    rawDayOfWeek.forEach((d: any) => {
      if (d.day) {
        dayMap[d.day.toLowerCase().trim()] = (dayMap[d.day.toLowerCase().trim()] || 0) + (Number(d.users) || 0);
      }
    });

    const weekDaysSequence = [
      { day: "Monday", short: "Mon" },
      { day: "Tuesday", short: "Tue" },
      { day: "Wednesday", short: "Wed" },
      { day: "Thursday", short: "Thu" },
      { day: "Friday", short: "Fri" },
      { day: "Saturday", short: "Sat" },
      { day: "Sunday", short: "Sun" },
    ];

    const fullWeekDays = weekDaysSequence.map(item => ({
      day: item.day,
      short: item.short,
      users: dayMap[item.day.toLowerCase()] || 0,
    }));

    const peakTimes = {
      hourly: full24Hours,
      days: fullWeekDays,
    };

    // Calculate total candidate application clicks & merge realtime live metrics when in 1h mode
    const realtimeUsers = Number(realtimeRes[0]?.rows?.[0]?.metricValues?.[0]?.value || 0);
    const realtimePageViews = Number(realtimeRes[0]?.rows?.[0]?.metricValues?.[1]?.value || 0);

    const processedActiveUsers = Number(overviewRes[0]?.rows?.[0]?.metricValues?.[0]?.value || 0);
    const processedSessions = Number(overviewRes[0]?.rows?.[0]?.metricValues?.[1]?.value || 0);
    const processedPageViews = Number(overviewRes[0]?.rows?.[0]?.metricValues?.[2]?.value || 0);

    const activeUsersVal = Math.max(
      days === "1h" ? Math.max(processedActiveUsers, realtimeUsers) : processedActiveUsers,
      Number(siteInspection?.trafficSummary?.uniqueVisitors || 0)
    );
    const totalSessions = Math.max(
      days === "1h" ? Math.max(processedSessions, realtimeUsers) : processedSessions,
      Number(siteInspection?.trafficSummary?.totalSessions || 0)
    );
    const pageViewsVal = Math.max(
      days === "1h" ? Math.max(processedPageViews, realtimePageViews) : processedPageViews,
      Number(siteInspection?.trafficSummary?.totalPageVisits || 0)
    );

    const totalApplications = (conversions.applyClicks || 0) + (conversions.emailClicks || 0) + (conversions.contactClicks || 0);
    const conversionRate = totalSessions > 0 ? `${((totalApplications / totalSessions) * 100).toFixed(1)}%` : "0%";

    // Anchor Current & Prev comparison bars to exact overview + action totals
    if (days !== "lifetime" && comparisonItems.length >= 2) {
      const curBar = comparisonItems[comparisonItems.length - 1];
      const prevBar = comparisonItems[comparisonItems.length - 2];
      curBar.activeUsers = activeUsersVal;
      curBar.sessions = totalSessions;
      curBar.pageViews = pageViewsVal;
      curBar.avgSessionDuration = Math.round(Number(overviewRes[0]?.rows?.[0]?.metricValues?.[3]?.value || 0));
      curBar.bounceRate = bouncePercent;
      curBar.applyClicks = conversions.applyClicks || 0;
      curBar.emailClicks = conversions.emailClicks || 0;
      curBar.contactClicks = conversions.contactClicks || 0;
      curBar.shareClicks = conversions.shareClicks || 0;
      curBar.saveClicks = conversions.saveClicks || 0;
      curBar.totalActions =
        curBar.applyClicks + curBar.emailClicks + curBar.contactClicks + curBar.shareClicks + curBar.saveClicks;

      const prevRow = prevOverviewRes?.[0]?.rows?.[0];
      if (prevRow?.metricValues) {
        prevBar.activeUsers = Math.max(prevBar.activeUsers, Number(prevRow.metricValues[0]?.value || 0));
        prevBar.sessions = Math.max(prevBar.sessions, Number(prevRow.metricValues[1]?.value || 0));
        prevBar.pageViews = Math.max(prevBar.pageViews, Number(prevRow.metricValues[2]?.value || 0));
        prevBar.avgSessionDuration = Math.round(Number(prevRow.metricValues[3]?.value || 0));
        prevBar.bounceRate = Math.round(Number(prevRow.metricValues[4]?.value || 0) * 100);
      }
    }

    // Candidate Conversion Funnel (strictly actual counts for the chosen timeframe)
    const totalJobViews = Number(jobViewsRes[0]?.rows?.[0]?.metricValues?.[0]?.value || 0);
    const step1Visitors = totalSessions;
    const step2JobViews = totalJobViews;
    const activeEngaged = periodShares + periodSaves;
    const step4Applied = totalApplications;

    const step2Pct = step1Visitors > 0 ? Math.min(100, Math.round((step2JobViews / step1Visitors) * 100)) : 0;
    const step3Pct = step1Visitors > 0 ? Math.min(100, Math.round((activeEngaged / step1Visitors) * 100)) : 0;
    const step4Pct = step1Visitors > 0 ? Math.min(100, Math.round((step4Applied / step1Visitors) * 100)) : 0;

    const dropoff1to2 = step1Visitors > 0 ? Math.max(0, 100 - step2Pct) : 0;
    const dropoff2to3 = step2JobViews > 0 ? Math.max(0, Math.round(((step2JobViews - activeEngaged) / step2JobViews) * 100)) : 0;
    const dropoff3to4 = activeEngaged > 0 ? Math.max(0, Math.round(((activeEngaged - step4Applied) / activeEngaged) * 100)) : 0;

    // Breakdown arrays (use realtime live breakdown fallback in 1h mode if core intraday report has not populated yet)
    const countriesList = parseRows(countryRes, ["country"], ["users"]);
    const finalCountries =
      days === "1h" && countriesList.length === 0
        ? parseRows(realtimeCountriesRes, ["country"], ["users"]).filter((c: any) => c.country && c.country !== "(not set)")
        : countriesList;

    const citiesList = parseRows(cityRes, ["city"], ["users"]);
    const finalCities =
      days === "1h" && citiesList.length === 0
        ? parseRows(realtimeCitiesRes, ["city"], ["users"]).filter((c: any) => c.city && c.city !== "(not set)")
        : citiesList;

    const devicesList = parseRows(deviceRes, ["deviceCategory"], ["users"]);
    const finalDevices =
      days === "1h" && devicesList.length === 0
        ? parseRows(realtimeDevicesRes, ["deviceCategory"], ["users"]).filter((d: any) => d.deviceCategory)
        : devicesList;

    const pagesList = parseRows(pagesRes, ["title", "path"], ["views"]);
    const finalPages =
      days === "1h" && pagesList.length === 0
        ? parseRows(realtimePagesRes, ["title"], ["views"])
            .filter((p: any) => p.title && !String(p.title).toLowerCase().includes("admin"))
            .map((p: any) => ({ title: p.title, path: "/", views: p.views }))
        : pagesList;

    const funnel = {
      steps: [
        {
          id: 1,
          name: "Visited Jobs Board",
          count: step1Visitors,
          percentage: step1Visitors > 0 ? 100 : 0,
          dropoff: 0,
          description: "Unique visits & candidate sessions on the platform",
          badge: "Discovery",
        },
        {
          id: 2,
          name: "Viewed Job Details",
          count: step2JobViews,
          percentage: step2Pct,
          dropoff: dropoff1to2,
          description: "Candidates who opened & read specific architectural job listings",
          badge: "Exploration",
        },
        {
          id: 3,
          name: "Saved or Shared Job",
          count: activeEngaged,
          percentage: step3Pct,
          dropoff: dropoff2to3,
          description: "High-intent candidates who bookmarked or shared with friends/classmates",
          badge: "High Intent",
        },
        {
          id: 4,
          name: "Initiated Application",
          count: step4Applied,
          percentage: step4Pct,
          dropoff: dropoff3to4,
          description: "Candidates who clicked Apply Link, Sent Resume Email, or Contacted Firm",
          badge: "Conversion",
        },
      ],
      overallConversionRate: step1Visitors > 0 ? `${((step4Applied / step1Visitors) * 100).toFixed(1)}%` : "0%",
      jobToApplyRate: step2JobViews > 0 ? `${((step4Applied / step2JobViews) * 100).toFixed(1)}%` : "0%",
    };

    // Build searchable Individual Job Posts & Internships Views/Engagement datasets (does NOT affect Overview)
    const jobByIdMap = new Map<string, any>();
    const jobByShortCodeMap = new Map<string, any>();
    fullJobsCatalog.forEach((j: any) => {
      const idStr = String(j.id || "");
      if (!idStr) return;
      jobByIdMap.set(idStr, j);
      const shortCode = encodeShortUuid(idStr);
      if (shortCode) jobByShortCodeMap.set(shortCode, j);
    });

    const gaJobViewsMap = new Map<string, { views: number; users: number }>();
    const gaJobSeoMap = new Map<string, { path: string; gaViews: number; users: number }>();
    const rawJobDetailRows = parseRows(jobDetailPagesRes, ["path"], ["views", "users"]);
    rawJobDetailRows.forEach((row: any) => {
      const cleanPath = String(row.path || "").split("?")[0].replace(/\/+$/, "");
      if (!cleanPath || cleanPath === "/jobs" || cleanPath === "/j") {
        return;
      }
      if (cleanPath.startsWith("/jobs/city/") || cleanPath.startsWith("/jobs/state/")) {
        const key = cleanPath.toLowerCase();
        const cur = gaJobSeoMap.get(key) || { path: key, gaViews: 0, users: 0 };
        cur.gaViews += Number(row.views || 0);
        cur.users += Number(row.users || 0);
        gaJobSeoMap.set(key, cur);
        return;
      }
      let seg = "";
      if (cleanPath.startsWith("/jobs/")) seg = cleanPath.slice(6).split("/")[0].trim();
      else if (cleanPath.startsWith("/j/")) seg = cleanPath.slice(3).split("/")[0].trim();
      if (!seg) return;

      // Resolve Base62 UUID or 7-char short code back to canonical DB job UUID
      const decodedUuid = decodeUuid(seg);
      const canonicalId =
        decodedUuid ||
        (jobByIdMap.has(seg) ? seg : jobByShortCodeMap.get(seg)?.id) ||
        seg;

      const cur = gaJobViewsMap.get(canonicalId) || { views: 0, users: 0 };
      cur.views += Number(row.views || 0);
      cur.users += Number(row.users || 0);
      gaJobViewsMap.set(canonicalId, cur);
    });

    const jobVisitStatsMap: Record<
      string,
      { visits: number; lastVisited?: string; topSource: string; topBrowser: string }
    > = siteInspection?.jobVisitStats || {};
    const seenJobIds = new Set<string>();
    const allPostRows: any[] = [];

    fullJobsCatalog.forEach((j: any) => {
      const id = String(j.id);
      seenJobIds.add(id);
      const ga = gaJobViewsMap.get(id) || { views: 0, users: 0 };
      const tracked = jobVisitStatsMap[id] || {
        visits: 0,
        lastVisited: "",
        topSource: "—",
        topBrowser: "—",
      };
      const act = periodJobActivitySummary[id] || { shares: 0, saves: 0 };
      const mergedViews = Math.max(ga.views, tracked.visits);
      const loc = [j.city, j.state].filter(Boolean).join(", ");
      allPostRows.push({
        id,
        position: j.position || "Architecture Position",
        firm_name: j.firm_name || "Architecture Firm",
        city: j.city || "",
        state: j.state || "",
        location: loc,
        employment_type: j.employment_type || "",
        experience: j.experience || "",
        status: j.status || "published",
        posted_date: j.posted_date || null,
        lastVisited: tracked.lastVisited || "",
        views: mergedViews,
        gaViews: ga.views,
        uniqueViewers: Math.max(ga.users, tracked.visits > 0 ? 1 : 0),
        trackedVisits: tracked.visits,
        topSource: tracked.topSource || "—",
        topBrowser: tracked.topBrowser || "—",
        periodShares: act.shares,
        periodSaves: act.saves,
        totalShares: Number(j.share_count || 0),
        totalSaves: Number(j.save_count || 0),
      });
    });

    // Include any historical GA4 /jobs/[id] URLs only when no DB row matched even after Base62/short decode
    gaJobViewsMap.forEach((ga, id) => {
      if (seenJobIds.has(id) || ga.views <= 0) return;
      const tracked = jobVisitStatsMap[id] || {
        visits: 0,
        lastVisited: "",
        topSource: "—",
        topBrowser: "—",
      };
      allPostRows.push({
        id,
        position: `Removed / Deleted Job (${id.slice(0, 8)})`,
        firm_name: "Removed Listing",
        city: "",
        state: "",
        location: "",
        employment_type: "",
        experience: "",
        status: "archived",
        posted_date: null,
        lastVisited: tracked.lastVisited || "",
        views: Math.max(ga.views, tracked.visits),
        gaViews: ga.views,
        uniqueViewers: ga.users,
        trackedVisits: tracked.visits,
        topSource: tracked.topSource || "—",
        topBrowser: tracked.topBrowser || "—",
        periodShares: 0,
        periodSaves: 0,
        totalShares: 0,
        totalSaves: 0,
      });
    });

    const isInternshipRow = (item: any) => {
      const et = String(item.employment_type || "").toLowerCase();
      const pos = String(item.position || "").toLowerCase();
      return et.includes("intern") || pos.includes("intern") || pos.includes("trainee");
    };

    const sortPostRows = (a: any, b: any) =>
      b.views - a.views || b.totalShares - a.totalShares || b.totalSaves - a.totalSaves;

    const jobPostsAnalytics = allPostRows.filter((item) => !isInternshipRow(item)).sort(sortPostRows);
    const internshipPostsAnalytics = allPostRows.filter((item) => isInternshipRow(item)).sort(sortPostRows);

    // Helper to merge GA4 sub-pages with Supabase page_visits (exact period-scoped source/browser/lastVisited)
    const pageVisitStatsByPath: Record<
      string,
      { visits: number; selfViews?: number; rawVisits?: number; lastVisited: string; topSource: string; topBrowser: string }
    > = siteInspection?.pageVisitStatsByPath || {};

    const normalizeCleanPath = (raw: string) => {
      const p = String(raw || "").split("?")[0].split("#")[0].replace(/\/+$/, "").toLowerCase();
      return p || "/";
    };

    const buildSectionPagesList = (
      gaRes: any,
      prefixes: string[],
      titleResolver?: (path: string) => { title: string; subtitle?: string; isComingSoon?: boolean }
    ) => {
      const mergedMap = new Map<string, any>();
      const rows = parseRows(gaRes, ["path"], ["views", "users"]);
      rows.forEach((r: any) => {
        const clean = normalizeCleanPath(r.path);
        if (!clean) return;
        const cur = mergedMap.get(clean) || { path: clean, gaViews: 0, users: 0 };
        cur.gaViews += Number(r.views || 0);
        cur.users += Number(r.users || 0);
        mergedMap.set(clean, cur);
      });
      Object.entries(pageVisitStatsByPath).forEach(([clean, st]) => {
        if (!prefixes.some((pre) => clean === pre || clean.startsWith(`${pre}/`) || (pre.endsWith("/") && clean.startsWith(pre)))) {
          return;
        }
        if (!mergedMap.has(clean)) {
          mergedMap.set(clean, { path: clean, gaViews: 0, users: 0 });
        }
      });

      return Array.from(mergedMap.values())
        .map((entry) => {
          const tracked = pageVisitStatsByPath[entry.path];
          const resolved = titleResolver ? titleResolver(entry.path) : null;
          const selfViews = Number(tracked?.selfViews || 0);
          const rawGross = Math.max(entry.gaViews, Number(tracked?.rawVisits ?? tracked?.visits ?? 0));
          const externalViews = Math.max(0, rawGross - selfViews);
          return {
            path: entry.path,
            title: resolved?.title || entry.path,
            subtitle: resolved?.subtitle || "",
            isComingSoon: Boolean(resolved?.isComingSoon),
            views: externalViews,
            selfViews,
            uniqueViewers:
              externalViews > 0
                ? Math.max(entry.users > selfViews ? entry.users - (selfViews > 0 ? 1 : 0) : 0, tracked?.visits ? 1 : 0, 1)
                : 0,
            trackedVisits: tracked?.visits || 0,
            lastVisited: tracked?.lastVisited || "",
            topSource: tracked?.topSource || "GA4",
            topBrowser: tracked?.topBrowser || "—",
          };
        })
        .sort((a, b) => b.views - a.views || (b.selfViews || 0) - (a.selfViews || 0));
    };

    // Programmatic City & State Job SEO Pages (/jobs/city/* and /jobs/state/*)
    Object.entries(pageVisitStatsByPath).forEach(([cleanPath]) => {
      if (cleanPath.startsWith("/jobs/city/") || cleanPath.startsWith("/jobs/state/")) {
        if (!gaJobSeoMap.has(cleanPath)) {
          gaJobSeoMap.set(cleanPath, { path: cleanPath, gaViews: 0, users: 0 });
        }
      }
    });
    const jobSeoPagesAnalytics = Array.from(gaJobSeoMap.values())
      .map((entry) => {
        const tracked = pageVisitStatsByPath[entry.path];
        const isCity = entry.path.startsWith("/jobs/city/");
        const rawSlug = entry.path.replace(isCity ? "/jobs/city/" : "/jobs/state/", "");
        let decodedSlug = rawSlug;
        try {
          decodedSlug = decodeURIComponent(rawSlug);
        } catch {}
        const formatted = decodedSlug
          .replace(/[-_]+/g, " ")
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
        return {
          path: entry.path,
          title: `Jobs in ${formatted}`,
          subtitle: isCity ? "City SEO Page" : "State SEO Page",
          views: Math.max(entry.gaViews, tracked?.visits || 0),
          uniqueViewers: Math.max(entry.users, tracked?.visits ? 1 : 0),
          trackedVisits: tracked?.visits || 0,
          lastVisited: tracked?.lastVisited || "",
          topSource: tracked?.topSource || "GA4",
          topBrowser: tracked?.topBrowser || "—",
        };
      })
      .sort((a, b) => b.views - a.views);

    // Individual Companies / Studios Viewed (merging fullCompaniesCatalog + GA4 + page_visits)
    const companyPathLookup = new Map<string, any>();
    fullCompaniesCatalog.forEach((c: any) => {
      const slug = c.slug || generateCompanySlug(c.firm_name || "");
      if (slug) companyPathLookup.set(`/companies/${String(slug).toLowerCase()}`, c);
      if (c.id) companyPathLookup.set(`/companies/${String(c.id).toLowerCase()}`, c);
    });

    const gaCompanyViewsMap = new Map<string, { views: number; users: number }>();
    parseRows(companyPagesRes, ["path"], ["views", "users"]).forEach((r: any) => {
      const clean = normalizeCleanPath(r.path);
      if (!clean.startsWith("/companies/")) return;
      const cur = gaCompanyViewsMap.get(clean) || { views: 0, users: 0 };
      cur.views += Number(r.views || 0);
      cur.users += Number(r.users || 0);
      gaCompanyViewsMap.set(clean, cur);
    });

    const seenCompanyPaths = new Set<string>();
    const companyPostsAnalytics: any[] = [];
    fullCompaniesCatalog.forEach((c: any) => {
      const slug = c.slug || generateCompanySlug(c.firm_name || "");
      const path = `/companies/${String(slug || c.id).toLowerCase()}`;
      seenCompanyPaths.add(path);
      const idPath = c.id ? `/companies/${String(c.id).toLowerCase()}` : "";
      const ga = gaCompanyViewsMap.get(path) || (idPath ? gaCompanyViewsMap.get(idPath) : undefined) || { views: 0, users: 0 };
      const tracked = pageVisitStatsByPath[path] || (idPath ? pageVisitStatsByPath[idPath] : undefined);
      const views = Math.max(ga.views, tracked?.visits || 0);
      companyPostsAnalytics.push({
        id: c.id,
        name: c.firm_name || "Architecture Studio",
        path,
        location: [c.city, c.state].filter(Boolean).join(", "),
        isClaimed: Boolean(c.is_claimed),
        views,
        uniqueViewers: Math.max(ga.users, tracked?.visits ? 1 : 0),
        trackedVisits: tracked?.visits || 0,
        lastVisited: tracked?.lastVisited || "",
        topSource: tracked?.topSource || (views > 0 ? "GA4" : "—"),
        topBrowser: tracked?.topBrowser || "—",
      });
    });
    gaCompanyViewsMap.forEach((ga, cleanPath) => {
      if (seenCompanyPaths.has(cleanPath) || ga.views <= 0) return;
      const tracked = pageVisitStatsByPath[cleanPath];
      const slugPart = cleanPath.replace("/companies/", "").replace(/-/g, " ");
      companyPostsAnalytics.push({
        id: cleanPath,
        name: slugPart ? slugPart.replace(/\b\w/g, (ch) => ch.toUpperCase()) : cleanPath,
        path: cleanPath,
        location: "",
        isClaimed: false,
        views: Math.max(ga.views, tracked?.visits || 0),
        uniqueViewers: Math.max(ga.users, tracked?.visits ? 1 : 0),
        trackedVisits: tracked?.visits || 0,
        lastVisited: tracked?.lastVisited || "",
        topSource: tracked?.topSource || "GA4",
        topBrowser: tracked?.topBrowser || "—",
      });
    });
    companyPostsAnalytics.sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));

    // Individual Institutions / Colleges Breakdown
    const instPathLookup = new Map<string, any>();
    fullInstitutionsCatalog.forEach((inst: any) => {
      if (inst.slug) instPathLookup.set(`/institutions/${String(inst.slug).toLowerCase()}`, inst);
      if (inst.id) instPathLookup.set(`/institutions/${String(inst.id).toLowerCase()}`, inst);
    });
    const institutionPagesAnalytics = buildSectionPagesList(
      institutionPagesRes,
      ["/institutions", "/compare-institutions"],
      (clean) => {
        if (clean === "/institutions") return { title: "Institutions Directory Hub", subtitle: "Main Colleges Catalog" };
        if (clean === "/compare-institutions") return { title: "Compare Colleges Tool", subtitle: "Side-by-Side Comparison" };
        const matched = instPathLookup.get(clean);
        if (matched) {
          return {
            title: matched.institution_name || clean,
            subtitle: [matched.city, matched.state].filter(Boolean).join(", "),
          };
        }
        const tail = clean.split("/").pop() || clean;
        return { title: tail.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()), subtitle: clean };
      }
    );

    const examPagesAnalytics = buildSectionPagesList(
      examPagesRes,
      ["/exams", "/practice-exams"],
      (clean) => {
        if (clean === "/exams") return { title: "Exams Prep Hub", subtitle: "NATA & Architecture Entrance" };
        if (clean === "/practice-exams") return { title: "Timed Practice Exams", subtitle: "Mock Test Runner" };
        const tail = clean.split("/").pop() || clean;
        return { title: tail.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()), subtitle: clean };
      }
    );

    const resourcesPagesAnalytics = buildSectionPagesList(
      resourcePagesRes,
      [
        "/resources",
        "/landmarks",
        "/career-advice",
        "/resume-tips",
        "/news-feed",
        "/leaderboard",
        "/badges-and-perks",
        "/individuals",
        "/about",
        "/profile",
      ],
      (clean) => {
        if (clean === "/news-feed") return { title: "Architecture Feed", subtitle: "News & Industry Updates" };
        if (clean === "/resources") return { title: "Resources Study Hub", subtitle: "Main Study Library" };
        if (clean === "/resources/landmarks" || clean === "/landmarks")
          return { title: "60+ Architecture Landmarks Directory", subtitle: "Landmark Guides" };
        if (clean.startsWith("/resources/landmarks/")) {
          const slug = clean.replace("/resources/landmarks/", "");
          return {
            title: slug.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
            subtitle: "Landmark SEO Study Page",
          };
        }
        if (clean === "/leaderboard/profiles" || clean === "/leaderboard")
          return { title: "Public Profiles Leaderboard", subtitle: "Top Liked Profiles -> /profile" };
        if (clean === "/badges-and-perks") return { title: "Badges & Perks", subtitle: "Achievement Tiers" };
        if (clean === "/individuals")
          return { title: "Professionals Directory", subtitle: "Coming Soon · Visitor Demand", isComingSoon: true };
        if (clean === "/career-advice")
          return { title: "Career Advice Guides", subtitle: "Coming Soon · Visitor Demand", isComingSoon: true };
        if (clean === "/resume-tips")
          return { title: "Resume & Portfolio Tips", subtitle: "Coming Soon · Visitor Demand", isComingSoon: true };
        if (clean === "/profile") return { title: "My Profile Redirect", subtitle: "Logged-in Candidate Shortcut" };
        if (clean.startsWith("/profile/")) {
          const uname = clean.replace("/profile/", "");
          return { title: `Public Profile: @${uname}`, subtitle: "Candidate / Professional Profile" };
        }
        if (clean === "/about") return { title: "About Trapped Into Architecture", subtitle: "Platform Overview" };
        return { title: clean };
      }
    );

    // UNIFIED SINGLE-TRUTH VIEW RECONCILIATION:
    // Guarantees Overview Page Views == sum(Website Sections) == sum(Page Views list) == sum(All Section Tabs)
    const handledJobIdsForUnified = new Set<string>();
    const unifiedPageMap = new Map<string, { title: string; path: string; views: number; selfViews: number; area: string }>();

    const upsertUnifiedPage = (rawPath: string, title: string, views: number, area: string, selfViews = 0) => {
      const clean = normalizeCleanPath(rawPath);
      if (!clean || clean.startsWith("/admin") || clean.startsWith("/api")) return;
      const v = Number(views || 0);
      const sv = Number(selfViews || 0);
      if (v <= 0 && sv <= 0) return;
      const prev = unifiedPageMap.get(clean);
      if (!prev) {
        unifiedPageMap.set(clean, { title: title || clean, path: clean, views: v, selfViews: sv, area });
      } else {
        prev.views = Math.max(prev.views, v);
        prev.selfViews = Math.max(prev.selfViews, sv);
        if (title && title !== clean && prev.title === clean) prev.title = title;
      }
    };

    allPostRows.forEach((r: any) => {
      const idStr = String(r.id || "");
      if (idStr) handledJobIdsForUnified.add(idStr.toLowerCase());
      const canonicalPath = `/jobs/${idStr.toLowerCase()}`;
      const isIntern = isInternshipRow(r);
      upsertUnifiedPage(
        canonicalPath,
        `${r.position}${r.firm_name ? ` — ${r.firm_name}` : ""}`,
        r.views,
        isIntern ? "Internships" : "Jobs"
      );
    });

    jobSeoPagesAnalytics.forEach((r: any) => upsertUnifiedPage(r.path, r.title, r.views, "Jobs"));
    companyPostsAnalytics.forEach((r: any) => upsertUnifiedPage(r.path, r.name, r.views, "Companies"));
    institutionPagesAnalytics.forEach((r: any) => upsertUnifiedPage(r.path, r.title, r.views, "Institutions"));
    examPagesAnalytics.forEach((r: any) => upsertUnifiedPage(r.path, r.title, r.views, "Exam Resources"));
    resourcesPagesAnalytics.forEach((r: any) => upsertUnifiedPage(r.path, r.title, r.views, "Resources & Community", r.selfViews || 0));

    const isAlreadyHandledSectionPath = (clean: string) => {
      if (clean.startsWith("/jobs/city/") || clean.startsWith("/jobs/state/")) return true;
      if ((clean.startsWith("/jobs/") && clean !== "/jobs") || (clean.startsWith("/j/") && clean !== "/j")) {
        return true;
      }
      if (clean.startsWith("/companies/") && clean !== "/companies") return true;
      if (clean === "/institutions" || clean.startsWith("/institutions/") || clean.startsWith("/compare-institutions")) return true;
      if (clean === "/exams" || clean.startsWith("/exams/") || clean.startsWith("/practice-exams")) return true;
      return [
        "/resources",
        "/landmarks",
        "/career-advice",
        "/resume-tips",
        "/news-feed",
        "/leaderboard",
        "/badges-and-perks",
        "/individuals",
        "/about",
        "/profile",
      ].some((pre) => clean === pre || clean.startsWith(`${pre}/`));
    };

    const gaGeneralMap = new Map<string, { title: string; views: number }>();
    finalPages.forEach((p: any) => {
      const clean = normalizeCleanPath(p.path);
      if (!clean || clean.startsWith("/admin") || clean.startsWith("/api") || isAlreadyHandledSectionPath(clean)) {
        return;
      }
      const cur = gaGeneralMap.get(clean) || { title: p.title || clean, views: 0 };
      cur.views += Number(p.views || 0);
      if (p.title && p.title !== "(not set)") cur.title = p.title;
      gaGeneralMap.set(clean, cur);
    });

    gaGeneralMap.forEach((ga, clean) => {
      const tracked = pageVisitStatsByPath[clean];
      upsertUnifiedPage(clean, ga.title, Math.max(ga.views, tracked?.visits || 0), classifyPageArea(clean));
    });

    Object.entries(pageVisitStatsByPath).forEach(([clean, st]) => {
      if (clean.startsWith("/admin") || clean.startsWith("/api") || isAlreadyHandledSectionPath(clean)) return;
      if (!unifiedPageMap.has(clean)) {
        upsertUnifiedPage(clean, resolveInsideLabel(clean), st.visits, classifyPageArea(clean));
      }
    });

    const unifiedFinalPages = Array.from(unifiedPageMap.values()).sort(
      (a, b) => b.views - a.views || (b.selfViews || 0) - (a.selfViews || 0)
    );
    const unifiedSectionTotals: Record<string, number> = {};
    let unifiedTotalPageViews = 0;
    unifiedFinalPages.forEach((p) => {
      unifiedTotalPageViews += p.views;
      unifiedSectionTotals[p.area] = (unifiedSectionTotals[p.area] || 0) + p.views;
    });

    const reconciledPageViews = unifiedTotalPageViews > 0 ? unifiedTotalPageViews : pageViewsVal;

    // Sync siteInspection.areaAttribution rows to unified section totals so Website Sections == Overview == Tabs
    if (siteInspection) {
      const areaRowsExisting: any[] = Array.isArray(siteInspection.areaAttribution)
        ? siteInspection.areaAttribution
        : [];
      const existingAreaMap = new Map<string, any>();
      areaRowsExisting.forEach((a: any) => existingAreaMap.set(a.area, a));

      const allAreas = new Set<string>([
        ...Array.from(existingAreaMap.keys()),
        ...Object.keys(unifiedSectionTotals),
      ]);
      const reconciledAreas: any[] = [];
      allAreas.forEach((areaName) => {
        const existing = existingAreaMap.get(areaName);
        const uViews = unifiedSectionTotals[areaName] || 0;
        if (existing) {
          const finalTotal = Math.max(uViews, Number(existing.totalVisits || 0));
          unifiedSectionTotals[areaName] = finalTotal;
          reconciledAreas.push({
            ...existing,
            liveLogVisits: existing.totalVisits || 0,
            totalVisits: finalTotal,
          });
        } else if (uViews > 0) {
          reconciledAreas.push({
            area: areaName,
            totalVisits: uViews,
            liveLogVisits: 0,
            uniqueVisitors: uViews > 0 ? 1 : 0,
            registeredVisits: 0,
            guestVisits: uViews,
            mobilePct: 0,
            topSource: "GA4",
            topBrowser: "—",
            topOrigins: [],
            topTriggers: [],
            topDevices: [],
            topBrowsers: [],
            deviceBreakdown: [],
            topPages: unifiedFinalPages
              .filter((p) => p.area === areaName)
              .slice(0, 12)
              .map((p) => ({ label: p.path, count: p.views })),
          });
        }
      });
      reconciledAreas.sort((a, b) => (b.totalVisits || 0) - (a.totalVisits || 0));
      siteInspection.areaAttribution = reconciledAreas;
    }

    const reconciledSummedViews =
      Object.values(unifiedSectionTotals).reduce((s, v) => s + Number(v || 0), 0) || reconciledPageViews;

    if (days !== "lifetime" && comparisonItems.length >= 2) {
      comparisonItems[comparisonItems.length - 1].pageViews = reconciledSummedViews;
    }

    // Scope Hiring Funnel Step 1 & Step 2 cleanly to Jobs + Internships instead of mixing all-site traffic
    const jobsAndInternBoardViews =
      (unifiedSectionTotals["Jobs"] || 0) + (unifiedSectionTotals["Internships"] || 0);
    const allPostDetailViewsSum = allPostRows.reduce((s, r) => s + Number(r.views || 0), 0);
    const reconciledStep1 = Math.max(jobsAndInternBoardViews, allPostDetailViewsSum);
    const reconciledStep2 = allPostDetailViewsSum > 0 ? allPostDetailViewsSum : step2JobViews;
    funnel.steps[0].count = reconciledStep1;
    funnel.steps[0].percentage = reconciledStep1 > 0 ? 100 : 0;
    funnel.steps[0].description = "Visits to Jobs, Internships, SEO city/state pages & job listings";
    funnel.steps[1].count = reconciledStep2;
    funnel.steps[1].percentage =
      reconciledStep1 > 0 ? Math.min(100, Math.round((reconciledStep2 / reconciledStep1) * 100)) : 0;
    funnel.steps[1].dropoff =
      reconciledStep1 > 0 ? Math.max(0, 100 - funnel.steps[1].percentage) : 0;
    funnel.steps[2].percentage =
      reconciledStep1 > 0 ? Math.min(100, Math.round((activeEngaged / reconciledStep1) * 100)) : 0;
    funnel.steps[2].dropoff =
      reconciledStep2 > 0 ? Math.max(0, Math.round(((reconciledStep2 - activeEngaged) / reconciledStep2) * 100)) : 0;
    funnel.steps[3].percentage =
      reconciledStep1 > 0 ? Math.min(100, Math.round((step4Applied / reconciledStep1) * 100)) : 0;
    funnel.overallConversionRate =
      reconciledStep1 > 0 ? `${((step4Applied / reconciledStep1) * 100).toFixed(1)}%` : "0%";
    funnel.jobToApplyRate =
      reconciledStep2 > 0 ? `${((step4Applied / reconciledStep2) * 100).toFixed(1)}%` : "0%";

    const audienceDemographics = {
      ...(audienceProfileStats || {
        totalRegistered: totalProfilesCount,
        periodSignups: periodProfilesCount,
        coaVerifiedCount: 0,
        byProfession: [],
        byBadgeTier: [],
      }),
      topCities: finalCities,
      topJobSearchCities: topSearchedCities,
      countries: finalCountries,
    };

    type UtmBucketItem = {
      source: string;
      medium: string;
      campaign: string;
      clicks: number;
      rawPageViews: number;
      category: "outreach" | "ai_referral" | "search_partner";
      topPages: Array<{ path: string; clicks: number }>;
    };

    const isAiEngineSource = (src: string, refDom: string) => {
      const combined = `${src} ${refDom}`.toLowerCase();
      return (
        combined.includes("chatgpt") ||
        combined.includes("openai.com") ||
        combined.includes("perplexity") ||
        combined.includes("claude.ai") ||
        combined.includes("anthropic") ||
        combined.includes("gemini.google") ||
        combined.includes("bard.google") ||
        combined.includes("copilot.microsoft")
      );
    };

    let utmCampaigns: UtmBucketItem[] = [];
    const utmAttributionBreakdown: {
      outreach: UtmBucketItem[];
      aiReferrals: UtmBucketItem[];
      searchPartners: UtmBucketItem[];
    } = { outreach: [], aiReferrals: [], searchPartners: [] };

    try {
      let utmQuery = supabaseAdmin
        .from("page_visits")
        .select("user_id, utm_source, utm_medium, utm_campaign, referrer_domain, session_id, is_entry_page, page_path, created_at")
        .or("utm_source.not.is.null,referrer_domain.ilike.%chatgpt%,referrer_domain.ilike.%openai%,referrer_domain.ilike.%perplexity%,referrer_domain.ilike.%claude%")
        .order("created_at", { ascending: false })
        .limit(5000);
      if (sinceDate) utmQuery = utmQuery.gte("created_at", sinceDate);
      if (untilDate) utmQuery = utmQuery.lte("created_at", untilDate);

      const { data: utmRows } = await utmQuery;
      if (Array.isArray(utmRows)) {
        const utmMap: Record<
          string,
          UtmBucketItem & { pageCounts: Record<string, number>; seenSessions: Set<string> }
        > = {};

        for (const row of utmRows) {
          if (String(row.page_path || "").startsWith("/admin")) continue;
          if (row.user_id && adminUserIds.has(String(row.user_id))) continue;
          const refDom = String(row.referrer_domain || "").trim();
          const rawSource = String(row.utm_source || refDom || "direct").trim();
          const rawMedium = row.utm_medium ? String(row.utm_medium).trim() : "";
          const rawCampaign = row.utm_campaign ? String(row.utm_campaign).trim() : "";

          const lowerSrc = rawSource.toLowerCase();
          const lowerMed = rawMedium.toLowerCase();
          const category: "outreach" | "ai_referral" | "search_partner" =
            isAiEngineSource(rawSource, refDom) && !["outreach", "email", "whatsapp", "social", "cpc"].includes(lowerMed)
              ? "ai_referral"
              : lowerSrc.includes("google_jobs") || lowerMed === "organic"
              ? "search_partner"
              : "outreach";

          const displayMedium =
            rawMedium ||
            (category === "ai_referral"
              ? refDom
                ? "ai-referral (auto-tagged)"
                : "ai-link (no medium)"
              : category === "search_partner"
              ? "organic"
              : "untagged");
          const displayCampaign = rawCampaign || "(none)";

          const key = `${category}|${rawSource}|${displayMedium}|${displayCampaign}`;
          if (!utmMap[key]) {
            utmMap[key] = {
              source: rawSource,
              medium: displayMedium,
              campaign: displayCampaign,
              clicks: 0,
              rawPageViews: 0,
              category,
              topPages: [],
              pageCounts: {},
              seenSessions: new Set<string>(),
            };
          }

          const entry = utmMap[key];
          entry.rawPageViews += 1;

          // Deduplicate session carryover without mutating historical DB rows
          const sid = row.session_id ? String(row.session_id) : "";
          const isNewVisit = sid
            ? !entry.seenSessions.has(sid)
            : row.is_entry_page !== false;

          if (sid) entry.seenSessions.add(sid);
          if (isNewVisit) {
            entry.clicks += 1;
            const cleanPath = String(row.page_path || "/").split("?")[0] || "/";
            entry.pageCounts[cleanPath] = (entry.pageCounts[cleanPath] || 0) + 1;
          }
        }

        const finalized = Object.values(utmMap)
          .filter((item) => item.clicks > 0)
          .map(({ pageCounts, seenSessions: _s, ...rest }) => ({
            ...rest,
            topPages: Object.entries(pageCounts)
              .map(([path, clicks]) => ({ path, clicks }))
              .sort((a, b) => b.clicks - a.clicks)
              .slice(0, 5),
          }))
          .sort((a, b) => b.clicks - a.clicks);

        utmAttributionBreakdown.outreach = finalized.filter((i) => i.category === "outreach");
        utmAttributionBreakdown.aiReferrals = finalized.filter((i) => i.category === "ai_referral");
        utmAttributionBreakdown.searchPartners = finalized.filter((i) => i.category === "search_partner");
        utmCampaigns = utmAttributionBreakdown.outreach;
      }
    } catch {}

    // Acquisition Channels merged cleanly with instant live session channels (no 48h lag or empty intraday cards)
    const bucketChannel = (label: string, cat?: string) => {
      const l = (label || "").toLowerCase();
      if (cat === "ai" || l.includes("chatgpt") || l.includes("perplexity") || l.includes("claude")) {
        return "AI Referrals";
      }
      if (
        cat === "whatsapp" ||
        cat === "instagram" ||
        cat === "facebook" ||
        cat === "linkedin" ||
        cat === "twitter" ||
        l.includes("whatsapp") ||
        l.includes("instagram") ||
        l.includes("facebook") ||
        l.includes("linkedin") ||
        l.includes("telegram") ||
        l.includes("twitter") ||
        l.includes("x / twitter") ||
        l.includes("social")
      ) {
        return "Organic Social";
      }
      if (cat === "google" || l.includes("google") || l.includes("search engine") || l.includes("bing") || l.includes("organic search")) {
        return "Organic Search";
      }
      if (cat === "direct" || l.includes("direct")) {
        return "Direct";
      }
      return "Referral";
    };

    const gaChannels = parseRows(channelsRes, ["channel"], ["sessions"]).filter(
      (c: any) => Number(c.sessions) > 0
    );
    const mergedChannelMap: Record<string, number> = {};
    gaChannels.forEach((c: any) => {
      const ch = c.channel || "Referral";
      mergedChannelMap[ch] = (mergedChannelMap[ch] || 0) + Number(c.sessions || 0);
    });

    const liveChannelBuckets: Record<string, number> = {};
    Object.entries(siteInspection?.channelsBySession || {}).forEach(([rawCh, count]) => {
      const b = bucketChannel(rawCh);
      liveChannelBuckets[b] = (liveChannelBuckets[b] || 0) + Number(count || 0);
    });
    Object.entries(liveChannelBuckets).forEach(([ch, liveCount]) => {
      mergedChannelMap[ch] = Math.max(mergedChannelMap[ch] || 0, liveCount);
    });

    let finalChannels = Object.entries(mergedChannelMap)
      .map(([channel, sessions]) => ({ channel, sessions }))
      .filter((c) => c.sessions > 0)
      .sort((a, b) => b.sessions - a.sessions);
    let channelsSource: "ga4" | "referrers_fallback" | "site_logs_fallback" = "ga4";

    if (finalChannels.length === 0) {
      const chMap: Record<string, number> = {};
      outsideReferrers.forEach((r: any) => {
        const val = Number(r.users || 0);
        if (val <= 0) return;
        const ch = bucketChannel(r.label || r.referrer || "", r.category);
        chMap[ch] = (chMap[ch] || 0) + val;
      });

      if (Object.keys(chMap).length > 0) {
        finalChannels = Object.entries(chMap)
          .map(([channel, sessions]) => ({ channel, sessions }))
          .sort((a, b) => b.sessions - a.sessions);
        channelsSource = "referrers_fallback";
      } else if (Array.isArray(siteInspection?.channelToAreaBreakdown) && siteInspection.channelToAreaBreakdown.length > 0) {
        siteInspection.channelToAreaBreakdown.forEach((c: any) => {
          const val = Number(c.totalVisits || 0);
          if (val <= 0) return;
          const ch = bucketChannel(c.channel || "");
          chMap[ch] = (chMap[ch] || 0) + val;
        });
        if (Object.keys(chMap).length > 0) {
          finalChannels = Object.entries(chMap)
            .map(([channel, sessions]) => ({ channel, sessions }))
            .sort((a, b) => b.sessions - a.sessions);
          channelsSource = "site_logs_fallback";
        }
      }
    }

    const gaBrowsers = parseRows(browserRes, ["browser"], ["users"]);
    const finalBrowsers =
      gaBrowsers.length > 0
        ? gaBrowsers
        : (siteInspection?.overallBrowsers || []).map((b: any) => ({ browser: b.label, users: b.count }));
    const reconciledDevices =
      finalDevices.length > 0
        ? finalDevices
        : (siteInspection?.overallDevices || []).map((d: any) => ({ deviceCategory: d.label, users: d.count }));

    return NextResponse.json({
      overview: {
        realtimeUsers,
        activeUsers: activeUsersVal,
        sessions: totalSessions,
        pageViews: reconciledSummedViews,
        gaPageViews: pageViewsVal,
        avgSessionDuration: overviewRes[0]?.rows?.[0]?.metricValues?.[3]?.value || 0,
        bounceRate: bouncePercent ? `${bouncePercent}%` : "0%",
        totalApplications,
        conversionRate,
        totalJobsCount: allJobsCount,
        totalSearchesCount,
      },
      sectionTotals: unifiedSectionTotals,
      conversions: {
        ...conversions,
        totalApplications,
        conversionRate,
      },
      chartSeries,
      peakTimes,
      funnel,
      topFirms,
      overallTopFirms,
      experienceGap,
      countries: finalCountries,
      browsers: finalBrowsers,
      pages: unifiedFinalPages,
      sources: parseRows(sourcesRes, ["source"], ["sessions"]),
      channels: finalChannels,
      channelsSource,
      referrers: outsideReferrers,
      outsideReferrers,
      insideReferrers,
      landingPages: cleanLandingPages,
      searches: {
        topKeywords: topSearchKeywords,
        topCities: topSearchedCities,
        zeroResults: zeroResultSearches,
        totalCount: totalSearchesCount,
      },
      cities: finalCities,
      devices: reconciledDevices,
      jobPostsAnalytics,
      jobSeoPagesAnalytics,
      internshipPostsAnalytics,
      companyPostsAnalytics,
      institutionPagesAnalytics,
      examPagesAnalytics,
      resourcesPagesAnalytics,
      audienceDemographics,
      verificationStats,
      quizAnalytics,
      siteInspection,
      utmCampaigns,
      utmAttributionBreakdown,
    });

  } catch (error: any) {
    console.error("GA API error:", error.message);
    return NextResponse.json({ error: "Google Analytics API Error: " + error.message }, { status: 500 });
  }
}
