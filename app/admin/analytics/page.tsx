"use client";
import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { 
  Sparkles, 
  MapPin, 
  ArrowRight, 
  ArrowDown, 
  UserPlus, 
  Building2, 
  Bell, 
  ShieldCheck, 
  Trophy, 
  Lock, 
  CheckCircle2, 
  TrendingDown, 
  TrendingUp, 
  Flame, 
  Zap,
  Info,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import QuizAnalyticsTab from "@/components/admin/QuizAnalyticsTab";
import SectionAnalyticsShell, {
  TrendBadge,
  calcPeriodDelta,
} from "@/components/admin/SectionAnalyticsShell";
import ButtonsAndInquiriesTab from "@/components/admin/ButtonsAndInquiriesTab";
import JobsPostsPerformanceCard from "@/components/admin/JobsPostsPerformanceCard";
import {
  InternshipsSectionTab,
  CompaniesSectionTab,
  InstitutionsSectionTab,
  ExamResourcesSectionTab,
  ResourcesCommunitySectionTab,
} from "@/components/admin/DomainSectionTabs";
import { getClubbedPositionInfo } from "@/utils/positionNormalize";

const getPeriodLabel = (d: string) =>
  d === "today"
    ? "Today (since 12 AM)"
    : d === "1h"
    ? "the last hour"
    : d === "1"
    ? "the last 24 hours"
    : d === "3"
    ? "the last 3 days"
    : d === "7"
    ? "the last 7 days"
    : d === "30"
    ? "the last 30 days"
    : d === "90"
    ? "the last 90 days"
    : d === "365"
    ? "the last year"
    : d === "this_month"
    ? "this month"
    : d === "last_month"
    ? "last month"
    : "this period";

const formatDuration = (seconds: any) => {
  const s = Number(seconds);
  if (!s) return "0s";
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
};

const ProgressBar = ({ value, max }: { value: number, max: number }) => (
  <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2">
    <div className="bg-black h-1.5 rounded-full" style={{ width: `${Math.min(100, Math.max(0, (value / max) * 100))}%` }}></div>
  </div>
);

// Reusable Information Tooltip Component with Mobile Tap / Desktop Hover Explanations
function InfoTooltip({
  text,
  position = "top",
}: {
  text: string;
  position?: "top" | "bottom" | "left" | "right";
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const [shiftX, setShiftX] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) {
      setShiftX(0);
      return;
    }

    // Auto-clamp inside viewport on mobile so tooltip never clips outside screen edges
    if (tooltipRef.current) {
      const rect = tooltipRef.current.getBoundingClientRect();
      const padding = 12;
      const vw = typeof window !== "undefined" ? window.innerWidth : 360;
      if (rect.left < padding) {
        setShiftX(padding - rect.left);
      } else if (rect.right > vw - padding) {
        setShiftX(vw - padding - rect.right);
      } else {
        setShiftX(0);
      }
    }

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [isOpen]);

  const isVertical = position === "top" || position === "bottom";

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center group/tip select-none ml-1.5 align-middle"
    >
      <button
        type="button"
        aria-label="More information"
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setIsOpen((prev) => !prev);
        }}
        className={`w-4 h-4 sm:w-3.5 sm:h-3.5 rounded-full flex items-center justify-center text-[10px] sm:text-[9px] font-bold transition-all cursor-pointer ${
          isOpen
            ? "bg-black text-white ring-2 ring-black/20"
            : "bg-gray-200/90 text-gray-500 hover:bg-black hover:text-white active:scale-95"
        }`}
      >
        ?
      </button>

      <span
        ref={tooltipRef}
        role="tooltip"
        onClick={(e) => e.stopPropagation()}
        style={
          isVertical && shiftX !== 0
            ? { transform: `translate(calc(-50% + ${shiftX}px), 0)` }
            : undefined
        }
        className={`absolute z-50 w-52 sm:w-64 max-w-[85vw] p-2.5 bg-gray-900/95 text-white text-[11px] font-normal rounded-xl shadow-2xl backdrop-blur-xs text-left leading-relaxed transition-all duration-150 animate-in fade-in zoom-in-95 ${
          isOpen
            ? "block pointer-events-auto"
            : "hidden group-hover/tip:block pointer-events-none"
        } ${
          position === "bottom"
            ? "top-full mt-2 left-1/2 -translate-x-1/2"
            : position === "right"
            ? "left-full ml-2 top-1/2 -translate-y-1/2"
            : position === "left"
            ? "right-full mr-2 top-1/2 -translate-y-1/2"
            : "bottom-full mb-2 left-1/2 -translate-x-1/2"
        }`}
      >
        <span className="block pr-3">{text}</span>
        {isOpen && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
            }}
            className="absolute top-1.5 right-1.5 text-gray-400 hover:text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/10 sm:hidden cursor-pointer"
            aria-label="Close tooltip"
          >
            ✕
          </button>
        )}
        <span
          style={
            isVertical && shiftX !== 0
              ? { left: `calc(50% - ${shiftX}px)` }
              : undefined
          }
          className={`absolute border-4 border-transparent ${
            position === "bottom"
              ? "bottom-full left-1/2 -translate-x-1/2 border-b-gray-900/95"
              : position === "right"
              ? "right-full top-1/2 -translate-y-1/2 border-r-gray-900/95"
              : position === "left"
              ? "left-full top-1/2 -translate-y-1/2 border-l-gray-900/95"
              : "top-full left-1/2 -translate-x-1/2 border-t-gray-900/95"
          }`}
        />
      </span>
    </span>
  );
}

