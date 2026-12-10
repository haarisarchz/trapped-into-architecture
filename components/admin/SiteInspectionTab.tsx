"use client";

import React, { useState } from "react";
import {
  MousePointerClick,
  Compass,
  ExternalLink,
  GraduationCap,
  Building2,
  BookOpen,
  Landmark,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Monitor,
  Smartphone,
  Clock,
  Award,
} from "lucide-react";

const formatTime = (sec: number) => {
  const s = Number(sec || 0);
  if (s <= 0) return "—";
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
};

function StatBarList({
  items,
  labelKey = "label",
  countKey = "total",
  emptyText = "No tracked clicks recorded in this period yet.",
  barColor = "bg-gray-900",
  renderSub,
}: {
  items: any[];
  labelKey?: string;
  countKey?: string;
  emptyText?: string;
  barColor?: string;
  renderSub?: (item: any) => React.ReactNode;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="py-8 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
        <p className="text-xs font-semibold text-gray-500">{emptyText}</p>
        <p className="text-[11px] text-gray-400 mt-1">
          Clicks and actions appear here live as users browse the website.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(...items.map((i) => Number(i[countKey]) || 0), 1);

  return (
    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
      {items.map((item, idx) => {
        const count = Number(item[countKey]) || 0;
        const pct = Math.max(4, Math.round((count / maxVal) * 100));
        return (
          <div key={idx} className="text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="min-w-0 flex-1">
                <span className="font-bold text-gray-900 truncate block">{item[labelKey]}</span>
                {renderSub ? renderSub(item) : null}
              </div>
              <span className="font-mono font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded shrink-0">
                {count}
              </span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div className={`h-1.5 rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function SiteInspectionTab({ siteInspection }: { siteInspection: any }) {
  const [navFilter, setNavFilter] = useState<"all" | "desktop" | "mobile">("all");
  const [examFilter, setExamFilter] = useState<"all" | "completed" | "abandoned">("all");

  const schemaReady = siteInspection?.schemaReady || { siteEventsReady: false, examAttemptsReady: false };
  const summary = siteInspection?.summary || {};
  const navbarBreakdown = siteInspection?.navbarBreakdown || [];
  const footerBreakdown = siteInspection?.footerBreakdown || [];
  const homeCtaBreakdown = siteInspection?.homeCtaBreakdown || [];
  const outboundBreakdown = siteInspection?.outboundBreakdown || [];
  const institutions = siteInspection?.institutionsStats || {};
  const landmarks = siteInspection?.landmarksStats || {};
  const community = siteInspection?.chatAndCommunity || {};
  const examAnalytics = siteInspection?.examAnalytics || {
    examAttemptsReady: false,
    totalTried: 0,
    totalCompleted: 0,
    abandoned: 0,
    registeredCount: 0,
    guestCount: 0,
    avgAccuracy: 0,
    completionRate: 0,
    uiStats: {},
    tabBreakdown: [],
    byExam: [],
    recentAttempts: [],
  };

  const filteredNav = navbarBreakdown
    .map((n: any) => ({
      ...n,
      displayCount: navFilter === "desktop" ? n.desktop : navFilter === "mobile" ? n.mobile : n.total,
    }))
    .filter((n: any) => n.displayCount > 0)
    .sort((a: any, b: any) => b.displayCount - a.displayCount);

  const filteredExamAttempts = (examAnalytics.recentAttempts || []).filter((a: any) => {
    if (examFilter === "completed") return a.status === "completed";
    if (examFilter === "abandoned") return a.status !== "completed";
    return true;
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* SCHEMA NOTICE IF SQL NOT YET EXECUTED */}
      {(!schemaReady.siteEventsReady || !schemaReady.examAttemptsReady) && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                Database Migration Required for Instant Site Events &amp; NATA Mock Logs
              </h3>
              <p className="text-xs text-amber-900/90 mt-1">
                Run{" "}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono text-[11px]">
                  supabase/migrations/20261210_create_site_and_exam_analytics.sql
                </code>{" "}
                in your Supabase SQL Editor so <code className="font-mono">site_events</code> and{" "}
                <code className="font-mono">exam_attempts</code> start recording every button, section, and mock test.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold bg-amber-200 text-amber-950 px-3 py-1 rounded-full w-fit shrink-0">
            SQL Pending
          </span>
        </div>
      )}

      {/* 1. HEADLINE 6-KPI STRIP */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Tracked Actions</span>
            <MousePointerClick className="w-4 h-4 text-gray-900" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-gray-900">{summary.totalTrackedEvents || 0}</p>
          <p className="text-[11px] text-gray-500 mt-1">Buttons, CTAs &amp; tabs</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Navbar &amp; Footer</span>
            <Compass className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-gray-900">
            {(summary.navClicks || 0) + (summary.footerClicks || 0)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {summary.navClicks || 0} nav · {summary.footerClicks || 0} footer
          </p>
        </div>

        <div className="bg-indigo-50/60 p-4 rounded-2xl border border-indigo-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">Portfolio Button</span>
            <ExternalLink className="w-4 h-4 text-indigo-700" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-indigo-950">{summary.portfolioClicks || 0}</p>
          <p className="text-[11px] text-indigo-700 mt-1">
            {summary.outboundClicks || 0} total external links
          </p>
        </div>

        <div className="bg-purple-50/50 p-4 rounded-2xl border border-purple-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-900">Register Practice</span>
            <Building2 className="w-4 h-4 text-purple-700" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-purple-950">{summary.registerPracticeViews || 0}</p>
          <p className="text-[11px] text-purple-700 mt-1">
            {siteInspection?.registerPracticeFunnel?.createdCount || 0} practices created
          </p>
        </div>

        <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">Institutions</span>
            <GraduationCap className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-950">{summary.institutionsActions || 0}</p>
          <p className="text-[11px] text-emerald-700 mt-1">
            {institutions.compareAdds || 0} compare adds · {institutions.comparePageViews || 0} comparisons
          </p>
        </div>

        <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900">NATA &amp; Exams</span>
            <BookOpen className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-950">{summary.examActivityCount || 0}</p>
          <p className="text-[11px] text-amber-700 mt-1">
            {examAnalytics.totalTried || 0} mocks tried · {examAnalytics.totalCompleted || 0} done
          </p>
        </div>
      </div>

      {/* 2. NAVBAR & FOOTER CLICK ATTRIBUTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                <span>🧭 Navbar Button &amp; Link Clicks</span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">Desktop vs. mobile taps across every Navbar item</p>
            </div>
            <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold shrink-0">
              {(["all", "desktop", "mobile"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setNavFilter(mode)}
                  className={`px-2.5 py-1 rounded-lg capitalize transition cursor-pointer ${
                    navFilter === mode ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <StatBarList
            items={filteredNav}
            countKey="displayCount"
            barColor="bg-blue-600"
            emptyText="No Navbar clicks recorded in this period yet."
            renderSub={(item) => (
              <span className="text-[10px] text-gray-400 flex items-center gap-2">
                <span className="inline-flex items-center gap-0.5">
                  <Monitor size={10} /> {item.desktop} desktop
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Smartphone size={10} /> {item.mobile} mobile
                </span>
              </span>
            )}
          />
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="pb-3 mb-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900">🦶 Footer &amp; Bottom Link Clicks</h2>
              <p className="text-xs text-gray-500 mt-0.5">Quick Links, Directories, Recruiters &amp; Social links in Footer</p>
            </div>
            <span className="text-xs font-mono font-bold bg-gray-100 text-gray-700 px-2.5 py-1 rounded-lg">
              {summary.footerClicks || 0} clicks
            </span>
          </div>

          <StatBarList
            items={footerBreakdown}
            barColor="bg-gray-800"
            emptyText="No Footer clicks recorded in this period yet."
            renderSub={(item) =>
              item.targetPath ? (
                <span className="text-[10px] text-gray-400 font-mono truncate block">{item.targetPath}</span>
              ) : null
            }
          />
        </div>
      </div>

      {/* 3. HOMEPAGE CTAs & OUTBOUND / PORTFOLIO LINKS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="pb-3 mb-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900">🏠 Homepage Sections &amp; Buttons</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Hero chips, Claim Studio, Register Practice, Post a Job, Portfolio, NATA, Quizzes &amp; Services
              </p>
            </div>
            <span className="text-xs font-mono font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg">
              {summary.homeCtaClicks || 0} CTAs
            </span>
          </div>

          <StatBarList
            items={homeCtaBreakdown}
            barColor="bg-emerald-600"
            emptyText="No Homepage CTA clicks recorded in this period yet."
            renderSub={(item) => (
              <span className="text-[10px] text-gray-400 truncate block">
                Section: <span className="font-semibold text-gray-600">{item.section}</span>
                {item.targetPath ? ` → ${item.targetPath}` : ""}
              </span>
            )}
          />
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="pb-3 mb-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900">↗ Outbound Links &amp; Portfolio Builder</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                External clicks to thecosmofolio.com, WhatsApp channels, Telegram, Socials &amp; Studio websites
              </p>
            </div>
            <span className="text-xs font-mono font-bold bg-indigo-50 text-indigo-800 px-2.5 py-1 rounded-lg">
              {summary.outboundClicks || 0} clicks
            </span>
          </div>

          <StatBarList
            items={outboundBreakdown}
            barColor="bg-indigo-600"
            emptyText="No external / Portfolio Builder clicks recorded yet."
            renderSub={(item) => (
              <span className="text-[10px] text-gray-400 truncate block">
                From <span className="font-semibold text-gray-600">{item.source}</span>
                {item.targetPath ? ` · ${item.targetPath}` : ""}
              </span>
            )}
          />
        </div>
      </div>

      {/* 4. NATA & EXAM PREP TRACKER (MIRRORS QUIZ ANALYTICS) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span>📐 NATA &amp; Entrance Exam Prep Analytics</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Tracks exam page opens, tab engagement, topic practice answers, timed mock attempts, completions &amp; scores
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold">
              {examAnalytics.uiStats?.examDetailViews || 0} Exam Views
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-bold">
              {examAnalytics.uiStats?.topicAnswers || 0} Practice Answers
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-100">
            <span className="text-[10px] font-bold uppercase text-gray-500">Exam Hub Views</span>
            <p className="text-xl font-black text-gray-900 mt-0.5">{examAnalytics.uiStats?.examListViews || 0}</p>
          </div>
          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-100">
            <span className="text-[10px] font-bold uppercase text-gray-500">Tab Switches</span>
            <p className="text-xl font-black text-gray-900 mt-0.5">{examAnalytics.uiStats?.tabSwitches || 0}</p>
          </div>
          <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-100">
            <span className="text-[10px] font-bold uppercase text-blue-800">Mocks Started</span>
            <p className="text-xl font-black text-blue-950 mt-0.5">{examAnalytics.totalTried || 0}</p>
            <p className="text-[10px] text-blue-700">
              {examAnalytics.registeredCount || 0} user · {examAnalytics.guestCount || 0} guest
            </p>
          </div>
          <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-100">
            <span className="text-[10px] font-bold uppercase text-emerald-800">Mocks Completed</span>
            <p className="text-xl font-black text-emerald-950 mt-0.5">{examAnalytics.totalCompleted || 0}</p>
            <p className="text-[10px] text-emerald-700">{examAnalytics.completionRate || 0}% completion</p>
          </div>
          <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-100">
            <span className="text-[10px] font-bold uppercase text-rose-800">Stopped / Left</span>
            <p className="text-xl font-black text-rose-950 mt-0.5">{examAnalytics.abandoned || 0}</p>
          </div>
          <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-100">
            <span className="text-[10px] font-bold uppercase text-amber-800">Avg Mock Accuracy</span>
            <p className="text-xl font-black text-amber-950 mt-0.5">{examAnalytics.avgAccuracy || 0}%</p>
          </div>
        </div>

        {/* Exam Attempts Table */}
        <div className="pt-2 border-t border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
              Recent Exam Mock Test Attempts ({filteredExamAttempts.length})
            </h3>
            <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold w-fit">
              {(["all", "completed", "abandoned"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setExamFilter(f)}
                  className={`px-2.5 py-1 rounded-lg capitalize transition cursor-pointer ${
                    examFilter === f ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredExamAttempts.length === 0 ? (
            <div className="py-6 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
              <p className="text-xs font-semibold text-gray-500">
                No timed exam mock test attempts recorded in this period yet.
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Ready for NATA &amp; upcoming exams — starts, completions, scores &amp; abandonments appear automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-bold text-gray-500 uppercase">
                    <th className="py-2 pr-3">Candidate</th>
                    <th className="py-2 pr-3">Exam</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">Score</th>
                    <th className="py-2 pr-3 text-right">Accuracy</th>
                    <th className="py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredExamAttempts.map((a: any) => (
                    <tr key={a.id} className="hover:bg-gray-50/70">
                      <td className="py-2.5 pr-3">
                        <span className="font-bold text-gray-900 block">{a.displayName}</span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                            a.playerType === "registered"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {a.playerType}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-gray-800">{a.examTitle}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            a.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {a.status === "completed" ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          {a.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold">
                        {a.correctCount}/{a.totalQuestions || a.questionsAnswered}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">{a.accuracy}%</td>
                      <td className="py-2.5 text-right font-mono text-gray-500">{formatTime(a.timeTakenSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* 5. INSTITUTIONS, LANDMARKS & COMMUNITY ACTIVITY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-700" />
              <span>Institutions &amp; Compare</span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-gray-500">
              {summary.institutionsActions || 0} actions
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Directory Views</p>
              <p className="text-lg font-black text-gray-900">{institutions.directoryViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">College Profiles</p>
              <p className="text-lg font-black text-gray-900">{institutions.detailViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Compare Adds</p>
              <p className="text-lg font-black text-gray-900">{institutions.compareAdds || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Compare Page / Map</p>
              <p className="text-lg font-black text-gray-900">
                {(institutions.comparePageViews || 0) + (institutions.mapToggles || 0)}
              </p>
            </div>
          </div>
          {(institutions.topFilters || []).length > 0 && (
            <div className="pt-2 border-t border-gray-100">
              <p className="text-[10px] font-bold uppercase text-gray-400 mb-1.5">Top Filters Used</p>
              <div className="flex flex-wrap gap-1.5">
                {institutions.topFilters.slice(0, 6).map((f: any, idx: number) => (
                  <span key={idx} className="text-[10px] bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded font-semibold">
                    {f.label} ({f.total})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-amber-700" />
              <span>Landmarks &amp; Content</span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-gray-500">
              {summary.landmarksActions || 0} landmark actions
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Landmarks Views</p>
              <p className="text-lg font-black text-gray-900">{landmarks.catalogViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Landmark Opens</p>
              <p className="text-lg font-black text-gray-900">{landmarks.detailViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">News Feed Views</p>
              <p className="text-lg font-black text-gray-900">{community.newsFeedViews || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Badges / Leaderboard</p>
              <p className="text-lg font-black text-gray-900">
                {(community.badgesViews || 0) + (community.leaderboardViews || 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-blue-700" />
              <span>Chat, Studios &amp; Alerts</span>
            </h3>
            <Award className="w-4 h-4 text-gray-400" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Chat Opens</p>
              <p className="text-lg font-black text-gray-900">{community.chatOpens || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Chat Leads / Msgs</p>
              <p className="text-lg font-black text-gray-900">
                {community.chatLeads || 0} / {community.chatMessages || 0}
              </p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Studio Favorites</p>
              <p className="text-lg font-black text-gray-900">{community.companyFavorites || 0}</p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              <p className="text-[10px] text-gray-500 font-semibold">Alert Card Clicks</p>
              <p className="text-lg font-black text-gray-900">{community.alertCardClicks || 0}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
