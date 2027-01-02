// @ts-nocheck
"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  DAILY_QUIZ_SLUG,
  getTodayIstDateStr,
  getCurrentWeekStartIstStr,
  getDailySeededLeaderboardEntries,
  getIstDayRangeUtcIso,
  getIstPeriodStartIso,
  getIstWeekRangeUtcIso,
  getPeriodSeededLeaderboardEntries,
  mergeRealWithSeededEntries,
} from "@/lib/dailyQuiz";
import {
  DEFAULT_QUIZ_ARENA_CONFIG,
  QuizArenaConfig,
  formatTimerLabel,
} from "@/lib/quizConfig";
import { formatSalary } from "@/utils/formatJobDetails";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  Building2,
  ArrowRight,
  MessageCircle,
  Send,
  ExternalLink,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  Newspaper,
  Trophy,
  BookOpen,
} from "lucide-react";
import { parseChannels, DEFAULT_WHATSAPP_CHANNELS, DEFAULT_TELEGRAM_CHANNELS } from "@/lib/channels";
import { InstagramIcon, FacebookIcon, TwitterIcon } from "@/components/icons/SocialIcons";
import { LinkedInBrandIcon } from "@/components/icons/BrandIcons";
import { trackHomeCta, trackOutboundClick, trackSiteEvent } from "@/utils/analytics";
import FeaturedBadge from "@/components/FeaturedBadge";
import { isActiveFeatured, isHomeLockedFeatured } from "@/utils/featured";

const ensureHttp = (url?: string) => {
  if (!url) return "";
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
};

/**
 * Picks up to `limit` jobs/internships prioritizing distinct companies and distinct positions
 * so the homepage never shows multiple listings from the same studio side-by-side.
 */
function pickDiverseHomepageJobs(jobs: any[], limit: number = 3, excludeFirms?: Set<string>): any[] {
  if (!Array.isArray(jobs) || jobs.length === 0) return [];
  const picked: any[] = [];
  const seenIds = new Set<string>();
  const seenFirms = new Set<string>(excludeFirms ? Array.from(excludeFirms) : []);
  const seenPositions = new Set<string>();

  // 1. Always lock active home-locked featured items first (up to limit)
  for (const job of jobs) {
    if (picked.length >= limit) break;
    if (!isHomeLockedFeatured(job)) continue;
    if (job.id) seenIds.add(String(job.id));
    const firmKey = (job.firm_name || "").trim().toLowerCase();
    const posKey = (job.position || "").trim().toLowerCase();
    if (firmKey) seenFirms.add(firmKey);
    if (posKey) seenPositions.add(posKey);
    picked.push(job);
  }

  for (const job of jobs) {
    if (picked.length >= limit) break;
    if (job.id && seenIds.has(String(job.id))) continue;
    const firmKey = (job.firm_name || "").trim().toLowerCase();
    const posKey = (job.position || "").trim().toLowerCase();
    if (firmKey && seenFirms.has(firmKey)) continue;
    if (posKey && seenPositions.has(posKey)) continue;
    if (job.id) seenIds.add(String(job.id));
    if (firmKey) seenFirms.add(firmKey);
    if (posKey) seenPositions.add(posKey);
    picked.push(job);
  }

  // Fallback pass 1 (allow repeating position if unique firm, ignoring excludeFirms only if needed)
  if (picked.length < limit) {
    for (const job of jobs) {
      if (picked.length >= limit) break;
      if (picked.some((p) => p.id === job.id)) continue;
      const firmKey = (job.firm_name || "").trim().toLowerCase();
      if (firmKey && seenFirms.has(firmKey)) continue;
      if (firmKey) seenFirms.add(firmKey);
      picked.push(job);
    }
  }
  if (picked.length < limit) {
    const localFirms = new Set(picked.map((p) => (p.firm_name || "").trim().toLowerCase()));
    for (const job of jobs) {
      if (picked.length >= limit) break;
      if (picked.some((p) => p.id === job.id)) continue;
      const firmKey = (job.firm_name || "").trim().toLowerCase();
      if (firmKey && localFirms.has(firmKey)) continue;
      localFirms.add(firmKey);
      picked.push(job);
    }
  }
  if (picked.length < limit) {
    for (const job of jobs) {
      if (picked.length >= limit) break;
      if (!picked.some((p) => p.id === job.id)) picked.push(job);
    }
  }
  return picked;
}

