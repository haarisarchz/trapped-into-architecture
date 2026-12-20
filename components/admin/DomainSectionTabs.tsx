"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Clock } from "lucide-react";
import SectionAnalyticsShell, { SectionPagesBreakdownCard, HelpTip, formatTimeSec } from "./SectionAnalyticsShell";
import JobsPostsPerformanceCard from "./JobsPostsPerformanceCard";

export function InternshipsSectionTab({
  data,
  daysLabel = "Selected Period",
  onBackToOverview,
}: {
  data: any;
  daysLabel?: string;
  onBackToOverview: () => void;
}) {
  const siteInspection = data?.siteInspection || {};
  const internshipPosts = data?.internshipPostsAnalytics || [];
  const internshipKeywords = useMemo(() => {
    const kws: any[] = data?.searches?.topKeywords || [];
    return kws.filter((k) => String(k.keyword || "").toLowerCase().includes("intern"));
  }, [data?.searches?.topKeywords]);

  const gaInternPage = useMemo(() => {
    const pages: any[] = data?.pages || [];
    return pages.find((p) => String(p.path || "").split("?")[0] === "/internships");
  }, [data?.pages]);

  const totalInternSectionViews = useMemo(() => {
    const dirViews = Number(gaInternPage?.views || 0);
    const postViews = internshipPosts.reduce((s: number, j: any) => s + Number(j.gaViews || j.views || 0), 0);
    return dirViews + postViews;
  }, [gaInternPage, internshipPosts]);

  return (
    <SectionAnalyticsShell
      emoji="🎓"
      title="Internships Analytics"
      subtitle="Architecture student & trainee internship traffic, individual internship views, sources & browsers"
      areaName="Internships"
      siteInspection={siteInspection}
      gaSectionStats={{ views: totalInternSectionViews }}
      onBackToOverview={onBackToOverview}
    >
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">🔍 Student Internship Search Keywords</h3>
            <p className="text-xs text-gray-500 mt-0.5">Internship searches &amp; directory page traffic</p>
          </div>
          {gaInternPage && (
            <span className="text-xs font-mono bg-white border border-gray-300 px-2.5 py-1 rounded-lg">
              GA4 /internships: {gaInternPage.views} views
            </span>
          )}
        </div>
        <div className="p-4">
          {internshipKeywords.length === 0 ? (
            <p className="text-xs text-gray-500 py-3">
              No specific internship keyword filters recorded yet in this period.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {internshipKeywords.map((k: any, i: number) => (
                <div key={i} className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex justify-between items-center">
                  <span className="font-medium text-gray-800 truncate pr-2 capitalize">{k.keyword}</span>
                  <span className="font-mono font-semibold text-gray-900">{k.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <JobsPostsPerformanceCard
        jobPostsAnalytics={internshipPosts}
        daysLabel={daysLabel}
        emoji="🎓"
        title="All Individual Internship Posts — Search & View Counts"
        itemLabel="internships"
        searchPlaceholder="Search internship title, studio/firm, city, or ID..."
      />
    </SectionAnalyticsShell>
  );
}

export function CompaniesSectionTab({
  data,
  daysLabel,
  onBackToOverview,
}: {
  data: any;
  daysLabel: string;
  onBackToOverview: () => void;
}) {
  const [firmMode, setFirmMode] = useState<"trending" | "overall">("trending");
  const siteInspection = data?.siteInspection || {};
  const rp = siteInspection.registerPracticeFunnel || {};
  const claim = data?.conversions?.funnels?.claimStudio || {};
  const claimDetails = siteInspection.claimStudioFunnel || {};
  const community = siteInspection.chatAndCommunity || {};

  const displayedFirms =
    firmMode === "trending" ? data?.topFirms || [] : data?.overallTopFirms || data?.topFirms || [];

  const gaCompanyViews = useMemo(() => {
    const companyList: any[] = data?.companyPostsAnalytics || [];
    if (companyList.length > 0) {
      const dirViews = (data?.pages || [])
        .filter((p: any) => String(p.path || "").split("?")[0] === "/companies")
        .reduce((sum: number, p: any) => sum + (Number(p.views) || 0), 0);
      return dirViews + companyList.reduce((sum, c) => sum + (Number(c.views) || 0), 0);
    }
    const pages: any[] = data?.pages || [];
    return pages
      .filter((p) => String(p.path || "").startsWith("/companies"))
      .reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  }, [data?.pages, data?.companyPostsAnalytics]);

  return (
    <SectionAnalyticsShell
      emoji="🏢"
      title="Companies & Studios Analytics"
      subtitle="Studio directory traffic, Top Hiring Firms Leaderboard, Practice Registration & Claim Studio funnels"
      areaName="Companies"
      siteInspection={siteInspection}
      gaSectionStats={{ views: gaCompanyViews }}
      onBackToOverview={onBackToOverview}
    >
      {/* PRACTICE & CLAIM FUNNELS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase flex items-center">
              <span>✨ Register Your Practice</span>
              <HelpTip text="Studio owners opening /companies/new and completing firm profile registration after login & Silver checks." />
            </p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-semibold font-mono text-gray-900">{rp.createdCount || 0}</span>
              <span className="text-xs text-gray-600">practices created</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200">{rp.unauthBlocked || 0} unauth</span>
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200">{rp.tierBlocked || 0} Silver gate</span>
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200">{rp.duplicateMatch || 0} duplicate</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
            {rp.pageViews || 0} page views · {rp.submitAttempts || 0} submits
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase flex items-center">
              <span>🛡️ Studio Claim Funnel</span>
              <HelpTip text="Existing studio listings claimed by verified owners via email OTP verification." />
            </p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-semibold font-mono text-gray-900">{claim.submits || 0}</span>
              <span className="text-xs text-gray-600">claimed</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200">
                {claimDetails.loggedOutPrompts || 0} auth prompts
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                {claimDetails.verifiedCount || 0} OTP verified
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
            {claim.claimClicks || 0} claim button clicks · {claim.dropOffRate || 0}% drop
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase">❤️ Studio Profile Actions</p>
            <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5">
                <p className="text-gray-500">Favorites</p>
                <p className="text-lg font-semibold font-mono text-gray-900">{community.companyFavorites || 0}</p>
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5">
                <p className="text-gray-500">Website Clicks</p>
                <p className="text-lg font-semibold font-mono text-gray-900">{community.companyWebsites || 0}</p>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
            Studio profile engagement in period
          </div>
        </div>
      </div>

      {/* TOP ARCHITECTURE FIRMS LEADERBOARD */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">🏆 Top Architecture Firms Leaderboard</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {firmMode === "trending"
                ? `Ranked by candidate shares & saves in ${daysLabel}`
                : "All-time leaderboard ranked by candidate shares & saves"}
            </p>
          </div>
          <div className="flex bg-white border border-gray-300 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setFirmMode("trending")}
              className={`px-2.5 py-1 rounded cursor-pointer ${firmMode === "trending" ? "bg-gray-900 text-white" : "text-gray-600 hover:text-black"}`}
            >
              🕒 Trending
            </button>
            <button
              type="button"
              onClick={() => setFirmMode("overall")}
              className={`px-2.5 py-1 rounded cursor-pointer ${firmMode === "overall" ? "bg-gray-900 text-white" : "text-gray-600 hover:text-black"}`}
            >
              🏆 All-Time
            </button>
          </div>
        </div>

        <div className="p-4">
          {!displayedFirms || displayedFirms.length === 0 ? (
            <div className="py-6 text-center bg-gray-50 rounded-xl border border-dashed border-gray-300">
              <p className="text-xs text-gray-600">No candidate shares or saves recorded for firms in this timeframe.</p>
              {firmMode === "trending" && (
                <button
                  type="button"
                  onClick={() => setFirmMode("overall")}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs cursor-pointer"
                >
                  View All-Time Leaderboard &rarr;
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-200 max-h-[300px] overflow-y-auto pr-1">
              {displayedFirms.map((firm: any, i: number) => {
                const rankMedals = ["🥇", "🥈", "🥉"];
                const isTrending = firmMode === "trending";
                return (
                  <div key={i} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-center text-sm shrink-0">
                        {i < 3 ? rankMedals[i] : <span className="text-xs text-gray-500 font-mono">#{i + 1}</span>}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{firm.name}</p>
                        <p className="text-xs text-gray-500 truncate">
                          📍 {firm.locations} {firm.positions?.length ? `· ${firm.positions.join(", ")}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-xs">
                      <span className="font-mono font-semibold text-gray-900 bg-gray-100 border border-gray-200 px-2.5 py-1 rounded-lg">
                        {isTrending ? `${firm.periodScore} pts` : `${firm.engagementScore} pts`}
                      </span>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {isTrending
                          ? `${firm.periodShares || 0} shares · ${firm.periodSaves || 0} saves`
                          : `${firm.totalShares || 0} shares · ${firm.totalSaves || 0} saves`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <SectionPagesBreakdownCard
        rows={data?.companyPostsAnalytics || []}
        emoji="🏢"
        title="All Individual Companies & Studios — Search & View Counts"
        subtitle={`Individual firm profiles visited — total views, unique people, last visited, source & browser in ${daysLabel}`}
        entityLabel="studios"
        searchPlaceholder="Search studio/firm name, city, or URL..."
        daysLabel={daysLabel}
        emptyText="No individual company profile visits recorded in this period yet."
      />
    </SectionAnalyticsShell>
  );
}

export function InstitutionsSectionTab({
  data,
  daysLabel = "Selected Period",
  onBackToOverview,
}: {
  data: any;
  daysLabel?: string;
  onBackToOverview: () => void;
}) {
  const siteInspection = data?.siteInspection || {};
  const institutions = siteInspection.institutionsStats || {};
  const institutionPages = data?.institutionPagesAnalytics || [];
  const gaViews = useMemo(() => {
    if (institutionPages.length > 0) {
      return institutionPages.reduce((sum: number, p: any) => sum + (Number(p.views) || 0), 0);
    }
    const pages: any[] = data?.pages || [];
    return pages
      .filter((p) => String(p.path || "").includes("institution"))
      .reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  }, [data?.pages, institutionPages]);

  return (
    <SectionAnalyticsShell
      emoji="🏛️"
      title="Institutions & Compare Colleges"
      subtitle="Architecture colleges directory, NIRF & State filters, Map mode & Compare Colleges tool"
      areaName="Institutions"
      siteInspection={siteInspection}
      gaSectionStats={{ views: gaViews }}
      onBackToOverview={onBackToOverview}
    >
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">🏛️ Directory Filters, Compare &amp; Map Actions</h3>
          <span className="text-xs font-mono text-gray-600">{siteInspection.summary?.institutionsActions || 0} total actions</span>
        </div>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Directory Views</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{institutions.directoryViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">College Detail Views</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{institutions.detailViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Compare Adds</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{institutions.compareAdds || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Compare Page / Map</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                {(institutions.comparePageViews || 0) + (institutions.mapToggles || 0)}
              </p>
            </div>
          </div>

          {(institutions.topFilters || []).length > 0 && (
            <div className="pt-3 border-t border-gray-200">
              <p className="text-xs font-semibold text-gray-700 mb-2">🔍 Top State &amp; Ranking Filters Used</p>
              <div className="flex flex-wrap gap-2">
                {institutions.topFilters.map((f: any, idx: number) => (
                  <span key={idx} className="text-xs bg-gray-100 text-gray-800 border border-gray-300 px-2.5 py-1 rounded-lg font-mono">
                    {f.label}: {f.total}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <SectionPagesBreakdownCard
        rows={institutionPages}
        emoji="🏛️"
        title="Individual Institutions & Compare Pages — View Counts"
        subtitle={`College detail pages, directory & compare-institutions views in ${daysLabel}`}
        entityLabel="institution pages"
        searchPlaceholder="Search architecture college, city, or URL..."
        daysLabel={daysLabel}
        emptyText="No individual institution page visits recorded in this period yet."
      />
    </SectionAnalyticsShell>
  );
}

export function ExamResourcesSectionTab({
  data,
  daysLabel = "Selected Period",
  onBackToOverview,
}: {
  data: any;
  daysLabel?: string;
  onBackToOverview: () => void;
}) {
  const [examFilter, setExamFilter] = useState<"all" | "completed" | "abandoned">("all");
  const siteInspection = data?.siteInspection || {};
  const examPages = data?.examPagesAnalytics || [];
  const examAnalytics = siteInspection.examAnalytics || {
    totalTried: 0,
    totalCompleted: 0,
    abandoned: 0,
    registeredCount: 0,
    guestCount: 0,
    avgAccuracy: 0,
    completionRate: 0,
    uiStats: {},
    byOriginChannel: [],
    recentAttempts: [],
  };

  const filteredAttempts = useMemo(() => {
    const list: any[] = examAnalytics.recentAttempts || [];
    if (examFilter === "all") return list;
    return list.filter((a) => a.status === examFilter);
  }, [examAnalytics.recentAttempts, examFilter]);

  const gaExamViews = useMemo(() => {
    if (examPages.length > 0) {
      return examPages.reduce((sum: number, p: any) => sum + (Number(p.views) || 0), 0);
    }
    const pages: any[] = data?.pages || [];
    return pages
      .filter((p) => String(p.path || "").startsWith("/exams") || String(p.path || "").startsWith("/practice-exams"))
      .reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  }, [data?.pages, examPages]);

  return (
    <SectionAnalyticsShell
      emoji="📝"
      title="Exam Resources (NATA & Prep)"
      subtitle="NATA prep hub, Topic Practice answers, Timed Mock completions, Accuracy & Origin channels"
      areaName="Exam Resources"
      siteInspection={siteInspection}
      gaSectionStats={{ views: gaExamViews }}
      onBackToOverview={onBackToOverview}
    >
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">📐 NATA &amp; Entrance Mock Test Funnel</h3>
            <p className="text-xs text-gray-500 mt-0.5">Topic practice interactions vs timed mock completions &amp; scores</p>
          </div>
          <span className="text-xs font-mono bg-white border border-gray-300 px-2.5 py-1 rounded-lg">
            {examAnalytics.uiStats?.topicAnswers || 0} Topic Answers
          </span>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Exam Hub Views</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{examAnalytics.uiStats?.examListViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Tab Switches</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{examAnalytics.uiStats?.tabSwitches || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Mocks Started</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{examAnalytics.totalTried || 0}</p>
              <p className="text-[11px] text-gray-500">{examAnalytics.registeredCount || 0} reg · {examAnalytics.guestCount || 0} guest</p>
            </div>
            <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
              <p className="text-emerald-800">Mocks Completed</p>
              <p className="text-xl font-semibold font-mono text-emerald-950 mt-0.5">{examAnalytics.totalCompleted || 0}</p>
              <p className="text-[11px] text-emerald-700">{examAnalytics.completionRate || 0}% finished</p>
            </div>
            <div className="bg-rose-50/70 p-3 rounded-xl border border-rose-200">
              <p className="text-rose-800">Stopped Early</p>
              <p className="text-xl font-semibold font-mono text-rose-950 mt-0.5">{examAnalytics.abandoned || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Avg Mock Accuracy</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{examAnalytics.avgAccuracy || 0}%</p>
            </div>
          </div>

          {(examAnalytics.byOriginChannel || []).length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-gray-700">Mock Players Came From:</span>
              {examAnalytics.byOriginChannel.map((oc: any) => (
                <span key={oc.channel} className="bg-gray-100 border border-gray-300 px-2.5 py-0.5 rounded-lg font-mono">
                  {oc.channel}: {oc.tried} ({oc.completed} done)
                </span>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h4 className="text-xs font-semibold uppercase text-gray-700">
                Recent Mock Test Attempts ({filteredAttempts.length})
              </h4>
              <div className="flex bg-gray-100 border border-gray-300 p-0.5 rounded-lg text-xs">
                {(["all", "completed", "abandoned"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setExamFilter(f)}
                    className={`px-2.5 py-1 rounded capitalize cursor-pointer ${
                      examFilter === f ? "bg-gray-900 text-white" : "text-gray-600 hover:text-black"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredAttempts.length === 0 ? (
              <p className="text-xs text-gray-500 py-5 text-center bg-gray-50 rounded-xl border border-dashed border-gray-300">
                No timed exam mock attempts recorded in this period yet — ready for NATA &amp; upcoming exams.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
                    <tr>
                      <th className="py-2 px-3">Candidate</th>
                      <th className="py-2 px-3">Exam</th>
                      <th className="py-2 px-3">From Where · Device</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Score</th>
                      <th className="py-2 px-3 text-right">Accuracy</th>
                      <th className="py-2 px-3 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredAttempts.map((a: any) => (
                      <tr key={a.id} className="hover:bg-gray-50">
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-gray-900 block">{a.displayName}</span>
                          <span className="text-[11px] text-gray-500">{a.playerType}</span>
                        </td>
                        <td className="py-2.5 px-3 text-gray-800">{a.examTitle}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-gray-900 block">{a.originChannel || "Direct"}</span>
                          <span className="text-[11px] text-gray-500">{a.deviceType || "Unknown"}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] ${
                              a.status === "completed" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {a.status === "completed" ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                            {a.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{a.correctCount}/{a.totalQuestions || a.questionsAnswered}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{a.accuracy}%</td>
                        <td className="py-2.5 px-3 text-right font-mono text-gray-500">{formatTimeSec(a.timeTakenSeconds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <SectionPagesBreakdownCard
        rows={examPages}
        emoji="📝"
        title="Individual Exam Prep & Practice Pages — View Counts"
        subtitle={`All /exams and /practice-exams sub-pages visited in ${daysLabel}`}
        entityLabel="exam pages"
        searchPlaceholder="Search NATA, mock test, or exam page URL..."
        daysLabel={daysLabel}
        emptyText="No individual exam page visits recorded in this period yet."
      />
    </SectionAnalyticsShell>
  );
}

export function ResourcesCommunitySectionTab({
  data,
  daysLabel = "Selected Period",
  onBackToOverview,
}: {
  data: any;
  daysLabel?: string;
  onBackToOverview: () => void;
}) {
  const siteInspection = data?.siteInspection || {};
  const landmarks = siteInspection.landmarksStats || {};
  const community = siteInspection.chatAndCommunity || {};
  const summary = siteInspection.summary || {};
  const resourcesPages = data?.resourcesPagesAnalytics || [];

  const gaViews = useMemo(() => {
    if (resourcesPages.length > 0) {
      return resourcesPages.reduce((sum: number, p: any) => sum + (Number(p.views) || 0), 0);
    }
    const pages: any[] = data?.pages || [];
    return pages
      .filter((p) => {
        const path = String(p.path || "");
        return (
          path.startsWith("/resources") ||
          path.startsWith("/landmarks") ||
          path.startsWith("/news-feed") ||
          path.startsWith("/leaderboard") ||
          path.startsWith("/badges-and-perks") ||
          path.startsWith("/career-advice") ||
          path.startsWith("/resume-tips") ||
          path.startsWith("/about") ||
          path.startsWith("/individuals")
        );
      })
      .reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  }, [data?.pages, resourcesPages]);

  return (
    <SectionAnalyticsShell
      emoji="📚"
      title="Resources, Guides & Community"
      subtitle="Landmarks Directory, Career Advice, Resume Tips, News Feed, Leaderboard, Badges & Public Profiles"
      areaName="Resources & Community"
      siteInspection={siteInspection}
      gaSectionStats={{ views: gaViews }}
      onBackToOverview={onBackToOverview}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex justify-between items-center">
            <h3 className="text-sm font-semibold text-gray-900">🗺️ Landmarks &amp; Evergreen Content</h3>
            <span className="text-xs font-mono text-gray-600">{summary.landmarksActions || 0} actions</span>
          </div>
          <div className="p-4 grid grid-cols-2 gap-3 text-xs">
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Landmarks Directory</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{landmarks.catalogViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Landmark Detail Views</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{landmarks.detailViews || 0}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300">
            <h3 className="text-sm font-semibold text-gray-900">📰 News Feed, Leaderboard &amp; Perks</h3>
          </div>
          <div className="p-4 grid grid-cols-3 gap-2.5 text-xs">
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">News Feed</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{community.newsFeedViews || 0}</p>
              <p className="text-[11px] text-gray-500">{community.newsFeedClicks || 0} clicks</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Leaderboard</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{community.leaderboardViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p className="text-gray-500">Badges &amp; Perks</p>
              <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{community.badgesViews || 0}</p>
            </div>
          </div>
        </div>
      </div>

      <SectionPagesBreakdownCard
        rows={resourcesPages}
        emoji="📚"
        title="Individual Guides, Landmarks, News & Profile Pages — View Counts"
        subtitle={`Individual sub-pages across /resources, /landmarks, /news-feed, /career-advice, /resume-tips, /leaderboard & /profile in ${daysLabel}`}
        entityLabel="resource pages"
        searchPlaceholder="Search landmark, guide, profile, or URL..."
        daysLabel={daysLabel}
        emptyText="No individual resources or community sub-page visits recorded in this period yet."
      />
    </SectionAnalyticsShell>
  );
}

export function CollegesExamsCommunityTab({
  data,
  daysLabel = "Selected Period",
  onBackToOverview,
}: {
  data: any;
  daysLabel?: string;
  onBackToOverview: () => void;
}) {
  const [subTab, setSubTab] = useState<"institutions" | "exams" | "community">("institutions");
  const [examFilter, setExamFilter] = useState<"all" | "completed" | "abandoned">("all");

  const siteInspection = data?.siteInspection || {};
  const institutions = siteInspection.institutionsStats || {};
  const institutionPages = data?.institutionPagesAnalytics || [];
  const examPages = data?.examPagesAnalytics || [];
  const resourcesPages = data?.resourcesPagesAnalytics || [];
  const landmarks = siteInspection.landmarksStats || {};
  const community = siteInspection.chatAndCommunity || {};
  const examAnalytics = siteInspection.examAnalytics || {
    totalTried: 0,
    totalCompleted: 0,
    abandoned: 0,
    registeredCount: 0,
    guestCount: 0,
    avgAccuracy: 0,
    completionRate: 0,
    uiStats: {},
    byOriginChannel: [],
    recentAttempts: [],
  };

  const instViews = useMemo(
    () => institutionPages.reduce((s: number, p: any) => s + (Number(p.views) || 0), 0),
    [institutionPages]
  );
  const examViews = useMemo(
    () => examPages.reduce((s: number, p: any) => s + (Number(p.views) || 0), 0),
    [examPages]
  );
  const commViews = useMemo(
    () => resourcesPages.reduce((s: number, p: any) => s + (Number(p.views) || 0), 0),
    [resourcesPages]
  );

  const areaForSub =
    subTab === "institutions"
      ? "Institutions"
      : subTab === "exams"
      ? "Exam Resources"
      : "Resources & Community";

  const gaViewsForSub =
    subTab === "institutions" ? instViews : subTab === "exams" ? examViews : commViews;

  const filteredAttempts = useMemo(() => {
    const list: any[] = examAnalytics.recentAttempts || [];
    if (examFilter === "all") return list;
    return list.filter((a) => a.status === examFilter);
  }, [examAnalytics.recentAttempts, examFilter]);

  const comingSoonDemand = useMemo(() => {
    const wantPaths = [
      { path: "/individuals", label: "Professionals Directory" },
      { path: "/career-advice", label: "Career Advice" },
      { path: "/resume-tips", label: "Resume & Portfolio Tips" },
    ];
    return wantPaths.map((w) => {
      const matched = resourcesPages.find((r: any) => r.path === w.path);
      return {
        ...w,
        views: Number(matched?.views || 0),
        people: Number(matched?.uniqueViewers || 0),
      };
    });
  }, [resourcesPages]);

  return (
    <SectionAnalyticsShell
      emoji="🧭"
      title="Colleges, Exams (NATA) & Community"
      subtitle="Focused sub-views for Institutions Directory, NATA / Exam Prep, and Feed · Landmarks · Public Profiles"
      areaName={areaForSub}
      siteInspection={siteInspection}
      gaSectionStats={{ views: gaViewsForSub }}
      onBackToOverview={onBackToOverview}
    >
      {/* 3 CLEAN SUB-TAB SWITCHERS */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-xs p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: "institutions" as const, label: "🏛️ Institutions", count: instViews },
            { id: "exams" as const, label: "📝 Exams (NATA & Prep)", count: examViews },
            { id: "community" as const, label: "📰 Feed, Landmarks & Profiles", count: commViews },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 ${
                subTab === t.id
                  ? "bg-gray-900 text-white shadow-2xs"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  subTab === t.id ? "bg-white/20 text-white" : "bg-white text-gray-700 border border-gray-200"
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
        <span className="text-[11px] text-gray-500 px-2">Showing {daysLabel}</span>
      </div>

      {subTab === "institutions" && (
        <>
          <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
            <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                <span>🏛️ Directory Filters, Compare &amp; Map Actions</span>
                <HelpTip text="Clicks inside the 583+ architecture colleges catalog, side-by-side Compare tool, and Map mode." />
              </h3>
              <span className="text-xs font-mono text-gray-600">
                {siteInspection.summary?.institutionsActions || 0} total actions
              </span>
            </div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Directory Views</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {institutions.directoryViews || 0}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">College Detail Views</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {institutions.detailViews || 0}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Compare Adds</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {institutions.compareAdds || 0}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Compare Page / Map</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {(institutions.comparePageViews || 0) + (institutions.mapToggles || 0)}
                  </p>
                </div>
              </div>

              {(institutions.topFilters || []).length > 0 && (
                <div className="pt-3 border-t border-gray-200">
                  <p className="text-xs font-semibold text-gray-700 mb-2">🔍 Top State &amp; Ranking Filters Used</p>
                  <div className="flex flex-wrap gap-2">
                    {institutions.topFilters.map((f: any, idx: number) => (
                      <span
                        key={idx}
                        className="text-xs bg-gray-100 text-gray-800 border border-gray-300 px-2.5 py-1 rounded-lg font-mono"
                      >
                        {f.label}: {f.total}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <SectionPagesBreakdownCard
            rows={institutionPages}
            emoji="🏛️"
            title="Individual Institutions & Compare Pages — View Counts"
            subtitle={`College profiles & compare-institutions views in ${daysLabel}`}
            entityLabel="institution pages"
            searchPlaceholder="Search architecture college, city, or URL..."
            daysLabel={daysLabel}
            emptyText="No individual institution page visits recorded in this period yet."
          />
        </>
      )}

      {subTab === "exams" && (
        <>
          <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
            <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                  <span>📐 NATA, JEE Paper 2, GATE AR &amp; IGBC Mock Funnel</span>
                  <HelpTip text="Topic practice answers and 90-minute timed mock test starts, completions, and scores." />
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">Exam prep hub activity &amp; timed mock completions</p>
              </div>
              <span className="text-xs font-mono bg-white border border-gray-300 px-2.5 py-1 rounded-lg">
                {examAnalytics.uiStats?.topicAnswers || 0} Topic Answers
              </span>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Exam Hub Views</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {examAnalytics.uiStats?.examListViews || 0}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Tab Switches</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {examAnalytics.uiStats?.tabSwitches || 0}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Mocks Started</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{examAnalytics.totalTried || 0}</p>
                  <p className="text-[11px] text-gray-500">
                    {examAnalytics.registeredCount || 0} reg · {examAnalytics.guestCount || 0} guest
                  </p>
                </div>
                <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
                  <p className="text-emerald-800">Mocks Completed</p>
                  <p className="text-xl font-semibold font-mono text-emerald-950 mt-0.5">
                    {examAnalytics.totalCompleted || 0}
                  </p>
                  <p className="text-[11px] text-emerald-700">{examAnalytics.completionRate || 0}% finished</p>
                </div>
                <div className="bg-rose-50/70 p-3 rounded-xl border border-rose-200">
                  <p className="text-rose-800">Stopped Early</p>
                  <p className="text-xl font-semibold font-mono text-rose-950 mt-0.5">
                    {examAnalytics.abandoned || 0}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Avg Mock Accuracy</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {examAnalytics.avgAccuracy || 0}%
                  </p>
                </div>
              </div>

              {filteredAttempts.length > 0 && (
                <div className="pt-3 border-t border-gray-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h4 className="text-xs font-semibold uppercase text-gray-700">
                      Recent Mock Test Attempts ({filteredAttempts.length})
                    </h4>
                    <div className="flex bg-gray-100 border border-gray-300 p-0.5 rounded-lg text-xs">
                      {(["all", "completed", "abandoned"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setExamFilter(f)}
                          className={`px-2.5 py-1 rounded capitalize cursor-pointer ${
                            examFilter === f ? "bg-gray-900 text-white" : "text-gray-600 hover:text-black"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="overflow-x-auto max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
                        <tr>
                          <th className="py-2 px-3">Candidate</th>
                          <th className="py-2 px-3">Exam</th>
                          <th className="py-2 px-3">From Where</th>
                          <th className="py-2 px-3">Status</th>
                          <th className="py-2 px-3 text-right">Score</th>
                          <th className="py-2 px-3 text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {filteredAttempts.map((a: any) => (
                          <tr key={a.id} className="hover:bg-gray-50">
                            <td className="py-2 px-3">
                              <span className="font-medium text-gray-900 block">{a.displayName}</span>
                              <span className="text-[11px] text-gray-500">{a.playerType}</span>
                            </td>
                            <td className="py-2 px-3 text-gray-800">{a.examTitle}</td>
                            <td className="py-2 px-3 text-gray-700">{a.originChannel || "Direct"}</td>
                            <td className="py-2 px-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] ${
                                  a.status === "completed" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {a.status === "completed" ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                                {a.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-mono">
                              {a.correctCount}/{a.totalQuestions || a.questionsAnswered} ({a.accuracy}%)
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-gray-500">
                              {formatTimeSec(a.timeTakenSeconds)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>

          <SectionPagesBreakdownCard
            rows={examPages}
            emoji="📝"
            title="Individual Exam Prep & Practice Pages — View Counts"
            subtitle={`All /exams and /practice-exams sub-pages visited in ${daysLabel}`}
            entityLabel="exam pages"
            searchPlaceholder="Search NATA, JEE, GATE, or exam page URL..."
            daysLabel={daysLabel}
            emptyText="No individual exam page visits recorded in this period yet."
          />
        </>
      )}

      {subTab === "community" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
              <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex justify-between items-center">
                <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                  <span>🗺️ Feed, Landmarks &amp; Profiles</span>
                  <HelpTip text="Clicks on Architecture Feed (/news-feed), 60+ Landmark Study Guides, Public Profiles Leaderboard & Badges." />
                </h3>
              </div>
              <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Feed Views</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{community.newsFeedViews || 0}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Landmarks</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">
                    {(landmarks.catalogViews || 0) + (landmarks.detailViews || 0)}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Profile Rank</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{community.leaderboardViews || 0}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-gray-500">Badges</p>
                  <p className="text-xl font-semibold font-mono text-gray-900 mt-0.5">{community.badgesViews || 0}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
              <div className="bg-amber-50/80 px-4 py-3 border-b border-amber-200 flex justify-between items-center">
                <h3 className="text-sm font-semibold text-amber-950 flex items-center">
                  <span>⏳ Coming Soon Pages — Visitor Demand</span>
                  <HelpTip text="Measures how many people tried opening unbuilt features so you know what to build next." />
                </h3>
              </div>
              <div className="p-4 grid grid-cols-3 gap-2.5 text-xs">
                {comingSoonDemand.map((cs) => (
                  <div key={cs.path} className="bg-amber-50/40 p-3 rounded-xl border border-amber-200/80">
                    <p className="font-semibold text-gray-900 truncate" title={cs.label}>
                      {cs.label}
                    </p>
                    <p className="text-xl font-semibold font-mono text-gray-900 mt-1">{cs.views}</p>
                    <p className="text-[11px] text-gray-500">{cs.people} people wanted this</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SectionPagesBreakdownCard
            rows={resourcesPages}
            emoji="📰"
            title="Feed, Landmarks, Profiles & Coming-Soon Pages — View Counts"
            subtitle={`Individual views across /news-feed, /resources/landmarks, /profile/[username], /leaderboard/profiles, /career-advice, /resume-tips & /individuals in ${daysLabel}`}
            entityLabel="pages"
            searchPlaceholder="Search landmark, profile, feed, or upcoming feature..."
            daysLabel={daysLabel}
            emptyText="No Feed, Landmark, Profile, or Guide page visits recorded in this period yet."
          />
        </>
      )}
    </SectionAnalyticsShell>
  );
}
