"use client";

import React, { useState, useMemo } from "react";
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
  Globe,
  Navigation,
  Copy,
  Check,
  Filter,
  ArrowRight,
  Users,
} from "lucide-react";

const UNIVERSAL_MIGRATION_HINT = `supabase/migrations/20261216_create_universal_attribution.sql`;

const formatTime = (sec: number) => {
  const s = Number(sec || 0);
  if (s <= 0) return "—";
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
};

const formatDateTimeIST = (iso: string) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
};

function StatBarList({
  items,
  labelKey = "label",
  countKey = "total",
  emptyText = "No tracked activity recorded in this period yet.",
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
      <div className="py-7 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200 px-4">
        <p className="text-xs font-semibold text-gray-500">{emptyText}</p>
        <p className="text-[11px] text-gray-400 mt-1">
          Data fills automatically as visitors browse pages and click buttons.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(...items.map((i) => Number(i[countKey]) || 0), 1);

  return (
    <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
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
  const [selectedArea, setSelectedArea] = useState<string>("all");
  const [journeyAreaFilter, setJourneyAreaFilter] = useState<string>("all");
  const [journeyVisitorFilter, setJourneyVisitorFilter] = useState<"all" | "registered" | "guest">("all");
  const [journeyDeviceFilter, setJourneyDeviceFilter] = useState<"all" | "mobile" | "desktop">("all");
  const [navFilter, setNavFilter] = useState<"all" | "desktop" | "mobile">("all");
  const [examFilter, setExamFilter] = useState<"all" | "completed" | "abandoned">("all");
  const [copiedPath, setCopiedPath] = useState(false);

  const schemaReady = siteInspection?.schemaReady || {
    siteEventsReady: false,
    examAttemptsReady: false,
    pageVisitsReady: false,
  };
  const trafficSummary = siteInspection?.trafficSummary || {};
  const areaAttribution = siteInspection?.areaAttribution || [];
  const channelToAreaBreakdown = siteInspection?.channelToAreaBreakdown || [];
  const recentVisitorJourneys = siteInspection?.recentVisitorJourneys || [];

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
    byOriginChannel: [],
    recentAttempts: [],
  };

  const activeAreaDetail = useMemo(() => {
    if (areaAttribution.length === 0) return null;
    if (selectedArea === "all") return areaAttribution[0];
    return areaAttribution.find((a: any) => a.area === selectedArea) || areaAttribution[0];
  }, [areaAttribution, selectedArea]);

  const filteredJourneys = useMemo(() => {
    return recentVisitorJourneys.filter((j: any) => {
      if (journeyAreaFilter !== "all" && j.area !== journeyAreaFilter) return false;
      if (journeyVisitorFilter !== "all" && j.visitorType !== journeyVisitorFilter) return false;
      if (journeyDeviceFilter === "mobile" && !String(j.deviceType || "").toLowerCase().includes("mobile") && !String(j.deviceType || "").toLowerCase().includes("tablet")) {
        return false;
      }
      if (journeyDeviceFilter === "desktop" && (String(j.deviceType || "").toLowerCase().includes("mobile") || String(j.deviceType || "").toLowerCase().includes("tablet"))) {
        return false;
      }
      return true;
    });
  }, [recentVisitorJourneys, journeyAreaFilter, journeyVisitorFilter, journeyDeviceFilter]);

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

  const missingAnyTable =
    !schemaReady.pageVisitsReady || !schemaReady.siteEventsReady || !schemaReady.examAttemptsReady;

  return (
    <div className="space-y-5">
      {/* SCHEMA NOTICE IF SQL NOT YET EXECUTED */}
      {missingAnyTable && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                One-Time Database Setup Needed for Page-by-Page Attribution &amp; NATA Tracking
              </h3>
              <p className="text-xs text-amber-900/90 mt-1 leading-relaxed">
                Run the SQL file{" "}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono text-[11px]">
                  {UNIVERSAL_MIGRATION_HINT}
                </code>{" "}
                in your Supabase SQL Editor. Once run, every page visit across Quizzes, NATA, Jobs, Institutions, Landmarks &amp; Homepage will automatically show Who visited, From Where, How (Mobile/Laptop), and Why.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(UNIVERSAL_MIGRATION_HINT);
              setCopiedPath(true);
              setTimeout(() => setCopiedPath(false), 2000);
            }}
            className="px-3.5 py-2 bg-amber-900 hover:bg-black text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition w-fit"
          >
            {copiedPath ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedPath ? "Path Copied" : "Copy File Path"}</span>
          </button>
        </div>
      )}

      {/* 1. PLAIN-ENGLISH EXECUTIVE SUMMARY STRIP */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Tracked Visits</span>
            <Users className="w-4 h-4 text-gray-900" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-gray-900">{trafficSummary.totalPageVisits || 0}</p>
          <p className="text-[11px] text-gray-500 mt-1">
            {trafficSummary.registeredVisits || 0} registered · {trafficSummary.guestVisits || 0} guest
          </p>
        </div>

        <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900">Top Traffic Source</span>
            <Globe className="w-4 h-4 text-blue-700" />
          </div>
          <p className="text-base sm:text-lg font-black text-blue-950 truncate mt-1" title={trafficSummary.topChannel}>
            {trafficSummary.topChannel || "—"}
          </p>
          <p className="text-[11px] text-blue-700 mt-1">{trafficSummary.topChannelCount || 0} visits brought</p>
        </div>

        <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">Top Area</span>
            <Navigation className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-base sm:text-lg font-black text-emerald-950 truncate mt-1" title={trafficSummary.topArea}>
            {trafficSummary.topArea || "—"}
          </p>
          <p className="text-[11px] text-emerald-700 mt-1">{trafficSummary.topAreaCount || 0} visits opened</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">How People Visit</span>
            <Smartphone className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-gray-900">{trafficSummary.mobilePct || 0}%</p>
          <p className="text-[11px] text-gray-500 mt-1">
            Mobile ({trafficSummary.mobileVisits || 0}) · Laptop ({trafficSummary.desktopVisits || 0})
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

        <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900">NATA &amp; Exams</span>
            <BookOpen className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-950">{summary.examActivityCount || 0}</p>
          <p className="text-[11px] text-amber-700 mt-1">
            {examAnalytics.totalTried || 0} mocks · {examAnalytics.totalCompleted || 0} completed
          </p>
        </div>
      </div>

      {/* 2. WHAT BRINGS TRAFFIC TO WHICH AREA (PLAIN-ENGLISH SOURCE-TO-AREA FLOW & AREA INSPECTOR) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <span>🚦 What Brings Traffic to Which Area (From Where · How · Why)</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              See which channel (Google, WhatsApp, Instagram, Direct) sends visitors to each section of your site, and why they clicked
            </p>
          </div>
          <span className="text-[11px] font-bold bg-gray-100 text-gray-700 px-3 py-1 rounded-full w-fit">
            {areaAttribution.length} Active Site Areas
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT 5 COLS: CHANNELS -> AREAS MATRIX */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              1. Traffic Sources &amp; Where They Land
            </h3>
            {channelToAreaBreakdown.length === 0 ? (
              <div className="py-8 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200 px-4">
                <p className="text-xs font-semibold text-gray-500">No visitor journeys recorded in this period yet.</p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Shows exact flows like &ldquo;Google Search → Institutions (60%), NATA (40%)&rdquo;.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {channelToAreaBreakdown.map((ch: any) => (
                  <div key={ch.channel} className="p-3 rounded-xl bg-gray-50/80 border border-gray-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-gray-900">{ch.channel}</span>
                      <span className="text-[11px] font-mono font-bold bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-800">
                        {ch.totalVisits} visits
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(ch.areas || []).map((ar: any) => {
                        const share = ch.totalVisits > 0 ? Math.round((ar.count / ch.totalVisits) * 100) : 0;
                        return (
                          <button
                            key={ar.area}
                            type="button"
                            onClick={() => setSelectedArea(ar.area)}
                            className="text-[10px] font-semibold bg-white hover:bg-black hover:text-white border border-gray-200 px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
                          >
                            <span>{ar.area}</span>
                            <span className="font-mono opacity-75">
                              {ar.count} ({share}%)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT 7 COLS: INTERACTIVE AREA DEEP DIVE */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                2. Pick Any Website Area to Inspect Inside
              </h3>
            </div>

            {areaAttribution.length === 0 ? (
              <div className="py-10 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200 px-4">
                <p className="text-xs font-semibold text-gray-500">Area breakdown will appear after first tracked page visit.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {areaAttribution.map((a: any) => {
                    const active = activeAreaDetail?.area === a.area;
                    return (
                      <button
                        key={a.area}
                        type="button"
                        onClick={() => setSelectedArea(a.area)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? "bg-black text-white shadow-2xs"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <span>{a.area}</span>
                        <span className={`text-[10px] font-mono ${active ? "text-gray-300" : "text-gray-500"}`}>
                          {a.totalVisits}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeAreaDetail && (
                  <div className="p-4 rounded-2xl bg-gray-50/70 border border-gray-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200/70">
                      <div>
                        <h4 className="text-sm font-black text-gray-900">{activeAreaDetail.area}</h4>
                        <p className="text-[11px] text-gray-500">
                          {activeAreaDetail.totalVisits} visits · {activeAreaDetail.uniqueVisitors} unique visitors ·{" "}
                          <strong>{activeAreaDetail.mobilePct}%</strong> on mobile
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="bg-indigo-50 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded-full font-bold">
                          {activeAreaDetail.registeredVisits} Registered
                        </span>
                        <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                          {activeAreaDetail.guestVisits} Guest
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-xl border border-gray-200/80 space-y-1.5">
                        <p className="text-[10px] font-bold uppercase text-blue-700">From Where (Origin Channel)</p>
                        {(activeAreaDetail.topOrigins || []).map((o: any, idx: number) => (
                          <div key={idx} className="flex justify-between">
                            <span className="font-semibold text-gray-800 truncate">{o.label}</span>
                            <span className="font-mono font-bold text-gray-700">{o.count}</span>
                          </div>
                        ))}
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-gray-200/80 space-y-1.5">
                        <p className="text-[10px] font-bold uppercase text-emerald-700">Why / What Triggered It</p>
                        {(activeAreaDetail.topTriggers || []).map((t: any, idx: number) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="font-semibold text-gray-800 truncate" title={t.label}>
                              {t.label}
                            </span>
                            <span className="font-mono font-bold text-gray-700 shrink-0">{t.count}</span>
                          </div>
                        ))}
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-gray-200/80 space-y-1.5">
                        <p className="text-[10px] font-bold uppercase text-purple-700">How (Device &amp; Browser)</p>
                        {(activeAreaDetail.topDevices || []).map((d: any, idx: number) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="font-semibold text-gray-800 truncate">{d.label}</span>
                            <span className="font-mono font-bold text-gray-700 shrink-0">{d.count}</span>
                          </div>
                        ))}
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-gray-200/80 space-y-1.5">
                        <p className="text-[10px] font-bold uppercase text-gray-600">Pages Opened Here</p>
                        {(activeAreaDetail.topPages || []).map((pg: any, idx: number) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="font-mono text-[11px] text-gray-800 truncate" title={pg.label}>
                              {pg.label}
                            </span>
                            <span className="font-mono font-bold text-gray-700 shrink-0">{pg.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3. WHO VISITED, FROM WHERE, HOW & WHY — LIVE PLAIN-ENGLISH VISITOR JOURNEYS */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              🕵️ Who Visited Each Page, From Where &amp; How ({filteredJourneys.length})
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Readable journey log showing each visitor, exact page, where they came from, trigger button/campaign, and device
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 bg-gray-100 px-2 py-1 rounded-xl">
              <Filter size={12} className="text-gray-500" />
              <select
                value={journeyAreaFilter}
                onChange={(e) => setJourneyAreaFilter(e.target.value)}
                className="bg-transparent font-bold text-gray-800 focus:outline-none cursor-pointer"
              >
                <option value="all">All Site Areas</option>
                {areaAttribution.map((a: any) => (
                  <option key={a.area} value={a.area}>
                    {a.area}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex bg-gray-100 p-0.5 rounded-xl font-semibold">
              {(["all", "registered", "guest"] as const).map((vf) => (
                <button
                  key={vf}
                  type="button"
                  onClick={() => setJourneyVisitorFilter(vf)}
                  className={`px-2.5 py-1 rounded-lg capitalize cursor-pointer ${
                    journeyVisitorFilter === vf ? "bg-white text-black shadow-2xs" : "text-gray-500"
                  }`}
                >
                  {vf === "all" ? "All Visitors" : vf}
                </button>
              ))}
            </div>

            <div className="flex bg-gray-100 p-0.5 rounded-xl font-semibold">
              {(["all", "mobile", "desktop"] as const).map((df) => (
                <button
                  key={df}
                  type="button"
                  onClick={() => setJourneyDeviceFilter(df)}
                  className={`px-2.5 py-1 rounded-lg capitalize cursor-pointer ${
                    journeyDeviceFilter === df ? "bg-white text-black shadow-2xs" : "text-gray-500"
                  }`}
                >
                  {df === "all" ? "All Devices" : df}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredJourneys.length === 0 ? (
          <div className="py-8 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
            <p className="text-xs font-semibold text-gray-500">No tracked visitor journeys match these filters yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-bold text-gray-500 uppercase">
                  <th className="py-2 pr-3">Who Visited</th>
                  <th className="py-2 pr-3">Area &amp; Page</th>
                  <th className="py-2 pr-3">From Where</th>
                  <th className="py-2 pr-3">Why / Trigger</th>
                  <th className="py-2 pr-3">How (Device)</th>
                  <th className="py-2 text-right">When (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredJourneys.map((j: any) => (
                  <tr key={j.id} className="hover:bg-gray-50/70">
                    <td className="py-2.5 pr-3">
                      <span className="font-bold text-gray-900 block">{j.who}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                          j.visitorType === "registered"
                            ? "bg-indigo-50 text-indigo-800"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {j.visitorProfession}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-bold text-gray-900 block">{j.area}</span>
                      <span className="font-mono text-[10px] text-gray-500 block truncate max-w-[200px]" title={j.pagePath}>
                        {j.pagePath}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-bold text-blue-800 block">{j.sessionEntryChannel}</span>
                      {j.previousPath ? (
                        <span className="text-[10px] text-gray-500 flex items-center gap-1">
                          <span>via {j.previousPath}</span>
                          <ArrowRight size={9} />
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-700 font-semibold">First Entry Page</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 max-w-[210px]">
                      <span className="text-gray-800 font-medium block truncate" title={j.entryTrigger || ""}>
                        {j.entryTrigger || "Direct visit"}
                      </span>
                      {j.referrerDomain && (
                        <span className="text-[10px] text-gray-400 truncate block">{j.referrerDomain}</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-gray-800 block">{j.deviceType}</span>
                      <span className="text-[10px] text-gray-500">
                        {j.browserName}
                        {j.osName ? ` · ${j.osName}` : ""}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono text-[11px] text-gray-500 whitespace-nowrap">
                      {formatDateTimeIST(j.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. NAVBAR & FOOTER CLICK ATTRIBUTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                <span>🧭 Top Navigation Bar Clicks</span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">Shows whether users tap menu links on Desktop or Mobile</p>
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
            emptyText="No top-menu clicks recorded in this period yet."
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
              <h2 className="text-base sm:text-lg font-bold text-gray-900">🦶 Bottom Footer Link Clicks</h2>
              <p className="text-xs text-gray-500 mt-0.5">Quick Links, Directories, Recruiters &amp; Contact links in Footer</p>
            </div>
            <span className="text-xs font-mono font-bold bg-gray-100 text-gray-700 px-2.5 py-1 rounded-lg">
              {summary.footerClicks || 0} clicks
            </span>
          </div>

          <StatBarList
            items={footerBreakdown}
            barColor="bg-gray-800"
            emptyText="No footer clicks recorded in this period yet."
            renderSub={(item) =>
              item.targetPath ? (
                <span className="text-[10px] text-gray-400 font-mono truncate block">{item.targetPath}</span>
              ) : null
            }
          />
        </div>
      </div>

      {/* 5. HOMEPAGE SECTIONS & OUTBOUND / PORTFOLIO LINKS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="pb-3 mb-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900">🏠 Homepage Buttons &amp; Cards Clicked</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Hero chips, Claim Studio, Register Practice, Post a Job, Portfolio, NATA Guide, Quizzes &amp; Services
              </p>
            </div>
            <span className="text-xs font-mono font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg">
              {summary.homeCtaClicks || 0} clicks
            </span>
          </div>

          <StatBarList
            items={homeCtaBreakdown}
            barColor="bg-emerald-600"
            emptyText="No Homepage CTA clicks recorded in this period yet."
            renderSub={(item) => (
              <span className="text-[10px] text-gray-400 truncate block">
                Section: <span className="font-semibold text-gray-600">{item.section.replace(/_/g, " ")}</span>
                {item.targetPath ? ` → ${item.targetPath}` : ""}
              </span>
            )}
          />
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
          <div className="pb-3 mb-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900">↗ External Links &amp; Portfolio Builder</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Visitors leaving to thecosmofolio.com, WhatsApp channels, Telegram, Socials &amp; Studio websites
              </p>
            </div>
            <span className="text-xs font-mono font-bold bg-indigo-50 text-indigo-800 px-2.5 py-1 rounded-lg">
              {summary.outboundClicks || 0} clicks
            </span>
          </div>

          <StatBarList
            items={outboundBreakdown}
            barColor="bg-indigo-600"
            emptyText="No external or Portfolio Builder clicks recorded yet."
            renderSub={(item) => (
              <span className="text-[10px] text-gray-400 truncate block">
                From <span className="font-semibold text-gray-600">{item.source.replace(/_/g, " ")}</span>
                {item.targetPath ? ` · ${item.targetPath}` : ""}
              </span>
            )}
          />
        </div>
      </div>

      {/* 6. NATA & EXAM PREP TRACKER (NOW WITH SOURCE & DEVICE ATTRIBUTION) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span>📐 NATA &amp; Entrance Exam Prep Analytics</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Tracks who visited NATA &amp; exams, where they came from, which device they used, practice answers &amp; mock test scores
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

        {(examAnalytics.byOriginChannel || []).length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="font-bold text-gray-500">Mock Players Came From:</span>
            {examAnalytics.byOriginChannel.map((oc: any) => (
              <span key={oc.channel} className="bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-0.5 rounded-full font-semibold">
                {oc.channel}: {oc.tried} ({oc.completed} done)
              </span>
            ))}
          </div>
        )}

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
                Ready for NATA &amp; upcoming exams — starts, completions, scores, origin channel &amp; device appear automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-bold text-gray-500 uppercase">
                    <th className="py-2 pr-3">Candidate</th>
                    <th className="py-2 pr-3">Exam</th>
                    <th className="py-2 pr-3">From Where · Device</th>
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
                      <td className="py-2.5 pr-3 text-[11px]">
                        <span className="font-semibold text-blue-800 block">{a.originChannel || "Direct"}</span>
                        <span className="text-[10px] text-gray-500">{a.deviceType || "Unknown"}</span>
                      </td>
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

      {/* 7. INSTITUTIONS, LANDMARKS & COMMUNITY ACTIVITY */}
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