// Reusable Vertical Bar Chart Component with Hover Tooltips & Responsive Axis
function VerticalBarChart({
  items,
  dataKey,
  colorClass,
  height = "h-28 sm:h-32",
  isPercentage = false,
  isDuration = false,
  showAxis = true,
}: {
  items: any[];
  dataKey: string;
  colorClass: string;
  height?: string;
  isPercentage?: boolean;
  isDuration?: boolean;
  showAxis?: boolean;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-gray-400">
        No breakdown data available for this timeframe
      </div>
    );
  }

  const values = items.map(item => Number(item[dataKey]) || 0);
  const max = Math.max(...values, 1);

  return (
    <div className="w-full">
      <div className={`${height} flex items-end gap-1 sm:gap-1.5 px-1 py-1`}>
        {items.map((item, idx) => {
          const val = Number(item[dataKey]) || 0;
          const heightPct = Math.max(val > 0 ? 8 : 2, Math.round((val / max) * 100));
          const formattedVal = isDuration
            ? formatDuration(val)
            : isPercentage
            ? `${val}%`
            : val.toLocaleString();

          return (
            <div
              key={idx}
              className="flex-1 h-full flex flex-col justify-end items-center relative group min-w-[3px] cursor-pointer"
            >
              {/* Tooltip on hover */}
              <div className="absolute -top-9 bg-gray-900 text-white text-[10px] font-mono px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-all pointer-events-none shadow-xl z-30 whitespace-nowrap -translate-y-1 group-hover:translate-y-0">
                <span className="font-bold">{formattedVal}</span>
                <span className="text-gray-300 ml-1">({item.fullLabel || item.label})</span>
              </div>
              {/* Vertical Bar */}
              <div
                className={`w-full rounded-t-sm transition-all duration-300 ${colorClass} group-hover:opacity-80`}
                style={{ height: `${heightPct}%` }}
              ></div>
            </div>
          );
        })}
      </div>

      {showAxis && (
        <div className="flex justify-between text-[11px] text-gray-500 pt-2 border-t border-gray-100 font-mono mt-1 px-1">
          {items.length <= 14 ? (
            items.map((item, i) => (
              <span key={i} className="truncate text-center">
                {item.label}
              </span>
            ))
          ) : (
            <>
              <span>{items[0]?.label}</span>
              <span>{items[Math.floor(items.length * 0.25)]?.label}</span>
              <span>{items[Math.floor(items.length * 0.5)]?.label}</span>
              <span>{items[Math.floor(items.length * 0.75)]?.label}</span>
              <span>{items[items.length - 1]?.label}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MiniSparkBars({
  items,
  dataKey,
  colorClass,
}: {
  items: any[];
  dataKey: string;
  colorClass: string;
}) {
  if (!items || items.length === 0) return null;
  const values = items.map(item => Number(item[dataKey]) || 0);
  const max = Math.max(...values, 1);

  return (
    <div className="h-7 flex items-end gap-0.5 w-full mt-2.5 pt-1 border-t border-gray-100">
      {items.map((item, idx) => {
        const val = Number(item[dataKey]) || 0;
        const heightPct = Math.max(val > 0 ? 14 : 4, Math.round((val / max) * 100));
        return (
          <div
            key={idx}
            title={`${item.fullLabel || item.label}: ${val}`}
            className="flex-1 h-full flex flex-col justify-end items-center group relative min-w-[2px]"
          >
            <div
              className={`w-full rounded-t-xs ${colorClass} opacity-75 group-hover:opacity-100 transition-all`}
              style={{ height: `${heightPct}%` }}
            ></div>
          </div>
        );
      })}
    </div>
  );
}

// Comparison Bar Chart (Current Period vs. Preceding 5 Periods purely from Live Data)
function ComparisonBarChart({
  items,
  dataKey,
  colorClass,
  height = "h-28 sm:h-32",
  isPercentage = false,
  isDuration = false,
}: {
  items: any[];
  dataKey: string;
  colorClass: string;
  height?: string;
  isPercentage?: boolean;
  isDuration?: boolean;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="h-28 flex items-center justify-center text-xs text-gray-400">
        No live comparison data available
      </div>
    );
  }

  const values = items.map(item => Number(item[dataKey]) || 0);
  const max = Math.max(...values, 1);
  const allZero = values.every(v => v === 0);

  if (allZero) {
    return (
      <div className="h-28 flex flex-col items-center justify-center text-center text-xs text-gray-400 p-2">
        <span>No historical data recorded for this range</span>
        <span className="text-[10px] text-gray-300 mt-0.5">Live tracking active for current periods</span>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className={`${height} flex items-end justify-between gap-2.5 sm:gap-3 px-2 py-1`}>
        {items.map((item, idx) => {
          const val = Number(item[dataKey]) || 0;
          const isCur = Boolean(item.isCurrent);
          const heightPct = Math.max(val > 0 ? 10 : 3, Math.round((val / max) * 100));
          const formattedVal = isDuration
            ? formatDuration(val)
            : isPercentage
            ? `${val}%`
            : val.toLocaleString();

          return (
            <div
              key={idx}
              className="flex-1 h-full flex flex-col justify-end items-center relative group min-w-[22px] cursor-pointer"
            >
              {/* Tooltip on hover */}
              <div className="absolute -top-9 bg-gray-900 text-white text-[10px] font-mono px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-all pointer-events-none shadow-xl z-30 whitespace-nowrap -translate-y-1 group-hover:translate-y-0">
                <span className="font-bold">{formattedVal}</span>
                <span className="text-gray-300 ml-1">({item.fullLabel || item.label})</span>
              </div>
              {/* Value indicator on top of bar on hover */}
              <span className="text-[10px] font-bold text-gray-700 mb-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                {formattedVal}
              </span>
              {/* Comparison Bar */}
              <div
                className={`w-full rounded-t-md transition-all duration-300 ${
                  isCur ? `${colorClass} ring-1 ring-black/10 shadow-xs` : "bg-gray-300 hover:bg-gray-400"
                }`}
                style={{ height: `${heightPct}%` }}
              ></div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-[11px] text-gray-500 pt-1.5 border-t border-gray-100 font-mono mt-1 px-1">
        {items.map((item, idx) => (
          <span
            key={idx}
            className={`text-center truncate ${
              item.isCurrent ? "font-bold text-gray-900" : "text-gray-500"
            }`}
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [days, setDays] = useState("today");
  const [pageTab, setPageTab] = useState<"all" | "main" | "jobs" | "companies">("all");
  const [listingMode, setListingMode] = useState<"top" | "recent">("recent");
  const [filterAdminShares, setFilterAdminShares] = useState(false);
  const [trafficTab, setTrafficTab] = useState<"outside" | "inside">("outside");
  const [pageMode, setPageMode] = useState<"views" | "landing">("views");
  const [gscData, setGscData] = useState<any>(null);
  const [gscLoading, setGscLoading] = useState(false);
  const [gscTab, setGscTab] = useState<"keywords" | "pages">("keywords");
  const [visibleGscKeywordsCount, setVisibleGscKeywordsCount] = useState(10);
  const [visibleGscPagesCount, setVisibleGscPagesCount] = useState(10);
  const [firmLeaderboardMode, setFirmLeaderboardMode] = useState<"trending" | "overall">("trending");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [geoTab, setGeoTab] = useState<"countries" | "cities">("countries");
  const [selectedOverviewMetric, setSelectedOverviewMetric] = useState<
    "activeUsers" | "sessions" | "pageViews" | "avgSessionDuration" | "bounceRate" | "totalActions"
  >("activeUsers");
  const [selectedConversionMetric, setSelectedConversionMetric] = useState<
    "applyClicks" | "emailClicks" | "contactClicks" | "shareClicks" | "saveClicks"
  >("applyClicks");
  const [isCeoOrSuper, setIsCeoOrSuper] = useState(false);
  const [expandedSourceChannel, setExpandedSourceChannel] = useState<string | null>(null);
  type MainAnalyticsTab =
    | "overview"
    | "jobs"
    | "internships"
    | "companies"
    | "institutions"
    | "exams"
    | "quizzes"
    | "resources"
    | "buttons"
    | "growth";
  const MAIN_TAB_ORDER: MainAnalyticsTab[] = [
    "overview",
    "jobs",
    "internships",
    "companies",
    "institutions",
    "exams",
    "quizzes",
    "resources",
    "buttons",
    "growth",
  ];

  const [activeMainTab, setActiveMainTab] = useState<MainAnalyticsTab>(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (
        t === "jobs" ||
        t === "internships" ||
        t === "companies" ||
        t === "institutions" ||
        t === "exams" ||
        t === "quizzes" ||
        t === "resources" ||
        t === "buttons" ||
        t === "growth"
      ) {
        return t;
      }
      if (t === "inspection") return "buttons";
    }
    return "overview";
  });

  const AREA_TO_TAB_MAP: Record<string, MainAnalyticsTab> = {
    Homepage: "overview",
    Jobs: "jobs",
    Internships: "internships",
    Companies: "companies",
    Institutions: "institutions",
    "Exam Resources": "exams",
    Quizzes: "quizzes",
    "Resources & Community": "resources",
    "Buttons & Inquiries": "buttons",
  };

  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const touchStartRef = useRef<{ x: number; y: number; time: number; skip: boolean } | null>(null);

  const handleSwitchMainTab = (tab: MainAnalyticsTab) => {
    setActiveMainTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.pathname + url.search);
      if (window.scrollY > 180) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const stepMainTab = (direction: -1 | 1) => {
    const idx = MAIN_TAB_ORDER.indexOf(activeMainTab);
    const nextIdx = idx + direction;
    if (nextIdx >= 0 && nextIdx < MAIN_TAB_ORDER.length) {
      handleSwitchMainTab(MAIN_TAB_ORDER[nextIdx]);
    }
  };

  useEffect(() => {
    tabBtnRefs.current[activeMainTab]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeMainTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepMainTab(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepMainTab(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeMainTab]);

  const handleContentTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    let skip = Boolean(target?.closest("table, input, textarea, select, [data-no-tab-swipe='true']"));
    if (!skip && target) {
      let el: HTMLElement | null = target;
      while (el && el !== e.currentTarget) {
        if (el.scrollWidth > el.clientWidth + 8) {
          const style = window.getComputedStyle(el);
          if (style.overflowX === "auto" || style.overflowX === "scroll") {
            skip = true;
            break;
          }
        }
        el = el.parentElement;
      }
    }
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
      skip,
    };
  };

  const handleContentTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.skip || e.changedTouches.length !== 1) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = Date.now() - start.time;

    // Require clear horizontal swipe intent so normal vertical scrolling never switches tabs
    if (dt < 800 && Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) stepMainTab(1);
      else stepMainTab(-1);
    }
  };

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
      const role = (stored?.role || "").toLowerCase().replace(/[\s_]+/g, "");
      setIsCeoOrSuper(role === "ceo" || role === "superadmin");
    } catch (e) {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    setVisibleGscKeywordsCount(10);
    setVisibleGscPagesCount(10);

    async function fetchData() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/ga/report?days=${encodeURIComponent(days)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const text = await res.text();
        if (cancelled) return;
        let json;
        try {
          json = JSON.parse(text);
        } catch (e) {
          throw new Error("Failed to load analytics: " + text.slice(0, 50));
        }
        if (json.error) {
          setError(json.error);
        } else {
          setData(json);
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    async function fetchGsc() {
      setGscLoading(true);
      try {
        const res = await fetch(`/api/gsc/report?days=${encodeURIComponent(days)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const json = await res.json();
        if (!cancelled) {
          setGscData(json);
        }
      } catch (e: any) {
        if (e?.name !== "AbortError") {
          console.warn("GSC fetch error", e);
        }
      } finally {
        if (!cancelled) {
          setGscLoading(false);
        }
      }
    }

    fetchData();
    fetchGsc();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [days]);

  return (
    <div className="bg-[#e5e9f0] min-h-screen text-gray-950 font-sans">
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        
        {/* STICKY HEADER & TIMELINE CONTROLS */}
        <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md py-2.5 mb-4 sm:mb-5 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-gray-300 shadow-xs transition-all">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">Analytics</h1>
                  {data?.overview?.realtimeUsers !== undefined && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>{data.overview.realtimeUsers} Live</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 hidden sm:block">Real-time candidate traffic &amp; platform insights</p>
              </div>
            </div>

            {/* TIMELINE CONTROLS: CLEAN PILL BUTTONS ONLY */}
            <div className="flex items-center gap-1.5 bg-white/90 p-1 rounded-xl border border-gray-200/90 text-xs font-semibold shadow-xs overflow-x-auto max-w-full">
              {[
                { label: "Last Month", full: "Previous Month (Full English Calendar Month)", value: "last_month" },
                { label: "This Month", full: "This Month (1st till today)", value: "this_month" },
                { label: "Today", full: "Today (From 12:00 AM IST till now)", value: "today" },
                { label: "1h", full: "Last 1 Hour", value: "1h" },
                { label: "24h", full: "Last 24 Hours", value: "1" },
                { label: "7d", full: "Last 7 Days", value: "7" },
                { label: "30d", full: "Last 30 Days", value: "30" },
                { label: "90d", full: "Last 90 Days", value: "90" },
                { label: "1y", full: "Last 365 Days", value: "365" },
                { label: "All", full: "All Time", value: "lifetime" },
              ].map(p => (
                <button
                  key={p.value}
                  type="button"
                  title={p.full}
                  onClick={() => setDays(p.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    days === p.value
                      ? "bg-black text-white shadow-xs"
                      : "text-gray-600 hover:text-black hover:bg-gray-100"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* 10 DIRECT TOP-LEVEL TABS (WRAP CLEANLY ON DESKTOP/TABLET; SCROLL + SWIPE ON MOBILE) */}
          <div className="flex items-start justify-between gap-2 mt-2.5 pt-2.5 border-t border-gray-200">
            <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible max-w-full flex-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {[
                { id: "overview" as const, icon: "📊", label: "Overview" },
                { id: "jobs" as const, icon: "💼", label: "Jobs" },
                { id: "internships" as const, icon: "🎓", label: "Internships" },
                { id: "companies" as const, icon: "🏢", label: "Companies" },
                { id: "institutions" as const, icon: "🏛️", label: "Institutions" },
                { id: "exams" as const, icon: "📝", label: "Exam Resources" },
                { id: "quizzes" as const, icon: "🧩", label: "Quizzes" },
                { id: "resources" as const, icon: "📚", label: "Resources & Community" },
                { id: "buttons" as const, icon: "🖱️", label: "Buttons & Inquiries" },
                { id: "growth" as const, icon: "🚀", label: "Growth & SEO" },
              ].map((t) => (
                <button
                  key={t.id}
                  ref={(el) => { tabBtnRefs.current[t.id] = el; }}
                  type="button"
                  onClick={() => handleSwitchMainTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    activeMainTab === t.id
                      ? "bg-white text-gray-950 font-semibold border border-gray-900 border-b-[3px] shadow-xs"
                      : "bg-gray-100 text-gray-700 font-medium border border-gray-300 hover:text-black hover:bg-gray-200/70"
                  }`}
                >
                  <span>{t.icon}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* DESKTOP / LAPTOP ARROW NAVIGATION CONTROLS */}
            <div className="hidden sm:flex items-center gap-1 bg-gray-100 px-1.5 py-1 rounded-xl border border-gray-300 shrink-0">
              <button
                type="button"
                onClick={() => stepMainTab(-1)}
                disabled={MAIN_TAB_ORDER.indexOf(activeMainTab) === 0}
                title="Previous tab (Left Arrow ←)"
                aria-label="Previous analytics tab"
                className="p-1 rounded-lg text-gray-700 hover:bg-gray-100 hover:text-black disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono font-bold text-gray-500 px-1 select-none">
                {MAIN_TAB_ORDER.indexOf(activeMainTab) + 1}/{MAIN_TAB_ORDER.length}
              </span>
              <button
                type="button"
                onClick={() => stepMainTab(1)}
                disabled={MAIN_TAB_ORDER.indexOf(activeMainTab) === MAIN_TAB_ORDER.length - 1}
                title="Next tab (Right Arrow →)"
                aria-label="Next analytics tab"
                className="p-1 rounded-lg text-gray-700 hover:bg-gray-100 hover:text-black disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {loading && !data ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black"></div>
          </div>
        ) : error && !data ? (
          <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-2xl shadow-sm">
            <h3 className="font-bold mb-2">Failed to load analytics</h3>
            <p className="text-sm">{error}</p>
          </div>
        ) : data ? (
          <div
            className="relative"
            onTouchStart={handleContentTouchStart}
            onTouchEnd={handleContentTouchEnd}
          >
            {/* Simple loading circle in front while dimmer analytics update in background */}
            {loading && (
              <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
                <div className="p-3.5 bg-white/90 backdrop-blur-xs rounded-full shadow-md border border-gray-100">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-black border-t-transparent"></div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold mb-4">
                Failed to refresh: {error}
              </div>
            )}

            <div className={`space-y-4 sm:space-y-5 transition-opacity duration-300 ${loading ? "opacity-30 pointer-events-none" : "opacity-100"}`}>

            {/* MOBILE SWIPE BAR HINT & STEP INDICATORS */}
            <div className="sm:hidden flex items-center justify-between text-[11px] text-gray-400 font-medium px-1 -mt-1">
              <button
                type="button"
                onClick={() => stepMainTab(-1)}
                disabled={MAIN_TAB_ORDER.indexOf(activeMainTab) === 0}
                className="flex items-center gap-0.5 text-gray-500 disabled:opacity-30"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <span className="flex items-center gap-1.5">
                {MAIN_TAB_ORDER.map((tabId) => (
                  <span
                    key={tabId}
                    className={`h-1.5 rounded-full transition-all ${
                      activeMainTab === tabId ? "w-4 bg-black" : "w-1.5 bg-gray-300"
                    }`}
                  />
                ))}
                <span className="ml-1 text-[10px]">Swipe to switch</span>
              </span>
              <button
                type="button"
                onClick={() => stepMainTab(1)}
                disabled={MAIN_TAB_ORDER.indexOf(activeMainTab) === MAIN_TAB_ORDER.length - 1}
                className="flex items-center gap-0.5 text-gray-500 disabled:opacity-30"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeMainTab === "quizzes" ? (
              <SectionAnalyticsShell
                emoji="🧩"
                title="Quizzes & Players"
                subtitle="Traffic sources, browsers, gameplay drop-off, per-quiz scores & registration OTP funnel"
                areaName="Quizzes"
                siteInspection={data.siteInspection}
                gaSectionStats={{
                  views: (data.pages || [])
                    .filter((p: any) => String(p.path || "").startsWith("/quizzes"))
                    .reduce((s: number, p: any) => s + (Number(p.views) || 0), 0),
                }}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              >
                <QuizAnalyticsTab
                  quizAnalytics={data.quizAnalytics}
                  gaQuizEvents={data.conversions?.funnels?.quizzes}
                />
              </SectionAnalyticsShell>
            ) : activeMainTab === "internships" ? (
              <InternshipsSectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "companies" ? (
              <CompaniesSectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "institutions" ? (
              <InstitutionsSectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "exams" ? (
              <ExamResourcesSectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "resources" ? (
              <ResourcesCommunitySectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "buttons" ? (
              <ButtonsAndInquiriesTab
                siteInspection={data.siteInspection}
                conversions={data.conversions}
                verificationStats={data.verificationStats}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : (
            <>
            {activeMainTab === "overview" && (
            /* TAB 1: OVERVIEW, TRAFFIC & SEO — 6-NUMBER QUICK PULSE + GA ENGAGEMENT KPIs + SPLIT-SCREEN CHARTS */
            <div className="space-y-4">
              {/* ROW 1: 6-NUMBER CROSS-PLATFORM QUICK PULSE STRIP */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {/* 1. Realtime */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs relative flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse"></div>
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Realtime
                        <InfoTooltip text="Active candidates and visitors currently browsing the platform in real-time." position="bottom" />
                      </h3>
                    </div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">{data.overview.realtimeUsers}</p>
                  </div>
                  <div className="mt-2 text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded w-fit">
                    Active now
                  </div>
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-green-500 rounded-b-2xl"></div>
                </div>

                {/* 2. Active Users (Also selects Breakdown Chart metric) */}
                <div
                  onClick={() => setSelectedOverviewMetric("activeUsers")}
                  title="Click to inspect Active Users breakdown chart below"
                  className={`cursor-pointer bg-white p-4 sm:p-5 rounded-2xl border transition-all hover:shadow-sm flex flex-col justify-between ${
                    selectedOverviewMetric === "activeUsers"
                      ? "border-black ring-2 ring-black/10 shadow-xs"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Active Users
                        <InfoTooltip text="Unique visitors who actively browsed or interacted with the site during the selected timeframe." position="bottom" />
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-2xl sm:text-3xl font-semibold text-gray-900 font-mono">{data.overview.activeUsers}</p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "activeUsers")} />
                    </div>
                  </div>
                  <MiniSparkBars items={data.chartSeries?.items} dataKey="activeUsers" colorClass="bg-blue-600" />
                </div>

                {/* 3. Job Actions */}
                <button
                  type="button"
                  onClick={() => handleSwitchMainTab("jobs")}
                  title="Open Jobs & Hiring"
                  className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-gray-300 hover:border-gray-900 shadow-xs flex flex-col justify-between transition hover:shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">⚡ Job Actions</h3>
                      <span className="text-xs text-gray-700 font-semibold">&rarr;</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-2xl sm:text-3xl font-semibold text-gray-900 font-mono">
                        {(data.conversions?.applyClicks || 0) + (data.conversions?.emailClicks || 0) + (data.conversions?.contactClicks || 0)}
                      </p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "totalActions")} />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 truncate">
                    {data.conversions?.shareClicks || 0} shares · {data.conversions?.saveClicks || 0} saves →
                  </p>
                </button>

                {/* 4. On-Site Searches */}
                <button
                  type="button"
                  onClick={() => handleSwitchMainTab("jobs")}
                  title="Open Jobs & Hiring"
                  className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 hover:border-gray-300 shadow-xs flex flex-col justify-between transition hover:shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Job Searches</h3>
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">{data.searches?.totalCount || 0}</p>
                  </div>
                  <p className="text-[11px] text-amber-700 font-medium mt-2 truncate">
                    {data.searches?.zeroResults?.length || 0} missing roles →
                  </p>
                </button>

                {/* 5. New Signups */}
                <button
                  type="button"
                  onClick={() => handleSwitchMainTab("growth")}
                  title="Open Growth & Funnels"
                  className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 hover:border-gray-300 shadow-xs flex flex-col justify-between transition hover:shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">New Signups</h3>
                      <span className="w-2 h-2 rounded-full bg-purple-600"></span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                      {data.conversions?.funnels?.registration?.actualProfiles || 0}
                    </p>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-2 truncate">
                    {data.conversions?.funnels?.postJob?.published || 0} jobs · {data.conversions?.funnels?.claimStudio?.submits || 0} claims →
                  </p>
                </button>

                {/* 6. Quiz Plays */}
                <button
                  type="button"
                  onClick={() => handleSwitchMainTab("quizzes")}
                  title="Open Quizzes & Players"
                  className="text-left bg-rose-50/40 p-4 sm:p-5 rounded-2xl border border-rose-200/80 hover:border-rose-300 shadow-xs flex flex-col justify-between transition hover:shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-bold text-rose-800 uppercase tracking-wider">Quiz Plays</h3>
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-rose-950">
                      {data.quizAnalytics?.summary?.totalTried ?? data.conversions?.funnels?.quizzes?.starts ?? 0}
                    </p>
                  </div>
                  <p className="text-[11px] text-rose-700 font-medium mt-2 truncate">
                    {data.quizAnalytics?.summary?.totalCompleted ?? data.conversions?.funnels?.quizzes?.completions ?? 0} done · {data.quizAnalytics?.summary?.completionRate ?? data.conversions?.funnels?.quizzes?.completionRate ?? 0}% →
                  </p>
                </button>
              </div>

              {/* ROW 2: GA4 TRAFFIC ENGAGEMENT METRICS (CLICK TO SWITCH CHART BELOW) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {/* Total Sessions */}
                <div
                  onClick={() => setSelectedOverviewMetric("sessions")}
                  className={`cursor-pointer bg-white p-4 sm:p-5 rounded-2xl border transition-all hover:shadow-sm flex flex-col justify-between ${
                    selectedOverviewMetric === "sessions"
                      ? "border-black ring-2 ring-black/10 shadow-xs"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Sessions
                        <InfoTooltip text="Total browsing sessions initiated by visitors. A session expires after 30 minutes of inactivity." position="bottom" />
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-2xl sm:text-3xl font-semibold text-gray-900 font-mono">{data.overview.sessions}</p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "sessions")} />
                    </div>
                  </div>
                  <MiniSparkBars items={data.chartSeries?.items} dataKey="sessions" colorClass="bg-indigo-600" />
                </div>

                {/* Page Views */}
                <div
                  onClick={() => setSelectedOverviewMetric("pageViews")}
                  className={`cursor-pointer bg-white p-4 sm:p-5 rounded-2xl border transition-all hover:shadow-sm flex flex-col justify-between ${
                    selectedOverviewMetric === "pageViews"
                      ? "border-black ring-2 ring-black/10 shadow-xs"
                      : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Page Views
                        <InfoTooltip text="Total number of web pages viewed across Trapped Into Architecture in this timeframe." position="bottom" />
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-purple-600"></span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-2xl sm:text-3xl font-semibold text-gray-900 font-mono">{data.overview.pageViews}</p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "pageViews")} />
                    </div>
                  </div>
                  <MiniSparkBars items={data.chartSeries?.items} dataKey="pageViews" colorClass="bg-purple-600" />
                </div>

                {/* Avg Session */}
                <div
                  onClick={() => setSelectedOverviewMetric("avgSessionDuration")}
                  className={`cursor-pointer bg-white p-4 sm:p-5 rounded-2xl border transition-all hover:shadow-sm flex flex-col justify-between ${
                    selectedOverviewMetric === "avgSessionDuration"
                      ? "border-black ring-2 ring-black/10 shadow-xs"
                      : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Avg Session
                        <InfoTooltip text="Average amount of time visitors spend exploring pages, jobs, and studios per session." position="bottom" />
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-2xl sm:text-3xl font-semibold text-gray-900 font-mono">{formatDuration(data.overview.avgSessionDuration)}</p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "avgSessionDuration")} />
                    </div>
                  </div>
                  <MiniSparkBars items={data.chartSeries?.items} dataKey="avgSessionDuration" colorClass="bg-amber-500" />
                </div>

                {/* Bounce Rate */}
                <div
                  onClick={() => setSelectedOverviewMetric("bounceRate")}
                  className={`cursor-pointer bg-white p-4 sm:p-5 rounded-2xl border transition-all hover:shadow-sm flex flex-col justify-between ${
                    selectedOverviewMetric === "bounceRate"
                      ? "border-black ring-2 ring-black/10 shadow-xs"
                      : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Bounce Rate
                        <InfoTooltip text="Percentage of visitors who left after viewing only a single page without further interaction." position="bottom" />
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-2xl sm:text-3xl font-semibold text-gray-900 font-mono">{data.overview.bounceRate || "0%"}</p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "bounceRate", true)} />
                    </div>
                  </div>
                  <MiniSparkBars items={data.chartSeries?.items} dataKey="bounceRate" colorClass="bg-rose-500" />
                </div>
              </div>

              {/* EXPANDED SPLIT-SCREEN CHARTS: BREAKDOWN (LEFT) vs COMPARISON (RIGHT) */}
              {data.chartSeries?.items && data.chartSeries.items.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  
                  {/* LEFT: Detailed Breakdown (7 Cols) */}
                  <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              selectedOverviewMetric === "activeUsers"
                                ? "bg-blue-600"
                                : selectedOverviewMetric === "sessions"
                                ? "bg-indigo-600"
                                : selectedOverviewMetric === "pageViews"
                                ? "bg-purple-600"
                                : selectedOverviewMetric === "avgSessionDuration"
                                ? "bg-amber-500"
                                : selectedOverviewMetric === "bounceRate"
                                ? "bg-rose-500"
                                : "bg-emerald-600"
                            }`}
                          ></span>
                          <h3 className="font-bold text-sm sm:text-base text-gray-900 flex items-center">
                            <span>
                              {selectedOverviewMetric === "activeUsers"
                                ? "Active Users Breakdown"
                                : selectedOverviewMetric === "sessions"
                                ? "Sessions Breakdown"
                                : selectedOverviewMetric === "pageViews"
                                ? "Page Views Breakdown"
                                : selectedOverviewMetric === "avgSessionDuration"
                                ? "Avg Duration Breakdown"
                                : selectedOverviewMetric === "bounceRate"
                                ? "Bounce Rate Breakdown"
                                : "Actions Breakdown"}
                            </span>
                            <InfoTooltip text="Granular breakdown of the selected metric across consecutive intervals (e.g., minute-by-minute, hour-by-hour, day-by-day)." />
                          </h3>
                          <span className="text-[11px] bg-black text-white px-2 py-0.5 rounded-full font-semibold">
                            {days === "last_month" ? "Last Month" : days === "this_month" ? "This Month" : days === "today" ? "Today" : days === "1h" ? "1 Hour" : days === "1" ? "24 Hours" : days === "3" ? "3 Days" : days === "7" ? "7 Days" : days === "30" ? "30 Days" : days === "90" ? "90 Days" : days === "365" ? "1 Year" : "All Time"}
                          </span>
                        </div>

                        {/* Metric Selector Tabs */}
                        <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-xs font-semibold overflow-x-auto max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                          {[
                            { key: "activeUsers", label: "Users" },
                            { key: "sessions", label: "Sessions" },
                            { key: "pageViews", label: "Views" },
                            { key: "avgSessionDuration", label: "Duration" },
                            { key: "bounceRate", label: "Bounce" },
                            { key: "totalActions", label: "Actions" },
                          ].map(m => (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => setSelectedOverviewMetric(m.key as any)}
                              className={`px-2 py-1 sm:px-2.5 rounded-md transition whitespace-nowrap cursor-pointer text-[11px] sm:text-xs ${
                                selectedOverviewMetric === m.key
                                  ? "bg-white text-gray-900 shadow-xs font-bold"
                                  : "text-gray-600 hover:text-black"
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <p className="text-[11px] text-gray-400 mt-1.5">
                        Granular interval distribution across the selected timeframe.
                      </p>
                    </div>

                    <div className="pt-3 pb-1">
                      <VerticalBarChart
                        items={data.chartSeries.items}
                        dataKey={selectedOverviewMetric}
                        colorClass={
                          selectedOverviewMetric === "activeUsers"
                            ? "bg-blue-600"
                            : selectedOverviewMetric === "sessions"
                            ? "bg-indigo-600"
                            : selectedOverviewMetric === "pageViews"
                            ? "bg-purple-600"
                            : selectedOverviewMetric === "avgSessionDuration"
                            ? "bg-amber-500"
                            : selectedOverviewMetric === "bounceRate"
                            ? "bg-rose-500"
                            : "bg-emerald-600"
                        }
                        isPercentage={selectedOverviewMetric === "bounceRate"}
                        isDuration={selectedOverviewMetric === "avgSessionDuration"}
                        height="h-28 sm:h-32"
                      />
                    </div>
                  </div>

                  {/* RIGHT: Period-over-Period Comparison (5 Cols) */}
                  <div className="lg:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between bg-gradient-to-b from-white to-gray-50/40">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Comparison</span>
                            {(() => {
                              const compItems = data.chartSeries?.comparison || [];
                              const cur = Number(compItems[compItems.length - 1]?.[selectedOverviewMetric] || 0);
                              const prev = Number(compItems[compItems.length - 2]?.[selectedOverviewMetric] || 0);
                              if (prev > 0) {
                                const diff = (((cur - prev) / prev) * 100).toFixed(1);
                                const isPos = Number(diff) >= 0;
                                return (
                                  <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${isPos ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                                    {isPos ? `+${diff}% ▲` : `${diff}% ▼`} vs prev
                                  </span>
                                );
                              }
                              return null;
                            })()}
                          </div>
                          <h3 className="font-bold text-sm sm:text-base text-gray-900 mt-0.5 flex items-center">
                            <span>Current vs Previous Periods</span>
                            <InfoTooltip text="Historical benchmark comparing the current period against preceding consecutive periods of equal length." />
                          </h3>
                        </div>
                        <span className="text-[10px] font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                          Live GA4
                        </span>
                      </div>

                      <p className="text-[11px] text-gray-400 mt-1.5">
                        Historical trend comparison against preceding consecutive periods.
                      </p>
                    </div>

                    <div className="pt-3 pb-1">
                      <ComparisonBarChart
                        items={data.chartSeries?.comparison || []}
                        dataKey={selectedOverviewMetric}
                        colorClass={
                          selectedOverviewMetric === "activeUsers"
                            ? "bg-blue-600"
                            : selectedOverviewMetric === "sessions"
                            ? "bg-indigo-600"
                            : selectedOverviewMetric === "pageViews"
                            ? "bg-purple-600"
                            : selectedOverviewMetric === "avgSessionDuration"
                            ? "bg-amber-500"
                            : selectedOverviewMetric === "bounceRate"
                            ? "bg-rose-500"
                            : "bg-emerald-600"
                        }
                        isPercentage={selectedOverviewMetric === "bounceRate"}
                        isDuration={selectedOverviewMetric === "avgSessionDuration"}
                        height="h-28 sm:h-32"
                      />
                    </div>
                  </div>

                </div>
              )}

              {/* ROW 3: MAIN TRAFFIC SOURCES ("FROM WHERE") + CLICKABLE SECTIONS DRAWER */}
              {(() => {
                const si = data.siteInspection || {};
                const ts = si.trafficSummary || {};
                const channelRows: any[] = si.channelToAreaBreakdown || [];
                const areaRows: any[] = si.areaAttribution || [];
                const overallBrowsers: any[] = si.overallBrowsers || [];
                const cs = si.contactServices || {};
                const regPct =
                  ts.totalPageVisits > 0
                    ? Math.round((ts.registeredVisits / ts.totalPageVisits) * 100)
                    : 0;

                return (
                  <>
                    {/* EXECUTIVE ATTRIBUTION SUMMARY STRIP */}
                    <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
                      <div className="bg-[#14171d] px-4 py-3 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm sm:text-base font-semibold text-gray-100">
                            🌐 Traffic Sources &amp; Sections Summary
                          </h2>
                          <p className="text-xs text-gray-300 mt-0.5">
                            Click <strong>Sections &darr;</strong> on any source or <strong>Open Tab &rarr;</strong> on any section
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-gray-200 font-mono">
                          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">
                            👤 {regPct}% Registered · {100 - regPct}% Guest
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">
                            📱 {ts.mobilePct || 0}% Mobile
                          </span>
                        </div>
                      </div>

                      {channelRows.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500">
                          Universal page-by-page origin tracking is active — channel attribution populates as new public visits arrive.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
                              <tr>
                                <th className="py-2.5 px-4">Traffic Source ("From Where")</th>
                                <th className="py-2.5 px-3 text-right">Tracked Visits</th>
                                <th className="py-2.5 px-3">Top Destinations Fed</th>
                                <th className="py-2.5 px-4 text-right">Inspect Sections</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {channelRows.map((ch: any) => {
                                const isOpen = expandedSourceChannel === ch.channel;
                                const topAreaObj = ch.areas?.[0];
                                const topAreaTab: MainAnalyticsTab =
                                  (topAreaObj && AREA_TO_TAB_MAP[topAreaObj.area]) || "overview";

                                return (
                                  <React.Fragment key={ch.channel}>
                                    <tr className="hover:bg-gray-50">
                                      <td className="py-3 px-4 font-semibold text-gray-900">{ch.channel}</td>
                                      <td className="py-3 px-3 text-right font-mono font-semibold text-gray-900">
                                        {ch.totalVisits.toLocaleString()}
                                      </td>
                                      <td className="py-3 px-3 text-gray-600">
                                        {(ch.areas || [])
                                          .slice(0, 3)
                                          .map((a: any) => `${a.area} (${a.count})`)
                                          .join(" · ") || "—"}
                                      </td>
                                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedSourceChannel(isOpen ? null : ch.channel)
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gray-900 text-xs font-medium text-gray-800 cursor-pointer"
                                        >
                                          {isOpen ? "Hide ↑" : "Sections ↓"}
                                        </button>
                                        {topAreaTab !== "overview" && (
                                          <button
                                            type="button"
                                            onClick={() => handleSwitchMainTab(topAreaTab)}
                                            className="px-2.5 py-1 rounded-lg bg-gray-900 text-white hover:bg-black text-xs font-medium cursor-pointer"
                                          >
                                            Top Tab &rarr;
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                    {isOpen && (
                                      <tr className="bg-gray-100/80 border-b border-gray-300">
                                        <td colSpan={4} className="px-4 py-3">
                                          <p className="text-xs font-semibold text-gray-800 mb-2">
                                            Sections receiving visits from {ch.channel} (click any to open its Tab):
                                          </p>
                                          <div className="flex flex-wrap gap-2">
                                            {(ch.areas || []).map((a: any) => {
                                              const targetTab = AREA_TO_TAB_MAP[a.area] || "overview";
                                              return (
                                                <button
                                                  key={a.area}
                                                  type="button"
                                                  onClick={() => handleSwitchMainTab(targetTab)}
                                                  className="px-3 py-1.5 rounded-lg bg-white border border-gray-400 hover:border-black text-xs font-medium text-gray-900 cursor-pointer"
                                                >
                                                  {a.area} · <span className="font-mono font-semibold">{a.count}</span> &rarr;
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* ROW 4: EVERY WEBSITE SECTION COMPARED SIDE-BY-SIDE WITH DIRECT -> TAB JUMP */}
                    <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
                      <div className="bg-gray-100 px-4 py-3 border-b border-gray-300 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                            🧭 Every Website Section Compared
                          </h2>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Views, unique visitors, top source, primary browser &amp; mobile % side by side — click <strong>Open Tab &rarr;</strong>
                          </p>
                        </div>
                        <span className="text-xs font-mono text-gray-600">{areaRows.length} active sections</span>
                      </div>

                      {areaRows.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500">
                          Section attribution appears automatically as visitors open Jobs, Internships, Companies, Institutions, Exams &amp; Quizzes.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-gray-100 border-b border-gray-300 text-gray-700 font-semibold">
                              <tr>
                                <th className="py-2.5 px-4">Website Section</th>
                                <th className="py-2.5 px-3 text-right">Tracked Views</th>
                                <th className="py-2.5 px-3 text-right">Visitors</th>
                                <th className="py-2.5 px-3 text-right">Reg / Guest</th>
                                <th className="py-2.5 px-3">Top Source</th>
                                <th className="py-2.5 px-3">Primary Browser</th>
                                <th className="py-2.5 px-3 text-right">Mobile</th>
                                <th className="py-2.5 px-4 text-right">Open Tab</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {areaRows.map((a: any) => {
                                const targetTab = AREA_TO_TAB_MAP[a.area];
                                return (
                                  <tr key={a.area} className="hover:bg-gray-50">
                                    <td className="py-3 px-4 font-semibold text-gray-900">{a.area}</td>
                                    <td className="py-3 px-3 text-right font-mono font-semibold text-gray-900">
                                      {(a.totalVisits || 0).toLocaleString()}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-gray-700">
                                      {(a.uniqueVisitors || 0).toLocaleString()}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-gray-700">
                                      {a.registeredVisits || 0} / {a.guestVisits || 0}
                                    </td>
                                    <td className="py-3 px-3 text-gray-800">{a.topSource || "—"}</td>
                                    <td className="py-3 px-3">
                                      <span className="inline-block px-2 py-0.5 rounded bg-gray-100 border border-gray-300 text-gray-800 font-medium">
                                        {a.topBrowser || "—"}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-gray-800">{a.mobilePct || 0}%</td>
                                    <td className="py-3 px-4 text-right whitespace-nowrap">
                                      {targetTab && targetTab !== "overview" ? (
                                        <button
                                          type="button"
                                          onClick={() => handleSwitchMainTab(targetTab)}
                                          className="px-2.5 py-1 rounded-lg bg-white border border-gray-400 hover:border-black text-xs font-medium text-gray-900 cursor-pointer"
                                        >
                                          Open Tab &rarr;
                                        </button>
                                      ) : (
                                        <span className="text-xs text-gray-400">Overview</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* ROW 5: QUICK BRIDGES — IN-APP BROWSERS, BUTTONS SUMMARY & SEO SNAPSHOT */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
                        <div className="bg-gray-100 px-4 py-3 border-b border-gray-300">
                          <h3 className="text-sm font-semibold text-gray-900">📱 Tracked Browsers (incl. In-App)</h3>
                        </div>
                        <div className="p-4 space-y-2 text-xs">
                          {overallBrowsers.length === 0 ? (
                            <p className="text-gray-500 py-3">In-app &amp; web browser split populates on new visits.</p>
                          ) : (
                            overallBrowsers.slice(0, 6).map((b: any) => (
                              <div key={b.label} className="flex justify-between items-center bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                                <span className="font-medium text-gray-900">{b.label}</span>
                                <span className="font-mono font-semibold text-gray-800">{b.count.toLocaleString()}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden flex flex-col justify-between">
                        <div>
                          <div className="bg-gray-100 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-gray-900">🖱️ Buttons &amp; Inquiries</h3>
                            <button
                              type="button"
                              onClick={() => handleSwitchMainTab("buttons")}
                              className="text-xs font-semibold text-gray-900 hover:underline cursor-pointer"
                            >
                              Open Tab &rarr;
                            </button>
                          </div>
                          <div className="p-4 space-y-2 text-xs">
                            <div className="flex justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <span>📌 Post a Job Actions</span>
                              <span className="font-mono font-semibold">{data.conversions?.funnels?.postJob?.published || 0} published</span>
                            </div>
                            <div className="flex justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <span>🔔 Job Alerts Subscribed</span>
                              <span className="font-mono font-semibold">{data.conversions?.funnels?.subscriptions?.completedSubscriptions || 0}</span>
                            </div>
                            <div className="flex justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <span>🧭 Navbar + Footer Clicks</span>
                              <span className="font-mono font-semibold">{(si.summary?.navClicks || 0) + (si.summary?.footerClicks || 0)}</span>
                            </div>
                            <div className="flex justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <span>📞 Direct Email / Call / WA</span>
                              <span className="font-mono font-semibold">
                                {(cs.directMailClicks || 0) + (cs.directPhoneClicks || 0) + (cs.directWhatsAppClicks || 0)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden flex flex-col justify-between">
                        <div>
                          <div className="bg-gray-100 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-gray-900">🔎 Google Search Summary</h3>
                            <button
                              type="button"
                              onClick={() => handleSwitchMainTab("growth")}
                              className="text-xs font-semibold text-gray-900 hover:underline cursor-pointer"
                            >
                              Full SEO &rarr;
                            </button>
                          </div>
                          <div className="p-4 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                                <p className="text-gray-500">Google Clicks</p>
                                <p className="text-lg font-semibold font-mono text-gray-900">{gscData?.totals?.clicks?.toLocaleString() || 0}</p>
                              </div>
                              <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                                <p className="text-gray-500">Impressions</p>
                                <p className="text-lg font-semibold font-mono text-gray-900">{gscData?.totals?.impressions?.toLocaleString() || 0}</p>
                              </div>
                            </div>
                            <div className="flex justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <span>Average CTR · Position</span>
                              <span className="font-mono font-semibold">{gscData?.totals?.ctr || "0%"} · #{gscData?.totals?.position || 0}</span>
                            </div>
                            <div className="flex justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <span>NATA Exam Prep Activity</span>
                              <span className="font-mono font-semibold">{si.summary?.examActivityCount || 0}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
            )}

            {activeMainTab === "growth" && (
            /* TAB 3: GROWTH & FUNNELS (PLATFORM ACTIONS, GUEST PROMPTS & 5 CONVERSION PIPELINES) */
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 pb-3.5 border-b border-gray-100">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
                    <span>🚀 Platform Growth &amp; Conversion Pipelines</span>
                    <InfoTooltip text="Cross-platform conversion flows: signups, employer job posts, alert subscriptions, studio claims, and quiz completions." />
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">Candidate signups, employer flows, alert leads, and total platform engagement actions</p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 bg-purple-100 text-purple-800 rounded-full w-fit">
                  5 Live Pipelines
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {/* Total Actions KPI */}
                <div
                  onClick={() => { setSelectedOverviewMetric("totalActions"); handleSwitchMainTab("overview"); }}
                  title="Click to inspect Total Actions trend chart in Overview, Traffic & SEO"
                  className="cursor-pointer bg-gradient-to-br from-white to-orange-50/40 p-4 sm:p-5 rounded-xl border border-orange-200/70 hover:border-orange-300 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-bold text-orange-700 uppercase tracking-wider flex items-center">
                        Total Platform Actions
                        <InfoTooltip text="Combined count of all engagement actions: applies, emails, WhatsApp calls, shares, bookmarks, and guest register prompts." position="bottom" />
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                      {((data.conversions?.applyClicks || 0) + (data.conversions?.emailClicks || 0) + (data.conversions?.contactClicks || 0) + (data.conversions?.shareClicks || 0) + (data.conversions?.saveClicks || 0) + (data.conversions?.guestRegisterClicks || 0))}
                    </p>
                  </div>
                  <MiniSparkBars items={data.chartSeries?.items} dataKey="totalActions" colorClass="bg-emerald-600" />
                </div>

                {/* Guest Register Prompt KPI */}
                <div className="bg-purple-50/60 p-4 sm:p-5 rounded-xl border border-purple-100/90 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-bold text-purple-900 uppercase tracking-wider flex items-center mb-1">
                      Guest Register Prompt
                      <InfoTooltip text="Unregistered visitors who clicked to register for an account after encountering job interaction prompts." />
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <p className="text-2xl sm:text-3xl font-black text-purple-950">{data.conversions?.guestRegisterClicks || 0}</p>
                      <span className="text-xs font-bold text-purple-700">clicked</span>
                    </div>
                  </div>
                  <div className="mt-2 pt-2 border-t border-purple-200/50 text-[11px] text-purple-900/80 flex items-center justify-between">
                    <span>{data.conversions?.guestPopupViews || 0} shown</span>
                    <span className="font-bold font-mono">
                      {((data.conversions?.guestPopupViews || 0) > 0 
                        ? (((data.conversions?.guestRegisterClicks || 0) / (data.conversions?.guestPopupViews || 1)) * 100).toFixed(1) 
                        : '0.0')}% conversion
                    </span>
                  </div>
                </div>
              </div>

              {/* CONVERSION & DROP-OFF FUNNELS (5 COMPACT CARDS) */}
              {(() => {
                const funnels = data.conversions?.funnels || {};
                const reg = funnels.registration || {};
                const post = funnels.postJob || {};
                const sub = funnels.subscriptions || {};
                const claim = funnels.claimStudio || {};
                const quiz = funnels.quizzes || {};

                return (
                  <div className="pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <span>Conversion &amp; Drop-off Funnels</span>
                        <span className="text-[10px] font-normal text-gray-400 font-mono">(5 Pipelines)</span>
                      </p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                        Drop-off Rates &amp; Completions
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                      {/* CARD 1: REGISTRATION */}
                      <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100/90 flex flex-col justify-between">
                        <div>
                          <span className="text-xs font-bold text-purple-900 uppercase tracking-wider flex items-center mb-1">
                            Registration Funnel
                            <InfoTooltip text="Tracks candidate registration from intent clicks across navbar/guest prompts to verified account creation." />
                          </span>
                          <div className="flex items-baseline gap-1.5">
                            <p className="text-2xl font-black text-purple-950">{reg.actualProfiles || 0}</p>
                            <span className="text-xs font-bold text-purple-700">created</span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-purple-200/50 text-[11px] text-purple-900/80 flex items-center justify-between">
                          <span>{reg.intentClicks || 0} intent clicks · {reg.formSubmits || 0} submits</span>
                          <span className="font-bold font-mono text-purple-800">{reg.dropOffRate || 0}% drop</span>
                        </div>
                      </div>

                      {/* CARD 2: POST A JOB (WITH GATE BREAKDOWN) */}
                      <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-100/90 flex flex-col justify-between">
                        <div>
                          <span className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center mb-1">
                            Post a Job Funnel
                            <InfoTooltip text="Tracks employers starting a job post vs published vacancies after passing login, Silver tier, and studio gates." />
                          </span>
                          <div className="flex items-baseline gap-1.5">
                            <p className="text-2xl font-black text-amber-950">{post.published || 0}</p>
                            <span className="text-xs font-bold text-amber-700">published</span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-2">
                            <span className="text-[10px] font-semibold bg-white/80 text-amber-900 px-1.5 py-0.5 rounded border border-amber-200/70">
                              {post.blockedUnauth || 0} unauth
                            </span>
                            <span className="text-[10px] font-semibold bg-white/80 text-amber-900 px-1.5 py-0.5 rounded border border-amber-200/70">
                              {post.blockedTier || 0} tier gate
                            </span>
                            <span className="text-[10px] font-semibold bg-white/80 text-amber-900 px-1.5 py-0.5 rounded border border-amber-200/70">
                              {post.blockedNoCompany || 0} no studio
                            </span>
                            <span className="text-[10px] font-semibold bg-white/80 text-amber-900 px-1.5 py-0.5 rounded border border-amber-200/70">
                              {post.formUnlocked || 0} unlocked
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-amber-200/50 text-[11px] text-amber-900/80 flex items-center justify-between">
                          <span>{post.totalInterest || 0} intent · {post.submits || 0} submits</span>
                          <span className="font-bold font-mono text-amber-800">{post.dropOffRate || 0}% drop</span>
                        </div>
                      </div>

                      {/* CARD 3: REGISTER YOUR PRACTICE */}
                      {(() => {
                        const rp = data.siteInspection?.registerPracticeFunnel || {};
                        return (
                          <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/90 flex flex-col justify-between">
                            <div>
                              <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider flex items-center mb-1">
                                Register Practice Funnel
                                <InfoTooltip text="Tracks studio owners visiting /companies/new, passing Silver 45% & duplicate checks, and registering a practice." />
                              </span>
                              <div className="flex items-baseline gap-1.5">
                                <p className="text-2xl font-black text-indigo-950">{rp.createdCount || 0}</p>
                                <span className="text-xs font-bold text-indigo-700">registered</span>
                              </div>
                              <div className="flex flex-wrap gap-1 mt-2">
                                <span className="text-[10px] font-semibold bg-white/80 text-indigo-900 px-1.5 py-0.5 rounded border border-indigo-200/70">
                                  {rp.unauthBlocked || 0} unauth
                                </span>
                                <span className="text-[10px] font-semibold bg-white/80 text-indigo-900 px-1.5 py-0.5 rounded border border-indigo-200/70">
                                  {rp.tierBlocked || 0} Silver gate
                                </span>
                                <span className="text-[10px] font-semibold bg-white/80 text-indigo-900 px-1.5 py-0.5 rounded border border-indigo-200/70">
                                  {rp.duplicateMatch || 0} dup firm
                                </span>
                              </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-indigo-200/50 text-[11px] text-indigo-900/80 flex items-center justify-between">
                              <span>{rp.pageViews || 0} views · {rp.submitAttempts || 0} submits</span>
                              <span className="font-bold font-mono text-indigo-800">
                                {rp.pageViews > 0 ? Math.max(0, Math.min(100, Math.round(((rp.pageViews - (rp.createdCount || 0)) / rp.pageViews) * 100))) : 0}% drop
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* CARD 4: STUDIO CLAIMS */}
                      <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/90 flex flex-col justify-between">
                        <div>
                          <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center mb-1">
                            Studio Claims
                            <InfoTooltip text="Firm owners clicking 'Claim this Studio', seeing logged-out auth prompts, and verifying OTP ownership." />
                          </span>
                          <div className="flex items-baseline gap-1.5">
                            <p className="text-2xl font-black text-blue-950">{claim.submits || 0}</p>
                            <span className="text-xs font-bold text-blue-700">claimed</span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-2">
                            <span className="text-[10px] font-semibold bg-white/80 text-blue-900 px-1.5 py-0.5 rounded border border-blue-200/70">
                              {data.siteInspection?.claimStudioFunnel?.loggedOutPrompts || 0} logged-out prompts
                            </span>
                            <span className="text-[10px] font-semibold bg-white/80 text-blue-900 px-1.5 py-0.5 rounded border border-blue-200/70">
                              {data.siteInspection?.claimStudioFunnel?.verifiedCount || 0} OTP verified
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-blue-200/50 text-[11px] text-blue-900/80 flex items-center justify-between">
                          <span>{claim.claimClicks || 0} claim clicks</span>
                          <span className="font-bold font-mono text-blue-800">{claim.dropOffRate || 0}% drop</span>
                        </div>
                      </div>

                      {/* CARD 5: ALERTS & SUBSCRIPTIONS */}
                      <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100/90 flex flex-col justify-between">
                        <div>
                          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center mb-1">
                            Alerts &amp; Subscriptions
                            <InfoTooltip text="Candidate clicks on job alert / briefing subscriptions vs verified audience leads." />
                          </span>
                          <div className="flex items-baseline gap-1.5">
                            <p className="text-2xl font-black text-emerald-950">{sub.completedSubscriptions || 0}</p>
                            <span className="text-xs font-bold text-emerald-700">subscribers</span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-emerald-200/50 text-[11px] text-emerald-900/80 flex items-center justify-between">
                          <span>{sub.alertClicks || 0} subscribe clicks</span>
                          <span className="font-bold font-mono text-emerald-800">{sub.dropOffRate || 0}% drop</span>
                        </div>
                      </div>

                      {/* CARD 6: QUIZZES */}
                      <div
                        onClick={() => handleSwitchMainTab("quizzes")}
                        className="bg-rose-50/50 p-4 rounded-xl border border-rose-100/90 flex flex-col justify-between cursor-pointer hover:border-rose-300 hover:shadow-xs transition"
                        title="Open Quizzes & Players Analytics"
                      >
                        <div>
                          <span className="text-xs font-bold text-rose-900 uppercase tracking-wider flex items-center justify-between mb-1">
                            <span className="flex items-center">
                              Quizzes Pipeline
                              <InfoTooltip text="Candidate quiz plays started vs final scorecards reached. Click to open full Quizzes & Players tab." />
                            </span>
                            <span className="text-[10px] font-bold text-rose-700 underline">Details →</span>
                          </span>
                          <div className="flex items-baseline gap-1.5">
                            <p className="text-2xl font-black text-rose-950">
                              {data.quizAnalytics?.summary?.totalCompleted ?? quiz.completions ?? 0}
                            </p>
                            <span className="text-xs font-bold text-rose-700">completed</span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-rose-200/50 text-[11px] text-rose-900/80 flex items-center justify-between">
                          <span>{data.quizAnalytics?.summary?.totalTried ?? quiz.starts ?? 0} plays started</span>
                          <span className="font-bold font-mono text-rose-800">
                            {data.quizAnalytics?.summary?.completionRate ?? quiz.completionRate ?? 0}% finished
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* CONTACT & SERVICE LEADS STRIP */}
                    {data.siteInspection?.contactServices && (
                      <div className="mt-4 pt-4 border-t border-gray-100">
                        <div className="flex items-center justify-between mb-2.5">
                          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                            Service Inquiries &amp; Direct Contacts
                          </p>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-gray-600">
                            <span>✉️ {data.siteInspection.contactServices.directMailClicks || 0} email</span>
                            <span>📞 {data.siteInspection.contactServices.directPhoneClicks || 0} call</span>
                            <span>💬 {data.siteInspection.contactServices.directWhatsAppClicks || 0} WA</span>
                          </div>
                        </div>
                        {(data.siteInspection.contactServices.services || []).length === 0 ? (
                          <p className="text-xs text-gray-400 italic py-2">
                            No service inquiries recorded in this timeframe yet (Feature Job, Spotlight Studio, Portfolio Critique, Software Tutor, Freelance Architect).
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                            {data.siteInspection.contactServices.services.map((svc: any) => (
                              <div key={svc.service} className="bg-gray-50 border border-gray-200/80 rounded-xl p-3 text-xs">
                                <p className="font-bold text-gray-900 truncate capitalize">
                                  {String(svc.service).replace(/-/g, " ")}
                                </p>
                                <p className="text-lg font-black text-gray-950 mt-0.5">{svc.formSubmits}</p>
                                <p className="text-[10px] text-gray-500">
                                  {svc.ctaClicks} CTA · {svc.formOpens} views
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            )}

            {activeMainTab === "jobs" && (
            <SectionAnalyticsShell
              emoji="💼"
              title="Jobs Analytics"
              subtitle="Full-time jobs traffic, sources, browsers, hiring actions, search demand & missing jobs"
              areaName="Jobs"
              siteInspection={data.siteInspection}
              gaSectionStats={{
                views:
                  (data.pages || [])
                    .filter((p: any) => {
                      const clean = String(p.path || "").split("?")[0].replace(/\/+$/, "");
                      return clean === "/jobs" || clean.startsWith("/jobs/city/") || clean.startsWith("/jobs/state/");
                    })
                    .reduce((s: number, p: any) => s + (Number(p.views) || 0), 0) +
                  (data.jobPostsAnalytics || []).reduce(
                    (s: number, j: any) => s + (Number(j.gaViews ?? j.views) || 0),
                    0
                  ),
              }}
              onBackToOverview={() => handleSwitchMainTab("overview")}
            >
            {/* CANDIDATE JOB ACTIONS & ENGAGED LISTINGS */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4 sm:space-y-5">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 pb-3.5 border-b border-gray-100">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
                    <span>⚡ Candidate Hiring Actions &amp; Engaged Listings</span>
                    <InfoTooltip text="High-intent hiring actions taken by candidates on job listings and top shared/saved roles." />
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">Direct job board actions and top engaged architecture listings</p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 bg-green-100 text-green-800 rounded-full w-fit">
                  Live Tracking Active
                </span>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5 flex items-center gap-1.5">
                  <span>Direct Job Actions</span>
                  <span className="text-[10px] font-normal text-gray-400 font-mono">(5 KPIs)</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center mb-1">
                      Apply Clicks
                      <InfoTooltip text="Number of times candidates clicked to apply directly on an external employer portal or company career site." />
                    </span>
                    <p className="text-2xl font-bold text-gray-900">{data.conversions?.applyClicks || 0}</p>
                    <p className="text-[11px] text-gray-400 mt-1">External link applications</p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center mb-1">
                      Email Now
                      <InfoTooltip text="Direct email inquiries initiated by candidates to employers using the built-in email application button." />
                    </span>
                    <p className="text-2xl font-bold text-gray-900">{data.conversions?.emailClicks || 0}</p>
                    <p className="text-[11px] text-gray-400 mt-1">Direct email inquiries</p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center mb-1">
                      WhatsApp / Call
                      <InfoTooltip text="Direct contact actions where candidates opened WhatsApp or called hiring studios directly." />
                    </span>
                    <p className="text-2xl font-bold text-gray-900">{data.conversions?.contactClicks || 0}</p>
                    <p className="text-[11px] text-gray-400 mt-1">Direct studio inquiries</p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center">
                        Job Shares
                        <InfoTooltip text="Number of times candidates shared job listing links with colleagues, friends, or across social platforms." />
                      </span>
                      {(data.conversions?.candidateSharesCount > 0 || data.conversions?.unregisteredSharesCount > 0) && (
                        <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-1.5 py-0.5 rounded" title="Candidate vs Unregistered Breakdown">
                          {data.conversions.candidateSharesCount || 0} user · {data.conversions.unregisteredSharesCount || 0} unregistered
                        </span>
                      )}
                    </div>
                    <p className="text-2xl font-bold text-gray-900">{data.conversions?.shareClicks || 0}</p>
                    <p className="text-[11px] text-gray-400 mt-1">
                      {days === 'lifetime' || days === 'all' 
                        ? 'All-time lifetime shares' 
                        : `${days === 'today' ? 'Today (since 12 AM)' : days === '1h' ? 'Last 60 mins' : days === '1' ? 'Last 24 hours' : days === '3' ? 'Last 3 days' : days === '7' ? 'Last 7 days' : days === '30' ? 'Last 30 days' : days === '90' ? 'Last 90 days' : days === '365' ? 'Last 1 year' : days === 'this_month' ? 'This month' : days === 'last_month' ? 'Last month' : 'In period'} · ${data.conversions?.totalLifetimeShares || 0} all-time`}
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center mb-1">
                      Saved Jobs
                      <InfoTooltip text="Bookmarks saved by candidates to their personal profile to track or apply later." />
                    </span>
                    <p className="text-2xl font-bold text-gray-900">{data.conversions?.saveClicks || 0}</p>
                    <p className="text-[11px] text-gray-400 mt-1">
                      {days === 'lifetime' || days === 'all' 
                        ? 'All-time lifetime bookmarks' 
                        : `${days === 'today' ? 'Today (since 12 AM)' : days === '1h' ? 'Last 60 mins' : days === '1' ? 'Last 24 hours' : days === '3' ? 'Last 3 days' : days === '7' ? 'Last 7 days' : days === '30' ? 'Last 30 days' : days === '90' ? 'Last 90 days' : days === '365' ? 'Last 1 year' : days === 'this_month' ? 'This month' : days === 'last_month' ? 'Last month' : 'In period'} · ${data.conversions?.totalLifetimeSaves || 0} all-time`}
                    </p>
                  </div>
                </div>
              </div>

              {/* TOP SHARED & RECENT LISTINGS (WITH VIEW TOGGLE & LOCATION) */}
              {(() => {
                const listPool = listingMode === "top" 
                  ? (data.conversions?.topSharedJobs || data.conversions?.topEngagedJobs || [])
                  : (data.conversions?.recentJobs || data.conversions?.topSharedJobs || []);
                
                const displayedJobs = listPool.filter((j: any) => {
                  if (filterAdminShares) {
                    return (j.candidate_shares || 0) > 0 || (j.unregistered_shares || 0) > 0 || (j.period_saves || 0) > 0;
                  }
                  return true;
                });

                return (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-2">
                        <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold">
                          <button 
                            type="button"
                            onClick={() => setListingMode("top")}
                            className={`px-3 py-1.5 rounded-lg transition ${listingMode === "top" ? "bg-white shadow text-black" : "text-gray-500 hover:text-black"}`}
                          >
                            🔥 Top Shared &amp; Saved
                          </button>
                          <button 
                            type="button"
                            onClick={() => setListingMode("recent")}
                            className={`px-3 py-1.5 rounded-lg transition ${listingMode === "recent" ? "bg-white shadow text-black" : "text-gray-500 hover:text-black"}`}
                          >
                            🕒 Recent Activity / Trendings
                          </button>
                        </div>
                      </div>

                      {data.conversions?.adminSharesCount > 0 && (
                        <label className="flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer select-none">
                          <input 
                            type="checkbox" 
                            checked={filterAdminShares} 
                            onChange={(e) => setFilterAdminShares(e.target.checked)}
                            className="rounded border-gray-300 text-black focus:ring-black"
                          />
                          <span>Exclude admin shares (organic only)</span>
                        </label>
                      )}
                    </div>

                    {displayedJobs.length === 0 ? (
                      <div className="py-6 text-center bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
                        <p className="text-gray-500 text-xs font-semibold">No job shares or saves recorded in this time period.</p>
                        <p className="text-gray-400 text-[11px] mt-1">Switch the timeframe to <strong>Last 7 Days</strong> or <strong>Lifetime</strong> to view historical engagement.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {displayedJobs.slice(0, 8).map((j: any) => (
                          <div key={j.id} className="p-3.5 bg-gray-50 rounded-xl border border-gray-200/70 text-xs flex flex-col justify-between hover:border-gray-300 transition">
                            <div>
                              <div className="flex items-start justify-between gap-1 mb-1">
                                <p className="font-bold text-gray-900 truncate flex-1" title={j.position}>{j.position}</p>
                              </div>
                              <p className="text-gray-600 truncate font-medium">{j.firm_name}</p>
                              
                              {/* Location Badge */}
                              <div className="mt-1.5 flex items-center gap-1 text-[11px] text-gray-500 font-medium">
                                <span className="truncate">📍 {j.location || [j.city, j.state].filter(Boolean).join(", ") || "India"}</span>
                              </div>
                            </div>

                            <div className="mt-3 pt-2 border-t border-gray-200/50">
                              <div className="flex items-center justify-between text-gray-700 font-semibold text-[11px]">
                                <span>🔗 {j.period_shares ?? j.share_count ?? 0} shares</span>
                                <span>🔖 {j.period_saves ?? j.save_count ?? 0} saves</span>
                              </div>

                              {/* Who Shared Badges */}
                              {j.who_shared && j.who_shared.length > 0 && (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {j.who_shared.slice(0, 2).map((ws: string, wIdx: number) => (
                                    <span 
                                      key={wIdx} 
                                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[130px] ${
                                        ws.startsWith("Unregistered") ? "bg-purple-100 text-purple-800" : "bg-emerald-100 text-emerald-800"
                                      }`}
                                      title={ws}
                                    >
                                      {ws}
                                    </span>
                                  ))}
                                  {j.who_shared.length > 2 && (
                                    <span className="text-[9px] text-gray-400 font-bold">+{j.who_shared.length - 2}</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* CANDIDATE ON-SITE SEARCHES & UNMET DEMAND */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
                    <span>🔍 Candidate Search Demand &amp; Missing Jobs</span>
                    <InfoTooltip text="Live search logs capturing the exact job roles, software, and locations candidates are looking for on the jobs board." />
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">Exact keywords, job roles, and locations searched by visitors on the jobs page</p>
                </div>
                {data.searches?.totalCount > 0 && (
                  <span className="text-xs font-semibold px-3 py-1 bg-blue-100 text-blue-800 rounded-full w-fit">
                    {data.searches.totalCount} searches recorded
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Top Search Keywords */}
                <div className="bg-gray-50 p-3.5 sm:p-4 rounded-xl border border-gray-200/60">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-1 flex items-center justify-between">
                    <span className="flex items-center">
                      Top Keywords Searched
                      <InfoTooltip text="Most frequent job positions, architectural roles, and software skills typed into the search bar." />
                    </span>
                    <span className="text-[10px] text-gray-400 font-normal">Hits</span>
                  </h4>
                  <p className="text-[10px] text-gray-500 mb-2.5">Job titles &amp; software searched on the jobs page</p>
                  {(!data.searches?.topKeywords || data.searches.topKeywords.length === 0) ? (
                    <div className="py-4 text-center">
                      <p className="text-xs text-gray-400 italic">No keyword searches logged in this period yet.</p>
                      <p className="text-[10px] text-gray-400 mt-1">Live logger active — searches on /jobs will appear here automatically.</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {data.searches.topKeywords.map((k: any, i: number) => {
                        const club = getClubbedPositionInfo(k.keyword);
                        return (
                          <div key={i} className="flex justify-between items-center text-xs gap-2">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="font-semibold text-gray-800 capitalize truncate">{k.keyword}</span>
                              {club && (
                                <span 
                                  className="text-[9px] bg-blue-50 text-blue-700 font-semibold px-1.5 py-0.5 rounded border border-blue-100 shrink-0" 
                                  title={`Mapped to clubbed position: ${club.canonical} (includes ${club.synonyms.slice(0, 4).join(', ')})`}
                                >
                                  ↳ {club.canonical.replace("Architectural ", "")}
                                </span>
                              )}
                            </div>
                            <span className="bg-white px-2 py-0.5 rounded border border-gray-200 font-mono font-bold text-gray-700 shrink-0">{k.count}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Top Searched Cities */}
                <div className="bg-gray-50 p-3.5 sm:p-4 rounded-xl border border-gray-200/60">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-1 flex items-center justify-between">
                    <span className="flex items-center">
                      Top Locations Filtered
                      <InfoTooltip text="Cities candidates filtered for on the jobs board to find local architecture openings." />
                    </span>
                    <span className="text-[10px] text-gray-400 font-normal">Filters</span>
                  </h4>
                  <p className="text-[10px] text-gray-500 mb-2.5">Cities candidates filtered by on the jobs page</p>
                  {(!data.searches?.topCities || data.searches.topCities.length === 0) ? (
                    <div className="py-4 text-center">
                      <p className="text-xs text-gray-400 italic">No location filters used in this period yet.</p>
                      <p className="text-[10px] text-gray-400 mt-1">Live logger active — city filters on /jobs will appear here automatically.</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {data.searches.topCities.map((c: any, i: number) => (
                        <div key={i} className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-gray-800 truncate max-w-[180px]">📍 {c.city}</span>
                          <span className="bg-white px-2 py-0.5 rounded border border-gray-200 font-mono font-bold text-gray-700">{c.count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Unmet Demand (Zero Result Searches) */}
                <div className="bg-amber-50/70 p-3.5 sm:p-4 rounded-xl border border-amber-200/90">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-1 flex items-center justify-between">
                    <span className="flex items-center">
                      <span>⚠️ Missing Jobs (0 Results Found)</span>
                      <InfoTooltip text="Searches performed where 0 jobs currently matched. Highlights urgent hiring demand to source vacancies for!" />
                    </span>
                    <span className="text-[10px] bg-amber-200/80 text-amber-900 px-1.5 py-0.2 rounded font-bold">Market Demand</span>
                  </h4>
                  <p className="text-[10px] text-amber-700 mb-2.5">Roles candidates searched for where NO jobs were found. Post these next!</p>
                  
                  {(!data.searches?.zeroResults || data.searches.zeroResults.length === 0) ? (
                    <div className="py-4 text-center">
                      <p className="text-xs text-amber-800/60 italic">No missing job searches detected yet.</p>
                      <p className="text-[10px] text-amber-700/60 mt-1">When someone searches for a role with 0 results, it flags here.</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {data.searches.zeroResults.map((z: any, i: number) => (
                        <div key={i} className="flex justify-between items-center text-xs bg-white/80 p-2 rounded-lg border border-amber-200/50">
                          <div className="truncate pr-2">
                            <span className="font-bold text-gray-900 block truncate">{z.query}</span>
                            <span className="text-[10px] text-gray-500">in {z.city}</span>
                          </div>
                          <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-mono font-bold text-[11px] shrink-0">
                            {z.count} {z.count === 1 ? 'search' : 'searches'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </div>

            <JobsPostsPerformanceCard
              jobPostsAnalytics={data.jobPostsAnalytics || []}
              daysLabel={getPeriodLabel(days)}
            />
            </SectionAnalyticsShell>
            )}

            {activeMainTab === "growth" && (
            /* GOOGLE SEARCH CONSOLE (SEO KEYWORDS & SEARCH RANKINGS) */
            gscData && gscData.connected ? (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex flex-wrap items-center gap-2">
                      <span>🔎 Google Search Console (SEO Keywords &amp; Google Rankings)</span>
                      <InfoTooltip text="Search engine performance on Google Search: impressions, clicks, CTR, and search ranking." />
                      <span className="text-[10px] bg-green-100 text-green-800 font-bold px-2 py-0.5 rounded-full">Connected</span>
                      {gscData.windowLabel && (
                        <span className="text-[10px] bg-gray-100 text-gray-700 font-semibold px-2 py-0.5 rounded-full">
                          {gscData.windowLabel}
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Exact keywords people typed on Google Search, clicks, impressions, and your average Google ranking
                    </p>
                    {gscData.hourlyNote && (
                      <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1 mt-1.5 w-fit">
                        {gscData.hourlyNote}
                      </p>
                    )}
                  </div>
                  <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0">
                    <button 
                      onClick={() => setGscTab("keywords")} 
                      className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 ${gscTab === "keywords" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                    >
                      <span>🔑 Top Google Queries ({gscData.keywords?.length || 0})</span>
                    </button>
                    <button 
                      onClick={() => setGscTab("pages")} 
                      className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 ${gscTab === "pages" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                    >
                      <span>📄 Top Ranking Pages ({gscData.pages?.length || 0})</span>
                    </button>
                  </div>
                </div>

                {/* 4 Macro SEO Badges */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-4">
                  <div className="bg-blue-50/60 border border-blue-100 p-3 sm:p-3.5 rounded-xl">
                    <p className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">Google Clicks</p>
                    <p className="text-xl sm:text-2xl font-black text-blue-900 mt-0.5">{gscData.totals?.clicks?.toLocaleString() || 0}</p>
                    <p className="text-[10px] text-blue-600 mt-0.5">Direct visitors from Google</p>
                  </div>
                  <div className="bg-purple-50/60 border border-purple-100 p-3 sm:p-3.5 rounded-xl">
                    <p className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Google Impressions</p>
                    <p className="text-xl sm:text-2xl font-black text-purple-900 mt-0.5">{gscData.totals?.impressions?.toLocaleString() || 0}</p>
                    <p className="text-[10px] text-purple-600 mt-0.5">Times seen in Google search</p>
                  </div>
                  <div className="bg-emerald-50/60 border border-emerald-100 p-3 sm:p-3.5 rounded-xl">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Average CTR</p>
                    <p className="text-xl sm:text-2xl font-black text-emerald-900 mt-0.5">{gscData.totals?.ctr || "0%"}</p>
                    <p className="text-[10px] text-emerald-600 mt-0.5">Click-through percentage</p>
                  </div>
                  <div className="bg-amber-50/60 border border-amber-100 p-3 sm:p-3.5 rounded-xl">
                    <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Average Position</p>
                    <p className="text-xl sm:text-2xl font-black text-amber-900 mt-0.5">#{gscData.totals?.position || 0}</p>
                    <p className="text-[10px] text-amber-600 mt-0.5">Average Google search rank</p>
                  </div>
                </div>

                {/* Content Tables */}
                {gscTab === "keywords" ? (
                  <div className="overflow-x-auto max-h-64 overflow-y-auto pr-1">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          <th className="pb-3 pl-1">Search Query / Keyword</th>
                          <th className="pb-3 text-right">Clicks</th>
                          <th className="pb-3 text-right">Impressions</th>
                          <th className="pb-3 text-right">CTR</th>
                          <th className="pb-3 text-right pr-1">Google Rank</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(!gscData.keywords || gscData.keywords.length === 0) ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-gray-400 italic">No Google search query data recorded in this period.</td>
                          </tr>
                        ) : (
                          gscData.keywords.slice(0, visibleGscKeywordsCount).map((k: any, i: number) => {
                            const rank = k.position;
                            const rankBadgeColor = rank <= 3 
                              ? "bg-green-100 text-green-800 border-green-200" 
                              : rank <= 10 
                                ? "bg-blue-100 text-blue-800 border-blue-200" 
                                : "bg-gray-100 text-gray-700 border-gray-200";

                            return (
                              <tr key={i} className="hover:bg-gray-50/70 transition">
                                <td className="py-3 pl-1 font-medium text-gray-900">
                                  <span className="capitalize">{k.query}</span>
                                </td>
                                <td className="py-3 text-right font-mono font-bold text-gray-800">{k.clicks}</td>
                                <td className="py-3 text-right font-mono text-gray-500">{k.impressions}</td>
                                <td className="py-3 text-right font-mono text-gray-600">{k.ctr}%</td>
                                <td className="py-3 text-right pr-1">
                                  <span className={`inline-block px-2 py-0.5 rounded text-xs font-mono font-bold border ${rankBadgeColor}`}>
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
                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                        <span>Showing 1 to {Math.min(visibleGscKeywordsCount, gscData.keywords.length)} of {gscData.keywords.length} keywords</span>
                        <button
                          type="button"
                          onClick={() => setVisibleGscKeywordsCount(prev => prev + 10)}
                          className="px-4 py-2 bg-gray-900 hover:bg-black text-white font-medium rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm"
                        >
                          <span>See More (10 more)</span>
                          <span>⬇️</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-64 overflow-y-auto pr-1">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          <th className="pb-3 pl-1">Page URL</th>
                          <th className="pb-3 text-right">Google Clicks</th>
                          <th className="pb-3 text-right">Impressions</th>
                          <th className="pb-3 text-right">CTR</th>
                          <th className="pb-3 text-right pr-1">Rank</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(!gscData.pages || gscData.pages.length === 0) ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-gray-400 italic">No ranking pages recorded in this period.</td>
                          </tr>
                        ) : (
                          gscData.pages.slice(0, visibleGscPagesCount).map((p: any, i: number) => {
                            let path = p.path || p.page;
                            try {
                              const u = new URL(p.page);
                              path = u.pathname;
                            } catch (_) {}

                            return (
                              <tr key={i} className="hover:bg-gray-50/70 transition">
                                <td className="py-3 pl-1 max-w-[380px]">
                                  <div className="flex flex-col">
                                    <a 
                                      href={p.page} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="font-semibold text-gray-900 hover:text-blue-600 transition truncate block max-w-[360px]"
                                      title={p.title || path || p.page}
                                    >
                                      {p.title || path || p.page}
                                    </a>
                                    <span className="text-[11px] text-gray-400 font-mono truncate max-w-[360px] block mt-0.5">
                                      {path || p.page}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 text-right font-mono font-bold text-gray-800">{p.clicks}</td>
                                <td className="py-3 text-right font-mono text-gray-500">{p.impressions}</td>
                                <td className="py-3 text-right font-mono text-gray-600">{p.ctr}%</td>
                                <td className="py-3 text-right pr-1 font-mono text-gray-700">#{p.position}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                    {gscData.pages && visibleGscPagesCount < gscData.pages.length && (
                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                        <span>Showing 1 to {Math.min(visibleGscPagesCount, gscData.pages.length)} of {gscData.pages.length} pages</span>
                        <button
                          type="button"
                          onClick={() => setVisibleGscPagesCount(prev => prev + 10)}
                          className="px-4 py-2 bg-gray-900 hover:bg-black text-white font-medium rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm"
                        >
                          <span>See More (10 more)</span>
                          <span>⬇️</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : gscData && !gscData.connected ? (
              <div className="bg-gradient-to-br from-blue-50/60 via-indigo-50/40 to-white p-6 rounded-2xl border border-blue-200/80 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <span>🔎 Google Search Console (SEO Analytics)</span>
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">Setup Guide</span>
                    </h3>
                    <p className="text-xs text-gray-600 mt-1 max-w-2xl">
                      View the exact search queries candidates type on Google, your impressions, CTR, and average Google ranking right here in this dashboard.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setGscLoading(true);
                      fetch(`/api/gsc/report?days=${days}`)
                        .then(r => r.json())
                        .then(j => setGscData(j))
                        .finally(() => setGscLoading(false));
                    }}
                    className="px-4 py-2 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-semibold transition shrink-0"
                  >
                    {gscLoading ? "Checking..." : "🔄 Test Connection"}
                  </button>
                </div>

                <div className="bg-white/90 p-4 rounded-xl border border-blue-100 space-y-3 text-xs text-gray-700">
                  <p className="font-semibold text-gray-900">2-Minute Quick Setup:</p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">1</span>
                      <div className="flex-1">
                        <span>In <strong>Google Cloud Console</strong>, ensure <strong>Google Search Console API</strong> is enabled</span>
                        {gscData.projectId && <span className="text-gray-500 font-mono"> (Project: {gscData.projectId})</span>}.
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">2</span>
                      <div className="flex-1">
                        <span>In <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-medium">Google Search Console</a>, go to <strong>Settings ➔ Users and permissions ➔ Add user</strong> and paste your service account email:</span>
                        {gscData.clientEmail && (
                          <div className="mt-1.5 flex items-center gap-2">
                            <code className="bg-gray-100 border border-gray-200 px-2 py-1 rounded text-[11px] font-mono text-gray-800 select-all truncate max-w-md">
                              {gscData.clientEmail}
                            </code>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(gscData.clientEmail);
                                setCopiedEmail(true);
                                setTimeout(() => setCopiedEmail(false), 2000);
                              }}
                              className="text-xs text-blue-600 hover:text-blue-800 font-medium shrink-0"
                            >
                              {copiedEmail ? "✓ Copied!" : "Copy Email"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  {gscData.error && (
                    <div className="border-t border-gray-100 pt-3">
                      {(gscData.error.includes("console.developers.google.com") || gscData.error.includes("disabled") || gscData.error.includes("has not been used")) ? (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold text-amber-900">⚠️ Final Step Required: Enable API in Google Cloud</p>
                            <p className="text-[11px] text-amber-700 mt-0.5">
                              You added the user in Search Console. Now click the button below to enable the Search Console API for your project:
                            </p>
                          </div>
                          <a
                            href={`https://console.developers.google.com/apis/api/webmasters.googleapis.com/overview?project=${gscData.projectId || "667017739967"}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded-lg shrink-0 text-center shadow-sm transition"
                          >
                            👉 Enable API on Google Cloud
                          </a>
                        </div>
                      ) : (
                        <p className="text-[11px] text-gray-500 font-mono">
                          Status: {gscData.error}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : null
            )}

            {activeMainTab === "jobs" && (
            <>
            {/* CANDIDATE APPLICATION & CONVERSION FUNNEL */}
            {data.funnel && (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
                      <span>🎯 Candidate Conversion &amp; Drop-off Funnel</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Track the step-by-step candidate journey from first arrival to applied vacancy, identifying where candidates drop off
                    </p>
                  </div>
                  <div className="flex items-center gap-3 bg-gray-50 px-3.5 py-2 rounded-xl border border-gray-100 self-start">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Overall Conversion</p>
                      <p className="text-base sm:text-lg font-bold text-emerald-600">{data.funnel.overallConversionRate}</p>
                    </div>
                    <div className="w-px h-7 bg-gray-200" />
                    <div>
                      <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">View-to-Apply Rate</p>
                      <p className="text-base sm:text-lg font-bold text-blue-600">{data.funnel.jobToApplyRate}</p>
                    </div>
                  </div>
                </div>

                {/* 4-Step Funnel Visual Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {data.funnel.steps.map((step: any, idx: number) => {
                    const stepColors = [
                      { bg: "bg-blue-50/60", border: "border-blue-100", bar: "bg-blue-600", text: "text-blue-700", badge: "bg-blue-100 text-blue-800" },
                      { bg: "bg-indigo-50/60", border: "border-indigo-100", bar: "bg-indigo-600", text: "text-indigo-700", badge: "bg-indigo-100 text-indigo-800" },
                      { bg: "bg-purple-50/60", border: "border-purple-100", bar: "bg-purple-600", text: "text-purple-700", badge: "bg-purple-100 text-purple-800" },
                      { bg: "bg-emerald-50/60", border: "border-emerald-100", bar: "bg-emerald-600", text: "text-emerald-700", badge: "bg-emerald-100 text-emerald-800" },
                    ][idx] || { bg: "bg-gray-50", border: "border-gray-100", bar: "bg-gray-600", text: "text-gray-700", badge: "bg-gray-100 text-gray-800" };

                    return (
                      <div key={step.id} className={`p-3.5 sm:p-4 rounded-xl border ${stepColors.border} ${stepColors.bg} flex flex-col justify-between relative`}>
                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">Step {step.id}</span>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${stepColors.badge}`}>{step.badge}</span>
                          </div>
                          <h4 className="font-bold text-gray-900 text-sm">{step.name}</h4>
                          <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">{step.description}</p>
                        </div>

                        <div className="mt-4">
                          <div className="flex items-baseline justify-between mb-1.5">
                            <span className="text-2xl font-black text-gray-900">{Number(step.count).toLocaleString()}</span>
                            <span className={`text-xs font-bold ${stepColors.text}`}>{step.percentage}%</span>
                          </div>

                          {/* Progress Bar */}
                          <div className="w-full bg-gray-200/80 rounded-full h-2 overflow-hidden">
                            <div className={`h-2 rounded-full ${stepColors.bar} transition-all duration-500`} style={{ width: `${Math.max(6, step.percentage)}%` }} />
                          </div>

                          {/* Drop-off stat */}
                          {step.dropoff > 0 && (
                            <p className="text-[10px] text-rose-600 font-medium mt-2 flex items-center gap-1">
                              <span>↓ {step.dropoff}% drop-off from previous step</span>
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2-COLUMN GRID: FIRMS LEADERBOARD & EXPERIENCE RADAR */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              
              {/* FIRMS DEMAND LEADERBOARD */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between h-[410px]">
                <div>
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                        <span>🏢 Top Architecture Firms Leaderboard</span>
                        <InfoTooltip text="Architectural practices ranked by candidate engagement, job views, shares, and saved listings." />
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {firmLeaderboardMode === "trending"
                          ? `Ranked 100% by candidate shares & saves in ${days === 'today' ? 'Today (since 12 AM)' : days === '1h' ? 'the last hour' : days === '1' ? 'the last 24 hours' : days === '3' ? 'the last 3 days' : days === '7' ? 'the last 7 days' : days === '30' ? 'the last 30 days' : days === '90' ? 'the last 90 days' : days === '365' ? 'the last year' : days === 'this_month' ? 'this month' : days === 'last_month' ? 'last month' : 'this period'}`
                          : "All-time leaderboard ranked 100% by candidate shares and saves"}
                      </p>
                    </div>

                    <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold shrink-0">
                      <button 
                        type="button"
                        onClick={() => setFirmLeaderboardMode("trending")} 
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${firmLeaderboardMode === "trending" ? "bg-white shadow text-black" : "text-gray-500 hover:text-black"}`}
                      >
                        🕒 Trending
                      </button>
                      <button 
                        type="button"
                        onClick={() => setFirmLeaderboardMode("overall")} 
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${firmLeaderboardMode === "overall" ? "bg-white shadow text-black" : "text-gray-500 hover:text-black"}`}
                      >
                        🏆 All-Time
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const displayedFirms = firmLeaderboardMode === "trending" 
                      ? (data.topFirms || []) 
                      : (data.overallTopFirms || data.topFirms || []);

                    if (!displayedFirms || displayedFirms.length === 0) {
                      return (
                        <div className="py-8 text-center bg-gray-50/60 rounded-xl border border-dashed border-gray-200 my-3">
                          <p className="text-gray-600 text-xs font-semibold">No candidate shares or saves recorded for firms in this timeframe.</p>
                          <p className="text-gray-400 text-[11px] mt-1">Switch to <strong>Overall (All-Time)</strong> to see which firms candidates engaged with most.</p>
                          <button 
                            type="button" 
                            onClick={() => setFirmLeaderboardMode("overall")} 
                            className="mt-3 px-3 py-1.5 bg-gray-900 text-white rounded-lg text-xs font-bold hover:bg-black transition cursor-pointer"
                          >
                            View All-Time Leaderboard ➔
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div className="divide-y divide-gray-100 overflow-y-auto pr-1 max-h-[290px]">
                        {displayedFirms.map((firm: any, i: number) => {
                          const rankMedals = ["🥇", "🥈", "🥉"];
                          const isTrendingActive = firmLeaderboardMode === "trending";

                          return (
                            <div key={i} className="py-3 flex items-center justify-between gap-3 group">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-7 text-center font-bold text-sm shrink-0">
                                  {i < 3 ? rankMedals[i] : <span className="text-xs text-gray-400 font-mono">#{i + 1}</span>}
                                </span>
                                <div className="min-w-0">
                                  <p className="font-semibold text-gray-900 text-sm truncate group-hover:text-blue-600 transition">
                                    {firm.name}
                                  </p>
                                  <p className="text-[11px] text-gray-400 truncate">
                                    📍 {firm.locations} {firm.positions && firm.positions.length > 0 ? `• ${firm.positions.join(", ")}` : ""}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0 text-right">
                                <div className="hidden sm:block">
                                  <p className="text-xs font-semibold text-gray-700">
                                    {isTrendingActive ? (
                                      <span className="text-emerald-700 font-bold">+{firm.periodInteractions} interaction${firm.periodInteractions !== 1 ? 's' : ''}</span>
                                    ) : (
                                      <span className="text-gray-900 font-bold">{firm.totalInteractions} interaction${firm.totalInteractions !== 1 ? 's' : ''}</span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-gray-400">
                                    {isTrendingActive 
                                      ? `${firm.periodShares || 0} shares · ${firm.periodSaves || 0} saves` 
                                      : `${firm.totalShares || 0} shares · ${firm.totalSaves || 0} saves`}
                                  </p>
                                </div>
                                <div className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                  isTrendingActive 
                                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
                                    : "bg-blue-50 text-blue-700"
                                }`}>
                                  {isTrendingActive ? `${firm.periodScore} pts` : `${firm.engagementScore} pts`}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* EXPERIENCE LEVEL DEMAND VS SUPPLY RADAR */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between h-[410px]">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                        <span>⚖️ Experience Level Demand vs. Supply</span>
                        <InfoTooltip text="Compares candidate search volume (demand) against available posted vacancies (supply) across career seniority tiers." />
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Candidate search interest compared to actual posted job inventory
                      </p>
                    </div>
                  </div>

                  {(!data.experienceGap || data.experienceGap.length === 0) ? (
                    <p className="text-xs text-gray-400 italic py-8 text-center">No experience data available for this period.</p>
                  ) : (
                    <div className="space-y-2.5 overflow-y-auto pr-1 max-h-[290px]">
                      {data.experienceGap.map((tier: any, i: number) => {
                        const isShortage = tier.statusColor === "amber";
                        const isSurplus = tier.statusColor === "blue";

                        return (
                          <div key={i} className="p-3 rounded-xl border border-gray-100 bg-gray-50/50">
                            <div className="flex justify-between items-start mb-1.5">
                              <div>
                                <h4 className="font-bold text-gray-900 text-sm">{tier.tier}</h4>
                                <p className="text-[10px] text-gray-400">{tier.subtitle}</p>
                              </div>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isShortage ? "bg-amber-100 text-amber-800" : isSurplus ? "bg-blue-100 text-blue-800" : "bg-emerald-100 text-emerald-800"
                              }`}>
                                {tier.status}
                              </span>
                            </div>

                            {/* Comparison Bars */}
                            <div className="space-y-1.5 mt-2">
                              <div>
                                <div className="flex justify-between text-[10px] mb-0.5">
                                  <span className="text-gray-500 font-medium">Candidate Search Demand</span>
                                  <span className="font-bold text-gray-800">{tier.demandPct}% ({tier.demandCount} searches)</span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-1.5">
                                  <div className="h-1.5 rounded-full bg-indigo-600 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(5, tier.demandPct))}%` }} />
                                </div>
                              </div>

                              <div>
                                <div className="flex justify-between text-[10px] mb-0.5">
                                  <span className="text-gray-500 font-medium">Posted Job Supply</span>
                                  <span className="font-bold text-gray-800">{tier.supplyPct}% ({tier.supplyCount} jobs)</span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-1.5">
                                  <div className="h-1.5 rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(5, tier.supplyPct))}%` }} />
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
            </>
            )}

            {activeMainTab === "overview" && (
            /* DETAILED TABLES */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              
              {/* TOP PAGES & ENTRY DOORS */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col h-[440px]">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
                  <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0">
                    <button 
                      onClick={() => setPageMode("views")} 
                      className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 ${pageMode === "views" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                    >
                      <span>📄</span>
                      <span>Top Pages (Views)</span>
                      <InfoTooltip text="Most viewed web pages across Trapped Into Architecture in this timeframe." />
                    </button>
                    <button 
                      onClick={() => setPageMode("landing")} 
                      className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 ${pageMode === "landing" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                    >
                      <span>🚪</span>
                      <span>Entry Doors (First Visited)</span>
                      <InfoTooltip text="Initial landing pages where visitors first arrived at the website." />
                    </button>
                  </div>
                  {pageMode === "views" && (
                    <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0 overflow-x-auto no-scrollbar">
                      <button onClick={() => setPageTab("all")} className={`px-2.5 py-1 rounded-full transition ${pageTab === "all" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>All</button>
                      <button onClick={() => setPageTab("main")} className={`px-2.5 py-1 rounded-full transition ${pageTab === "main" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>Pages</button>
                      <button onClick={() => setPageTab("jobs")} className={`px-2.5 py-1 rounded-full transition ${pageTab === "jobs" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>Posts</button>
                      <button onClick={() => setPageTab("companies")} className={`px-2.5 py-1 rounded-full transition ${pageTab === "companies" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>Companies</button>
                    </div>
                  )}
                </div>

                <div className="space-y-4 overflow-y-auto pr-2 flex-1">
                  {pageMode === "views" ? (
                    (() => {
                      const filteredPages = data.pages.filter((p: any) => {
                        const pathClean = (p.path || "").split("?")[0];
                        
                        // Filter out admin, profile, and backend pages from ALL views
                        if (pathClean.startsWith("/profile") || pathClean.startsWith("/admin") || pathClean.startsWith("/api")) {
                          return false;
                        }
                        
                        if (pageTab === "main") {
                          return (
                            [
                              "/",
                              "/jobs",
                              "/internships",
                              "/companies",
                              "/companies/new",
                              "/institutions",
                              "/compare-institutions",
                              "/exams",
                              "/quizzes",
                              "/landmarks",
                              "/news-feed",
                              "/subscriptions",
                              "/badges-and-perks",
                              "/leaderboard/profiles",
                              "/post-job",
                              "/post-a-job",
                              "/contact",
                              "/about",
                            ].includes(pathClean) ||
                            pathClean.startsWith("/exams/") ||
                            pathClean.startsWith("/quizzes/") ||
                            pathClean.startsWith("/resources/landmarks")
                          );
                        }
                        if (pageTab === "jobs") return pathClean.startsWith("/jobs/") && pathClean !== "/jobs";
                        if (pageTab === "companies") return pathClean.startsWith("/companies/") && pathClean !== "/companies";
                        return true;
                      });
                      
                      if (filteredPages.length === 0) return <p className="text-gray-400 text-sm py-8 text-center">No data available for this category.</p>;
                      
                      const maxViews = Math.max(...filteredPages.map((p: any) => Number(p.views) || 0));
                      
                      return filteredPages.map((item: any, i: number) => (
                        <div key={i} className="text-sm group">
                          <div className="flex justify-between items-center mb-1">
                            {(() => {
                              let displayTitle = item.title && item.title !== "(not set)" ? item.title.replace(/ \| Trapped Into Architecture/gi, "") : item.path;
                              const p = (item.path || "").split("?")[0];
                              if (p === "/") displayTitle = "Home Page";
                              if (p === "/jobs") displayTitle = "Jobs Page";
                              if (p === "/companies") displayTitle = "Companies Page";
                              if (p === "/internships") displayTitle = "Internships Page";
                              if (p === "/contact") displayTitle = "Contact Page";
                              
                              return (
                                <a 
                                  href={item.path} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="font-medium truncate max-w-[70%] hover:text-blue-600 hover:underline transition cursor-pointer" 
                                  title={displayTitle}
                                >
                                  {displayTitle}
                                </a>
                              );
                            })()}
                            <span className="font-semibold text-gray-700">{item.views}</span>
                          </div>
                          <ProgressBar value={Number(item.views) || 0} max={maxViews || 1} />
                        </div>
                      ));
                    })()
                  ) : (
                    (() => {
                      const list = (data.landingPages || []).filter((p: any) => {
                        const pathClean = (p.path || "").split("?")[0].toLowerCase();
                        return !pathClean.includes("admin") && !pathClean.includes("api");
                      });

                      if (list.length === 0) return <p className="text-gray-400 text-sm py-8 text-center">No entry door data recorded yet.</p>;

                      const maxSessions = Math.max(...list.map((p: any) => Number(p.sessions) || 0));

                      return list.map((item: any, i: number) => {
                        const pathClean = (item.path || "").split("?")[0].replace(/\/+$/, "") || "/";
                        let displayTitle = pathClean;
                        if (pathClean === "/" || pathClean === "") displayTitle = "Home Page (/)";
                        else if (pathClean === "/jobs") displayTitle = "Jobs Board (/jobs)";
                        else if (pathClean === "/companies") displayTitle = "Companies Directory (/companies)";
                        else if (pathClean === "/internships") displayTitle = "Internships Page (/internships)";
                        else if (pathClean.startsWith("/jobs/city/")) {
                          const slug = pathClean.replace("/jobs/city/", "");
                          displayTitle = `Jobs in ${decodeURIComponent(slug).replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase())}`;
                        } else {
                          const matched = data.pages?.find((p: any) => (p.path || "").split("?")[0].replace(/\/+$/, "") === pathClean);
                          if (matched && matched.title && matched.title !== "(not set)") {
                            displayTitle = matched.title.replace(/ \| Trapped Into Architecture/gi, "").replace(/ - Trapped Into Architecture/gi, "").trim();
                          }
                        }

                        const sessions = Number(item.sessions) || 0;

                        return (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1">
                              <a
                                href={item.path}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium truncate max-w-[70%] hover:text-blue-600 hover:underline transition cursor-pointer"
                                title={displayTitle}
                              >
                                {displayTitle}
                              </a>
                              <span className="font-semibold text-gray-700">{sessions} {sessions === 1 ? 'entry' : 'entries'}</span>
                            </div>
                            <ProgressBar value={sessions} max={maxSessions || 1} />
                          </div>
                        );
                      });
                    })()
                  )}
                </div>
              </div>

              {/* TRAFFIC SOURCES & REFERRALS (OUTSIDE TRAFFIC VS INSIDE NAVIGATION) */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col h-[440px]">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
                  <div>
                    <h3 className="text-lg font-bold flex items-center">
                    <span>Inbound Traffic &amp; Referrals</span>
                    <InfoTooltip text="External channels, apps, and websites driving candidate traffic to Trapped Into Architecture." />
                  </h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {trafficTab === "outside" 
                        ? "External apps & websites bringing visitors (WhatsApp, Instagram, etc.)" 
                        : "Internal page-to-page navigation across the website (Excludes Admin)"}
                    </p>
                  </div>
                  <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0">
                    <button 
                      onClick={() => setTrafficTab("outside")} 
                      className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 ${trafficTab === "outside" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                    >
                      <span>🌐</span>
                      <span>Outside Traffic</span>
                    </button>
                    <button 
                      onClick={() => setTrafficTab("inside")} 
                      className={`px-3 py-1.5 rounded-full transition flex items-center gap-1.5 ${trafficTab === "inside" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                    >
                      <span>🔄</span>
                      <span>Inside Navigation</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4 overflow-y-auto pr-2 flex-1">
                  {trafficTab === "outside" ? (
                    (() => {
                      const list = (data.outsideReferrers && data.outsideReferrers.length > 0)
                        ? data.outsideReferrers
                        : (data.referrers || data.sources || []);
                      
                      // Safety filter: NEVER allow admin references in outside traffic
                      const cleanList = list.filter((item: any) => {
                        const raw = (item.referrer || item.source || item.label || "").toLowerCase();
                        return !raw.includes("admin");
                      });

                      // 1. Group and sum by resolved clean label so identical sources are never repeated
                      const aggMap: Record<string, { label: string; count: number; category: string; rawName: string }> = {};

                      cleanList.forEach((item: any) => {
                        const rawName = (item.label || item.referrer || item.source || "Direct Traffic").trim();
                        const lower = rawName.toLowerCase();
                        
                        // Ignore uninformative or empty entries
                        if (!rawName || lower === "(not set)" || lower === "(empty)" || lower === "not set") return;

                        let label = item.label || rawName;
                        let category = item.category || "website";

                        if (lower.includes("whatsapp")) {
                          category = "whatsapp";
                          if (lower.includes("web") || lower.includes("desktop")) {
                            label = "WhatsApp Web (Desktop)";
                          } else {
                            label = "WhatsApp (Mobile App)";
                          }
                        } else if (lower.includes("facebook") || lower.includes("fb.me")) {
                          category = "facebook";
                          if (lower.includes("mobile") || lower.includes("m.facebook") || lower.includes("lm.facebook")) {
                            label = "Facebook (Mobile App)";
                          } else {
                            label = "Facebook (Desktop / Web)";
                          }
                        } else if (lower.includes("instagram")) {
                          label = "Instagram (Bio / Story Link)";
                          category = "instagram";
                        } else if (lower.includes("linkedin") || lower === "in" || lower.includes("lnkd.in")) {
                          label = "LinkedIn";
                          category = "linkedin";
                        } else if (lower.includes("google")) {
                          label = "Google Organic Search";
                          category = "google";
                        } else if (lower.includes("twitter") || lower.includes("x.com") || lower.includes("t.co")) {
                          label = "X / Twitter";
                          category = "twitter";
                        } else if (lower === "(direct)" || lower.includes("direct")) {
                          label = "Direct / Bookmark / Typing URL";
                          category = "direct";
                        }

                        const val = Number(item.users || item.sessions || item.count) || 0;
                        if (!aggMap[label]) {
                          aggMap[label] = { label, count: 0, category, rawName };
                        }
                        aggMap[label].count += val;
                      });

                      const aggregatedList = Object.values(aggMap).sort((a, b) => b.count - a.count);

                      if (aggregatedList.length === 0) {
                        return <p className="text-gray-400 text-sm py-8 text-center">No external referrer traffic recorded in this period yet.</p>;
                      }

                      const maxVal = Math.max(...aggregatedList.map((p: any) => p.count || 0));

                      const getIcon = (cat: string, label: string) => {
                        const l = (label || "").toLowerCase();
                        if (cat === "whatsapp" || l.includes("whatsapp")) return "💬";
                        if (cat === "instagram" || l.includes("instagram")) return "📸";
                        if (cat === "linkedin" || l.includes("linkedin")) return "💼";
                        if (cat === "google" || l.includes("google")) return "🔍";
                        if (cat === "facebook" || l.includes("facebook")) return "👥";
                        if (cat === "twitter" || l.includes("twitter") || l.includes("x.com")) return "🐦";
                        if (cat === "direct" || l.includes("direct")) return "🔗";
                        return "🌐";
                      };

                      return aggregatedList.map((item: any, i: number) => {
                        const icon = getIcon(item.category, item.label);
                        return (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-medium truncate max-w-[75%] flex items-center gap-1.5" title={item.rawName}>
                                <span className="text-base">{icon}</span>
                                <span>{item.label}</span>
                              </span>
                              <span className="font-semibold text-gray-700">{item.count}</span>
                            </div>
                            <ProgressBar value={item.count} max={maxVal || 1} />
                          </div>
                        );
                      });
                    })()
                  ) : (
                    (() => {
                      const list = (data.insideReferrers || []).filter((item: any) => {
                        const path = (item.path || item.referrer || item.label || "").toLowerCase();
                        return !path.includes("admin");
                      });

                      if (list.length === 0) {
                        return (
                          <div className="text-center py-8">
                            <p className="text-gray-400 text-sm">No internal page navigation recorded in this period.</p>
                            <p className="text-[11px] text-gray-400 mt-1">Shows when candidates move between pages (e.g. Home → Jobs)</p>
                          </div>
                        );
                      }

                      const maxVal = Math.max(...list.map((p: any) => Number(p.users || p.sessions) || 0));

                      return list.map((item: any, i: number) => {
                        const val = Number(item.users || item.sessions) || 0;
                        const displayLabel = item.label || item.path;
                        return (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1">
                              <div className="truncate max-w-[75%] flex items-center gap-2">
                                <span className="text-xs text-gray-400">↳</span>
                                <a 
                                  href={item.path || "#"} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="font-medium truncate hover:text-blue-600 hover:underline transition cursor-pointer" 
                                  title={displayLabel}
                                >
                                  {displayLabel}
                                </a>
                              </div>
                              <span className="font-semibold text-gray-700">{val}</span>
                            </div>
                            <ProgressBar value={val} max={maxVal || 1} />
                          </div>
                        );
                      });
                    })()
                  )}
                </div>
              </div>

              {/* ACQUISITION CHANNELS (LEVELED WITH COUNTRIES) */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between h-[340px]">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>Acquisition Channels</span>
                        <InfoTooltip text="High-level marketing channel breakdown (Organic Search, Direct, Social Media, Referrals)." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">High-level audience discovery mix</p>
                    </div>
                  </div>
                  <div className="space-y-3 overflow-y-auto pr-1 max-h-[235px]">
                    {(!data.channels || data.channels.length === 0) && <p className="text-gray-400 text-sm">No channel data available.</p>}
                    {data.channels && (() => {
                      const maxCh = Math.max(...data.channels.map((c: any) => Number(c.sessions) || 0));
                      return data.channels.map((item: any, i: number) => {
                        const ch = (item.channel || "").toLowerCase();
                        let label = item.channel;
                        let icon = "🌐";
                        if (ch.includes("social")) { label = "Organic Social (WhatsApp, FB, Insta, LinkedIn)"; icon = "📱"; }
                        else if (ch.includes("direct")) { label = "Direct (Typing URL, Bookmarks)"; icon = "🔗"; }
                        else if (ch.includes("search")) { label = "Organic Search (Google, Bing)"; icon = "🔍"; }
                        else if (ch.includes("referral")) { label = "Referrals (Partner websites)"; icon = "🌐"; }

                        const val = Number(item.sessions) || 0;

                        return (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-medium flex items-center gap-1.5 truncate max-w-[75%]">
                                <span>{icon}</span>
                                <span className="truncate">{label}</span>
                              </span>
                              <span className="font-semibold text-gray-700">{val} {val === 1 ? 'session' : 'sessions'}</span>
                            </div>
                            <ProgressBar value={val} max={maxCh || 1} />
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* COUNTRIES & CITIES (LEVELED WITH ACQUISITION CHANNELS & SCROLLABLE) */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between h-[340px]">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>{geoTab === "countries" ? "Countries" : "Top Cities"}</span>
                        <InfoTooltip text={geoTab === "countries" ? "Geographic countries where candidate traffic originates based on visitor IP." : "Specific cities where visitor traffic originates."} />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {geoTab === "countries" ? "Candidate visitor distribution by country" : "Top visitor cities across the globe"}
                      </p>
                    </div>
                    <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold shrink-0">
                      <button
                        type="button"
                        onClick={() => setGeoTab("countries")}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${geoTab === "countries" ? "bg-white shadow text-black" : "text-gray-500 hover:text-black"}`}
                      >
                        🌍 Countries
                      </button>
                      <button
                        type="button"
                        onClick={() => setGeoTab("cities")}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${geoTab === "cities" ? "bg-white shadow text-black" : "text-gray-500 hover:text-black"}`}
                      >
                        🏙️ Cities
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 overflow-y-auto pr-2 max-h-[235px]">
                    {geoTab === "countries" ? (
                      <>
                        {(!data.countries || data.countries.length === 0) && <p className="text-gray-400 text-sm">No country data available.</p>}
                        {data.countries && data.countries.map((item: any, i: number) => (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-medium truncate">{item.country}</span>
                              <span className="font-semibold text-gray-700">{item.users}</span>
                            </div>
                            <ProgressBar value={item.users} max={Math.max(...data.countries.map((p: any) => p.users), 1)} />
                          </div>
                        ))}
                      </>
                    ) : (
                      <>
                        {(!data.cities || data.cities.length === 0) && <p className="text-gray-400 text-sm">No city data available.</p>}
                        {data.cities && data.cities.map((item: any, i: number) => (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-medium truncate">{item.city}</span>
                              <span className="font-semibold text-gray-700">{item.users}</span>
                            </div>
                            <ProgressBar value={item.users} max={Math.max(...data.cities.map((p: any) => p.users), 1)} />
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* DEVICES (LEVELED WITH BROWSERS) */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between h-[300px]">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>Devices</span>
                        <InfoTooltip text="Device hardware used by visitors (Desktop computers, Mobile smartphones, Tablets)." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">Visitor platform breakdown</p>
                    </div>
                  </div>
                  <div className="space-y-3 overflow-y-auto pr-1 max-h-[195px]">
                    {!data.devices || data.devices.length === 0 ? <p className="text-gray-400 text-sm">No device data available.</p> : null}
                    {data.devices && data.devices.map((item: any, i: number) => (
                      <div key={i} className="text-sm">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-medium capitalize">{item.deviceCategory}</span>
                          <span className="font-semibold text-gray-700">{item.users}</span>
                        </div>
                        <ProgressBar value={item.users} max={Math.max(...data.devices.map((p: any) => p.users), 1)} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* BROWSERS (LEVELED WITH DEVICES & SCROLLABLE) */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between h-[300px]">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>Browsers</span>
                        <InfoTooltip text="Web browsers used by visitors to access the website (Chrome, Safari, Edge, Firefox, etc.)." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">Browser client distribution</p>
                    </div>
                  </div>
                  <div className="space-y-3 overflow-y-auto pr-2 max-h-[195px]">
                    {(!data.browsers || data.browsers.length === 0) && <p className="text-gray-400 text-sm">No browser data available.</p>}
                    {data.browsers && data.browsers.map((item: any, i: number) => (
                      <div key={i} className="text-sm">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-medium truncate">{item.browser}</span>
                          <span className="font-semibold text-gray-700">{item.users}</span>
                        </div>
                        <ProgressBar value={item.users} max={Math.max(...data.browsers.map((p: any) => p.users), 1)} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
 </div>
            )}
            </>
            )}
          </div>
          </div>
        ) : null}
      
          
</section>
    </div>
  );
}