export default function InteractiveHome({
  recentJobs = [],
  recentInternships = [],
  popularJobs = [],
  recentCompanies = [],
  popularCompanies = [],
  mostJobsCompanies = [],
  newsPosts = [],
  stats,
  siteSettings,
}: {
  recentJobs: any[];
  recentInternships: any[];
  popularJobs: any[];
  recentCompanies: any[];
  popularCompanies: any[];
  mostJobsCompanies: any[];
  newsPosts?: any[];
  stats: any;
  siteSettings: any;
}) {
  const router = useRouter();

  // Search Bar State
  const [searchQuery, setSearchQuery] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [proMatches, setProMatches] = useState<any[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) {
      setProMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/professionals?q=${encodeURIComponent(q)}`);
        const data = res.ok ? await res.json() : null;
        const rows = Array.isArray(data?.professionals) ? data.professionals : [];
        const tokens = q.split(/\s+/).filter(Boolean);
        const matched = rows
          .filter((p: any) => {
            const hay = [p.display_name, p.full_name, p.username, p.profession]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            return tokens.every((t) => hay.includes(t));
          })
          .slice(0, 4);
        setProMatches(matched);
      } catch {
        setProMatches([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSearchDropdown(false);
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (cityQuery.trim()) params.set("city", cityQuery.trim());
    const dest = `/jobs?${params.toString()}`;
    trackHomeCta("hero_search", "Hero Search Bar Submit", dest, {
      query: searchQuery.trim() || null,
      city: cityQuery.trim() || null,
    });
    router.push(dest);
  };

  // Famous Studios Tabs (default to most-jobs so notable active firms lead)
  const [companyTab, setCompanyTab] = useState<"most-jobs" | "latest">("most-jobs");
  const companySource = companyTab === "most-jobs" ? mostJobsCompanies : recentCompanies;
  const displayCompanies = companySource.slice(0, 3);

  // Diverse Homepage Jobs & Internships (distinct studios & distinct roles across both boxes)
  const homepageJobs = pickDiverseHomepageJobs(recentJobs, 3);
  const homepageJobFirms = new Set(
    homepageJobs.map((j) => (j.firm_name || "").trim().toLowerCase()).filter(Boolean)
  );
  const homepageInternships = pickDiverseHomepageJobs(recentInternships, 3, homepageJobFirms);

  // Expandable Community Channels
  const [expandedSocial, setExpandedSocial] = useState<"whatsapp" | "telegram" | null>(null);

  // Homepage Live Quiz Leaderboard (Top 3 for Daily / Weekly / Monthly / Yearly IST)
  const [quizConfig, setQuizConfig] = useState<QuizArenaConfig>({ ...DEFAULT_QUIZ_ARENA_CONFIG });
  const [homeLbTab, setHomeLbTab] = useState<"daily" | "weekly" | "monthly" | "yearly">("daily");
  const [homeLbRows, setHomeLbRows] = useState<any[]>([]);
  const [loadingHomeLb, setLoadingHomeLb] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetch("/api/quiz-config")
      .then((r) => r.json())
      .then((d) => {
        if (active && d?.success && d.config) {
          setQuizConfig(d.config);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadHomeLeaderboard = async () => {
      setLoadingHomeLb(true);
      try {
        const { data: dailyQuizRow } = await supabase
          .from("quizzes")
          .select("id")
          .eq("slug", DAILY_QUIZ_SLUG)
          .maybeSingle();

        if (homeLbTab === "daily") {
          const periodKey =
            quizConfig.challengeCadence === "daily"
              ? getTodayIstDateStr()
              : getCurrentWeekStartIstStr();
          const { startIso, endIso } =
            quizConfig.challengeCadence === "daily"
              ? getIstDayRangeUtcIso(periodKey)
              : getIstWeekRangeUtcIso(periodKey);

          let realRows: any[] = [];
          if (dailyQuizRow?.id) {
            const { data: scores } = await supabase
              .from("quiz_scores")
              .select("id, display_name, points, score, total_questions, user_id, guest_session_id")
              .eq("quiz_id", dailyQuizRow.id)
              .gte("created_at", startIso)
              .lte("created_at", endIso)
              .limit(200);
            if (scores) {
              const pMap = new Map<string, any>();
              for (const s of scores) {
                const key = s.user_id ? `u_${s.user_id}` : s.guest_session_id ? `g_${s.guest_session_id}` : `n_${s.display_name}`;
                const ex = pMap.get(key);
                if (!ex || (s.points || 0) > (ex.points || 0)) pMap.set(key, s);
              }
              realRows = Array.from(pMap.values());
            }
          }
          const combined = (
            quizConfig.seededFallbackEnabled
              ? mergeRealWithSeededEntries(realRows, getDailySeededLeaderboardEntries(periodKey), 5)
              : realRows
          )
            .sort((a, b) => (b.points || 0) - (a.points || 0))
            .slice(0, 3);
          if (active) setHomeLbRows(combined);
        } else {
          const periodStartIso = getIstPeriodStartIso(homeLbTab);
          let overallQuery = supabase
            .from("quiz_scores")
            .select("id, display_name, points, score, total_questions, user_id, guest_session_id")
            .gte("created_at", periodStartIso);
          if (dailyQuizRow?.id && !quizConfig.includeChallengeInOverall) {
            overallQuery = overallQuery.neq("quiz_id", dailyQuizRow.id);
          }
          const { data: scores } = await overallQuery.limit(400);

          const pMap = new Map<string, any>();
          for (const s of scores || []) {
            const key = s.user_id ? `u_${s.user_id}` : s.guest_session_id ? `g_${s.guest_session_id}` : `n_${s.display_name}`;
            const ex = pMap.get(key);
            if (!ex) {
              pMap.set(key, { ...s, points: s.points || 0 });
            } else {
              ex.points += s.points || 0;
            }
          }
          const realRows = Array.from(pMap.values());
          const ranked = (
            quizConfig.seededFallbackEnabled
              ? mergeRealWithSeededEntries(
                  realRows,
                  getPeriodSeededLeaderboardEntries(homeLbTab, periodStartIso),
                  5
                )
              : realRows
          )
            .sort((a, b) => (b.points || 0) - (a.points || 0))
            .slice(0, 3);
          if (active) setHomeLbRows(ranked);
        }
      } catch {
        if (active) setHomeLbRows([]);
      } finally {
        if (active) setLoadingHomeLb(false);
      }
    };
    loadHomeLeaderboard();
    return () => {
      active = false;
    };
  }, [homeLbTab, quizConfig]);

  const whatsappChannels = parseChannels(siteSettings?.whatsapp_channel_url, DEFAULT_WHATSAPP_CHANNELS);
  const telegramChannels = parseChannels(siteSettings?.website_url, DEFAULT_TELEGRAM_CHANNELS);

  // Fallback News Items if DB is empty
  const displayNews = (
    newsPosts && newsPosts.length > 0
      ? newsPosts
      : [
          {
            id: "nata-guide",
            category: "EXAM",
            title: "NATA Syllabus, Exam Pattern & Preparation Guide Live",
            summary: "Access the complete Part A drawing & Part B aptitude syllabus, marking scheme, and eligibility guide for B.Arch aspirants.",
            published_at: null,
          },
          {
            id: "coa-directory",
            category: "INSTITUTIONS",
            title: "Architecture Colleges & Side-by-Side Comparison Updated",
            summary: "Browse verified intake capacity, M.Arch specializations, and compare architecture institutions across India.",
            published_at: null,
          },
          {
            id: "quizzes-arena",
            category: "QUIZZES",
            title: "Architecture Quizzes & Knowledge Arena Live",
            summary: "Test your architectural recall across Masterworks, Portfolios, and Detective Clues with live scoreboards.",
            published_at: null,
          },
        ]
  ).slice(0, 3);

  return (
    <main className="min-h-screen bg-[#eef2f6] flex flex-col text-slate-900">
      {/* 1. COMPACT 1-LINE HERO SECTION WITH HIGH-CONTRAST SEARCH & POPULAR TAGS */}
      <section className="bg-white py-7 md:py-9 px-4 sm:px-6 lg:px-12 text-center border-b border-slate-300">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-black text-slate-900 tracking-tight leading-tight md:whitespace-nowrap">
            Every Architect&apos;s Destination
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 mb-5 max-w-2xl mx-auto leading-relaxed">
            Find verified architecture jobs, explore top studios, compare institutions, test your knowledge, and prepare for NATA.
          </p>

          {/* Bold High-Contrast Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="bg-slate-100 p-1.5 sm:p-2 rounded-2xl border-2 border-slate-900 max-w-3xl mx-auto flex flex-col sm:flex-row gap-2 shadow-sm mb-3.5"
          >
            <div className="relative flex-1 flex items-center gap-2.5 px-3.5 py-2.5 bg-white rounded-xl border border-slate-400">
              <Search className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setShowSearchDropdown(true)}
                onBlur={() => setTimeout(() => setShowSearchDropdown(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                placeholder="Search jobs, firms, skills, or architect name..."
                className="w-full text-sm bg-transparent outline-none text-slate-900 placeholder-slate-500"
              />
              {showSearchDropdown && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden text-left">
                  <button
                    type="button"
                    onMouseDown={() => router.push(`/jobs?search=${encodeURIComponent(searchQuery.trim())}${cityQuery.trim() ? `&city=${encodeURIComponent(cityQuery.trim())}` : ""}`)}
                    className="w-full px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 border-b border-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span>💼 Search Jobs for &ldquo;{searchQuery.trim()}&rdquo;</span>
                    <span className="text-slate-400">→</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={() => router.push(`/professionals?search=${encodeURIComponent(searchQuery.trim())}${cityQuery.trim() ? `&city=${encodeURIComponent(cityQuery.trim())}` : ""}`)}
                    className="w-full px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-amber-50 border-b border-slate-100 flex items-center justify-between cursor-pointer"
                  >
                    <span>👤 Search Professionals for &ldquo;{searchQuery.trim()}&rdquo;</span>
                    <span className="text-amber-600">→</span>
                  </button>
                  {proMatches.map((p: any) => (
                    <button
                      key={p.id || p.username}
                      type="button"
                      onMouseDown={() => router.push(`/professionals?search=${encodeURIComponent(p.full_name || p.display_name || p.username)}`)}
                      className="w-full px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold truncate">
                        {p.display_name || p.full_name}
                        {p.profession ? ` • ${p.profession}` : ""}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0 ml-2">Profile →</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex-1 sm:max-w-[200px] flex items-center gap-2.5 px-3.5 py-2.5 bg-white rounded-xl border border-slate-400">
              <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="City (Mumbai, Bengaluru)..."
                className="w-full text-sm bg-transparent outline-none text-slate-900 placeholder-slate-500"
              />
            </div>
            <button
              type="submit"
              className="bg-black hover:bg-slate-800 text-white px-7 py-2.5 rounded-xl text-sm font-extrabold transition cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          {/* Popular Tag Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600">
            <span className="text-slate-500 font-bold">Popular:</span>
            <Link href="/jobs?search=Junior%20Architect" onClick={() => trackHomeCta("hero_chips", "Chip: Junior Architect", "/jobs?search=Junior%20Architect")} className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3 py-1 rounded-full transition font-semibold">
              Junior Architect
            </Link>
            <Link href="/internships" onClick={() => trackHomeCta("hero_chips", "Chip: Internships", "/internships")} className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3 py-1 rounded-full transition font-semibold">
              Internships
            </Link>
            <Link href="/jobs?search=Landscape" onClick={() => trackHomeCta("hero_chips", "Chip: Landscape", "/jobs?search=Landscape")} className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3 py-1 rounded-full transition font-semibold">
              Landscape
            </Link>
            <Link href="/jobs?city=Bengaluru" onClick={() => trackHomeCta("hero_chips", "Chip: Bengaluru", "/jobs?city=Bengaluru")} className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3 py-1 rounded-full transition font-semibold">
              Bengaluru
            </Link>
            <Link href="/jobs?city=Mumbai" onClick={() => trackHomeCta("hero_chips", "Chip: Mumbai", "/jobs?city=Mumbai")} className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3 py-1 rounded-full transition font-semibold">
              Mumbai
            </Link>
          </div>
        </div>
      </section>

      {/* 2. FULL-WIDTH PLATFORM STATISTICS STRIP */}
      <section className="py-3.5 px-4 sm:px-6 lg:px-12 bg-black text-white">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-3 text-center divide-y md:divide-y-0 md:divide-x divide-gray-800">
          <Link href="/jobs" onClick={() => trackHomeCta("stats_strip", "Stats: Jobs Available", "/jobs")} className="p-2 rounded-xl hover:bg-white/10 transition group block">
            <div className="text-2xl sm:text-3xl font-black group-hover:scale-105 transition-transform">{stats?.jobs || 0}</div>
            <div className="text-gray-400 group-hover:text-white font-medium flex items-center justify-center gap-1 text-xs sm:text-sm mt-0.5">
              <span>Jobs Available</span>
              <span>&rarr;</span>
            </div>
          </Link>

          <Link href="/internships" onClick={() => trackHomeCta("stats_strip", "Stats: Internship Openings", "/internships")} className="p-2 rounded-xl hover:bg-white/10 transition group block">
            <div className="text-2xl sm:text-3xl font-black group-hover:scale-105 transition-transform">{stats?.internships || 0}</div>
            <div className="text-gray-400 group-hover:text-white font-medium flex items-center justify-center gap-1 text-xs sm:text-sm mt-0.5">
              <span>Internship Openings</span>
              <span>&rarr;</span>
            </div>
          </Link>

          <Link href="/companies" onClick={() => trackHomeCta("stats_strip", "Stats: Studios Listed", "/companies")} className="p-2 rounded-xl hover:bg-white/10 transition group block">
            <div className="text-2xl sm:text-3xl font-black group-hover:scale-105 transition-transform">{stats?.companies || 0}</div>
            <div className="text-gray-400 group-hover:text-white font-medium flex items-center justify-center gap-1 text-xs sm:text-sm mt-0.5">
              <span>Studios Listed</span>
              <span>&rarr;</span>
            </div>
          </Link>

          <div className="p-2 select-none">
            <div className="text-2xl sm:text-3xl font-black">
              {stats?.pageVisits ? stats.pageVisits.toLocaleString() : stats?.users || 0}
            </div>
            <div className="text-gray-400 font-medium text-xs sm:text-sm mt-0.5">Total Page Visits</div>
          </div>
        </div>
      </section>

      {/* 3. MAIN 2-COLUMN PORTAL (67% LEFT SHOWCASE / 33% GROUPED RIGHT RAIL) */}
      <section className="py-6 md:py-8 px-4 sm:px-6 lg:px-10 w-full">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* ================= LEFT MAIN COLUMN (8/12 = ~67%) ================= */}
          <div className="lg:col-span-8 flex flex-col gap-5">
            {/* A. EXPLORE JOBS & EXPLORE INTERNSHIPS (SIDE BY SIDE) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* EXPLORE JOBS */}
              <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between">
                <div>
                  <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-black"></span>
                      <h2 className="text-base font-extrabold text-slate-900">Explore Jobs</h2>
                    </div>
                    <Link href="/jobs" className="text-xs font-bold text-slate-900 hover:underline flex items-center gap-1">
                      <span>All Jobs</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>

                  <div className="p-4 space-y-2.5">
                    {homepageJobs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-600 border border-dashed border-slate-300 rounded-xl">
                        No active job vacancies found.
                      </div>
                    ) : (
                      homepageJobs.map((job) => (
                        <Link
                          key={job.id}
                          href={`/jobs/${job.id}`}
                          className={`block p-3.5 rounded-xl border transition group shadow-2xs ${
                            isActiveFeatured(job)
                              ? "bg-amber-50/40 hover:bg-amber-50/70 border-amber-300 hover:border-amber-400"
                              : "bg-white hover:bg-slate-50 border-slate-300 hover:border-slate-500"
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-14 h-14 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 overflow-hidden border border-slate-300 shadow-2xs p-1">
                              {job.image ? (
                                <img src={job.image} alt={job.firm_name} className="w-full h-full object-contain" />
                              ) : (
                                <Building2 className="w-6 h-6 text-slate-600" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-extrabold text-sm text-slate-950 group-hover:text-black truncate">
                                  {job.position}
                                </h3>
                                {isActiveFeatured(job) && <FeaturedBadge compact className="shrink-0" />}
                              </div>
                              <p className="text-xs text-slate-700 font-semibold truncate mt-0.5">
                                {job.firm_name} • {job.city || "India"}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded">
                                  {job.employment_type || "Full-Time"}
                                </span>
                                {formatSalary(job.salary) ? (
                                  <span className="text-[10px] font-bold bg-slate-200 text-slate-950 px-2 py-0.5 rounded">
                                    {formatSalary(job.salary)}
                                  </span>
                                ) : null}
                                {job.workplace_type ? (
                                  <span className="text-[10px] font-bold bg-slate-100 border border-slate-300 text-slate-800 px-2 py-0.5 rounded">
                                    {job.workplace_type}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <Link
                    href="/jobs"
                    className="w-full text-center bg-black hover:bg-slate-800 text-white text-xs sm:text-sm font-bold py-2.5 rounded-xl transition block"
                  >
                    Browse More Jobs &rarr;
                  </Link>
                </div>
              </div>

              {/* EXPLORE INTERNSHIPS */}
              <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between">
                <div>
                  <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span>
                      <h2 className="text-base font-extrabold text-slate-900">Explore Internships</h2>
                    </div>
                    <Link href="/internships" className="text-xs font-bold text-slate-900 hover:underline flex items-center gap-1">
                      <span>All Internships</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>

                  <div className="p-4 space-y-2.5">
                    {homepageInternships.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-600 border border-dashed border-slate-300 rounded-xl">
                        No active internships found.
                      </div>
                    ) : (
                      homepageInternships.map((job) => (
                        <Link
                          key={job.id}
                          href={`/jobs/${job.id}`}
                          className={`block p-3.5 rounded-xl border transition group shadow-2xs ${
                            isActiveFeatured(job)
                              ? "bg-amber-50/40 hover:bg-amber-50/70 border-amber-300 hover:border-amber-400"
                              : "bg-white hover:bg-slate-50 border-slate-300 hover:border-slate-500"
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-14 h-14 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 overflow-hidden border border-slate-300 shadow-2xs p-1">
                              {job.image ? (
                                <img src={job.image} alt={job.firm_name} className="w-full h-full object-contain" />
                              ) : (
                                <GraduationCap className="w-6 h-6 text-slate-600" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-extrabold text-sm text-slate-950 group-hover:text-black truncate">
                                  {job.position}
                                </h3>
                                {isActiveFeatured(job) && <FeaturedBadge compact className="shrink-0" />}
                              </div>
                              <p className="text-xs text-slate-700 font-semibold truncate mt-0.5">
                                {job.firm_name} • {job.city || "India"}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                <span className="text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-300 px-2 py-0.5 rounded">
                                  {job.employment_type || "Internship"}
                                </span>
                                {formatSalary(job.salary) ? (
                                  <span className="text-[10px] font-bold bg-slate-200 text-slate-950 px-2 py-0.5 rounded">
                                    {formatSalary(job.salary)}
                                  </span>
                                ) : null}
                                {job.workplace_type ? (
                                  <span className="text-[10px] font-bold bg-slate-100 border border-slate-300 text-slate-800 px-2 py-0.5 rounded">
                                    {job.workplace_type}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <Link
                    href="/internships"
                    className="w-full text-center bg-black hover:bg-slate-800 text-white text-xs sm:text-sm font-bold py-2.5 rounded-xl transition block"
                  >
                    Browse Internships &rarr;
                  </Link>
                </div>
              </div>
            </div>

            {/* B. EXPLORE FAMOUS STUDIOS */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-900" />
                  <h2 className="text-base font-extrabold text-slate-900">Explore Famous Studios</h2>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCompanyTab("most-jobs")}
                      className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                        companyTab === "most-jobs" ? "bg-black text-white" : "text-slate-600 hover:text-black"
                      }`}
                    >
                      Top Hiring
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompanyTab("latest")}
                      className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                        companyTab === "latest" ? "bg-black text-white" : "text-slate-600 hover:text-black"
                      }`}
                    >
                      Latest
                    </button>
                  </div>
                  <Link href="/companies" className="text-xs font-bold text-slate-900 hover:underline flex items-center gap-1">
                    <span>All {stats?.companies || 0}+</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>
              </div>

              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {displayCompanies.map((comp: any, idx: number) => (
                  <Link
                    key={comp.slug || idx}
                    href={`/companies/${comp.slug}`}
                    className={`rounded-xl p-4 transition group flex flex-col justify-between shadow-2xs border ${
                      isActiveFeatured(comp)
                        ? "bg-amber-50/40 hover:bg-amber-50/70 border-amber-300 hover:border-amber-400"
                        : "bg-white hover:bg-slate-50 border-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-14 h-14 rounded-xl bg-slate-50 border border-slate-300 flex items-center justify-center shrink-0 overflow-hidden p-1 shadow-2xs">
                        {comp.logo_url ? (
                          <img src={comp.logo_url} alt={comp.firm_name} className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-sm font-black text-slate-900">
                            {(comp.firm_name || "S").slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <h3 className="font-extrabold text-sm text-slate-950 truncate group-hover:text-black">
                            {comp.firm_name}
                          </h3>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-700 truncate mt-0.5">{comp.city || "India"}</p>
                        {isActiveFeatured(comp) && <FeaturedBadge compact className="mt-1" />}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-200">
                      <span className="text-slate-800 font-medium truncate pr-2">{comp.organization_type || "Architecture Firm"}</span>
                      <span className="font-extrabold bg-slate-900 text-white px-2 py-0.5 rounded shrink-0">
                        {comp.job_count > 0 ? `${comp.job_count} Jobs` : "Profile"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* ================= BAND 1 RIGHT: ALERTS, RECRUITERS & STUDIO CLAIM ================= */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* BLACK CARD #1: INSTANT WHATSAPP JOB ALERTS */}
            <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-1.5">
                  <span className="text-emerald-400">⚡</span>
                  <span>Instant WhatsApp Job Alerts</span>
                </h2>
                <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full uppercase">
                  Instant
                </span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed mb-3.5">
                Top studios close applications quickly. Receive direct vacancy alerts on WhatsApp as soon as openings are published.
              </p>
              <Link
                href="/subscriptions"
                onClick={() => trackHomeCta("employer_alerts", "Subscribe for Alerts", "/subscriptions")}
                className="w-full text-center bg-white hover:bg-zinc-100 text-black font-extrabold text-xs sm:text-sm py-2.5 rounded-xl transition block"
              >
                Subscribe for Alerts &rarr;
              </Link>
            </div>

            {/* BLACK CARD #2: FOR RECRUITERS & PRACTICES (GROUPED) */}
            <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2 className="text-sm sm:text-base font-extrabold">📢 For Recruiters &amp; Practices</h2>
                <span className="text-[10px] text-zinc-400 font-mono">Hiring</span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed mb-3">
                Hire vetted architects &amp; interns faster, or boost your studio&apos;s visibility across India.
              </p>
              <div className="space-y-2">
                <Link
                  href="/post-job"
                  onClick={() => trackHomeCta("employer_recruiters", "Post a Job Opening", "/post-job")}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition"
                >
                  <div>
                    <div className="text-xs font-extrabold text-white">Post a Job Opening</div>
                    <div className="text-[11px] text-zinc-400">Publish vacancy in 2 minutes</div>
                  </div>
                  <span className="bg-white text-black text-[11px] font-extrabold px-2.5 py-1 rounded-lg shrink-0">
                    Post &rarr;
                  </span>
                </Link>

                <Link
                  href="/contact?service=feature-job"
                  onClick={() => {
                    trackHomeCta("employer_recruiters", "Feature Your Job (5X)", "/contact?service=feature-job");
                    trackSiteEvent("contact_service", "cta_click", "feature-job", { source: "home_recruiters", meta: { service: "feature-job" } });
                  }}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition"
                >
                  <div>
                    <div className="text-xs font-extrabold text-white">Feature Your Job (5X)</div>
                    <div className="text-[11px] text-zinc-400">Pin to top &amp; channel alerts</div>
                  </div>
                  <span className="bg-white text-black text-[11px] font-extrabold px-2.5 py-1 rounded-lg shrink-0">
                    Feature &rarr;
                  </span>
                </Link>

                <Link
                  href="/contact?service=feature-company"
                  onClick={() => {
                    trackHomeCta("employer_recruiters", "Spotlight Your Studio", "/contact?service=feature-company");
                    trackSiteEvent("contact_service", "cta_click", "feature-company", { source: "home_recruiters", meta: { service: "feature-company" } });
                  }}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition"
                >
                  <div>
                    <div className="text-xs font-extrabold text-white">Spotlight Your Studio</div>
                    <div className="text-[11px] text-zinc-400">Homepage firm showcase</div>
                  </div>
                  <span className="bg-zinc-950 border border-zinc-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0">
                    Spotlight &rarr;
                  </span>
                </Link>
              </div>
            </div>

            {/* WHITE CARD #3: OWN AN ARCHITECTURE STUDIO? */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs flex-1 flex flex-col justify-between">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">🏛️ Own an Architecture Studio?</h2>
                <span className="text-[10px] font-bold bg-slate-200 text-slate-900 px-2 py-0.5 rounded-full">For Firms</span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <p className="text-xs text-slate-800 font-medium leading-relaxed">
                    Claim your existing firm listing or register your practice to manage studio details &amp; hire directly.
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-700">
                    <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">✓ Verified Firm Badge</span>
                    <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">✓ Direct Applications</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/companies"
                    onClick={() => trackHomeCta("studio_ownership", "Claim Studio", "/companies")}
                    className="text-center bg-black hover:bg-slate-800 text-white font-bold text-xs py-2.5 rounded-xl transition"
                  >
                    Claim Studio &rarr;
                  </Link>
                  <Link
                    href="/companies/new"
                    onClick={() => trackHomeCta("studio_ownership", "Register Practice", "/companies/new")}
                    className="text-center bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-xs py-2.5 rounded-xl transition"
                  >
                    Register Practice
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= BAND 2: FULL-WIDTH 3-COLUMN ARCHITECTURE QUIZZES & KNOWLEDGE ARENA ================= */}
        <div className="max-w-7xl mx-auto mt-6">
          <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs">
            <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-slate-900" />
                <h2 className="text-base font-extrabold text-slate-900">Architecture Quizzes &amp; Knowledge Arena</h2>
              </div>
              <span className="text-[11px] font-bold bg-black text-white px-2.5 py-0.5 rounded-full">
                {stats?.quizzes ? `${stats.quizzes} Quizzes + Weekly Challenge • ${stats.questions || 392}+ Qs` : "7 Quizzes + Weekly Challenge • 392+ Qs"}
              </span>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              {/* CARD 1: VISUAL & CONCEPT QUIZZES */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <Link href="/quizzes" className="block relative h-28 w-full rounded-lg overflow-hidden mb-3 border border-slate-200 group">
                    <img
                      src="/quizzes/fallingwater-kaufmann-residence.jpg"
                      alt="Visual & Concept Architecture Quizzes"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end justify-between p-2.5">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-white text-black px-2 py-0.5 rounded-full">
                        {stats?.quizzes ? `${stats.quizzes} Quizzes` : "7 Quizzes"}
                      </span>
                      <span className="text-[10px] font-bold text-white/95">
                        {stats?.questions ? `${stats.questions}+ Qs` : "392+ Qs"}
                      </span>
                    </div>
                  </Link>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-bold text-sm text-slate-900">Visual &amp; Concept Quizzes</h3>
                    <span className="text-[10px] font-bold bg-slate-200 text-slate-900 px-2 py-0.5 rounded">3 Modes</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-3">
                    7 categories across Iconic Landmarks, Master Architects, Styles, Geography &amp; Portraits in Easy, Medium &amp; Hard modes.
                  </p>
                </div>
                <Link
                  href="/quizzes"
                  onClick={() => trackHomeCta("quizzes_arena", "Play Visual Quizzes", "/quizzes")}
                  className="w-full text-center bg-black hover:bg-slate-800 text-white font-bold text-xs sm:text-sm py-2.5 rounded-xl transition block"
                >
                  Play {stats?.quizzes || 7} Quizzes &rarr;
                </Link>
              </div>

              {/* CARD 2: DAILY / WEEKLY ARCHITECTURE CHALLENGE */}
              {quizConfig.challengeEnabled && (
              <div className="bg-white border-2 border-slate-900 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <Link href="/quizzes/daily-quiz" className="block relative h-28 w-full rounded-lg overflow-hidden mb-3 border border-slate-200 group">
                    <img
                      src="/quizzes/jawahar-kala-kendra-2.jpg"
                      alt={quizConfig.challengeTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end justify-between p-2.5">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-black px-2 py-0.5 rounded-full">
                        🏆 {quizConfig.challengeTitle}
                      </span>
                      <span className="text-[10px] font-bold text-white/95">
                        {quizConfig.challengeQuestionCount} Qs • {quizConfig.challengeCadence === "daily" ? "Today" : "Sun–Sat"} • {formatTimerLabel(quizConfig.challengeTimerSeconds)}
                      </span>
                    </div>
                  </Link>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-bold text-sm text-slate-900">🏆 {quizConfig.challengeTitle}</h3>
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                      {quizConfig.challengeCadence === "daily" ? "Today IST" : "Sun – Sat"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-3">
                    {quizConfig.challengeQuestionCount} mixed questions across all quizzes ({quizConfig.challengeCadence === "daily" ? "resets midnight IST" : "Sun–Sat"}). Compete for the #1 spot!
                  </p>
                </div>
                <Link
                  href="/quizzes/daily-quiz"
                  onClick={() => trackHomeCta("quizzes_arena", `Play ${quizConfig.challengeTitle}`, "/quizzes/daily-quiz")}
                  className="w-full text-center bg-slate-900 hover:bg-black text-white font-bold text-xs sm:text-sm py-2.5 rounded-xl transition block"
                >
                  Play {quizConfig.challengeTitle} &rarr;
                </Link>
              </div>
              )}

              {/* CARD 3: LIVE QUIZ LEADERBOARD (DAILY / WEEKLY / MONTHLY / YEARLY TOP 3) */}
              {quizConfig.leaderboardEnabled && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <Trophy size={15} className="text-amber-500" /> Live Quiz Standings
                    </h3>
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                      IST
                    </span>
                  </div>

                  <div className="flex gap-1 bg-slate-200/70 p-1 rounded-lg mb-3">
                    {(
                      [
                        ...(quizConfig.challengeEnabled ? [{ id: "daily" as const, label: "Challenge" }] : []),
                        ...(quizConfig.showOverallWeekly ? [{ id: "weekly" as const, label: "Weekly" }] : []),
                        ...(quizConfig.showOverallMonthly ? [{ id: "monthly" as const, label: "Monthly" }] : []),
                        ...(quizConfig.showOverallYearly ? [{ id: "yearly" as const, label: "Yearly" }] : []),
                      ]
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setHomeLbTab(t.id)}
                        className={`flex-1 py-1 text-[10px] font-black rounded-md transition cursor-pointer ${
                          homeLbTab === t.id
                            ? "bg-white text-slate-950 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {loadingHomeLb ? (
                    <div className="py-8 text-center text-xs text-slate-400 font-semibold">
                      Loading standings...
                    </div>
                  ) : homeLbRows.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      No scores yet for this period — be #1!
                    </div>
                  ) : (
                    <div className="space-y-2 mb-3">
                      {homeLbRows.slice(0, 3).map((row, idx) => (
                        <div
                          key={row.id || idx}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                                idx === 0
                                  ? "bg-amber-400 text-amber-950"
                                  : idx === 1
                                  ? "bg-slate-300 text-slate-800"
                                  : "bg-amber-700 text-white"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="font-bold text-slate-900 truncate">
                              {row.display_name}
                            </span>
                          </div>
                          <span className="font-mono font-extrabold text-blue-700 shrink-0">
                            {(row.points || 0).toLocaleString()} PTS
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  href="/quizzes#leaderboard-section"
                  className="w-full text-center bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-xs sm:text-sm py-2.5 rounded-xl transition block"
                >
                  View More &rarr;
                </Link>
              </div>
              )}
            </div>
          </div>
        </div>

        {/* ================= BAND 3: INSTITUTIONS & NATA (LEFT) + SERVICES & FOLLOW (RIGHT) ================= */}
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mt-6">
          <div className="lg:col-span-8 flex flex-col gap-5">
            {/* C. EXPLORE ARCHITECTURE INSTITUTIONS (WITH CAMPUS IMAGE + KEY DATA) */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-slate-900" />
                  <h2 className="text-base font-extrabold text-slate-900">Explore Architecture Institutions</h2>
                </div>
                <span className="text-[11px] font-bold bg-black text-white px-2.5 py-0.5 rounded-full">
                  {stats?.institutions ? `${stats.institutions}+ COA Colleges` : "580+ COA Colleges"}
                </span>
              </div>
              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <Link href="/institutions" className="sm:col-span-4 block relative h-32 rounded-xl overflow-hidden border border-slate-200 group">
                  <img
                    src="/quizzes/iim-ahmedabad-louis-kahn-2.jpg"
                    alt="Architecture Institutions India"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end p-2.5">
                    <span className="text-[10px] font-black text-white">
                      {stats?.institutions ? `${stats.institutions}+ Verified Campuses` : "COA Approved Campuses"}
                    </span>
                  </div>
                </Link>
                <div className="sm:col-span-8 space-y-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mb-1">
                      Find Your Ideal Architecture College Across India
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Discover COA-approved B.Arch &amp; M.Arch colleges, inspect verified annual seat intake, fees, and compare institutions side-by-side.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-center">
                      <p className="text-sm font-black text-slate-900">{stats?.institutions || 583}+</p>
                      <p className="text-[10px] font-semibold text-slate-500">COA Colleges</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-center">
                      <p className="text-sm font-black text-slate-900">B.Arch / M.Arch</p>
                      <p className="text-[10px] font-semibold text-slate-500">Seat &amp; Fee Data</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-center">
                      <p className="text-sm font-black text-slate-900">1-Click</p>
                      <p className="text-[10px] font-semibold text-slate-500">Side-by-Side</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/institutions"
                      onClick={() => trackHomeCta("institutions_card", "Explore Colleges", "/institutions")}
                      className="bg-black hover:bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-xl transition"
                    >
                      Explore Colleges &rarr;
                    </Link>
                    <Link
                      href="/compare-institutions"
                      onClick={() => trackHomeCta("institutions_card", "Compare Colleges Side-by-Side", "/compare-institutions")}
                      className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 font-bold text-xs px-4 py-2 rounded-xl transition"
                    >
                      Compare Side-by-Side
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* E. NATA PREPARATION HUB (WITH VISUAL BANNER) */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-slate-900" />
                  <h2 className="text-base font-extrabold text-slate-900">NATA Preparation Hub</h2>
                </div>
                <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                  NATA LIVE
                </span>
              </div>
              <div className="p-4 sm:p-5">
                <Link href="/exams/nata" className="block relative h-28 w-full rounded-xl overflow-hidden mb-3.5 border border-slate-200 group">
                  <img
                    src="/quizzes/sangath-doshi.jpg"
                    alt="NATA Architecture Preparation"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent flex flex-col justify-center p-4">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 mb-0.5">
                      200 Marks • Drawing + Aptitude • Free Roadmap
                    </span>
                    <p className="text-sm sm:text-base font-black text-white">
                      Complete NATA Syllabus, Sketching &amp; COA Cutoff Guide
                    </p>
                  </div>
                </Link>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <h3 className="font-bold text-xs text-slate-900 mb-1">📘 Exam Pattern &amp; Syllabus</h3>
                    <p className="text-[11px] text-slate-600 leading-snug">Part A Drawing + Part B Aptitude breakdown &amp; marking scheme</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <h3 className="font-bold text-xs text-slate-900 mb-1">✏️ Drawing &amp; Visual Prep</h3>
                    <p className="text-[11px] text-slate-600 leading-snug">Perspective, 3D composition &amp; sketching guidance</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <h3 className="font-bold text-xs text-slate-900 mb-1">📅 Dates, Cutoffs &amp; Tips</h3>
                    <p className="text-[11px] text-slate-600 leading-snug">Eligibility, COA qualifying rules &amp; prep roadmap</p>
                  </div>
                </div>
                <Link
                  href="/exams/nata"
                  onClick={() => trackHomeCta("nata_hub", "Explore Complete NATA Guide", "/exams/nata")}
                  className="w-full text-center bg-black hover:bg-slate-800 text-white font-bold text-xs sm:text-sm py-2.5 rounded-xl transition block"
                >
                  Explore Complete NATA Guide &rarr;
                </Link>
              </div>
            </div>

            {/* F. ARCHITECTURE NEWS FEED */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs flex-1 flex flex-col justify-between">
              <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Newspaper className="w-4 h-4 text-slate-900" />
                  <h2 className="text-base font-extrabold text-slate-900">Architecture News Feed</h2>
                </div>
                <Link href="/news-feed" className="text-xs font-bold text-slate-900 hover:underline flex items-center gap-1">
                  <span>View All News</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
              <div className="p-4 sm:p-5 divide-y divide-slate-200 flex-1 flex flex-col justify-around">
                {displayNews.map((item: any, idx: number) => (
                  <Link
                    key={item.id || idx}
                    href="/news-feed"
                    className="block py-3 first:pt-0 last:pb-0 hover:bg-slate-50 px-2 -mx-2 rounded-lg transition group"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-bold uppercase bg-black text-white px-2 py-0.5 rounded shrink-0">
                          {item.category || "Update"}
                        </span>
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-950 group-hover:text-black truncate">
                          {item.title}
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-700 group-hover:text-black shrink-0 flex items-center gap-1">
                        {item.published_at
                          ? new Date(item.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
                          : "New"}
                        <ArrowRight size={11} />
                      </span>
                    </div>
                    {item.summary && (
                      <p className="text-xs text-slate-700 font-medium mt-1 line-clamp-1">
                        {item.summary}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* ================= BAND 3 RIGHT: ARCHITECTURE SERVICES & FOLLOW ================= */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* WHITE CARD #4: ARCHITECTURE SERVICES & TOOLS (EXPANDED & HIGHLIGHTED) */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">🛠️ Architecture Services &amp; Tools</h2>
                <span className="text-[10px] font-bold bg-black text-white px-2 py-0.5 rounded-full">4 Services</span>
              </div>
              <div className="p-3.5 space-y-2.5">
                {/* 1. Portfolio Builder (Cosmofolio) */}
                <div className="bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-3.5 transition">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">📐 Portfolio Builder</span>
                    <span className="text-[10px] font-bold bg-black text-white px-2 py-0.5 rounded">COSMOFOLIO</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2.5">
                    Build a clean, studio-ready architecture portfolio website in minutes without writing a single line of code.
                  </p>
                  <a
                    href="https://thecosmofolio.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackHomeCta("home_services", "Build Your Portfolio (Cosmofolio)", "https://thecosmofolio.com/");
                      trackOutboundClick("Portfolio Builder (Cosmofolio)", "https://thecosmofolio.com/", "home_services");
                    }}
                    className="w-full text-center bg-black hover:bg-slate-800 text-white text-xs font-bold py-2 rounded-lg transition inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Build Your Portfolio</span>
                    <ExternalLink size={12} />
                  </a>
                </div>

                {/* 2. Hire a Software Tutor */}
                <div className="bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-3.5 transition">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">💻 Hire a Software Tutor</span>
                    <span className="text-[10px] font-bold bg-slate-200 text-slate-900 px-2 py-0.5 rounded">1-ON-1</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {[
                      { name: "AutoCAD", dot: "bg-red-600" },
                      { name: "Revit", dot: "bg-blue-600" },
                      { name: "SketchUp", dot: "bg-sky-500" },
                      { name: "Rhino 3D", dot: "bg-slate-800" },
                      { name: "Lumion", dot: "bg-emerald-600" },
                    ].map((sw) => (
                      <span
                        key={sw.name}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-800"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${sw.dot}`} />
                        {sw.name}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2.5">
                    Master BIM, 3D modeling &amp; rendering through personalized 1-on-1 sessions with practitioners.
                  </p>
                  <Link
                    href="/services/software-tutor"
                    onClick={() => {
                      trackHomeCta("home_services", "Hire a Software Tutor", "/services/software-tutor");
                      trackSiteEvent("contact_service", "cta_click", "software-tutor", { source: "home_services", meta: { service: "software-tutor" } });
                    }}
                    className="w-full text-center bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-bold py-2 rounded-lg transition block"
                  >
                    Hire a Software Tutor &rarr;
                  </Link>
                </div>

                {/* 3. Hire an Architect */}
                <div className="bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-3.5 transition">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">🏛️ Hire an Architect</span>
                    <span className="text-[10px] font-bold bg-slate-200 text-slate-900 px-2 py-0.5 rounded">FREELANCE</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-800">
                      📐 Floor Plans
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-800">
                      🖼️ 3D Renders
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-800">
                      📄 Working Drawings
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2.5">
                    Connect with vetted freelance architects for concept design, 3D visualization &amp; municipal drawings.
                  </p>
                  <Link
                    href="/services/hire-architect"
                    onClick={() => {
                      trackHomeCta("home_services", "Hire Architect", "/services/hire-architect");
                      trackSiteEvent("contact_service", "cta_click", "freelance-architect", { source: "home_services", meta: { service: "freelance-architect" } });
                    }}
                    className="w-full text-center bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-bold py-2 rounded-lg transition block"
                  >
                    Hire Architect &rarr;
                  </Link>
                </div>

                {/* 4. Portfolio & Resume Review */}
                <div className="bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-3.5 transition">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">🔍 Portfolio &amp; Resume Review</span>
                    <span className="text-[10px] font-bold bg-slate-200 text-slate-900 px-2 py-0.5 rounded">CRITIQUE</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2.5">
                    Get detailed sheet-by-sheet feedback on layout, graphics &amp; CV presentation before applying to top studios.
                  </p>
                  <Link
                    href="/services/portfolio-review"
                    onClick={() => {
                      trackHomeCta("home_services", "Book Portfolio Critique", "/services/portfolio-review");
                      trackSiteEvent("contact_service", "cta_click", "portfolio-review", { source: "home_services", meta: { service: "portfolio-review" } });
                    }}
                    className="w-full text-center bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-bold py-2 rounded-lg transition block"
                  >
                    Book Portfolio Review &rarr;
                  </Link>
                </div>
              </div>
            </div>

            {/* WHITE CARD #5: FOLLOW & CONNECT (EXPANDABLE WHATSAPP + TELEGRAM + SOCIALS) */}
            <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">📲 Follow &amp; Connect</h2>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  Live Channels
                </span>
              </div>

              <div className="p-4 space-y-2.5">
                {/* WhatsApp Channels Expandable */}
                {whatsappChannels.length > 1 ? (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedSocial(expandedSocial === "whatsapp" ? null : "whatsapp")}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-300 text-emerald-900 text-xs font-extrabold transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <MessageCircle size={15} className="text-emerald-600" />
                        <span>WhatsApp Channels ({whatsappChannels.length})</span>
                      </span>
                      {expandedSocial === "whatsapp" ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {expandedSocial === "whatsapp" && (
                      <div className="mt-2 p-2 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 max-h-56 overflow-y-auto">
                        {whatsappChannels.map((ch, idx) => (
                          <a
                            key={idx}
                            href={ensureHttp(ch.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackOutboundClick(`WhatsApp: ${ch.name}`, ensureHttp(ch.url), "home_channels")}
                            className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white border border-emerald-100 hover:border-emerald-400 text-xs font-bold text-emerald-950 transition"
                          >
                            <span className="truncate pr-2">{ch.name}</span>
                            <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-bold shrink-0">
                              Join ↗
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <a
                    href={ensureHttp(whatsappChannels[0]?.url || siteSettings?.whatsapp_channel_url || "https://whatsapp.com/channel/0029Vaz1p0kCRs1uBTCWpJ2X")}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOutboundClick("WhatsApp Channel", ensureHttp(whatsappChannels[0]?.url || siteSettings?.whatsapp_channel_url || "https://whatsapp.com/channel/0029Vaz1p0kCRs1uBTCWpJ2X"), "home_channels")}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold transition"
                  >
                    <span className="flex items-center gap-2">
                      <MessageCircle size={15} className="text-emerald-600" />
                      <span>WhatsApp Channel</span>
                    </span>
                    <span>Join ↗</span>
                  </a>
                )}

                {/* Telegram Channels Expandable */}
                {telegramChannels.length > 1 ? (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedSocial(expandedSocial === "telegram" ? null : "telegram")}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-300 text-sky-900 text-xs font-extrabold transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Send size={15} className="text-[#229ED9]" />
                        <span>Telegram Channels ({telegramChannels.length})</span>
                      </span>
                      {expandedSocial === "telegram" ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {expandedSocial === "telegram" && (
                      <div className="mt-2 p-2 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1.5 max-h-56 overflow-y-auto">
                        {telegramChannels.map((ch, idx) => (
                          <a
                            key={idx}
                            href={ensureHttp(ch.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackOutboundClick(`Telegram: ${ch.name}`, ensureHttp(ch.url), "home_channels")}
                            className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white border border-sky-100 hover:border-sky-400 text-xs font-bold text-sky-950 transition"
                          >
                            <span className="truncate pr-2">{ch.name}</span>
                            <span className="text-[10px] bg-[#229ED9] text-white px-2 py-0.5 rounded font-bold shrink-0">
                              Join ↗
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <a
                    href={ensureHttp(telegramChannels[0]?.url || siteSettings?.website_url || "https://t.me/ArchitectJobsTi2A")}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOutboundClick("Telegram Channel", ensureHttp(telegramChannels[0]?.url || siteSettings?.website_url || "https://t.me/ArchitectJobsTi2A"), "home_channels")}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-xs font-extrabold transition"
                  >
                    <span className="flex items-center gap-2">
                      <Send size={15} className="text-[#229ED9]" />
                      <span>Telegram Channel</span>
                    </span>
                    <span>Join ↗</span>
                  </a>
                )}

                {/* Social Media Grid: Instagram, LinkedIn, Facebook, X */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={ensureHttp(siteSettings?.instagram || "https://www.instagram.com/trappedintoarchitecture/")}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOutboundClick("Instagram", ensureHttp(siteSettings?.instagram || "https://www.instagram.com/trappedintoarchitecture/"), "home_social")}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] text-white font-bold text-xs hover:opacity-90 transition"
                  >
                    <InstagramIcon size={15} />
                    <span>Instagram</span>
                  </a>
                  <a
                    href={ensureHttp(siteSettings?.linkedin || "https://www.linkedin.com/company/trapped-into-architecture/")}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOutboundClick("LinkedIn", ensureHttp(siteSettings?.linkedin || "https://www.linkedin.com/company/trapped-into-architecture/"), "home_social")}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-[#0a66c2] text-white font-bold text-xs hover:opacity-90 transition"
                  >
                    <LinkedInBrandIcon size={15} />
                    <span>LinkedIn</span>
                  </a>
                  <a
                    href={ensureHttp(siteSettings?.facebook || "https://www.facebook.com/trappedintoarchitecture")}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOutboundClick("Facebook", ensureHttp(siteSettings?.facebook || "https://www.facebook.com/trappedintoarchitecture"), "home_social")}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-[#1877f2] text-white font-bold text-xs hover:opacity-90 transition"
                  >
                    <FacebookIcon size={15} />
                    <span>Facebook</span>
                  </a>
                  <a
                    href={ensureHttp(siteSettings?.twitter || "https://x.com/trappedin2archz")}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOutboundClick("X / Twitter", ensureHttp(siteSettings?.twitter || "https://x.com/trappedin2archz"), "home_social")}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-black text-white font-bold text-xs hover:bg-zinc-800 transition"
                  >
                    <TwitterIcon size={15} />
                    <span>X (Twitter)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
