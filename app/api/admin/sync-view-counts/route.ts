import { NextResponse } from "next/server";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/adminAuth";
import { decodeUuid, encodeShortUuid, generateCompanySlug } from "@/utils/jobUrl";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function extractJobIdFromPath(
  rawPath: string,
  jobByIdMap: Map<string, any>,
  jobByShortCodeMap: Map<string, any>
): string | null {
  const cleanPath = String(rawPath || "").split("?")[0].replace(/\/+$/, "");
  if (!cleanPath || cleanPath === "/jobs" || cleanPath === "/j") return null;
  if (cleanPath.startsWith("/jobs/city/") || cleanPath.startsWith("/jobs/state/")) return null;

  let seg = "";
  if (cleanPath.startsWith("/jobs/")) seg = cleanPath.slice(6).split("/")[0].trim();
  else if (cleanPath.startsWith("/j/")) seg = cleanPath.slice(3).split("/")[0].trim();
  if (!seg) return null;

  const uuidMatch = seg.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  );
  if (uuidMatch && jobByIdMap.has(uuidMatch[0])) return uuidMatch[0];

  const decoded = decodeUuid(seg);
  if (decoded && jobByIdMap.has(decoded)) return decoded;

  const lastDashIdx = seg.lastIndexOf("-");
  if (lastDashIdx !== -1) {
    const tail = seg.slice(lastDashIdx + 1);
    const decodedTail = decodeUuid(tail);
    if (decodedTail && jobByIdMap.has(decodedTail)) return decodedTail;
    if (jobByShortCodeMap.has(tail)) return jobByShortCodeMap.get(tail).id;
  }

  if (jobByIdMap.has(seg)) return seg;
  if (jobByShortCodeMap.has(seg)) return jobByShortCodeMap.get(seg).id;

  return null;
}

async function fetchAllPageVisits() {
  const allRows: Array<{ page_path: string }> = [];
  let offset = 0;
  const pageSize = 1000;
  while (offset < 10000) {
    const { data, error } = await supabaseAdmin
      .from("page_visits")
      .select("page_path")
      .or("page_path.like./jobs/%,page_path.like./j/%,page_path.like./companies/%")
      .range(offset, offset + pageSize - 1);
    if (error || !data || data.length === 0) break;
    allRows.push(...data);
    if (data.length < pageSize) break;
    offset += pageSize;
  }
  return allRows;
}

