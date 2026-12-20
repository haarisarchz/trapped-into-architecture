"use client";

import React, { useMemo, useState } from "react";
import { Search, ArrowUpDown, ExternalLink, Eye } from "lucide-react";
import { HelpTip } from "./SectionAnalyticsShell";

const formatPostedDate = (iso: string | null) => {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
};

export default function JobsPostsPerformanceCard({
  jobPostsAnalytics,
  daysLabel,
  emoji = "💼",
  title = "All Individual Job Posts — Search & View Counts",
  subtitle,
  itemLabel = "jobs",
  searchPlaceholder = "Search job title, studio/firm, city, or ID...",
}: {
  jobPostsAnalytics: any[];
  daysLabel: string;
  emoji?: string;
  title?: string;
  subtitle?: string;
  itemLabel?: string;
  searchPlaceholder?: string;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "viewed" | "published" | "archived">("viewed");
  const [sortBy, setSortBy] = useState<"views" | "shares" | "saves" | "newest">("views");
  const [visibleLimit, setVisibleLimit] = useState(25);

  const list = Array.isArray(jobPostsAnalytics) ? jobPostsAnalytics : [];

  const summary = useMemo(() => {
    const viewedCount = list.filter((j) => Number(j.views || 0) > 0).length;
    const totalViews = list.reduce((sum, j) => sum + Number(j.views || 0), 0);
    return { totalJobs: list.length, viewedCount, totalViews };
  }, [list]);

  const effectiveFilterMode =
    filterMode === "viewed" && (summary.viewedCount === 0 || Boolean(searchQuery.trim()))
      ? "all"
      : filterMode;

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = list.filter((j) => {
      if (effectiveFilterMode === "viewed" && Number(j.views || 0) <= 0) return false;
      if (effectiveFilterMode === "published" && j.status !== "published") return false;
      if (effectiveFilterMode === "archived" && j.status === "published") return false;
      if (q) {
        const hay = `${j.position} ${j.firm_name} ${j.city} ${j.state} ${j.id} ${j.employment_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "views") {
        return Number(b.views || 0) - Number(a.views || 0) || Number(b.totalShares || 0) - Number(a.totalShares || 0);
      }
      if (sortBy === "shares") {
        return Number(b.periodShares || 0) - Number(a.periodShares || 0) || Number(b.totalShares || 0) - Number(a.totalShares || 0);
      }
      if (sortBy === "saves") {
        return Number(b.periodSaves || 0) - Number(a.periodSaves || 0) || Number(b.totalSaves || 0) - Number(a.totalSaves || 0);
      }
      const da = a.posted_date ? new Date(a.posted_date).getTime() : 0;
      const db = b.posted_date ? new Date(b.posted_date).getTime() : 0;
      return db - da;
    });
  }, [list, searchQuery, effectiveFilterMode, sortBy]);

  const visibleRows = filteredAndSorted.slice(0, visibleLimit);
  const showLocationCol = visibleRows.some(
    (r: any) =>
      (r.location && r.location !== "—") ||
      (r.employment_type && r.employment_type !== "—")
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-[#14171d] px-4 sm:px-5 py-3.5 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-100 flex items-center gap-2">
            <span>{emoji} {title}</span>
          </h3>
          <p className="text-xs text-gray-300 mt-0.5">
            {subtitle ||
              `Search any ${itemLabel === "jobs" ? "job post" : "internship"} to see total views, unique people who opened it, shares & saves in ${daysLabel}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-100">
            {emoji} {summary.totalJobs} total {itemLabel}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-100">
            👁️ {summary.viewedCount} opened in {daysLabel} ({summary.totalViews.toLocaleString()} views)
          </span>
        </div>
      </div>

      {/* Search + Filters + Sort Bar */}
      <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(25);
            }}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-300 rounded-xl text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex bg-white border border-gray-300 p-0.5 rounded-xl">
            {[
              { id: "all", label: `All ${itemLabel === "jobs" ? "Jobs" : "Internships"}` },
              { id: "viewed", label: "Opened (>0)" },
              { id: "published", label: "Published" },
              { id: "archived", label: "Closed / Archived" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setFilterMode(f.id as any);
                  setVisibleLimit(25);
                }}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  effectiveFilterMode === f.id
                    ? "bg-gray-900 text-white font-medium"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 bg-white border border-gray-300 rounded-xl px-2.5 py-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-xs font-medium text-gray-800 focus:outline-none cursor-pointer"
              aria-label={`Sort ${itemLabel} by`}
            >
              <option value="views">Most Viewed</option>
              <option value="shares">Most Shared</option>
              <option value="saves">Most Saved</option>
              <option value="newest">Newest Posted</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
            <tr>
              <th className="py-2.5 px-3 w-10">#</th>
              <th className="py-2.5 px-3">Title &amp; Studio / Firm</th>
              {showLocationCol && <th className="py-2.5 px-3">City / Type</th>}
              <th className="py-2.5 px-3 text-right">
                Total Views
                <HelpTip text="Total page opens for this listing in the selected timeframe." />
              </th>
              <th className="py-2.5 px-3 text-right">
                Unique People
                <HelpTip text="Distinct individuals who opened this post." />
              </th>
              <th className="py-2.5 px-3 text-right">
                Shares · Saves
                <HelpTip text="Links shared and candidate bookmarks saved during the selected period." />
              </th>
              <th className="py-2.5 px-3">Top Source · Browser</th>
              <th className="py-2.5 px-3 text-right">Posted Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={showLocationCol ? 8 : 7} className="py-10 text-center text-gray-500">
                  No {itemLabel} match &ldquo;{searchQuery || filterMode}&rdquo; in {daysLabel}.
                </td>
              </tr>
            ) : (
              visibleRows.map((job: any, idx: number) => {
                const isPublished = job.status === "published";
                const loc = job.location && job.location !== "—" ? job.location : "";
                const empType = job.employment_type && job.employment_type !== "—" ? job.employment_type : "";
                const postedStr = formatPostedDate(job.posted_date);
                return (
                  <tr key={job.id} className="hover:bg-gray-50">
                    <td className="py-2.5 px-3 font-mono text-gray-400">{idx + 1}</td>
                    <td className="py-2.5 px-3 max-w-[290px]">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`/jobs/${job.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-gray-900 hover:underline truncate flex items-center gap-1"
                          title={job.position}
                        >
                          <span className="truncate">{job.position}</span>
                          <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-500">
                        <span className="truncate">{job.firm_name}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] border shrink-0 ${
                            isPublished
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-gray-100 text-gray-600 border-gray-200"
                          }`}
                        >
                          {job.status}
                        </span>
                      </div>
                    </td>
                    {showLocationCol && (
                      <td className="py-2.5 px-3 text-gray-700">
                        {loc ? (
                          <span className="block truncate max-w-[160px]" title={loc}>
                            📍 {loc}
                          </span>
                        ) : null}
                        {empType ? <span className="text-[11px] text-gray-500">{empType}</span> : null}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold ${
                          Number(job.views || 0) > 0
                            ? "bg-gray-900 text-white"
                            : "bg-gray-100 text-gray-500 border border-gray-200"
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        {Number(job.views || 0).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-700">
                      {Number(job.uniqueViewers || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-700 whitespace-nowrap">
                      <span className="block">
                        🔗 {job.periodShares || 0} · 🔖 {job.periodSaves || 0}
                      </span>
                      {(Number(job.totalShares || 0) > 0 || Number(job.totalSaves || 0) > 0) && (
                        <span className="text-[10px] text-gray-400">
                          All-time: {job.totalShares || 0} / {job.totalSaves || 0}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-gray-600">
                      {job.trackedVisits > 0 ? (
                        <>
                          <span className="font-medium text-gray-900 block">{job.topSource}</span>
                          <span className="text-gray-500">{job.topBrowser}</span>
                        </>
                      ) : Number(job.views || 0) > 0 ? (
                        <span className="text-gray-500">GA4</span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-500 whitespace-nowrap">
                      {postedStr || <span className="text-gray-400">Removed</span>}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {filteredAndSorted.length > 0 && (
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <span>
            Showing <strong>{visibleRows.length}</strong> of <strong>{filteredAndSorted.length}</strong> matching {itemLabel}
          </span>
          <div className="flex items-center gap-2">
            {visibleLimit < filteredAndSorted.length && (
              <>
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 25)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 hover:border-gray-900 font-medium text-gray-900 cursor-pointer"
                >
                  Show 25 More
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredAndSorted.length)}
                  className="px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-black font-medium cursor-pointer"
                >
                  Show All ({filteredAndSorted.length})
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
