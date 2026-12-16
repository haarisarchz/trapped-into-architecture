"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeft, Monitor, Smartphone, Users, Globe, Eye } from "lucide-react";

export const formatTimeSec = (sec: number) => {
  const s = Number(sec || 0);
  if (s <= 0) return "—";
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
};

export const formatDateTimeIST = (iso: string) => {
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

/**
 * Computes real percentage change strictly between the current period and immediately preceding period.
 * Returns null if comparison points are missing or previous value is 0 (never fabricates deltas).
 */
export function calcPeriodDelta(
  comparisonItems: any[] | undefined,
  metricKey: string,
  invertLowerIsBetter = false
): { pct: number; isPositiveImprovement: boolean; formatted: string } | null {
  if (!Array.isArray(comparisonItems) || comparisonItems.length < 2) return null;
  const curIdx = comparisonItems.findIndex((c) => c?.isCurrent);
  const current = curIdx >= 0 ? comparisonItems[curIdx] : comparisonItems[comparisonItems.length - 1];
  const prev = curIdx > 0 ? comparisonItems[curIdx - 1] : comparisonItems[comparisonItems.length - 2];
  if (!current || !prev) return null;

  const curVal = Number(current[metricKey]);
  const prevVal = Number(prev[metricKey]);
  if (!Number.isFinite(curVal) || !Number.isFinite(prevVal) || prevVal <= 0) return null;

  const rawPct = Math.round(((curVal - prevVal) / prevVal) * 100);
  const isPositiveImprovement = invertLowerIsBetter ? rawPct <= 0 : rawPct >= 0;
  const sign = rawPct > 0 ? "+" : "";
  return {
    pct: rawPct,
    isPositiveImprovement,
    formatted: `${rawPct >= 0 ? "▲" : "▼"} ${sign}${rawPct}%`,
  };
}

export function TrendBadge({
  delta,
}: {
  delta: { pct: number; isPositiveImprovement: boolean; formatted: string } | null;
}) {
  if (!delta) return null;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md border whitespace-nowrap ${
        delta.isPositiveImprovement
          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
          : "bg-rose-50 text-rose-800 border-rose-200"
      }`}
      title="Change vs previous period"
    >
      {delta.formatted}
    </span>
  );
}

export function StatBarList({
  items,
  labelKey = "label",
  countKey = "count",
  emptyText = "No tracked activity in this timeframe yet.",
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
      <div className="py-6 text-center bg-gray-50 rounded-xl border border-dashed border-gray-300 px-3">
        <p className="text-xs font-medium text-gray-500">{emptyText}</p>
      </div>
    );
  }

  const maxVal = Math.max(...items.map((i) => Number(i[countKey]) || 0), 1);

  return (
    <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
      {items.map((item, idx) => {
        const count = Number(item[countKey]) || 0;
        const pct = Math.max(4, Math.round((count / maxVal) * 100));
        return (
          <div key={idx} className="text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="min-w-0 flex-1">
                <span className="font-medium text-gray-900 truncate block">{item[labelKey]}</span>
                {renderSub ? renderSub(item) : null}
              </div>
              <span className="font-mono font-semibold text-gray-800 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded shrink-0">
                {count.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-gray-200/80 rounded-full h-1.5 overflow-hidden">
              <div className={`h-1.5 rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function SectionAnalyticsShell({
  emoji,
  title,
  subtitle,
  areaName,
  siteInspection,
  gaSectionStats,
  onBackToOverview,
  children,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  areaName: string;
  siteInspection: any;
  gaSectionStats?: { views?: number; users?: number };
  onBackToOverview: () => void;
  children?: React.ReactNode;
}) {
  const [visitorTypeFilter, setVisitorTypeFilter] = useState<"all" | "registered" | "guest">("all");
  const [deviceFilter, setDeviceFilter] = useState<"all" | "mobile" | "desktop">("all");

  const areaData = useMemo(() => {
    const list: any[] = siteInspection?.areaAttribution || [];
    return (
      list.find((a) => a.area === areaName) || {
        area: areaName,
        totalVisits: 0,
        uniqueVisitors: 0,
        registeredVisits: 0,
        guestVisits: 0,
        mobilePct: 0,
        topSource: "—",
        topBrowser: "—",
        topOrigins: [],
        topTriggers: [],
        topDevices: [],
        topBrowsers: [],
        deviceBreakdown: [],
        topPages: [],
      }
    );
  }, [siteInspection, areaName]);

  const scopedJourneys = useMemo(() => {
    const list: any[] = siteInspection?.recentVisitorJourneys || [];
    return list.filter((j) => {
      if (j.area !== areaName) return false;
      if (visitorTypeFilter !== "all" && j.visitorType !== visitorTypeFilter) return false;
      if (deviceFilter === "mobile" && !String(j.deviceType || "").toLowerCase().includes("mobile") && !String(j.deviceType || "").toLowerCase().includes("tablet")) {
        return false;
      }
      if (deviceFilter === "desktop" && !String(j.deviceType || "").toLowerCase().includes("desktop")) {
        return false;
      }
      return true;
    });
  }, [siteInspection, areaName, visitorTypeFilter, deviceFilter]);

  const displayViews = Math.max(areaData.totalVisits || 0, gaSectionStats?.views || 0);
  const displayVisitors = Math.max(areaData.uniqueVisitors || 0, gaSectionStats?.users || 0);

  return (
    <div className="space-y-4">
      {/* SECTION HEADER + 5-CARD KPI STRIP */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-[#14171d] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-800">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-100 flex items-center gap-2">
              <span>{emoji}</span>
              <span>{title}</span>
            </h2>
            <p className="text-xs text-gray-300 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-gray-900 border border-gray-300 hover:bg-gray-100 text-xs font-medium cursor-pointer transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Overview</span>
          </button>
        </div>

        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-gray-500" />
              <span>Page Views</span>
            </p>
            <p className="text-xl font-semibold text-gray-900 font-mono mt-1">{displayViews.toLocaleString()}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {areaData.totalVisits || 0} tracked in log
            </p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-gray-500" />
              <span>Unique Visitors</span>
            </p>
            <p className="text-xl font-semibold text-gray-900 font-mono mt-1">{displayVisitors.toLocaleString()}</p>
            <p className="text-xs text-gray-500 mt-0.5">Distinct people</p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium">🔐 Reg / Guest Split</p>
            <p className="text-lg font-semibold text-gray-900 font-mono mt-1">
              {areaData.registeredVisits || 0} / {areaData.guestVisits || 0}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Registered vs guest</p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-gray-500" />
              <span>Top Source</span>
            </p>
            <p className="text-base font-semibold text-gray-900 mt-1 truncate" title={areaData.topSource}>
              {areaData.topSource || "—"}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Where traffic came from</p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-gray-500" />
              <span>Browser · Mobile</span>
            </p>
            <p className="text-base font-semibold text-gray-900 mt-1 truncate" title={areaData.topBrowser}>
              {areaData.topBrowser || "—"} · {areaData.mobilePct || 0}%
            </p>
            <p className="text-xs text-gray-500 mt-0.5">How they opened it</p>
          </div>
        </div>
      </div>

      {/* SOURCE ("FROM WHERE") & BROWSER/DEVICE ("HOW") ATTRIBUTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300">
            <h3 className="text-sm font-semibold text-gray-900">🌐 From Where &amp; Why Traffic Arrived</h3>
            <p className="text-xs text-gray-500 mt-0.5">External channels &amp; clicked triggers bringing visitors into {areaName}</p>
          </div>
          <div className="p-4 space-y-4">
            <StatBarList
              items={areaData.topOrigins || []}
              labelKey="label"
              countKey="count"
              emptyText={`Origin channels will appear as visitors open ${areaName}.`}
              barColor="bg-gray-900"
            />
            {(areaData.topTriggers || []).length > 0 && (
              <div className="pt-3 border-t border-gray-200 space-y-1.5">
                <p className="text-xs font-semibold text-gray-700">🎯 Entry Triggers (Why they landed here)</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {areaData.topTriggers.map((t: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5">
                      <span className="text-gray-800 truncate pr-2">{t.label}</span>
                      <span className="font-mono font-semibold text-gray-900 shrink-0">{t.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300">
            <h3 className="text-sm font-semibold text-gray-900">📱 Browsers &amp; Devices Used</h3>
            <p className="text-xs text-gray-500 mt-0.5">Includes Chrome, Safari &amp; WhatsApp/Instagram in-app browsers</p>
          </div>
          <div className="p-4 space-y-4">
            <StatBarList
              items={areaData.topBrowsers || []}
              labelKey="label"
              countKey="count"
              emptyText={`Browser details will appear as visitors open ${areaName}.`}
              barColor="bg-gray-700"
            />
            {(areaData.deviceBreakdown || []).length > 0 && (
              <div className="pt-3 border-t border-gray-200">
                <p className="text-xs font-semibold text-gray-700 mb-2">💻 Device Type Split</p>
                <div className="grid grid-cols-3 gap-2">
                  {areaData.deviceBreakdown.map((d: any, idx: number) => (
                    <div key={idx} className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-center text-xs">
                      <p className="text-gray-600 truncate">{d.label}</p>
                      <p className="font-mono font-semibold text-gray-900 text-sm mt-0.5">{d.count}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION-SPECIFIC ANALYTICS SLOT (FUNNELS, SEARCH DEMAND, LEADERBOARDS, ETC.) */}
      {children}

      {/* PAGES OPENED INSIDE THIS SECTION */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">📄 Pages Opened Inside {areaName}</h3>
            <p className="text-xs text-gray-500 mt-0.5">Exact URL paths visited in this section</p>
          </div>
          <span className="text-xs font-mono text-gray-600">{(areaData.topPages || []).length} URLs</span>
        </div>
        <div className="p-4">
          <StatBarList
            items={areaData.topPages || []}
            labelKey="label"
            countKey="count"
            emptyText={`No page-level paths logged in ${areaName} for this timeframe yet.`}
            barColor="bg-gray-800"
          />
        </div>
      </div>

      {/* SCOPED LIVE VISITOR JOURNEYS */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">👀 Live Visitor Journeys Inside {areaName} ({scopedJourneys.length})</h3>
            <p className="text-xs text-gray-500 mt-0.5">Who opened which page, from where, on what browser &amp; device, and what triggered it</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(["all", "registered", "guest"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVisitorTypeFilter(v)}
                className={`px-2.5 py-1 rounded-lg border capitalize cursor-pointer ${
                  visitorTypeFilter === v ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
                {v === "all" ? "All Users" : v}
              </button>
            ))}
            {(["all", "mobile", "desktop"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDeviceFilter(d)}
                className={`px-2.5 py-1 rounded-lg border capitalize cursor-pointer ${
                  deviceFilter === d ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
                {d === "all" ? "All Devices" : d}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Who</th>
                <th className="py-2.5 px-3">Page Opened</th>
                <th className="py-2.5 px-3">From Where</th>
                <th className="py-2.5 px-3">Browser &amp; Device</th>
                <th className="py-2.5 px-3">Why / Trigger</th>
                <th className="py-2.5 px-3 text-right">Time (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {scopedJourneys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    No visitor journeys recorded for {areaName} with this filter yet.
                  </td>
                </tr>
              ) : (
                scopedJourneys.slice(0, 50).map((j: any) => (
                  <tr key={j.id} className="hover:bg-gray-50">
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-gray-900 block">{j.who}</span>
                      <span
                        className={`inline-block text-[11px] px-1.5 py-0.2 rounded border mt-0.5 ${
                          j.visitorType === "registered"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}
                      >
                        {j.visitorProfession}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-gray-800 max-w-[200px] truncate" title={j.pagePath}>
                      {j.pagePath}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-gray-900">{j.originChannel}</td>
                    <td className="py-2.5 px-3 text-gray-700">
                      <span className="inline-flex items-center gap-1">
                        {String(j.deviceType || "").toLowerCase().includes("desktop") ? (
                          <Monitor className="w-3 h-3 text-gray-500" />
                        ) : (
                          <Smartphone className="w-3 h-3 text-gray-500" />
                        )}
                        <span>{j.browserName} · {j.deviceType}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-gray-600 max-w-[200px] truncate" title={j.entryTrigger || ""}>
                      {j.entryTrigger || (j.previousPath ? `From ${j.previousPath}` : j.originChannel)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-500 whitespace-nowrap">
                      {formatDateTimeIST(j.timestamp)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
