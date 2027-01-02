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
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import QuizAnalyticsTab from "@/components/admin/QuizAnalyticsTab";
import SectionAnalyticsShell, {
  InfoTooltip,
  TrendBadge,
  calcPeriodDelta,
  SectionPagesBreakdownCard,
} from "@/components/admin/SectionAnalyticsShell";
import ButtonsAndInquiriesTab from "@/components/admin/ButtonsAndInquiriesTab";
import JobsPostsPerformanceCard from "@/components/admin/JobsPostsPerformanceCard";
import SeoAndAudienceTab from "@/components/admin/SeoAndAudienceTab";
import {
  InternshipsSectionTab,
  CompaniesSectionTab,
  InstitutionsSectionTab,
  ExamsSectionTab,
  FeedsSectionTab,
} from "@/components/admin/DomainSectionTabs";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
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

// Reusable Vertical Bar Chart Component with Mobile Tap + Desktop Hover Explanations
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
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedIdx(null);
  }, [items, dataKey]);

  useEffect(() => {
    if (selectedIdx === null) return;
    const onOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (target && chartRef.current && !chartRef.current.contains(target)) {
        setSelectedIdx(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedIdx(null);
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("touchstart", onOutside, { passive: true, capture: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("touchstart", onOutside, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [selectedIdx]);

  if (!items || items.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-gray-400">
        No breakdown data available for this timeframe
      </div>
    );
  }

  const values = items.map(item => Number(item[dataKey]) || 0);
  const max = Math.max(...values, 1);

  const formatMetricVal = (v: number) =>
    isDuration ? formatDuration(v) : isPercentage ? `${v}%` : v.toLocaleString();

  const selectedItem = selectedIdx !== null ? items[selectedIdx] : null;
  const selectedVal = selectedItem ? Number(selectedItem[dataKey]) || 0 : 0;

  return (
    <div ref={chartRef} className="w-full" data-no-tab-swipe="true">
      {selectedItem ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-gray-900 text-white px-2.5 py-1.5 text-[11px] font-mono shadow-xs">
          <span className="truncate">
            <strong className="text-white">{formatMetricVal(selectedVal)}</strong>
            <span className="text-gray-300 ml-1.5">· {selectedItem.fullLabel || selectedItem.label}</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedIdx(null)}
            className="text-gray-300 hover:text-white px-1 cursor-pointer shrink-0"
            aria-label="Clear selected bar"
          >
            ✕
          </button>
        </div>
      ) : (
        <p className="sm:hidden text-[10px] text-gray-400 mb-1.5">Tap any bar to inspect exact value</p>
      )}

      <div className={`${height} flex items-end gap-0.5 sm:gap-1.5 px-1 py-1`}>
        {items.map((item, idx) => {
          const val = Number(item[dataKey]) || 0;
          const heightPct = Math.max(val > 0 ? 10 : 3, Math.round((val / max) * 100));
          const formattedVal = formatMetricVal(val);
          const isSelected = selectedIdx === idx;

          return (
            <button
              key={idx}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${item.fullLabel || item.label}: ${formattedVal}`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIdx(prev => (prev === idx ? null : idx));
              }}
              className="flex-1 h-full flex flex-col justify-end items-center relative group min-w-[6px] cursor-pointer focus:outline-none"
            >
              {/* Desktop fine-pointer hover tooltip (tapped value also shows in bar header above) */}
              <div
                className={`hidden sm:block absolute -top-9 bg-gray-900 text-white text-[10px] font-mono px-2 py-1 rounded-md transition-all pointer-events-none shadow-xl z-30 whitespace-nowrap ${
                  isSelected
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 [@media(hover:hover)]:group-hover:opacity-100 -translate-y-1 [@media(hover:hover)]:group-hover:translate-y-0"
                }`}
              >
                <span className="font-bold">{formattedVal}</span>
                <span className="text-gray-300 ml-1">({item.fullLabel || item.label})</span>
              </div>
              {/* Vertical Bar */}
              <div
                className={`w-full rounded-t-sm transition-all duration-200 ${colorClass} ${
                  isSelected
                    ? "ring-2 ring-gray-900 ring-offset-1 opacity-100"
                    : selectedIdx !== null
                    ? "opacity-45 hover:opacity-80"
                    : "[@media(hover:hover)]:group-hover:opacity-80"
                }`}
                style={{ height: `${heightPct}%` }}
              ></div>
            </button>
          );
        })}
      </div>

      {showAxis && (
        <div className="flex justify-between text-[10px] sm:text-[11px] text-gray-500 pt-2 border-t border-gray-100 font-mono mt-1 px-1">
          {items.length <= 14 ? (
            items.map((item, i) => (
              <span
                key={i}
                className={`truncate text-center ${
                  selectedIdx === i ? "font-bold text-gray-950" : ""
                }`}
              >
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
              className={`w-full rounded-t-xs ${colorClass} opacity-75 [@media(hover:hover)]:group-hover:opacity-100 transition-all`}
              style={{ height: `${heightPct}%` }}
            ></div>
          </div>
        );
      })}
    </div>
  );
}

// Comparison Bar Chart (Current Period vs. Preceding Periods with Mobile Tap + Desktop Hover)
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
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedIdx(null);
  }, [items, dataKey]);

  useEffect(() => {
    if (selectedIdx === null) return;
    const onOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (target && chartRef.current && !chartRef.current.contains(target)) {
        setSelectedIdx(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedIdx(null);
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("touchstart", onOutside, { passive: true, capture: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("touchstart", onOutside, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [selectedIdx]);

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

  const formatMetricVal = (v: number) =>
    isDuration ? formatDuration(v) : isPercentage ? `${v}%` : v.toLocaleString();

  const selectedItem = selectedIdx !== null ? items[selectedIdx] : null;
  const selectedVal = selectedItem ? Number(selectedItem[dataKey]) || 0 : 0;

  return (
    <div ref={chartRef} className="w-full" data-no-tab-swipe="true">
      {selectedItem ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-gray-900 text-white px-2.5 py-1.5 text-[11px] font-mono shadow-xs">
          <span className="truncate">
            <strong className="text-white">{formatMetricVal(selectedVal)}</strong>
            <span className="text-gray-300 ml-1.5">· {selectedItem.fullLabel || selectedItem.label}</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedIdx(null)}
            className="text-gray-300 hover:text-white px-1 cursor-pointer shrink-0"
            aria-label="Clear selected comparison bar"
          >
            ✕
          </button>
        </div>
      ) : (
        <p className="sm:hidden text-[10px] text-gray-400 mb-1.5">Tap any bar to compare exact value</p>
      )}

      <div className={`${height} flex items-end justify-between gap-2 sm:gap-3 px-2 py-1`}>
        {items.map((item, idx) => {
          const val = Number(item[dataKey]) || 0;
          const isCur = Boolean(item.isCurrent);
          const heightPct = Math.max(val > 0 ? 12 : 4, Math.round((val / max) * 100));
          const formattedVal = formatMetricVal(val);
          const isSelected = selectedIdx === idx;

          return (
            <button
              key={idx}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${item.fullLabel || item.label}: ${formattedVal}`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIdx(prev => (prev === idx ? null : idx));
              }}
              className="flex-1 h-full flex flex-col justify-end items-center relative group min-w-[26px] cursor-pointer focus:outline-none"
            >
              {/* Tooltip on hover or tap */}
              <div
                className={`hidden sm:block absolute -top-9 bg-gray-900 text-white text-[10px] font-mono px-2 py-1 rounded-md transition-all pointer-events-none shadow-xl z-30 whitespace-nowrap ${
                  isSelected
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 [@media(hover:hover)]:group-hover:opacity-100 -translate-y-1 [@media(hover:hover)]:group-hover:translate-y-0"
                }`}
              >
                <span className="font-bold">{formattedVal}</span>
                <span className="text-gray-300 ml-1">({item.fullLabel || item.label})</span>
              </div>
              {/* Value indicator directly above bar when selected or hovered */}
              <span
                className={`text-[10px] font-bold mb-0.5 transition-opacity ${
                  isSelected
                    ? "opacity-100 text-gray-950"
                    : "opacity-80 sm:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 text-gray-700"
                }`}
              >
                {formattedVal}
              </span>
              {/* Comparison Bar */}
              <div
                className={`w-full rounded-t-md transition-all duration-200 ${
                  isCur ? `${colorClass} ring-1 ring-black/10 shadow-xs` : "bg-gray-300 hover:bg-gray-400"
                } ${
                  isSelected
                    ? "ring-2 ring-gray-950 ring-offset-1 opacity-100"
                    : selectedIdx !== null
                    ? "opacity-50"
                    : ""
                }`}
                style={{ height: `${heightPct}%` }}
              ></div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between gap-1 text-[10px] sm:text-[11px] text-gray-500 pt-1.5 border-t border-gray-100 font-mono mt-1 px-1">
        {items.map((item, idx) => (
          <span
            key={idx}
            className={`flex-1 text-center truncate ${
              selectedIdx === idx || item.isCurrent ? "font-bold text-gray-900" : "text-gray-500"
            }`}
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export type MainAnalyticsTab =
  | "overview"
  | "jobs"
  | "internships"
  | "companies"
  | "institutions"
  | "exams"
  | "feeds"
  | "quizzes"
  | "buttons"
  | "seo";

export default function AnalyticsDashboardClient({ initialTab }: { initialTab?: MainAnalyticsTab }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [days, setDays] = useState("today");
  const [pageTab, setPageTab] = useState<"all" | "main" | "jobs" | "companies">("all");
  const [overviewSectionMode, setOverviewSectionMode] = useState<"sections" | "pages" | "landing">("sections");
  const [expandedSectionArea, setExpandedSectionArea] = useState<string | null>(null);
  const [listingMode, setListingMode] = useState<"top" | "recent">("recent");
  const [filterAdminShares, setFilterAdminShares] = useState(false);
  const [trafficTab, setTrafficTab] = useState<"outside" | "inside">("outside");
  const [gscData, setGscData] = useState<any>(null);
  const [gscLoading, setGscLoading] = useState(false);
  const [authTick, setAuthTick] = useState(0);
  const [selectedOverviewMetric, setSelectedOverviewMetric] = useState<
    "activeUsers" | "sessions" | "pageViews" | "avgSessionDuration" | "bounceRate" | "totalActions"
  >("activeUsers");
  const [selectedConversionMetric, setSelectedConversionMetric] = useState<
    "applyClicks" | "emailClicks" | "contactClicks" | "shareClicks" | "saveClicks"
  >("applyClicks");
  const [isCeoOrSuper, setIsCeoOrSuper] = useState(false);
  const MAIN_TAB_ORDER: MainAnalyticsTab[] = [
    "overview",
    "jobs",
    "internships",
    "companies",
    "institutions",
    "exams",
    "feeds",
    "quizzes",
    "buttons",
    "seo",
  ];

  const [activeMainTab, setActiveMainTab] = useState<MainAnalyticsTab>(() => {
    if (initialTab) return initialTab;
    if (typeof window !== "undefined") {
      const path = window.location.pathname;
      if (path.endsWith("/colleges")) return "institutions";
      if (path.endsWith("/exams")) return "exams";
      if (path.endsWith("/feeds")) return "feeds";
      const t = new URLSearchParams(window.location.search).get("tab");
      if (
        t === "jobs" ||
        t === "internships" ||
        t === "companies" ||
        t === "institutions" ||
        t === "exams" ||
        t === "feeds" ||
        t === "quizzes" ||
        t === "buttons" ||
        t === "seo"
      ) {
        return t;
      }
      if (t === "directory") return "institutions";
      if (t === "resources" || t === "community") return "feeds";
      if (t === "growth") return "seo";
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
    "Resources & Community": "feeds",
    "Buttons & Inquiries": "buttons",
  };

  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const touchStartRef = useRef<{ x: number; y: number; time: number; skip: boolean } | null>(null);
  const hasLoadedDataRef = useRef(false);
  const lastErrorRef = useRef("");
  lastErrorRef.current = error;
  const forceRefreshRef = useRef(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  // Module-scoped cache across tab/page navigation within the same session (2 min max, silent background refresh after 15s)
  const STALE_REFRESH_MS = 15 * 1000;
  const CACHE_TTL_MS = 2 * 60 * 1000;
  const getClientCache = () => {
    const w = typeof window !== "undefined" ? (window as any) : null;
    if (!w) return null;
    if (!w.__tiaAnalyticsCache) {
      w.__tiaAnalyticsCache = new Map<string, { data: any; gsc: any; at: number }>();
    }
    return w.__tiaAnalyticsCache as Map<string, { data: any; gsc: any; at: number }>;
  };

  const handleSwitchMainTab = (tab: MainAnalyticsTab) => {
    setActiveMainTab(tab);
    if (typeof window !== "undefined") {
      let nextUrl = "/admin/analytics";
      if (tab === "institutions") nextUrl = "/admin/analytics/colleges";
      else if (tab === "exams") nextUrl = "/admin/analytics/exams";
      else if (tab === "feeds") nextUrl = "/admin/analytics/feeds";
      else if (tab !== "overview") nextUrl = `/admin/analytics?tab=${tab}`;
      window.history.replaceState({}, "", nextUrl);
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

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      // Supabase fires SIGNED_IN / TOKEN_REFRESHED whenever the browser tab regains focus.
      // Only re-fetch if analytics hasn't loaded yet or previously failed auth.
      if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && (!hasLoadedDataRef.current || lastErrorRef.current)) {
        setAuthTick((n) => n + 1);
      }
    });
    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const cache = getClientCache();
    const isForced = forceRefreshRef.current;
    const cached = !isForced ? cache?.get(days) : null;
    forceRefreshRef.current = false;

    const cacheAge = cached?.at ? Date.now() - cached.at : Infinity;
    const hasFreshCache = Boolean(cached && cached.data && cacheAge < CACHE_TTL_MS);

    if (hasFreshCache && cached) {
      setData(cached.data);
      if (cached.gsc) setGscData(cached.gsc);
      setLastUpdatedAt(cached.at);
      hasLoadedDataRef.current = true;
      setError("");
      setLoading(false);
      setGscLoading(false);
      // Stale-while-revalidate: if older than 15s, silently refresh in background for utmost latest data
      if (cacheAge < STALE_REFRESH_MS) {
        return () => {
          cancelled = true;
          controller.abort();
        };
      }
    }

    async function getAuthHeaders(): Promise<Record<string, string>> {
      const headers: Record<string, string> = {};
      try {
        let { data: sessionData } = await supabase.auth.getSession();
        let token = sessionData?.session?.access_token;
        const expiresAtMs = (sessionData?.session?.expires_at || 0) * 1000;
        if (!token || (expiresAtMs > 0 && expiresAtMs < Date.now() + 10_000)) {
          const refreshed = await supabase.auth.refreshSession().catch(() => null);
          if (refreshed?.data?.session?.access_token) {
            token = refreshed.data.session.access_token;
          }
        }
        if (token) headers["Authorization"] = `Bearer ${token}`;
      } catch {}
      try {
        const raw = localStorage.getItem("currentUser");
        if (raw && raw !== "null") {
          const parsed = JSON.parse(raw);
          if (parsed?.id) headers["x-admin-id"] = String(parsed.id);
          if (parsed?.email) headers["x-admin-email"] = String(parsed.email);
        }
      } catch {}
      return headers;
    }

    async function fetchData(silent = false) {
      if (!silent) setLoading(true);
      setError("");
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/ga/report?days=${encodeURIComponent(days)}&_t=${Date.now()}`, {
          cache: "no-store",
          headers,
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
          if (!silent) setError(json.error);
        } else {
          const nowTs = Date.now();
          hasLoadedDataRef.current = true;
          setData(json);
          setLastUpdatedAt(nowTs);
          const prev = cache?.get(days);
          cache?.set(days, { data: json, gsc: prev?.gsc || null, at: nowTs });
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== "AbortError" && !silent) {
          setError(err.message);
        }
      } finally {
        if (!cancelled && !silent) {
          setLoading(false);
        }
      }
    }

    async function fetchGsc() {
      setGscLoading(true);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/gsc/report?days=${encodeURIComponent(days)}`, {
          cache: "no-store",
          headers,
          signal: controller.signal,
        });
        const json = await res.json();
        if (!cancelled) {
          setGscData(json);
          const prev = cache?.get(days);
          if (prev) {
            cache?.set(days, { ...prev, gsc: json });
          }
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

    fetchData(hasFreshCache);
    if (!hasFreshCache || isForced) {
      fetchGsc();
    }

    // Auto-refresh silently every 45s while visible so Realtime, 1h & Today stay live automatically
    const pollInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchData(true);
      }
    }, 45_000);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      controller.abort();
    };
  }, [days, authTick]);

  return (
    <div className="bg-[#e5e9f0] min-h-screen text-gray-950 font-sans">
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        
        {/* STICKY HEADER & TIMELINE CONTROLS */}
        <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md py-2.5 mb-4 sm:mb-5 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-gray-300 shadow-xs transition-all">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-3">
              <AdminQuickMenu />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">Analytics</h1>
                  {data?.overview?.realtimeUsers !== undefined && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>{data.overview.realtimeUsers} Live</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      getClientCache()?.delete(days);
                      forceRefreshRef.current = true;
                      setAuthTick((n) => n + 1);
                    }}
                    disabled={loading}
                    title="Refresh live analytics data"
                    aria-label="Refresh analytics"
                    className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 transition cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                  </button>
                  {lastUpdatedAt && (
                    <span className="hidden md:inline-block text-[10px] font-mono text-gray-400">
                      Updated {new Date(lastUpdatedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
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

          {/* 10 INDEPENDENT NON-OVERLAPPING TOP-LEVEL TABS */}
          <div className="flex items-start justify-between gap-2 mt-2.5 pt-2.5 border-t border-gray-200">
            <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible max-w-full flex-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {[
                { id: "overview" as const, icon: "📊", label: "Overview" },
                { id: "jobs" as const, icon: "💼", label: "Jobs" },
                { id: "internships" as const, icon: "🎓", label: "Internships" },
                { id: "companies" as const, icon: "🏢", label: "Companies" },
                { id: "institutions" as const, icon: "🏛️", label: "Colleges" },
                { id: "exams" as const, icon: "📝", label: "Exams" },
                { id: "feeds" as const, icon: "📰", label: "Feeds" },
                { id: "quizzes" as const, icon: "🧩", label: "Quizzes" },
                { id: "buttons" as const, icon: "🖱️", label: "Clicks & UTMs" },
                { id: "seo" as const, icon: "🔎", label: "SEO & Audience" },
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
          <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold mb-1">Failed to load analytics</h3>
              <p className="text-sm">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setAuthTick((n) => n + 1)}
              className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Retry
            </button>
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
                  views:
                    data.sectionTotals?.["Quizzes"] ??
                    (data.pages || [])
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
              <ExamsSectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "feeds" ? (
              <FeedsSectionTab
                data={data}
                daysLabel={getPeriodLabel(days)}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "buttons" ? (
              <ButtonsAndInquiriesTab
                siteInspection={data.siteInspection}
                conversions={data.conversions}
                verificationStats={data.verificationStats}
                utmCampaigns={data.utmCampaigns || []}
                utmAttributionBreakdown={data.utmAttributionBreakdown}
                onBackToOverview={() => handleSwitchMainTab("overview")}
              />
            ) : activeMainTab === "seo" ? (
              <SeoAndAudienceTab
                data={data}
                gscData={gscData}
                gscLoading={gscLoading}
                days={days}
                onRetryGsc={() => setAuthTick((n) => n + 1)}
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
                        {(data.conversions?.applyClicks || 0) +
                          (data.conversions?.emailClicks || 0) +
                          (data.conversions?.contactClicks || 0) +
                          (data.conversions?.shareClicks || 0) +
                          (data.conversions?.saveClicks || 0)}
                      </p>
                      <TrendBadge delta={calcPeriodDelta(days === "lifetime" ? undefined : data.chartSeries?.comparison, "totalActions")} />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 truncate">
                    {(data.conversions?.applyClicks || 0) + (data.conversions?.emailClicks || 0) + (data.conversions?.contactClicks || 0)} apply · {data.conversions?.shareClicks || 0} shares · {data.conversions?.saveClicks || 0} saves →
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
                  onClick={() => handleSwitchMainTab("buttons")}
                  title="Open Actions & Funnels"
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
                        {selectedOverviewMetric === "activeUsers"
                          ? "Per-interval unique visitors (repeat visits across hours/days count in each interval bar)."
                          : "Exact interval distribution across the selected timeframe (matches overview total)."}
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

              {/* ROW 3: CONSOLIDATED WEBSITE SECTIONS, INDIVIDUAL PAGE VIEWS & ENTRY DOORS */}
              {(() => {
                const si = data.siteInspection || {};
                const areaRows: any[] = si.areaAttribution || [];

                const filteredPages = (data.pages || []).filter((p: any) => {
                  const pathClean = (p.path || "").split("?")[0];
                  if (pathClean.startsWith("/admin") || pathClean.startsWith("/api")) {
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

                const entryDoors = (data.landingPages || []).filter((p: any) => {
                  const pathClean = (p.path || "").split("?")[0].toLowerCase();
                  return !pathClean.includes("admin") && !pathClean.includes("api");
                });

                const totalTrackedSectionViews = areaRows.reduce(
                  (sum: number, a: any) => sum + (Number(a.totalVisits) || 0),
                  0
                );

                return (
                  <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
                    <div className="bg-[#14171d] px-4 py-3 border-b border-gray-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm sm:text-base font-semibold text-gray-100 flex items-center flex-wrap gap-2">
                          <span>🧭 Website Sections, Page Views &amp; Entry Doors</span>
                          <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                            {totalTrackedSectionViews.toLocaleString()} Total Views · {areaRows.length} Sections
                          </span>
                        </h2>
                        <p className="text-xs text-gray-300 mt-0.5">
                          Consolidated view of section totals, individual page view counts &amp; visitor entry doors
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 bg-white/10 p-1 rounded-xl border border-white/15 text-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => setOverviewSectionMode("sections")}
                          className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                            overviewSectionMode === "sections"
                              ? "bg-white text-gray-900 shadow-2xs"
                              : "text-gray-200 hover:text-white"
                          }`}
                        >
                          Sections ({areaRows.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setOverviewSectionMode("pages")}
                          className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                            overviewSectionMode === "pages"
                              ? "bg-white text-gray-900 shadow-2xs"
                              : "text-gray-200 hover:text-white"
                          }`}
                        >
                          📄 Page Views ({filteredPages.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setOverviewSectionMode("landing")}
                          className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                            overviewSectionMode === "landing"
                              ? "bg-white text-gray-900 shadow-2xs"
                              : "text-gray-200 hover:text-white"
                          }`}
                        >
                          🚪 Entry Doors ({entryDoors.length})
                        </button>
                      </div>
                    </div>

                    {overviewSectionMode === "sections" && (
                      areaRows.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500">
                          Section summary appears automatically as visitors open Jobs, Internships, Companies, Colleges, Exams &amp; Quizzes.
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
                                <th className="py-2.5 px-3">Top Source · Page Breakdown</th>
                                <th className="py-2.5 px-3">Primary Browser</th>
                                <th className="py-2.5 px-3 text-right">Mobile</th>
                                <th className="py-2.5 px-4 text-right">Inspect</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {areaRows.map((a: any) => {
                                const targetTab = AREA_TO_TAB_MAP[a.area];
                                const isExpanded = expandedSectionArea === a.area;
                                const topPages: Array<{ label: string; count: number; selfViews?: number }> = a.topPages || [];
                                return (
                                  <React.Fragment key={a.area}>
                                    <tr className="hover:bg-gray-50">
                                      <td className="py-3 px-4 font-semibold text-gray-900">{a.area}</td>
                                      <td className="py-3 px-3 text-right font-mono font-semibold text-gray-900 whitespace-nowrap">
                                        {(a.totalVisits || 0).toLocaleString()}
                                        {(a.selfViews || 0) > 0 && (
                                          <span className="ml-1 text-[11px] font-normal text-gray-500">
                                            ({a.selfViews} self)
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                                        {(a.uniqueVisitors || 0).toLocaleString()}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                                        {a.registeredVisits || 0} / {a.guestVisits || 0}
                                      </td>
                                      <td className="py-3 px-3 text-gray-800">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span>{a.topSource || "—"}</span>
                                          {topPages.length > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedSectionArea(isExpanded ? null : a.area)
                                              }
                                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 cursor-pointer"
                                            >
                                              {isExpanded ? "Hide pages ▲" : `${topPages.length} pages ▼`}
                                            </button>
                                          )}
                                        </div>
                                      </td>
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
                                    {isExpanded && topPages.length > 0 && (
                                      <tr className="bg-gray-50/80">
                                        <td colSpan={8} className="px-4 py-2.5">
                                          <div className="flex flex-wrap gap-2">
                                            {topPages.map((pg) => (
                                              <a
                                                key={pg.label}
                                                href={pg.label}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-black text-[11px] font-mono text-gray-800"
                                              >
                                                <span className="truncate max-w-[220px]">{pg.label}</span>
                                                <span className="font-bold text-black">{pg.count}</span>
                                                {(pg.selfViews || 0) > 0 && (
                                                  <span className="text-[10px] text-gray-500">({pg.selfViews} self)</span>
                                                )}
                                              </a>
                                            ))}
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
                      )
                    )}

                    {overviewSectionMode === "pages" && (
                      <div className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200">
                          <span className="text-xs text-gray-600 flex items-center">
                            Most viewed individual pages across Trapped Into Architecture
                            <InfoTooltip text="Individual page views recorded in GA4 for this timeframe." />
                          </span>
                          <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0 overflow-x-auto no-scrollbar">
                            <button type="button" onClick={() => setPageTab("all")} className={`px-2.5 py-1 rounded-full transition cursor-pointer ${pageTab === "all" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>All</button>
                            <button type="button" onClick={() => setPageTab("main")} className={`px-2.5 py-1 rounded-full transition cursor-pointer ${pageTab === "main" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>Pages</button>
                            <button type="button" onClick={() => setPageTab("jobs")} className={`px-2.5 py-1 rounded-full transition cursor-pointer ${pageTab === "jobs" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>Posts</button>
                            <button type="button" onClick={() => setPageTab("companies")} className={`px-2.5 py-1 rounded-full transition cursor-pointer ${pageTab === "companies" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}>Companies</button>
                          </div>
                        </div>

                        {filteredPages.length === 0 ? (
                          <p className="text-gray-400 text-sm py-8 text-center">No page view data available for this category.</p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 max-h-[340px] overflow-y-auto pr-1">
                            {(() => {
                              const maxViews = Math.max(...filteredPages.map((p: any) => Number(p.views) || 0), 1);
                              return filteredPages.map((item: any, i: number) => {
                                let displayTitle = item.title && item.title !== "(not set)" ? item.title.replace(/ \| Trapped Into Architecture/gi, "") : item.path;
                                const p = (item.path || "").split("?")[0];
                                if (p === "/") displayTitle = "Home Page";
                                if (p === "/jobs") displayTitle = "Jobs Page";
                                if (p === "/companies") displayTitle = "Companies Page";
                                if (p === "/internships") displayTitle = "Internships Page";
                                if (p === "/contact") displayTitle = "Contact Page";
                                return (
                                  <div key={i} className="text-xs sm:text-sm">
                                    <div className="flex justify-between items-center mb-1 gap-2">
                                      <a
                                        href={item.path}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-medium truncate hover:text-blue-600 hover:underline transition cursor-pointer"
                                        title={displayTitle}
                                      >
                                        {displayTitle}
                                      </a>
                                      <span className="font-semibold font-mono text-gray-800 shrink-0">
                                        {item.views}
                                        {(item.selfViews || 0) > 0 && (
                                          <span className="ml-1 text-[11px] font-normal text-gray-400">
                                            ({item.selfViews} self)
                                          </span>
                                        )}
                                      </span>
                                    </div>
                                    <ProgressBar value={Number(item.views) || 0} max={maxViews} />
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        )}
                      </div>
                    )}

                    {overviewSectionMode === "landing" && (
                      <div className="p-4 space-y-3">
                        <p className="text-xs text-gray-600 flex items-center pb-2 border-b border-gray-200">
                          Initial landing pages where visitors first arrived at the website
                          <InfoTooltip text="Entry doors (first pages opened when starting a session)." />
                        </p>
                        {entryDoors.length === 0 ? (
                          <p className="text-gray-400 text-sm py-8 text-center">No entry door data recorded yet.</p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 max-h-[340px] overflow-y-auto pr-1">
                            {(() => {
                              const maxSessions = Math.max(...entryDoors.map((p: any) => Number(p.sessions) || 0), 1);
                              return entryDoors.map((item: any, i: number) => {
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
                                  <div key={i} className="text-xs sm:text-sm">
                                    <div className="flex justify-between items-center mb-1 gap-2">
                                      <a
                                        href={item.path}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-medium truncate hover:text-blue-600 hover:underline transition cursor-pointer"
                                        title={displayTitle}
                                      >
                                        {displayTitle}
                                      </a>
                                      <span className="font-semibold font-mono text-gray-800 shrink-0">
                                        {sessions} {sessions === 1 ? "entry" : "entries"}
                                      </span>
                                    </div>
                                    <ProgressBar value={sessions} max={maxSessions} />
                                  </div>
                                );
                              });
                            })()}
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
                  data.sectionTotals?.["Jobs"] ??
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

            <SectionPagesBreakdownCard
              rows={data.jobSeoPagesAnalytics || []}
              emoji="🗺️"
              title="City &amp; State Job SEO Pages — View Counts"
              subtitle={`Programmatic location landing pages (/jobs/city/* and /jobs/state/*) visited in ${getPeriodLabel(days)}`}
              entityLabel="SEO location pages"
              searchPlaceholder="Search city or state SEO page (e.g. Mumbai, Karnataka)..."
              daysLabel={getPeriodLabel(days)}
              emptyText="No City or State SEO job page visits recorded in this period yet."
            />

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

            {/* EXPERIENCE LEVEL DEMAND VS SUPPLY RADAR (SINGLE-COLUMN FULL CARD; FIRMS LEADERBOARD LIVES IN COMPANIES TAB) */}
            <div>
              {/* EXPERIENCE LEVEL DEMAND VS SUPPLY RADAR */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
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
            </SectionAnalyticsShell>
            )}

            {activeMainTab === "overview" && (
            /* DETAILED BREAKDOWN CARDS */
            <div className="space-y-4">
              {/* INBOUND TRAFFIC + ACQUISITION CHANNELS */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* TRAFFIC SOURCES & REFERRALS */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>Inbound Traffic &amp; Referrals</span>
                        <InfoTooltip text="External channels, apps, AI engines, and websites driving candidate traffic to Trapped Into Architecture." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {trafficTab === "outside"
                          ? "External apps, AI tools & websites bringing visitors"
                          : "Internal page-to-page navigation (Excludes Admin)"}
                      </p>
                    </div>
                    <div className="flex bg-gray-100 p-1 rounded-full text-xs shrink-0 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setTrafficTab("outside")}
                        className={`px-3 py-1 rounded-full transition flex items-center gap-1.5 cursor-pointer ${trafficTab === "outside" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                      >
                        <span>🌐</span>
                        <span>Outside</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrafficTab("inside")}
                        className={`px-3 py-1 rounded-full transition flex items-center gap-1.5 cursor-pointer ${trafficTab === "inside" ? "bg-white shadow text-black font-semibold" : "text-gray-500 hover:text-black"}`}
                      >
                        <span>🔄</span>
                        <span>Inside</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 overflow-y-auto pr-1 max-h-[300px]">
                    {trafficTab === "outside" ? (
                      (() => {
                        const list = (data.outsideReferrers && data.outsideReferrers.length > 0)
                          ? data.outsideReferrers
                          : (data.referrers || data.sources || []);

                        const cleanList = list.filter((item: any) => {
                          const raw = (item.referrer || item.source || item.label || "").toLowerCase();
                          return !raw.includes("admin");
                        });

                        const aggMap: Record<string, { label: string; count: number; category: string; rawName: string }> = {};

                        cleanList.forEach((item: any) => {
                          const rawName = (item.label || item.referrer || item.source || "Direct Traffic").trim();
                          const lower = rawName.toLowerCase();
                          if (!rawName || lower === "(not set)" || lower === "(empty)" || lower === "not set") return;

                          let label = item.label || rawName;
                          let category = item.category || "website";

                          if (lower.includes("chatgpt") || lower.includes("openai")) {
                            category = "ai";
                            label = "ChatGPT (AI Referral)";
                          } else if (lower.includes("perplexity")) {
                            category = "ai";
                            label = "Perplexity AI (AI Referral)";
                          } else if (lower.includes("claude.ai") || lower.includes("anthropic")) {
                            category = "ai";
                            label = "Claude AI (AI Referral)";
                          } else if (lower.includes("whatsapp")) {
                            category = "whatsapp";
                            label = (lower.includes("web") || lower.includes("desktop"))
                              ? "WhatsApp Web (Desktop)"
                              : "WhatsApp (Mobile App)";
                          } else if (lower.includes("facebook") || lower.includes("fb.me")) {
                            category = "facebook";
                            label = (lower.includes("mobile") || lower.includes("m.facebook") || lower.includes("lm.facebook"))
                              ? "Facebook (Mobile App)"
                              : "Facebook (Desktop / Web)";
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
                          return <p className="text-gray-400 text-sm py-6 text-center">No external referrer traffic recorded in this period yet.</p>;
                        }

                        const maxVal = Math.max(...aggregatedList.map((p: any) => p.count || 0), 1);

                        const getIcon = (cat: string, label: string) => {
                          const l = (label || "").toLowerCase();
                          if (cat === "ai" || l.includes("chatgpt") || l.includes("perplexity") || l.includes("claude")) return "🤖";
                          if (cat === "whatsapp" || l.includes("whatsapp")) return "💬";
                          if (cat === "instagram" || l.includes("instagram")) return "📸";
                          if (cat === "linkedin" || l.includes("linkedin")) return "💼";
                          if (cat === "google" || l.includes("google")) return "🔍";
                          if (cat === "facebook" || l.includes("facebook")) return "👥";
                          if (cat === "twitter" || l.includes("twitter") || l.includes("x.com")) return "🐦";
                          if (cat === "direct" || l.includes("direct")) return "🔗";
                          return "🌐";
                        };

                        return aggregatedList.map((item: any, i: number) => (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1 gap-2">
                              <span className="font-medium truncate flex items-center gap-1.5" title={item.rawName}>
                                <span className="text-base">{getIcon(item.category, item.label)}</span>
                                <span className="truncate">{item.label}</span>
                              </span>
                              <span className="font-semibold font-mono text-gray-800 shrink-0">{item.count}</span>
                            </div>
                            <ProgressBar value={item.count} max={maxVal} />
                          </div>
                        ));
                      })()
                    ) : (
                      (() => {
                        const list = (data.insideReferrers || []).filter((item: any) => {
                          const path = (item.path || item.referrer || item.label || "").toLowerCase();
                          return !path.includes("admin");
                        });

                        if (list.length === 0) {
                          return (
                            <div className="text-center py-6">
                              <p className="text-gray-400 text-sm">No internal page navigation recorded in this period.</p>
                              <p className="text-[11px] text-gray-400 mt-1">Shows when candidates move between pages (e.g. Home → Jobs)</p>
                            </div>
                          );
                        }

                        const maxVal = Math.max(...list.map((p: any) => Number(p.users || p.sessions) || 0), 1);

                        return list.map((item: any, i: number) => {
                          const val = Number(item.users || item.sessions) || 0;
                          const displayLabel = item.label || item.path;
                          return (
                            <div key={i} className="text-sm">
                              <div className="flex justify-between items-center mb-1 gap-2">
                                <div className="truncate flex items-center gap-2">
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
                                <span className="font-semibold font-mono text-gray-800 shrink-0">{val}</span>
                              </div>
                              <ProgressBar value={val} max={maxVal} />
                            </div>
                          );
                        });
                      })()
                    )}
                  </div>
                </div>

                {/* ACQUISITION CHANNELS */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                  <div className="flex justify-between items-start gap-2 mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>Acquisition Channels</span>
                        <InfoTooltip text="High-level marketing channel breakdown (Organic Search, Direct, Social Media, AI Referrals, Referrals)." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">High-level audience discovery mix</p>
                    </div>
                    {data.channelsSource && data.channelsSource !== "ga4" && data.channels?.length > 0 && (
                      <span className="text-[10px] font-mono bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                        {data.channelsSource === "referrers_fallback" ? "GA Referrers Fallback" : "Live Site Fallback"}
                      </span>
                    )}
                  </div>
                  <div className="space-y-3 overflow-y-auto pr-1 max-h-[300px]">
                    {(!data.channels || data.channels.length === 0) ? (
                      <p className="text-gray-400 text-sm py-4">No channel data available for this period yet.</p>
                    ) : (() => {
                      const maxCh = Math.max(...data.channels.map((c: any) => Number(c.sessions) || 0), 1);
                      return data.channels.map((item: any, i: number) => {
                        const ch = (item.channel || "").toLowerCase();
                        let label = item.channel;
                        let icon = "🌐";
                        if (ch.includes("ai")) { label = "AI Referrals (ChatGPT, Perplexity, Claude)"; icon = "🤖"; }
                        else if (ch.includes("social")) { label = "Organic Social (WhatsApp, FB, Insta, LinkedIn)"; icon = "📱"; }
                        else if (ch.includes("direct")) { label = "Direct (Typing URL, Bookmarks)"; icon = "🔗"; }
                        else if (ch.includes("search")) { label = "Organic Search (Google, Bing)"; icon = "🔍"; }
                        else if (ch.includes("referral")) { label = "Referrals (Partner websites)"; icon = "🌐"; }

                        const val = Number(item.sessions) || 0;

                        return (
                          <div key={i} className="text-sm">
                            <div className="flex justify-between items-center mb-1 gap-2">
                              <span className="font-medium flex items-center gap-1.5 truncate">
                                <span>{icon}</span>
                                <span className="truncate">{label}</span>
                              </span>
                              <span className="font-semibold font-mono text-gray-800 shrink-0">
                                {val} {val === 1 ? "session" : "sessions"}
                              </span>
                            </div>
                            <ProgressBar value={val} max={maxCh} />
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* COUNTRIES + TOP CITIES (SEPARATE COMFORTABLE CARDS ON MOBILE & DESKTOP) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>🌍 Countries</span>
                        <InfoTooltip text="Geographic countries where candidate traffic originates based on visitor IP." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">Candidate visitor distribution by country</p>
                    </div>
                  </div>
                  <div className="space-y-2.5 overflow-y-auto pr-1 max-h-[250px]">
                    {(!data.countries || data.countries.length === 0) ? (
                      <p className="text-gray-400 text-sm py-3">No country data available.</p>
                    ) : (() => {
                      const maxCountry = Math.max(...data.countries.map((p: any) => Number(p.users) || 0), 1);
                      return data.countries.map((item: any, i: number) => (
                        <div key={i} className="text-sm">
                          <div className="flex justify-between items-center mb-1 gap-2">
                            <span className="font-medium truncate">{item.country}</span>
                            <span className="font-semibold font-mono text-gray-800 shrink-0">{item.users}</span>
                          </div>
                          <ProgressBar value={Number(item.users) || 0} max={maxCountry} />
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold flex items-center">
                        <span>🏙️ Top Cities</span>
                        <InfoTooltip text="Specific cities where visitor traffic originates." />
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">Top visitor cities across the globe</p>
                    </div>
                  </div>
                  <div className="space-y-2.5 overflow-y-auto pr-1 max-h-[250px]">
                    {(!data.cities || data.cities.length === 0) ? (
                      <p className="text-gray-400 text-sm py-3">No city data available.</p>
                    ) : (() => {
                      const maxCity = Math.max(...data.cities.map((p: any) => Number(p.users) || 0), 1);
                      return data.cities.map((item: any, i: number) => (
                        <div key={i} className="text-sm">
                          <div className="flex justify-between items-center mb-1 gap-2">
                            <span className="font-medium truncate">{item.city}</span>
                            <span className="font-semibold font-mono text-gray-800 shrink-0">{item.users}</span>
                          </div>
                          <ProgressBar value={Number(item.users) || 0} max={maxCity} />
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>

              {/* COMPACT DEVICES + BROWSERS CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="text-sm sm:text-base font-bold flex items-center">
                      <span>📱 Devices</span>
                      <InfoTooltip text="Device hardware used by visitors (Desktop computers, Mobile smartphones, Tablets)." />
                    </h3>
                    <span className="text-[11px] text-gray-400">Platform share</span>
                  </div>
                  <div className="space-y-2">
                    {(!data.devices || data.devices.length === 0) ? (
                      <p className="text-gray-400 text-xs py-2">No device data available.</p>
                    ) : (() => {
                      const totalDev = data.devices.reduce((s: number, d: any) => s + (Number(d.users) || 0), 0) || 1;
                      const maxDev = Math.max(...data.devices.map((p: any) => Number(p.users) || 0), 1);
                      return data.devices.map((item: any, i: number) => {
                        const cnt = Number(item.users) || 0;
                        const pct = Math.round((cnt / totalDev) * 100);
                        return (
                          <div key={i} className="text-xs sm:text-sm">
                            <div className="flex justify-between items-center mb-1 gap-2">
                              <span className="font-medium capitalize truncate">{item.deviceCategory}</span>
                              <span className="font-mono text-xs text-gray-800 shrink-0">
                                <strong>{cnt}</strong> <span className="text-gray-500">({pct}%)</span>
                              </span>
                            </div>
                            <ProgressBar value={cnt} max={maxDev} />
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="text-sm sm:text-base font-bold flex items-center">
                      <span>🧭 Browsers</span>
                      <InfoTooltip text="Web browsers used by visitors to access the website (Chrome, Safari, Edge, Firefox, etc.)." />
                    </h3>
                    <span className="text-[11px] text-gray-400">Client share</span>
                  </div>
                  <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                    {(!data.browsers || data.browsers.length === 0) ? (
                      <p className="text-gray-400 text-xs py-2">No browser data available.</p>
                    ) : (() => {
                      const totalBr = data.browsers.reduce((s: number, b: any) => s + (Number(b.users) || 0), 0) || 1;
                      const maxBr = Math.max(...data.browsers.map((p: any) => Number(p.users) || 0), 1);
                      return data.browsers.map((item: any, i: number) => {
                        const cnt = Number(item.users) || 0;
                        const pct = Math.round((cnt / totalBr) * 100);
                        return (
                          <div key={i} className="text-xs sm:text-sm">
                            <div className="flex justify-between items-center mb-1 gap-2">
                              <span className="font-medium truncate">{item.browser}</span>
                              <span className="font-mono text-xs text-gray-800 shrink-0">
                                <strong>{cnt}</strong> <span className="text-gray-500">({pct}%)</span>
                              </span>
                            </div>
                            <ProgressBar value={cnt} max={maxBr} />
                          </div>
                        );
                      });
                    })()}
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
