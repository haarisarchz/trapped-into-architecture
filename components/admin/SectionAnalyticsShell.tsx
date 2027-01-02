"use client";

import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Monitor, Smartphone, Users, Globe, Eye, Search, ExternalLink, ChevronDown, ChevronUp } from "lucide-react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Unified Information Tooltip with true mobile tap-to-toggle + outside-tap dismiss,
 * desktop fine-pointer hover, single-active-tooltip coordination, and body portal
 * rendering so sticky table headers and overflow-hidden cards never clip it.
 */
export function InfoTooltip({
  text,
  position = "top",
}: {
  text: string;
  position?: "top" | "bottom" | "left" | "right";
}) {
  const tooltipId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: "top" | "bottom" | "left" | "right";
    arrowOffset: number;
  } | null>(null);

  const containerRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLSpanElement>(null);

  const visible = isOpen || isHovered;

  const canHover = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Coordinate: opening one tooltip closes any other open tooltip
  useEffect(() => {
    const onOtherOpen = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail !== tooltipId) {
        setIsOpen(false);
        setIsHovered(false);
      }
    };
    window.addEventListener("analytics-tooltip-open", onOtherOpen);
    return () => window.removeEventListener("analytics-tooltip-open", onOtherOpen);
  }, [tooltipId]);

  // Outside tap / click / Escape dismiss when toggled open
  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target) || popupRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", handleOutside, true);
    document.addEventListener("touchstart", handleOutside, { passive: true, capture: true });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutside, true);
      document.removeEventListener("touchstart", handleOutside, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Compute viewport-safe fixed coordinates and keep aligned on scroll/resize
  useIsomorphicLayoutEffect(() => {
    if (!visible) {
      setCoords(null);
      return;
    }

    const updatePosition = () => {
      const trigger = buttonRef.current;
      const popup = popupRef.current;
      if (!trigger || !popup) return;

      const btn = trigger.getBoundingClientRect();
      const tip = popup.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 8;
      const pad = 12;

      let placement: "top" | "bottom" | "left" | "right" = position;
      if (placement === "top" && btn.top - tip.height - gap < pad && btn.bottom + tip.height + gap <= vh - pad) {
        placement = "bottom";
      } else if (placement === "bottom" && btn.bottom + tip.height + gap > vh - pad && btn.top - tip.height - gap >= pad) {
        placement = "top";
      } else if (
        (placement === "left" || placement === "right") &&
        (vw < 640 ||
          (placement === "left" && btn.left - tip.width - gap < pad) ||
          (placement === "right" && btn.right + tip.width + gap > vw - pad))
      ) {
        placement = btn.top - tip.height - gap >= pad ? "top" : "bottom";
      }

      let top = 0;
      let left = 0;
      if (placement === "top") {
        top = Math.max(pad, btn.top - tip.height - gap);
        left = btn.left + btn.width / 2 - tip.width / 2;
        left = Math.max(pad, Math.min(vw - pad - tip.width, left));
      } else if (placement === "bottom") {
        top = Math.min(vh - pad - tip.height, btn.bottom + gap);
        left = btn.left + btn.width / 2 - tip.width / 2;
        left = Math.max(pad, Math.min(vw - pad - tip.width, left));
      } else if (placement === "left") {
        top = Math.max(pad, Math.min(vh - pad - tip.height, btn.top + btn.height / 2 - tip.height / 2));
        left = Math.max(pad, btn.left - tip.width - gap);
      } else {
        top = Math.max(pad, Math.min(vh - pad - tip.height, btn.top + btn.height / 2 - tip.height / 2));
        left = Math.min(vw - pad - tip.width, btn.right + gap);
      }

      const arrowOffset =
        placement === "top" || placement === "bottom"
          ? Math.max(12, Math.min(tip.width - 12, btn.left + btn.width / 2 - left))
          : Math.max(10, Math.min(tip.height - 10, btn.top + btn.height / 2 - top));

      setCoords({ top, left, placement, arrowOffset });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [visible, position, text]);

  const activePlacement = coords?.placement || position;

  return (
    <span
      ref={containerRef}
      onMouseEnter={() => {
        if (canHover()) setIsHovered(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
      }}
      className="relative inline-flex items-center select-none ml-1.5 align-middle"
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label="More information"
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setIsOpen((prev) => {
            const next = !prev;
            if (next && typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("analytics-tooltip-open", { detail: tooltipId }));
            } else if (!next) {
              setIsHovered(false);
            }
            return next;
          });
        }}
        className={`relative w-4 h-4 sm:w-3.5 sm:h-3.5 rounded-full flex items-center justify-center text-[10px] sm:text-[9px] font-bold transition-all cursor-pointer before:content-[''] before:absolute before:-inset-1.5 ${
          isOpen
            ? "bg-black text-white ring-2 ring-black/20"
            : "bg-gray-200/90 text-gray-600 hover:bg-black hover:text-white active:scale-95"
        }`}
      >
        ?
      </button>

      {visible &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            ref={popupRef}
            role="tooltip"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords ? `${coords.top}px` : "-9999px",
              left: coords ? `${coords.left}px` : "-9999px",
              visibility: coords ? "visible" : "hidden",
            }}
            className={`z-[9999] w-56 sm:w-64 max-w-[85vw] p-2.5 bg-gray-900/95 text-white text-[11px] font-normal normal-case tracking-normal rounded-xl shadow-2xl backdrop-blur-xs text-left leading-relaxed ${
              isOpen ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <span className={`block ${isOpen ? "pr-4 sm:pr-0" : ""}`}>{text}</span>
            {isOpen && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  setIsHovered(false);
                }}
                className="absolute top-1.5 right-1.5 text-gray-400 hover:text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/10 sm:hidden cursor-pointer"
                aria-label="Close tooltip"
              >
                ✕
              </button>
            )}
            {coords && (
              <span
                style={
                  activePlacement === "top" || activePlacement === "bottom"
                    ? { left: `${coords.arrowOffset}px`, transform: "translateX(-50%)" }
                    : { top: `${coords.arrowOffset}px`, transform: "translateY(-50%)" }
                }
                className={`absolute border-4 border-transparent ${
                  activePlacement === "bottom"
                    ? "bottom-full border-b-gray-900/95"
                    : activePlacement === "right"
                    ? "right-full border-r-gray-900/95"
                    : activePlacement === "left"
                    ? "left-full border-l-gray-900/95"
                    : "top-full border-t-gray-900/95"
                }`}
              />
            )}
          </span>,
          document.body
        )}
    </span>
  );
}

export const HelpTip = InfoTooltip;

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
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showJourneys, setShowJourneys] = useState(false);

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

  const displayViews = Number(gaSectionStats?.views ?? areaData.totalVisits ?? 0);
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
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-gray-500" />
              <span>Total Views</span>
              <HelpTip text="Total times pages in this section were opened (uses the higher of GA4 or instant live site logs)." />
            </p>
            <p className="text-xl font-semibold text-gray-900 font-mono mt-1">
              {displayViews.toLocaleString()}
              {(areaData.selfViews || 0) > 0 && (
                <span className="ml-1.5 text-xs font-normal text-gray-500">
                  ({areaData.selfViews} self)
                </span>
              )}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {Number(areaData.liveLogVisits ?? areaData.totalVisits ?? 0).toLocaleString()} external logs
            </p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-gray-500" />
              <span>Unique Visitors</span>
              <HelpTip text="Distinct people who visited this section (multiple page opens by the same person count as 1)." />
            </p>
            <p className="text-xl font-semibold text-gray-900 font-mono mt-1">{displayVisitors.toLocaleString()}</p>
            <p className="text-xs text-gray-500 mt-0.5">Distinct people</p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center">
              <span>🔐 Reg / Guest</span>
              <HelpTip text="Visits from logged-in members vs unregistered guests browsing without an account." />
            </p>
            <p className="text-lg font-semibold text-gray-900 font-mono mt-1">
              {areaData.registeredVisits || 0} / {areaData.guestVisits || 0}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Registered vs guest</p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-gray-500" />
              <span>Top Source</span>
              <HelpTip text="Primary app or channel (Google, WhatsApp, Instagram, Direct) bringing visitors into this section." />
            </p>
            <p className="text-base font-semibold text-gray-900 mt-1 truncate" title={areaData.topSource}>
              {areaData.topSource || "—"}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Primary origin</p>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-300">
            <p className="text-xs text-gray-600 font-medium flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5 text-gray-500" />
              <span>Browser · Mobile</span>
              <HelpTip text="Most used browser (including WhatsApp/Instagram in-app browsers) and mobile share." />
            </p>
            <p className="text-base font-semibold text-gray-900 mt-1 truncate" title={areaData.topBrowser}>
              {areaData.topBrowser || "—"} · {areaData.mobilePct || 0}%
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Device &amp; browser</p>
          </div>
        </div>
      </div>

      {/* SECTION-SPECIFIC ANALYTICS SLOT (FUNNELS, SEARCH DEMAND, LEADERBOARDS, ETC.) */}
      {children}

      {/* RARE / DIAGNOSTIC TOGGLES (COLLAPSED BY DEFAULT FOR CLEAN DAILY SCANNING) */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setShowDiagnostics((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:border-gray-900 text-xs font-medium text-gray-800 cursor-pointer transition shadow-2xs"
        >
          <span>🌐 {showDiagnostics ? "Hide" : "Show"} {areaName} Source, Browser &amp; Top URLs</span>
          {showDiagnostics ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setShowJourneys((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:border-gray-900 text-xs font-medium text-gray-800 cursor-pointer transition shadow-2xs"
        >
          <span>👀 {showJourneys ? "Hide" : "Show"} Live Visitor Log ({scopedJourneys.length})</span>
          {showJourneys ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {showDiagnostics && (
        <>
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
                <p className="text-xs text-gray-500 mt-0.5">Chrome, Safari &amp; WhatsApp/Instagram in-app browsers inside {areaName}</p>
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

          {/* PAGES OPENED INSIDE THIS SECTION */}
          <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
            <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">📄 Top URLs Logged in {areaName}</h3>
                <p className="text-xs text-gray-500 mt-0.5">Exact paths visited in this section</p>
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
        </>
      )}

      {/* SCOPED LIVE VISITOR JOURNEYS (COLLAPSED BY DEFAULT) */}
      {showJourneys && (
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
      )}
    </div>
  );
}

export function SectionPagesBreakdownCard({
  rows,
  emoji = "🔎",
  title,
  subtitle,
  entityLabel = "pages",
  searchPlaceholder = "Search name, city, or URL...",
  daysLabel,
  emptyText = "No individual page visits recorded in this period yet.",
}: {
  rows: any[];
  emoji?: string;
  title: string;
  subtitle?: string;
  entityLabel?: string;
  searchPlaceholder?: string;
  daysLabel?: string;
  emptyText?: string;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyViewed, setOnlyViewed] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(25);

  const list = Array.isArray(rows) ? rows : [];
  const viewedCount = useMemo(
    () => list.filter((r) => Number(r.views || 0) > 0 || Number(r.selfViews || 0) > 0).length,
    [list]
  );
  const totalViews = useMemo(() => list.reduce((sum, r) => sum + Number(r.views || 0), 0), [list]);

  // If user searches or no items were viewed yet, let them see matching items cleanly
  const effectiveOnlyViewed = onlyViewed && viewedCount > 0 && !searchQuery.trim();

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((r) => {
      if (effectiveOnlyViewed && Number(r.views || 0) <= 0 && Number(r.selfViews || 0) <= 0) return false;
      if (q) {
        const hay = `${r.title || r.name || ""} ${r.subtitle || r.location || ""} ${r.path || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [list, searchQuery, effectiveOnlyViewed]);

  const visibleRows = filtered.slice(0, visibleLimit);

  return (
    <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
      <div className="bg-[#14171d] px-4 sm:px-5 py-3.5 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-100 flex items-center gap-2">
            <span>
              {emoji} {title}
            </span>
          </h3>
          {subtitle && <p className="text-xs text-gray-300 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-100">
            {list.length} {entityLabel}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-100">
            👁️ {viewedCount} visited ({totalViews.toLocaleString()} views)
          </span>
        </div>
      </div>

      <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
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
        <div className="flex bg-white border border-gray-300 p-0.5 rounded-xl text-xs self-start">
          <button
            type="button"
            onClick={() => {
              setOnlyViewed(true);
              setVisibleLimit(25);
            }}
            className={`px-2.5 py-1 rounded-lg cursor-pointer ${effectiveOnlyViewed ? "bg-gray-900 text-white font-medium" : "text-gray-600 hover:text-black"}`}
          >
            Visited in {daysLabel || "Period"} ({viewedCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setOnlyViewed(false);
              setVisibleLimit(25);
            }}
            className={`px-2.5 py-1 rounded-lg cursor-pointer ${!effectiveOnlyViewed ? "bg-gray-900 text-white font-medium" : "text-gray-600 hover:text-black"}`}
          >
            All ({list.length})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
            <tr>
              <th className="py-2.5 px-3 w-10">#</th>
              <th className="py-2.5 px-3">Name / Page</th>
              <th className="py-2.5 px-3 text-right">
                Total Views
                <HelpTip text="Total times this page was opened in the selected timeline." />
              </th>
              <th className="py-2.5 px-3 text-right">
                Unique People
                <HelpTip text="Number of distinct visitors who opened this page." />
              </th>
              <th className="py-2.5 px-3">Top Source · Browser</th>
              <th className="py-2.5 px-3 text-right">Last Visited (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-gray-500">
                  {emptyText}
                </td>
              </tr>
            ) : (
              visibleRows.map((row: any, idx: number) => {
                const label = row.name || row.title || row.path;
                const sub = row.location || row.subtitle || row.path;
                return (
                  <tr key={row.id || row.path || idx} className="hover:bg-gray-50">
                    <td className="py-2.5 px-3 font-mono text-gray-400">{idx + 1}</td>
                    <td className="py-2.5 px-3 max-w-[320px]">
                      <a
                        href={row.path || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-gray-900 hover:underline inline-flex items-center gap-1 max-w-full"
                        title={label}
                      >
                        <span className="truncate">{label}</span>
                        <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />
                      </a>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-500">
                        {sub && sub !== label && <span className="truncate">{sub}</span>}
                        {row.isClaimed && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            Claimed
                          </span>
                        )}
                        {row.isComingSoon && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-50 text-amber-800 border border-amber-200 shrink-0 font-semibold">
                            Coming Soon
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold ${
                          Number(row.views || 0) > 0
                            ? "bg-gray-900 text-white"
                            : "bg-gray-100 text-gray-500 border border-gray-200"
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        {Number(row.views || 0).toLocaleString()}
                      </span>
                      {Number(row.selfViews || 0) > 0 && (
                        <span className="ml-1.5 text-[11px] text-gray-500">
                          ({Number(row.selfViews).toLocaleString()} self)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-700">
                      {Number(row.uniqueViewers || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-gray-600">
                      {Number(row.trackedVisits || 0) > 0 ? (
                        <>
                          <span className="font-medium text-gray-900 block">{row.topSource}</span>
                          <span className="text-gray-500">{row.topBrowser}</span>
                        </>
                      ) : Number(row.views || 0) > 0 ? (
                        <span className="text-gray-500">GA4</span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-500 whitespace-nowrap">
                      {row.lastVisited ? formatDateTimeIST(row.lastVisited) : <span className="text-gray-300">—</span>}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > 0 && visibleLimit < filtered.length && (
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-600">
          <span>
            Showing <strong>{visibleRows.length}</strong> of <strong>{filtered.length}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 25)}
              className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 hover:border-gray-900 font-medium text-gray-900 cursor-pointer"
            >
              Show 25 More
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(filtered.length)}
              className="px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-black font-medium cursor-pointer"
            >
              Show All ({filtered.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