async function fetchGa4Counts() {
  const propertyId = process.env.GA_PROPERTY_ID || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const credentialsEnv = process.env.GA_SERVICE_ACCOUNT;
  if (!propertyId || !credentialsEnv) {
    return { gaConnected: false, jobRows: [] as any[], companyRows: [] as any[] };
  }

  try {
    let credentials: any;
    try {
      credentials = JSON.parse(credentialsEnv);
    } catch {
      credentials = JSON.parse(Buffer.from(credentialsEnv, "base64").toString("utf-8"));
    }

    const analyticsDataClient = new BetaAnalyticsDataClient({ credentials });
    const property = `properties/${propertyId}`;
    const dateRanges = [{ startDate: "2015-08-14", endDate: "today" }];

    const [jobPagesRes, companyPagesRes] = await Promise.all([
      analyticsDataClient.runReport({
        property,
        dateRanges,
        dimensions: [{ name: "pagePath" }],
        dimensionFilter: {
          orGroup: {
            expressions: [
              { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/jobs/" } } },
              { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/j/" } } },
            ],
          },
        },
        metrics: [{ name: "screenPageViews" }],
        limit: 2500,
      }),
      analyticsDataClient.runReport({
        property,
        dateRanges,
        dimensions: [{ name: "pagePath" }],
        dimensionFilter: {
          filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/companies/" } },
        },
        metrics: [{ name: "screenPageViews" }],
        limit: 2500,
      }),
    ]);

    return {
      gaConnected: true,
      jobRows: jobPagesRes?.[0]?.rows || [],
      companyRows: companyPagesRes?.[0]?.rows || [],
    };
  } catch (gaErr: any) {
    console.warn("[sync-view-counts] GA4 fetch error:", gaErr?.message);
    return { gaConnected: false, jobRows: [] as any[], companyRows: [] as any[] };
  }
}

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    // Run all 4 data fetches concurrently to stay well under Vercel timeout limits
    const [
      { data: jobsData, error: jobsErr },
      { data: companiesData, error: compErr },
      pvRows,
      gaResult,
    ] = await Promise.all([
      supabaseAdmin.from("jobs").select("id, view_count"),
      supabaseAdmin.from("companies").select("id, slug, firm_name, view_count"),
      fetchAllPageVisits(),
      fetchGa4Counts(),
    ]);

    if (jobsErr) return NextResponse.json({ error: jobsErr.message }, { status: 500 });
    if (compErr) return NextResponse.json({ error: compErr.message }, { status: 500 });

    const jobByIdMap = new Map<string, any>();
    const jobByShortCodeMap = new Map<string, any>();
    (jobsData || []).forEach((j: any) => {
      const idStr = String(j.id || "");
      if (!idStr) return;
      jobByIdMap.set(idStr, j);
      const shortCode = encodeShortUuid(idStr);
      if (shortCode) jobByShortCodeMap.set(shortCode, j);
    });

    const companyByPathMap = new Map<string, any>();
    (companiesData || []).forEach((c: any) => {
      const slug = c.slug || generateCompanySlug(c.firm_name || "");
      if (slug) companyByPathMap.set(`/companies/${String(slug).toLowerCase()}`, c);
      if (c.id) companyByPathMap.set(`/companies/${String(c.id).toLowerCase()}`, c);
    });

    const pvJobCounts = new Map<string, number>();
    const pvCompanyCounts = new Map<string, number>();
    for (const row of pvRows) {
      const rawPath = String(row.page_path || "");
      const clean = rawPath.split("?")[0].replace(/\/+$/, "").toLowerCase();
      if (clean.startsWith("/companies/")) {
        const comp = companyByPathMap.get(clean);
        if (comp?.id) pvCompanyCounts.set(comp.id, (pvCompanyCounts.get(comp.id) || 0) + 1);
      } else {
        const jobId = extractJobIdFromPath(rawPath, jobByIdMap, jobByShortCodeMap);
        if (jobId) pvJobCounts.set(jobId, (pvJobCounts.get(jobId) || 0) + 1);
      }
    }

    const gaJobCounts = new Map<string, number>();
    const gaCompanyCounts = new Map<string, number>();
    gaResult.jobRows.forEach((r: any) => {
      const rawPath = r.dimensionValues?.[0]?.value || "";
      const views = Number(r.metricValues?.[0]?.value || 0);
      if (!views) return;
      const jobId = extractJobIdFromPath(rawPath, jobByIdMap, jobByShortCodeMap);
      if (jobId) gaJobCounts.set(jobId, (gaJobCounts.get(jobId) || 0) + views);
    });

    gaResult.companyRows.forEach((r: any) => {
      const rawPath = r.dimensionValues?.[0]?.value || "";
      const views = Number(r.metricValues?.[0]?.value || 0);
      if (!views) return;
      const clean = String(rawPath).split("?")[0].replace(/\/+$/, "").toLowerCase();
      const comp = companyByPathMap.get(clean);
      if (comp?.id) gaCompanyCounts.set(comp.id, (gaCompanyCounts.get(comp.id) || 0) + views);
    });

    const jobUpdates: Array<{ id: string; view_count: number }> = [];
    for (const j of jobsData || []) {
      const current = Number(j.view_count || 0);
      const historical = Math.max(gaJobCounts.get(j.id) || 0, pvJobCounts.get(j.id) || 0);
      if (historical > current) jobUpdates.push({ id: j.id, view_count: historical });
    }

    const companyUpdates: Array<{ id: string; view_count: number }> = [];
    for (const c of companiesData || []) {
      const current = Number(c.view_count || 0);
      const historical = Math.max(gaCompanyCounts.get(c.id) || 0, pvCompanyCounts.get(c.id) || 0);
      if (historical > current) companyUpdates.push({ id: c.id, view_count: historical });
    }

    // Cap updates per request to 120 so each invocation always finishes well under 10s
    const MAX_PER_CALL = 120;
    const jobSlice = jobUpdates.slice(0, MAX_PER_CALL);
    const remainingCapacity = Math.max(0, MAX_PER_CALL - jobSlice.length);
    const companySlice = companyUpdates.slice(0, remainingCapacity);

    const [jobResults, companyResults] = await Promise.all([
      Promise.all(
        jobSlice.map((u) =>
          supabaseAdmin.from("jobs").update({ view_count: u.view_count }).eq("id", u.id)
        )
      ),
      Promise.all(
        companySlice.map((u) =>
          supabaseAdmin.from("companies").update({ view_count: u.view_count }).eq("id", u.id)
        )
      ),
    ]);

    const jobsUpdated = jobResults.filter((r) => !r.error).length;
    const companiesUpdated = companyResults.filter((r) => !r.error).length;
    const remaining =
      (jobUpdates.length - jobSlice.length) +
      (companyUpdates.length - companySlice.length);

    return NextResponse.json({
      ok: true,
      gaConnected: gaResult.gaConnected,
      jobsUpdated,
      companiesUpdated,
      remaining,
    });
  } catch (err: any) {
    console.error("[sync-view-counts] error:", err?.message);
    return NextResponse.json({ error: err?.message || "Sync failed" }, { status: 500 });
  }
}
