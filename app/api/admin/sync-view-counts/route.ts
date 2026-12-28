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

  // Handle slug-shortid format like "junior-architect-at-studio-AbCdEf1234567890123456"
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

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    // 1. Load all jobs and companies
    const [{ data: jobsData, error: jobsErr }, { data: companiesData, error: compErr }] =
      await Promise.all([
        supabaseAdmin.from("jobs").select("id, view_count"),
        supabaseAdmin.from("companies").select("id, slug, firm_name, view_count"),
      ]);

    if (jobsErr) {
      return NextResponse.json({ error: jobsErr.message }, { status: 500 });
    }
    if (compErr) {
      return NextResponse.json({ error: compErr.message }, { status: 500 });
    }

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

    // 2. Count first-party page_visits from Supabase
    const pvJobCounts = new Map<string, number>();
    const pvCompanyCounts = new Map<string, number>();

    let pvOffset = 0;
    const pageSize = 1000;
    while (true) {
      const { data: pvRows, error: pvErr } = await supabaseAdmin
        .from("page_visits")
        .select("page_path")
        .or("page_path.like./jobs/%,page_path.like./j/%,page_path.like./companies/%")
        .range(pvOffset, pvOffset + pageSize - 1);

      if (pvErr || !pvRows || pvRows.length === 0) break;

      for (const row of pvRows) {
        const rawPath = String(row.page_path || "");
        const clean = rawPath.split("?")[0].replace(/\/+$/, "").toLowerCase();
        if (clean.startsWith("/companies/")) {
          const comp = companyByPathMap.get(clean);
          if (comp?.id) {
            pvCompanyCounts.set(comp.id, (pvCompanyCounts.get(comp.id) || 0) + 1);
          }
        } else {
          const jobId = extractJobIdFromPath(rawPath, jobByIdMap, jobByShortCodeMap);
          if (jobId) {
            pvJobCounts.set(jobId, (pvJobCounts.get(jobId) || 0) + 1);
          }
        }
      }

      if (pvRows.length < pageSize) break;
      pvOffset += pageSize;
    }

    // 3. Query GA4 lifetime pageviews if configured
    const gaJobCounts = new Map<string, number>();
    const gaCompanyCounts = new Map<string, number>();
    let gaConnected = false;

    const propertyId = process.env.GA_PROPERTY_ID || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
    const credentialsEnv = process.env.GA_SERVICE_ACCOUNT;

    if (propertyId && credentialsEnv) {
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
            limit: 5000,
          }),
          analyticsDataClient.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "pagePath" }],
            dimensionFilter: {
              filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/companies/" } },
            },
            metrics: [{ name: "screenPageViews" }],
            limit: 5000,
          }),
        ]);

        gaConnected = true;

        (jobPagesRes?.[0]?.rows || []).forEach((r: any) => {
          const rawPath = r.dimensionValues?.[0]?.value || "";
          const views = Number(r.metricValues?.[0]?.value || 0);
          if (!views) return;
          const jobId = extractJobIdFromPath(rawPath, jobByIdMap, jobByShortCodeMap);
          if (jobId) {
            gaJobCounts.set(jobId, (gaJobCounts.get(jobId) || 0) + views);
          }
        });

        (companyPagesRes?.[0]?.rows || []).forEach((r: any) => {
          const rawPath = r.dimensionValues?.[0]?.value || "";
          const views = Number(r.metricValues?.[0]?.value || 0);
          if (!views) return;
          const clean = String(rawPath).split("?")[0].replace(/\/+$/, "").toLowerCase();
          const comp = companyByPathMap.get(clean);
          if (comp?.id) {
            gaCompanyCounts.set(comp.id, (gaCompanyCounts.get(comp.id) || 0) + views);
          }
        });
      } catch (gaErr: any) {
        console.warn("[sync-view-counts] GA4 fetch error:", gaErr?.message);
      }
    }

    // 4. Update jobs.view_count in parallel batches of 25
    const jobUpdates: Array<{ id: string; view_count: number }> = [];
    for (const j of jobsData || []) {
      const current = Number(j.view_count || 0);
      const historical = Math.max(gaJobCounts.get(j.id) || 0, pvJobCounts.get(j.id) || 0);
      if (historical > current) {
        jobUpdates.push({ id: j.id, view_count: historical });
      }
    }

    // 5. Update companies.view_count in parallel batches of 25
    const companyUpdates: Array<{ id: string; view_count: number }> = [];
    for (const c of companiesData || []) {
      const current = Number(c.view_count || 0);
      const historical = Math.max(gaCompanyCounts.get(c.id) || 0, pvCompanyCounts.get(c.id) || 0);
      if (historical > current) {
        companyUpdates.push({ id: c.id, view_count: historical });
      }
    }

    let jobsUpdated = 0;
    const CHUNK = 25;
    for (let i = 0; i < jobUpdates.length; i += CHUNK) {
      const batch = jobUpdates.slice(i, i + CHUNK);
      const results = await Promise.all(
        batch.map((u) =>
          supabaseAdmin.from("jobs").update({ view_count: u.view_count }).eq("id", u.id)
        )
      );
      jobsUpdated += results.filter((r) => !r.error).length;
    }

    let companiesUpdated = 0;
    for (let i = 0; i < companyUpdates.length; i += CHUNK) {
      const batch = companyUpdates.slice(i, i + CHUNK);
      const results = await Promise.all(
        batch.map((u) =>
          supabaseAdmin.from("companies").update({ view_count: u.view_count }).eq("id", u.id)
        )
      );
      companiesUpdated += results.filter((r) => !r.error).length;
    }

    return NextResponse.json({
      ok: true,
      gaConnected,
      jobsUpdated,
      companiesUpdated,
      totalJobsChecked: (jobsData || []).length,
      totalCompaniesChecked: (companiesData || []).length,
    });
  } catch (err: any) {
    console.error("[sync-view-counts] error:", err?.message);
    return NextResponse.json({ error: err?.message || "Sync failed" }, { status: 500 });
  }
}
