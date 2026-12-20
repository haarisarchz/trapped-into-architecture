"use client";

import React, { useState } from "react";
import { Users, MapPin, ShieldCheck, Globe, Search } from "lucide-react";
import { HelpTip, StatBarList } from "./SectionAnalyticsShell";

export default function SeoAndAudienceTab({
  data,
  gscData,
  gscLoading,
  days,
  onRetryGsc,
}: {
  data: any;
  gscData: any;
  gscLoading: boolean;
  days: string;
  onRetryGsc: () => void;
}) {
  const [gscTab, setGscTab] = useState<"keywords" | "pages">("keywords");
  const [visibleGscKeywordsCount, setVisibleGscKeywordsCount] = useState(10);
  const [visibleGscPagesCount, setVisibleGscPagesCount] = useState(10);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const audience = data?.audienceDemographics || {
    totalRegistered: 0,
    periodSignups: 0,
    coaVerifiedCount: 0,
    byProfession: [],
    byBadgeTier: [],
    topCities: [],
    topJobSearchCities: [],
    countries: [],
  };

  const overview = data?.overview || {};

  return (
    <div className="space-y-4">
      {/* 1. ADVERTISER & AUDIENCE DEMOGRAPHICS SNAPSHOT (PII-FREE) */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-[#14171d] px-4 sm:px-5 py-3.5 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-100 flex items-center gap-2">
              <span>📣 Audience Profile &amp; Advertiser Media Snapshot</span>
            </h2>
            <p className="text-xs text-gray-300 mt-0.5">
              PII-free summary of who visits &amp; registers (Architects vs Students, Verification Badges &amp; City Reach) — safe to share with sponsors
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-emerald-300">
            🔒 PII-Free Sponsor Ready
          </span>
        </div>

        <div className="p-4 space-y-4">
          {/* Top 4 Advertiser KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              <p className="text-xs text-gray-600 font-medium flex items-center">
                <Users className="w-3.5 h-3.5 text-gray-500 mr-1" />
                <span>Registered Community Base</span>
                <HelpTip text="Total signed-up members on the platform (Students, Architects, Studio Owners)." />
              </p>
              <p className="text-2xl font-semibold font-mono text-gray-900 mt-1">
                {(audience.totalRegistered || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                +{audience.periodSignups || 0} new in selected period
              </p>
            </div>

            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              <p className="text-xs text-gray-600 font-medium flex items-center">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 mr-1" />
                <span>COA Verified Architects</span>
                <HelpTip text="Registered members with active Council of Architecture (COA) verification." />
              </p>
              <p className="text-2xl font-semibold font-mono text-gray-900 mt-1">
                {(audience.coaVerifiedCount || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">Verified professionals</p>
            </div>

            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              <p className="text-xs text-gray-600 font-medium flex items-center">
                <Globe className="w-3.5 h-3.5 text-gray-500 mr-1" />
                <span>Reach in Selected Period</span>
                <HelpTip text="Active visitors and page views recorded in GA4 for the chosen timeline." />
              </p>
              <p className="text-2xl font-semibold font-mono text-gray-900 mt-1">
                {Number(overview.pageViews || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {Number(overview.activeUsers || 0).toLocaleString()} active users · {overview.conversionRate || "0%"} apply rate
              </p>
            </div>

            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              <p className="text-xs text-gray-600 font-medium flex items-center">
                <MapPin className="w-3.5 h-3.5 text-gray-500 mr-1" />
                <span>Top Visitor Country</span>
                <HelpTip text="Primary geography generating site sessions in this period." />
              </p>
              <p className="text-xl font-semibold text-gray-900 mt-1 truncate">
                {audience.countries?.[0]?.country || "India"}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {audience.topCities?.[0]?.city ? `Top city: ${audience.topCities[0].city}` : "Multi-city reach"}
              </p>
            </div>
          </div>

          {/* 3-Column Audience Mix: Profession Role + Profile Tiers + City Hubs */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-xs font-semibold uppercase text-gray-700 mb-3 flex items-center">
                <span>🎓 Audience Role Breakdown</span>
                <HelpTip text="Who makes up your registered user base — essential for tailoring job ads or student campaigns." />
              </h3>
              <StatBarList
                items={audience.byProfession || []}
                labelKey="label"
                countKey="count"
                emptyText="Role breakdown populates as profiles specify professions."
                barColor="bg-gray-900"
                renderSub={(item) => (
                  <span className="text-[11px] text-gray-500">{item.pct}% of registered users</span>
                )}
              />
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-xs font-semibold uppercase text-gray-700 mb-3 flex items-center">
                <span>🏅 Profile Completion Tiers</span>
                <HelpTip text="Silver, Gold & Platinum members have higher profile completeness for studio hiring." />
              </h3>
              <StatBarList
                items={audience.byBadgeTier || []}
                labelKey="label"
                countKey="count"
                emptyText="No profile tier data available."
                barColor="bg-indigo-600"
              />
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-xs font-semibold uppercase text-gray-700 mb-3 flex items-center">
                <span>🏙️ Top Active Visitor Cities</span>
                <HelpTip text="Cities with the most active visitors in the selected timeline (GA4)." />
              </h3>
              <StatBarList
                items={(audience.topCities || []).filter((c: any) => c.city && c.city !== "(not set)")}
                labelKey="city"
                countKey="users"
                emptyText="City data populates once GA4 records regional traffic."
                barColor="bg-emerald-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. GOOGLE SEARCH CONSOLE (SEO KEYWORDS & RANKINGS) */}
      {gscData && gscData.connected ? (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-300 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 flex flex-wrap items-center gap-2">
                <Search className="w-4 h-4 text-gray-700" />
                <span>Google Search Console (SEO Keywords &amp; Rankings)</span>
                <HelpTip text="Direct performance on Google Search: how many times pages appeared (Impressions), were clicked (Clicks), CTR, and average ranking position." />
                <span className="text-[10px] bg-green-100 text-green-800 font-bold px-2 py-0.5 rounded-full">
                  Connected
                </span>
                {gscData.windowLabel && (
                  <span className="text-[10px] bg-gray-100 text-gray-700 font-semibold px-2 py-0.5 rounded-full">
                    {gscData.windowLabel}
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Exact search queries bringing organic traffic from Google Search
              </p>
              {gscData.hourlyNote && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1 mt-1.5 w-fit">
                  {gscData.hourlyNote}
                </p>
              )}
            </div>
            <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0">
              <button
                type="button"
                onClick={() => setGscTab("keywords")}
                className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 cursor-pointer ${
                  gscTab === "keywords" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"
                }`}
              >
                <span>🔑 Top Queries ({gscData.keywords?.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setGscTab("pages")}
                className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 cursor-pointer ${
                  gscTab === "pages" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"
                }`}
              >
                <span>📄 Ranking Pages ({gscData.pages?.length || 0})</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-4">
            <div className="bg-blue-50/60 border border-blue-100 p-3 sm:p-3.5 rounded-xl">
              <p className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">Google Clicks</p>
              <p className="text-xl sm:text-2xl font-black text-blue-900 mt-0.5">
                {gscData.totals?.clicks?.toLocaleString() || 0}
              </p>
              <p className="text-[10px] text-blue-600 mt-0.5">Organic Google visitors</p>
            </div>
            <div className="bg-purple-50/60 border border-purple-100 p-3 sm:p-3.5 rounded-xl">
              <p className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Google Impressions</p>
              <p className="text-xl sm:text-2xl font-black text-purple-900 mt-0.5">
                {gscData.totals?.impressions?.toLocaleString() || 0}
              </p>
              <p className="text-[10px] text-purple-600 mt-0.5">Times shown in Search</p>
            </div>
            <div className="bg-emerald-50/60 border border-emerald-100 p-3 sm:p-3.5 rounded-xl">
              <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Average CTR</p>
              <p className="text-xl sm:text-2xl font-black text-emerald-900 mt-0.5">{gscData.totals?.ctr || "0%"}</p>
              <p className="text-[10px] text-emerald-600 mt-0.5">Click-through percentage</p>
            </div>
            <div className="bg-amber-50/60 border border-amber-100 p-3 sm:p-3.5 rounded-xl">
              <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Average Rank</p>
              <p className="text-xl sm:text-2xl font-black text-amber-900 mt-0.5">#{gscData.totals?.position || 0}</p>
              <p className="text-[10px] text-amber-600 mt-0.5">Avg search result position</p>
            </div>
          </div>

          {gscTab === "keywords" ? (
            <div className="overflow-x-auto max-h-72 overflow-y-auto pr-1">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 font-semibold text-gray-600 uppercase">
                    <th className="pb-2.5 pl-1">Search Query / Keyword</th>
                    <th className="pb-2.5 text-right">Clicks</th>
                    <th className="pb-2.5 text-right">Impressions</th>
                    <th className="pb-2.5 text-right">CTR</th>
                    <th className="pb-2.5 text-right pr-1">Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!gscData.keywords || gscData.keywords.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-400 italic">
                        No Google search query data recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    gscData.keywords.slice(0, visibleGscKeywordsCount).map((k: any, i: number) => {
                      const rank = k.position;
                      const rankBadgeColor =
                        rank <= 3
                          ? "bg-green-100 text-green-800 border-green-200"
                          : rank <= 10
                          ? "bg-blue-100 text-blue-800 border-blue-200"
                          : "bg-gray-100 text-gray-700 border-gray-200";

                      return (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="py-2.5 pl-1 font-medium text-gray-900 capitalize">{k.query}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-gray-800">{k.clicks}</td>
                          <td className="py-2.5 text-right font-mono text-gray-500">{k.impressions}</td>
                          <td className="py-2.5 text-right font-mono text-gray-600">{k.ctr}%</td>
                          <td className="py-2.5 text-right pr-1">
                            <span className={`inline-block px-2 py-0.5 rounded font-mono font-bold border ${rankBadgeColor}`}>
                              #{rank}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              {gscData.keywords && visibleGscKeywordsCount < gscData.keywords.length && (
                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    Showing 1 to {Math.min(visibleGscKeywordsCount, gscData.keywords.length)} of {gscData.keywords.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVisibleGscKeywordsCount((prev) => prev + 10)}
                    className="px-3.5 py-1.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl text-xs cursor-pointer"
                  >
                    Show 10 More
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto pr-1">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 font-semibold text-gray-600 uppercase">
                    <th className="pb-2.5 pl-1">Ranking Page</th>
                    <th className="pb-2.5 text-right">Clicks</th>
                    <th className="pb-2.5 text-right">Impressions</th>
                    <th className="pb-2.5 text-right">CTR</th>
                    <th className="pb-2.5 text-right pr-1">Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!gscData.pages || gscData.pages.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-400 italic">
                        No ranking pages recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    gscData.pages.slice(0, visibleGscPagesCount).map((p: any, i: number) => {
                      let path = p.path || p.page;
                      try {
                        path = new URL(p.page).pathname;
                      } catch {}

                      return (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="py-2.5 pl-1 max-w-[360px]">
                            <a
                              href={p.page}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-gray-900 hover:text-blue-600 truncate block"
                              title={p.title || path || p.page}
                            >
                              {p.title || path || p.page}
                            </a>
                            <span className="text-[11px] text-gray-400 font-mono truncate block">
                              {path || p.page}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-gray-800">{p.clicks}</td>
                          <td className="py-2.5 text-right font-mono text-gray-500">{p.impressions}</td>
                          <td className="py-2.5 text-right font-mono text-gray-600">{p.ctr}%</td>
                          <td className="py-2.5 text-right pr-1 font-mono text-gray-700">#{p.position}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              {gscData.pages && visibleGscPagesCount < gscData.pages.length && (
                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    Showing 1 to {Math.min(visibleGscPagesCount, gscData.pages.length)} of {gscData.pages.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVisibleGscPagesCount((prev) => prev + 10)}
                    className="px-3.5 py-1.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl text-xs cursor-pointer"
                  >
                    Show 10 More
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : gscData && !gscData.connected ? (
        <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="text-base font-bold text-gray-900">🔎 Google Search Console (Setup Required)</h3>
            <p className="text-xs text-gray-600 mt-1">
              {gscData.error || `Connect Search Console API for ${days} window.`}
            </p>
            {gscData.clientEmail && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                <code className="bg-white border border-gray-200 px-2 py-1 rounded font-mono">{gscData.clientEmail}</code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(gscData.clientEmail);
                    setCopiedEmail(true);
                    setTimeout(() => setCopiedEmail(false), 2000);
                  }}
                  className="text-blue-700 font-semibold cursor-pointer"
                >
                  {copiedEmail ? "✓ Copied" : "Copy Email"}
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onRetryGsc}
            className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-semibold cursor-pointer shrink-0"
          >
            {gscLoading ? "Checking..." : "🔄 Retry GSC"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
