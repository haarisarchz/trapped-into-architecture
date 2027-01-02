"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { trackEvent } from "@/utils/analytics";
import { startQuizRegContext, trackQuizRegStep } from "@/utils/quizAnalytics";
import { 
  Trophy, Play, Clock, HelpCircle, Users, Sparkles, 
  ArrowRight, ArrowDown, Filter, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Award, Flame, Search, Lock, 
  CheckCircle2, XCircle, SlidersHorizontal, Zap, BookOpen, ShieldCheck, X, Crown, AlertCircle
} from "lucide-react";
import {
  DAILY_QUIZ_SLUG,
  getTodayIstDateStr,
  getCurrentWeekStartIstStr,
  getDailySeededLeaderboardEntries,
  getIstDayRangeUtcIso,
  getIstPeriodStartIso,
  getIstWeekLabel,
  getIstWeekRangeUtcIso,
  getPeriodSeededLeaderboardEntries,
  mergeRealWithSeededEntries,
} from "@/lib/dailyQuiz";
import {
  DEFAULT_QUIZ_ARENA_CONFIG,
  QuizArenaConfig,
  formatTimerLabel,
} from "@/lib/quizConfig";
import QuizRulesModal from "@/components/QuizRulesModal";
import GuestGateModal from "@/components/quizzes/GuestGateModal";
import {
  PlayedQuizMeta,
  getLocalPlayedQuizHistory,
  getOrCreateQuizRecSeed,
  getPlayedQuizMeta,
  getQuizRecommendationScore,
  isQuizPlayedByUser,
} from "@/lib/quizRecommendation";

export default function QuizzesHubPage() {
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recommended" | "most_played" | "newest" | "oldest">("recommended");
  const [playedQuizMap, setPlayedQuizMap] = useState<Record<string, PlayedQuizMeta>>({});
  const [recSeed, setRecSeed] = useState<string>("default_seed");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [mobileActiveTab, setMobileActiveTab] = useState<"quizzes" | "leaderboard">("quizzes");
  const QUIZZES_PER_PAGE = 10;
  const [demoSelected, setDemoSelected] = useState<string>("Frank Lloyd Wright");
  
  // Start Quiz Setup Modal state
  const [setupModalQuiz, setSetupModalQuiz] = useState<any | null>(null);
  const [modalMode, setModalMode] = useState<"challenge" | "practice">("challenge");
  const [modalDifficulty, setModalDifficulty] = useState<string>("medium");
  const [modalCount, setModalCount] = useState<number>(20);
  const [showGoldModal, setShowGoldModal] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showGuestGateModal, setShowGuestGateModal] = useState<boolean>(false);
  const [unclaimedScoresCount, setUnclaimedScoresCount] = useState<number>(0);

  // Auth state & Gold Tier status
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isGoldTier, setIsGoldTier] = useState<boolean>(false);
  const [pendingScore, setPendingScore] = useState<any>(null);

  // Quiz play continuous session duration rounded to nearer 30 minutes
  const getQuizPlaySessionMinutes = (count: number) => {
    return Math.max(30, Math.round(count / 30) * 30);
  };

  const getTimeEstimate = (count: number, _diff?: string) => {
    const mins = getQuizPlaySessionMinutes(count);
    return `${mins} mins`;
  };

  // Leaderboard state (3-tier game difficulty: "easy", "medium", "hard")
  const [quizConfig, setQuizConfig] = useState<QuizArenaConfig>({ ...DEFAULT_QUIZ_ARENA_CONFIG });
  const [leaderboardDifficulty, setLeaderboardDifficulty] = useState<string>("medium");
  const [overallPeriod, setOverallPeriod] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [leaderboardQuizFilter, setLeaderboardQuizFilter] = useState<string>("all");
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);
  const [showExpandedLeaderboard, setShowExpandedLeaderboard] = useState<boolean>(false);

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

  const loadUserPlayedQuizzes = async (userObj: any) => {
    const merged: Record<string, PlayedQuizMeta> = { ...getLocalPlayedQuizHistory() };
    const gid = typeof window !== "undefined" ? localStorage.getItem("quiz_guest_id") : null;
    setRecSeed(getOrCreateQuizRecSeed(userObj?.id, gid));

    try {
      let scoreQuery = supabase
        .from("quiz_scores")
        .select("quiz_id, score, total_questions, points, created_at");

      if (userObj?.id) {
        scoreQuery = scoreQuery.eq("user_id", userObj.id);
      } else if (gid) {
        scoreQuery = scoreQuery.is("user_id", null).eq("guest_session_id", gid);
      } else {
        setPlayedQuizMap(merged);
        return;
      }

      const { data: scoreRows } = await scoreQuery.limit(200);
      if (scoreRows && scoreRows.length > 0) {
        for (const row of scoreRows) {
          if (!row.quiz_id) continue;
          const acc = (row.total_questions || 10) > 0
            ? Math.round(((row.score || 0) / (row.total_questions || 10)) * 100)
            : 0;
          const prev = merged[row.quiz_id] || {};
          merged[row.quiz_id] = {
            quizId: row.quiz_id,
            bestAccuracy: Math.max(prev.bestAccuracy || 0, acc),
            bestPoints: Math.max(prev.bestPoints || 0, row.points || 0),
            playedAt: row.created_at ? new Date(row.created_at).getTime() : prev.playedAt,
          };
        }
      }
    } catch (e) {}
    setPlayedQuizMap(merged);
  };

  useEffect(() => {
    // Check if user is logged in
    let parsedUser: any = null;
    const stored = localStorage.getItem("currentUser");
    if (stored) {
      try { 
        parsedUser = JSON.parse(stored);
        setCurrentUser(parsedUser);
        const tier = (parsedUser.tier || parsedUser.user_metadata?.tier || "").toLowerCase();
        const completion = typeof parsedUser.completion === "number" ? parsedUser.completion : 0;
        const isGold = ["gold", "platinum", "diamond"].includes(tier) || completion >= 66 || parsedUser.role === "admin" || parsedUser.is_gold === true;
        setIsGoldTier(isGold);
      } catch (e) {}
    } else {
      // Query unclaimed guest scores for this browser session
      const gid = localStorage.getItem("quiz_guest_id");
      if (gid) {
        supabase
          .from("quiz_scores")
          .select("id", { count: "exact", head: true })
          .is("user_id", null)
          .eq("guest_session_id", gid)
          .then(
            ({ count }) => {
              if (typeof count === "number") setUnclaimedScoresCount(count);
            },
            () => {}
          );
      }
    }
    loadUserPlayedQuizzes(parsedUser);
    fetchQuizzes();

    // Check for pending unclaimed quiz attempt in localStorage
    try {
      const pStr = localStorage.getItem("pending_quiz_attempt");
      if (pStr) {
        const pObj = JSON.parse(pStr);
        if (pObj && pObj.totalPoints) {
          setPendingScore(pObj);
        }
      }
    } catch (e) {}
  }, []);

  // Listen for login/registration event from Navbar to update auth state and dismiss guest modal
  useEffect(() => {
    const handleAuthLogin = () => {
      setShowGuestGateModal(false);
      const stored = localStorage.getItem("currentUser");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setCurrentUser(parsed);
          loadUserPlayedQuizzes(parsed);
          fetchLeaderboard();
        } catch (e) {}
      }
    };
    const handleAuthRegistered = () => {
      setShowGuestGateModal(false);
    };
    window.addEventListener("ti2a-auth-login", handleAuthLogin);
    window.addEventListener("ti2a-auth-registered", handleAuthRegistered);
    return () => {
      window.removeEventListener("ti2a-auth-login", handleAuthLogin);
      window.removeEventListener("ti2a-auth-registered", handleAuthRegistered);
    };
  }, []);

  useEffect(() => {
    fetchLeaderboard();
  }, [leaderboardDifficulty, overallPeriod, leaderboardQuizFilter, quizConfig]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery, sortBy]);

  const fetchQuizzes = async () => {
    try {
      const { data: qData } = await supabase
        .from("quizzes")
        .select("*, quiz_questions(count), quiz_scores(count)")
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (qData) setQuizzes(qData);
    } catch (err) {
      console.warn("Error fetching quizzes:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaderboard = async () => {
    setLoadingLeaderboard(true);
    try {
      let query = supabase
        .from("quiz_scores")
        .select("id, display_name, points, score, total_questions, difficulty, time_taken_seconds, created_at, user_id, guest_session_id, quiz_id");

      const currentChallengeKey =
        quizConfig.challengeCadence === "daily"
          ? getTodayIstDateStr()
          : getCurrentWeekStartIstStr();
      let weeklyChallengeQuizId = quizzes.find((q) => q.slug === DAILY_QUIZ_SLUG)?.id || null;
      if (!weeklyChallengeQuizId) {
        const { data: dq } = await supabase.from("quizzes").select("id").eq("slug", DAILY_QUIZ_SLUG).maybeSingle();
        weeklyChallengeQuizId = dq?.id || null;
      }

      if (leaderboardQuizFilter === "daily") {
        const { startIso, endIso } =
          quizConfig.challengeCadence === "daily"
            ? getIstDayRangeUtcIso(currentChallengeKey)
            : getIstWeekRangeUtcIso(currentChallengeKey);
        query = query.gte("created_at", startIso).lte("created_at", endIso);
        if (weeklyChallengeQuizId) {
          query = query.eq("quiz_id", weeklyChallengeQuizId);
        }
      } else if (leaderboardQuizFilter === "all") {
        query = query.gte("created_at", getIstPeriodStartIso(overallPeriod));
        if (weeklyChallengeQuizId && !quizConfig.includeChallengeInOverall) {
          query = query.neq("quiz_id", weeklyChallengeQuizId);
        }
      } else {
        let diffValues = ["medium"];
        if (leaderboardDifficulty === "easy") {
          diffValues = ["easy", "popular"];
        } else if (leaderboardDifficulty === "hard") {
          diffValues = ["hard", "master"];
        }
        query = query.in("difficulty", diffValues).eq("quiz_id", leaderboardQuizFilter);
      }

      const { data, error } = await query.limit(500);
      if (error) throw error;

      if (data) {
        let playerEntries: any[] = [];

        if (leaderboardQuizFilter === "daily") {
          const playerMap = new Map<string, any>();
          for (const entry of data) {
            const key = entry.user_id
              ? `user_${entry.user_id}`
              : entry.guest_session_id
              ? `guest_${entry.guest_session_id}`
              : `name_${entry.display_name}`;
            const existing = playerMap.get(key);
            if (!existing || (entry.points || 0) > (existing.points || 0)) {
              playerMap.set(key, entry);
            }
          }
          const realChallenge = Array.from(playerMap.values());
          playerEntries = quizConfig.seededFallbackEnabled
            ? mergeRealWithSeededEntries(
                realChallenge,
                getDailySeededLeaderboardEntries(currentChallengeKey),
                5
              )
            : realChallenge;
        } else if (leaderboardQuizFilter !== "all") {
          // Specific quiz: Deduplicate by player so each user has strictly ONE entry (Personal Best)
          const playerMap = new Map<string, any>();
          for (const entry of data) {
            const key = entry.user_id 
              ? `user_${entry.user_id}` 
              : (entry.guest_session_id ? `guest_${entry.guest_session_id}` : `name_${entry.display_name}`);
            
            const existing = playerMap.get(key);
            if (!existing) {
              playerMap.set(key, entry);
            } else {
              const exAcc = (existing.total_questions || 10) > 0 ? (existing.score || 0) / (existing.total_questions || 10) : 0;
              const enAcc = (entry.total_questions || 10) > 0 ? (entry.score || 0) / (entry.total_questions || 10) : 0;
              if (
                (entry.points || 0) > (existing.points || 0) ||
                ((entry.points || 0) === (existing.points || 0) && enAcc > exAcc)
              ) {
                playerMap.set(key, entry);
              }
            }
          }
          playerEntries = Array.from(playerMap.values());
        } else {
          // Overall All Quizzes: Aggregate cumulative points, questions, and quizzes played
          const playerMap = new Map<string, {
            id: string;
            display_name: string;
            user_id: string | null;
            guest_session_id: string | null;
            points: number;
            score: number;
            total_questions: number;
            quizzes_played: Set<string>;
            time_taken_seconds: number;
          }>();

          for (const entry of data) {
            const key = entry.user_id 
              ? `user_${entry.user_id}` 
              : (entry.guest_session_id ? `guest_${entry.guest_session_id}` : `name_${entry.display_name}`);
            
            const existing = playerMap.get(key);
            if (!existing) {
              playerMap.set(key, {
                id: entry.id,
                display_name: entry.display_name,
                user_id: entry.user_id,
                guest_session_id: entry.guest_session_id,
                points: entry.points || 0,
                score: entry.score || 0,
                total_questions: entry.total_questions || 10,
                quizzes_played: new Set(entry.quiz_id ? [entry.quiz_id] : []),
                time_taken_seconds: entry.time_taken_seconds || 0
              });
            } else {
              existing.points += (entry.points || 0);
              existing.score += (entry.score || 0);
              existing.total_questions += (entry.total_questions || 10);
              if (entry.quiz_id) existing.quizzes_played.add(entry.quiz_id);
              existing.time_taken_seconds += (entry.time_taken_seconds || 0);
            }
          }

          const realOverall = Array.from(playerMap.values()).map(p => ({
            ...p,
            quizzes_count: p.quizzes_played.size
          }));
          const periodKey = getIstPeriodStartIso(overallPeriod);
          playerEntries = quizConfig.seededFallbackEnabled
            ? mergeRealWithSeededEntries(
                realOverall,
                getPeriodSeededLeaderboardEntries(overallPeriod, periodKey),
                5
              )
            : realOverall;
        }

        const ranked = playerEntries.map(entry => {
          const acc = (entry.total_questions || 10) > 0 
            ? Math.round(((entry.score || 0) / (entry.total_questions || 10)) * 100) 
            : 0;
          return { ...entry, acc };
        }).sort((a, b) => {
          if ((b.points || 0) !== (a.points || 0)) {
            return (b.points || 0) - (a.points || 0);
          }
          if (b.acc !== a.acc) return b.acc - a.acc;
          const aIsReal = a.user_id !== null || a.guest_session_id !== null;
          const bIsReal = b.user_id !== null || b.guest_session_id !== null;
          if (aIsReal !== bIsReal) return aIsReal ? -1 : 1;
          return (a.time_taken_seconds || 9999) - (b.time_taken_seconds || 9999);
        });

        setLeaderboard(ranked);
      }
    } catch (err) {
      console.warn("Error fetching leaderboard:", err);
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  const getFeaturedQuizImage = (slug: string, fallbackCover?: string) => {
    switch (slug) {
      case "iconic-world-landmarks-guess-the-building":
        return fallbackCover || "/quizzes/fallingwater-kaufmann-residence.jpg";
      case "master-architects-who-designed-it":
        return fallbackCover || "/quizzes/chapelle-notre-dame-du-haut-ronchamp.jpg";
      case "where-in-the-world-guess-the-city-country":
        return fallbackCover || "/quizzes/sydney-opera-house.jpg";
      case "architectural-styles-and-movements":
        return fallbackCover || "/quizzes/guggenheim-museum-bilbao.jpg";
      case "visual-recognition-match-architect-building-photo":
        return fallbackCover || "/quizzes/salk-institute.jpg";
      case "architects-portfolio-match-celebrated-project-name":
        return "/quizzes/heydar-aliyev-center.jpg";
      case "the-visionaries-faces-of-architecture":
        return fallbackCover || "/architect-photos/le-corbusier.jpg";
      default:
        return fallbackCover || "/quizzes/fallingwater-kaufmann-residence.jpg";
    }
  };

  const getSimplifiedQuizDescription = (slug: string, rawDesc?: string) => {
    switch (slug) {
      case "iconic-world-landmarks-guess-the-building":
        return "Identify world-renowned masterworks from real photographs.";
      case "master-architects-who-designed-it":
        return "Match legendary structures with their master architects and studios.";
      case "where-in-the-world-guess-the-city-country":
        return "Pinpoint the cities and countries of iconic architectural marvels.";
      case "architectural-styles-and-movements":
        return "Classify Brutalism, Bauhaus, Deconstructivism, and modern forms.";
      case "visual-recognition-match-architect-building-photo":
        return "Match visionary architects with photos of their iconic masterworks.";
      case "architects-portfolio-match-celebrated-project-name":
        return "Connect master architects to their full portfolios of celebrated works.";
      case "the-visionaries-faces-of-architecture":
        return "Identify celebrated world master architects from their iconic portrait photographs.";
      default:
        return rawDesc || "Test your architectural visual recall across legendary world projects.";
    }
  };

  const formatTagMap: Record<string, string> = {
    "iconic-world-landmarks-guess-the-building": "🏛️ Building Identification",
    "master-architects-who-designed-it": "📐 Architect Identification",
    "where-in-the-world-guess-the-city-country": "🌍 Location Identification",
    "architectural-styles-and-movements": "🎨 Style Classification",
    "visual-recognition-match-architect-building-photo": "📸 Photo Matching",
    "architects-portfolio-match-celebrated-project-name": "👥 Portfolio Matching",
    "the-visionaries-faces-of-architecture": "👤 Portrait Recognition"
  };

  const categories = [
    { id: "all", label: "🌟 All Quizzes (7)" },
    { id: "Iconic Buildings", label: "🏛️ Iconic Buildings" },
    { id: "Master Architects", label: "📐 Master Architects" },
    { id: "Building Geography", label: "🌍 Building Geography" },
    { id: "Styles & Theory", label: "🎨 Styles & Theory" },
    { id: "Architects & Portfolios", label: "👥 Master Portfolios" },
    { id: "Detective Trivia", label: "🔍 Detective Trivia" }
  ];

  const maxGlobalPlays = quizzes.reduce((max, q) => Math.max(max, q.quiz_scores?.[0]?.count || 0), 0);
  const completedCount = quizzes.filter(q => isQuizPlayedByUser(q, playedQuizMap)).length;
  const recContext = {
    playedMap: playedQuizMap,
    profession: currentUser?.profession || null,
    userSeed: recSeed,
    maxGlobalPlays,
  };

  const coreQuizzes = quizzes.filter(q => q.slug !== DAILY_QUIZ_SLUG);

  // Top recommended unplayed quiz (or top recommended overall) for CTAs
  const recommendedTopQuiz = coreQuizzes.length > 0
    ? [...coreQuizzes].sort((a, b) => getQuizRecommendationScore(b, recContext) - getQuizRecommendationScore(a, recContext))[0]
    : null;

  // Filter & Sort
  const filteredAndSortedQuizzes = coreQuizzes
    .filter(q => {
      const qCat = (q.category || "").toLowerCase();
      const active = activeCategory.toLowerCase();
      const matchesCat = active === "all" || qCat.includes(active) || active.includes(qCat);
      const matchesSearch = !searchQuery.trim() || 
        (q.title || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
        (q.description || "").toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === "recommended") {
        return getQuizRecommendationScore(b, recContext) - getQuizRecommendationScore(a, recContext);
      } else if (sortBy === "most_played") {
        const playsA = a.quiz_scores?.[0]?.count || 0;
        const playsB = b.quiz_scores?.[0]?.count || 0;
        return playsB - playsA;
      } else if (sortBy === "newest") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      } else {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
    });

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredAndSortedQuizzes.length / QUIZZES_PER_PAGE));
  const paginatedQuizzes = filteredAndSortedQuizzes.slice(
    (currentPage - 1) * QUIZZES_PER_PAGE,
    currentPage * QUIZZES_PER_PAGE
  );
  const startIndex = filteredAndSortedQuizzes.length === 0 ? 0 : (currentPage - 1) * QUIZZES_PER_PAGE + 1;
  const endIndex = Math.min(currentPage * QUIZZES_PER_PAGE, filteredAndSortedQuizzes.length);

  return (
    <>
      <Navbar />

      {/* GUEST UNCLAIMED SCORE RECOVERY BANNER */}
      {!currentUser && pendingScore && (
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white px-4 py-3 shadow-md border-b border-amber-500">
          <div className="max-w-[1440px] 2xl:max-w-[1560px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🏆</span>
              <div>
                <p className="text-xs sm:text-sm font-black">
                  You scored <span className="bg-white/20 px-2 py-0.5 rounded-lg text-white font-mono">{pendingScore.totalPoints} PTS</span> ({pendingScore.accuracy || 0}% Accuracy) in &quot;{pendingScore.quizTitle || "Architecture Challenge"}&quot;!
                </p>
                <p className="text-[11px] text-amber-100 font-medium">
                  Log in or create a free account to transfer your score to your permanent profile and claim your rank on the leaderboard.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  startQuizRegContext({
                    entrySource: "quizzes_banner",
                    quizSlug: pendingScore.slug || null,
                    quizTitle: pendingScore.quizTitle || null,
                  });
                  trackQuizRegStep("form_opened");
                  window.dispatchEvent(new CustomEvent('openAuth', { detail: 'register' }));
                }}
                className="px-4 py-2 bg-black hover:bg-gray-900 text-white text-xs font-black rounded-xl transition shadow-xs cursor-pointer"
              >
                Claim Score &amp; Join Leaderboard →
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[60px] sm:pt-[66px] pb-12">
        
        {/* COMPACT CLEAN HEADER (GAPS MINIMIZED, BOLD HEADING, QUICK JUMP TO LEADERBOARD) */}
        <div className="bg-white border-b border-gray-200/80 shadow-xs">
          <div className="max-w-[1440px] 2xl:max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              
              {/* Title & Quick Info */}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-3xl lg:text-4xl font-black text-gray-950 tracking-tight leading-tight">
                    Architecture Quizzes
                  </h1>
                  <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider bg-black text-white px-2.5 py-0.5 rounded-full">
                    {filteredAndSortedQuizzes.length} Visual Quizzes
                  </span>
                </div>
                <p className="text-xs text-gray-600 font-medium mt-0.5">
                  Visual masterwork tests &amp; live national leaderboard rankings
                </p>

                {/* Platform Strength Badges (Hidden on mobile to save vertical space) */}
                <div className="mt-2 hidden sm:flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 shadow-2xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-purple-500"></span> Multiple Modes (Practice &amp; Challenge)
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span> Live Rankings &amp; Leaderboards
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Shareable Verified Scorecards
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 shadow-2xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span> 65+ Masterworks &amp; High-Res Photos
                  </span>
                </div>
              </div>

              {/* Action Buttons on Mobile: Jump to Leaderboard & Rules */}
              <div className="flex items-center gap-2">
                <a
                  href="#leaderboard-section"
                  className="lg:hidden px-3 py-1.5 bg-amber-400 hover:bg-amber-500 text-amber-950 rounded-xl text-xs font-black flex items-center gap-1.5 transition shadow-xs"
                >
                  <Trophy size={13} className="text-amber-950" />
                  <span>Leaderboard ↓</span>
                </a>
                <Link
                  href="/subscriptions?section=exams"
                  className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 rounded-xl text-xs font-black flex items-center gap-1.5 transition border border-indigo-200 shadow-2xs"
                >
                  <span>★ Exam Passes</span>
                </Link>
                <Link
                  href="/resources/landmarks"
                  className="px-3.5 py-2 bg-white hover:bg-gray-100 text-gray-900 rounded-xl text-xs font-black flex items-center gap-1.5 transition border border-gray-300 shadow-2xs"
                >
                  <BookOpen size={14} className="text-blue-600" />
                  <span>Study Guides (60+)</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(true)}
                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 rounded-xl text-xs font-black flex items-center gap-1.5 transition border border-amber-300 shadow-2xs cursor-pointer"
                >
                  <BookOpen size={14} className="text-amber-600" />
                  <span>How to Play &amp; Scoring Rules</span>
                </button>
              </div>

            </div>
          </div>
        </div>

        {/* TOOLBAR SECTION: TWO SEPARATE WHITE BOXES FOR SEARCH CONTROLS & CATEGORY FILTERS */}
        <div className="max-w-[1440px] 2xl:max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-2 space-y-2.5">
          
          {/* BOX 1: SEARCH BAR + SORT BY */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-3 sm:p-3.5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            
            {/* 1. Search Bar */}
            <div className="relative w-full md:w-80 lg:w-96">
              <div className="relative w-full flex items-center">
                <Search size={15} className="absolute left-3.5 text-gray-400 pointer-events-none" />
                <input 
                  type="text"
                  placeholder="Search quizzes, architects, buildings..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-20 py-2 text-xs font-semibold border-2 border-gray-200 rounded-xl focus:outline-none focus:border-black bg-white text-gray-900 shadow-2xs transition"
                />
                <button
                  type="button"
                  className="absolute right-1 px-3 py-1.5 bg-black hover:bg-gray-800 text-white rounded-lg text-xs font-black shadow-xs transition cursor-pointer"
                >
                  Search
                </button>
              </div>
            </div>

            {/* 2. Controls Group: Sort By Dropdown */}
            <div className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200 shrink-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-500">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-xs font-black bg-transparent border-none text-gray-900 focus:outline-none cursor-pointer pr-1"
              >
                <option value="recommended">✨ Recommended (For You)</option>
                <option value="most_played">🔥 Most Played</option>
                <option value="newest">✨ Newly Added</option>
                <option value="oldest">⏳ Oldest Quiz</option>
              </select>
            </div>
          </div>

          {/* BOX 2: CATEGORY FILTER PILLS */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-2.5 sm:p-3 shadow-sm">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none flex-wrap">
              <span className="text-[11px] font-black uppercase tracking-wider text-gray-400 mr-1 hidden sm:inline">Categories:</span>
              {categories.map(c => (
                <button
                  key={c.id}
                  onClick={() => setActiveCategory(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition shadow-2xs cursor-pointer shrink-0 ${
                    activeCategory === c.id 
                      ? "bg-black text-white scale-102" 
                      : "bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* MAIN BODY: 66% (Left / Center) vs 33% (Right Sidebar) - CONTINUOUS NATURAL SCROLL */}
        <div className="max-w-[1440px] 2xl:max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-12">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT 66% (8 COLS): ACTIVE QUIZZES */}
            <div className="w-full lg:col-span-8">
              
              {/* PROMINENT HIGH-CONTRAST SECTION HEADING */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5 pb-2 border-b-2 border-gray-200/80 px-1">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-black text-gray-950 tracking-tight flex items-center gap-2">
                      <span>🏛️</span> Active Architecture Quizzes
                    </h2>
                    <span className="bg-gray-900 text-white text-xs font-black px-2.5 py-0.5 rounded-full">
                      {filteredAndSortedQuizzes.length} Available
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">
                    Select any visual quiz challenge or launch with your custom time rules
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRulesModal(true)}
                    className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 rounded-xl border border-amber-300 font-extrabold text-xs flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                    title="View Quiz Rules & Scoring Mechanics"
                  >
                    <BookOpen size={13} className="text-amber-600" />
                    <span>How to Play &amp; Rules</span>
                  </button>
                  <span className="text-xs font-mono font-bold text-gray-500 hidden sm:inline bg-gray-100 px-2.5 py-1 rounded-lg border border-gray-200">
                    Page {currentPage} of {totalPages}
                  </span>
                </div>
              </div>

              {/* PERSONALIZED 7-QUIZ JOURNEY PROGRESS TRACKER */}
              {!loading && quizzes.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-200/90 px-4 py-3 mb-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center text-sm font-black shrink-0 border border-amber-200">
                      🎯
                    </span>
                    <div>
                      <p className="text-xs font-black text-gray-900">
                        Your Quiz Journey: <span className="text-amber-700">{completedCount} / {quizzes.length}</span> Quizzes Played
                      </p>
                      <p className="text-[11px] text-gray-500 font-medium">
                        {completedCount >= quizzes.length
                          ? "🏆 Incredible! You have played every quiz in the arena!"
                          : sortBy === "recommended"
                          ? "Unplayed quizzes tailored to your profile are prioritized at the top."
                          : "Switch Sort by to Recommended to discover unplayed quizzes first."}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="w-28 sm:w-32 bg-gray-100 h-2 rounded-full overflow-hidden border border-gray-200">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-500"
                        style={{ width: `${Math.round((completedCount / quizzes.length) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono font-black text-gray-700">
                      {Math.round((completedCount / quizzes.length) * 100)}%
                    </span>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="p-12 text-center text-gray-400 font-medium bg-white rounded-3xl border border-gray-200">
                  Loading Quizzes...
                </div>
              ) : filteredAndSortedQuizzes.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center">
                  <span className="text-3xl block mb-2">🏛️</span>
                  <h3 className="text-sm font-bold text-gray-900 mb-1">No quizzes match your filter</h3>
                  <p className="text-xs text-gray-500 mb-4">
                    Try searching for another topic or reset categories.
                  </p>
                  <button 
                    onClick={() => { setActiveCategory("all"); setSearchQuery(""); }}
                    className="px-4 py-2 bg-black text-white text-xs font-bold rounded-xl cursor-pointer"
                  >
                    View All Quizzes
                  </button>
                </div>
              ) : (
                /* BALANCED SPLIT VIEW (Permanent Default Architecture View) */
                <div className="space-y-4">
                  {paginatedQuizzes.map((quiz, idx) => {
                    const questionCount = quiz.quiz_questions?.[0]?.count || 65;
                    const playsCount = quiz.quiz_scores?.[0]?.count || 0;
                    const featuredImg = getFeaturedQuizImage(quiz.slug, quiz.cover_image);
                    const playedMeta = getPlayedQuizMeta(quiz, playedQuizMap);
                    const isPlayed = Boolean(playedMeta);
                    const isTopRecommended = sortBy === "recommended" && currentPage === 1 && idx === 0 && !isPlayed;

                    return (
                      <div 
                        key={quiz.id}
                        className={`bg-white rounded-2xl sm:rounded-3xl border-2 overflow-hidden shadow-sm hover:shadow-xl hover:border-black transition duration-200 flex flex-row group min-h-[105px] sm:min-h-[195px] ${
                          isTopRecommended ? "border-amber-400 ring-1 ring-amber-200" : "border-gray-200/90"
                        }`}
                      >
                        {/* Compact photo for mobile (w-24 or w-28), full docked photo on tablet/desktop */}
                        <div className="w-24 sm:w-60 md:w-72 h-auto self-stretch bg-gray-900 relative shrink-0 overflow-hidden">
                          <img 
                            referrerPolicy="no-referrer"
                            src={featuredImg} 
                            alt={quiz.title} 
                            className="w-full h-full absolute inset-0 object-cover group-hover:scale-105 transition duration-500"
                            onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                          />
                          <div className="hidden sm:block absolute top-3 left-3 z-10">
                            <span className="bg-black/85 backdrop-blur-md text-white text-[10px] font-extrabold px-3 py-1 rounded-full border border-white/20 shadow-md">
                              {formatTagMap[quiz.slug] || quiz.category}
                            </span>
                          </div>

                          <div className="hidden sm:flex absolute bottom-2.5 left-2.5 right-2.5 z-10 items-center justify-between text-[10px] text-white/90 font-mono font-bold">
                            <span className="flex items-center gap-1 bg-black/60 backdrop-blur-xs px-2 py-0.5 rounded-lg border border-white/10">
                              <HelpCircle size={11} className="text-amber-400" /> {questionCount} Qs
                            </span>
                            <span className="flex items-center gap-1 bg-black/60 backdrop-blur-xs px-2 py-0.5 rounded-lg border border-white/10">
                              <Flame size={11} className="text-orange-400" /> {playsCount} Plays
                            </span>
                          </div>
                        </div>

                        {/* Right Content & Actions */}
                        <div className="p-3 sm:p-6 flex-1 flex flex-col justify-between min-w-0">
                          <div>
                            <div className="flex items-center gap-1.5 mb-1 sm:mb-2 flex-wrap">
                              {isTopRecommended && (
                                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-950 bg-amber-300/90 px-2 py-0.5 rounded-full border border-amber-400 shadow-2xs flex items-center gap-1">
                                  ✨ Recommended Next
                                </span>
                              )}
                              {isPlayed && (
                                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1">
                                  ✓ Played{typeof playedMeta?.bestAccuracy === "number" && playedMeta.bestAccuracy > 0 ? ` • ${playedMeta.bestAccuracy}%` : ""}
                                </span>
                              )}
                              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                                {quiz.category}
                              </span>
                              <span className="text-[10px] sm:text-[11px] font-mono text-gray-500 font-bold">
                                {questionCount} Qs &bull; {playsCount} Plays
                              </span>
                            </div>

                            <h3 className="text-xs sm:text-base md:text-lg font-black text-gray-950 group-hover:text-blue-600 transition mb-1 leading-snug line-clamp-2">
                              {quiz.title}
                            </h3>
                            <p className="hidden sm:block text-xs sm:text-sm font-medium text-gray-600 line-clamp-2 leading-relaxed">
                              {getSimplifiedQuizDescription(quiz.slug, quiz.description)}
                            </p>
                          </div>

                          {/* Action Buttons */}
                          <div className="pt-2 sm:pt-3.5 mt-1 sm:mt-3 border-t border-gray-100 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (!currentUser && typeof window !== "undefined" && sessionStorage.getItem("ti2a_guest_gate_dismissed") !== "true" && localStorage.getItem("ti2a_user_registered") !== "true") {
                                  const plays = Math.max(
                                    parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10),
                                    unclaimedScoresCount
                                  );
                                  if (plays >= 2) {
                                    setShowGuestGateModal(true);
                                    return;
                                  }
                                }
                                const total = quiz.quiz_questions?.[0]?.count || 60;
                                if (modalCount > total) setModalCount(total);
                                setSetupModalQuiz(quiz);
                              }}
                              className="px-3 sm:px-5 py-1.5 sm:py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                            >
                              <Play size={12} fill="currentColor" />
                              <span className="hidden sm:inline">Play (Different Modes)</span>
                              <span className="sm:hidden">Play Modes</span>
                            </button>

                            <button 
                              type="button"
                              onClick={() => {
                                if (!currentUser && typeof window !== "undefined" && sessionStorage.getItem("ti2a_guest_gate_dismissed") !== "true" && localStorage.getItem("ti2a_user_registered") !== "true") {
                                  const plays = Math.max(
                                    parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10),
                                    unclaimedScoresCount
                                  );
                                  if (plays >= 2) {
                                    setShowGuestGateModal(true);
                                    return;
                                  }
                                }
                                trackEvent("quiz_start_click", { slug: quiz.slug, title: quiz.title, source: "quick_play" });
                                window.location.href = `/quizzes/${quiz.slug}?autostart=1`;
                              }}
                              className="px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-black flex items-center gap-1 transition shrink-0 cursor-pointer"
                              title="1-Click Instant Play (10 Questions)"
                            >
                              <Zap size={13} fill="currentColor" />
                              <span>Quick Play</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PAGINATION CONTROLS */}
              {filteredAndSortedQuizzes.length > 0 && (
                <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white rounded-2xl border border-gray-200/90 p-3 sm:px-4 shadow-xs">
                  <div className="text-xs font-bold text-gray-500">
                    Showing <span className="text-gray-950 font-black">{startIndex}–{endIndex}</span> of{" "}
                    <span className="text-gray-950 font-black">{filteredAndSortedQuizzes.length}</span> quizzes
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setCurrentPage(prev => Math.max(1, prev - 1));
                        window.scrollTo({ top: 300, behavior: "smooth" });
                      }}
                      disabled={currentPage === 1}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                        currentPage === 1 
                          ? "text-gray-300 border border-gray-200 cursor-not-allowed bg-gray-50" 
                          : "text-gray-700 bg-gray-100 hover:bg-black hover:text-white"
                      }`}
                    >
                      <ChevronLeft size={14} />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center gap-1 px-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <button
                          key={page}
                          onClick={() => {
                            setCurrentPage(page);
                            window.scrollTo({ top: 300, behavior: "smooth" });
                          }}
                          className={`w-8 h-8 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center ${
                            currentPage === page
                              ? "bg-black text-white shadow-xs"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          {page}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => {
                        setCurrentPage(prev => Math.min(totalPages, prev + 1));
                        window.scrollTo({ top: 300, behavior: "smooth" });
                      }}
                      disabled={currentPage === totalPages}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                        currentPage === totalPages 
                          ? "text-gray-300 border border-gray-200 cursor-not-allowed bg-gray-50" 
                          : "text-gray-700 bg-gray-100 hover:bg-black hover:text-white"
                      }`}
                    >
                      <span>Next</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}

            </div>

            {/* RIGHT 33% (4 COLS): DAILY QUICK QUIZ LINK + LIVE LEADERBOARD */}
            <div className="w-full lg:col-span-4 space-y-5 mt-8 lg:mt-0">

              {/* 0. DAILY QUICK QUIZ LINK CARD (Opens dedicated /quizzes/quick-daily page) */}
              <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-xs flex items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-200 px-2.5 py-0.5 rounded-full mb-1.5">
                    <Sparkles size={11} className="text-amber-600" /> Daily Quick Quiz
                  </span>
                  <h3 className="text-base font-black text-gray-950">Play Today&apos;s Quick Quiz</h3>
                  <p className="text-xs text-gray-500 mt-0.5">5 free questions/day • Up to 20/day for members</p>
                </div>
                <Link
                  href="/quizzes/quick-daily"
                  className="px-4 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition shrink-0"
                >
                  Play Now →
                </Link>
              </div>

              {/* 1. WEEKLY CHALLENGE FEATURED CARD (Replaces Interactive Arena Demo) */}
              {quizConfig.challengeEnabled && (
              <div className="bg-gradient-to-br from-slate-950 via-[#0d121c] to-black p-5 rounded-3xl text-white shadow-xl border-2 border-amber-400/60 relative overflow-hidden">
                <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                      🏆 {quizConfig.challengeTitle}
                    </span>
                  </div>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full font-bold font-mono">
                    {quizConfig.challengeCadence === "daily"
                      ? getTodayIstDateStr()
                      : getIstWeekLabel(getCurrentWeekStartIstStr())}
                  </span>
                </div>

                <Link href={`/quizzes/${DAILY_QUIZ_SLUG}`} className="block relative rounded-xl overflow-hidden h-36 bg-gray-900 mb-3 border border-white/10 group">
                  <img
                    src="/quizzes/jawahar-kala-kendra-2.jpg"
                    alt={quizConfig.challengeTitle}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end justify-between p-2.5">
                    <span className="text-[10px] font-black bg-amber-400 text-black px-2 py-0.5 rounded-full">
                      {quizConfig.challengeQuestionCount} Questions
                    </span>
                    <span className="text-[10px] font-bold text-white/95">
                      {quizConfig.challengeCadence === "daily" ? "Today IST" : "Sun–Sat"} • {formatTimerLabel(quizConfig.challengeTimerSeconds)}
                    </span>
                  </div>
                </Link>

                <h3 className="text-sm font-black text-white mb-1">
                  {quizConfig.challengeCadence === "daily" ? "Today's" : "This Week's"} Mixed Architecture Challenge
                </h3>
                <p className="text-xs text-gray-300 mb-3.5 leading-snug">
                  Equal mix across all {coreQuizzes.length || 7} quizzes ({quizConfig.challengeCadence === "daily" ? "resets midnight IST" : "Sun–Sat"}). Compete for the #1 spot on the {quizConfig.challengeTitle} leaderboard!
                </p>

                <Link
                  href={`/quizzes/${DAILY_QUIZ_SLUG}`}
                  className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-black rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition shadow-md"
                >
                  Play {quizConfig.challengeTitle} <ArrowRight size={14} />
                </Link>
              </div>
              )}

              {/* 2. LEADERBOARD WIDGET */}
              <div id="leaderboard-section" className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs scroll-mt-20">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs sm:text-sm font-black text-gray-900 flex items-center gap-1.5">
                    <Trophy size={15} className="text-amber-500" /> Live Leaderboard
                  </h3>
                  <span className="text-[9px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                    IST Live Points
                  </span>
                </div>

                {/* Scope Tabs: Challenge (Separate) vs Overall Standings */}
                <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-2.5">
                  {quizConfig.challengeEnabled && (
                  <button
                    type="button"
                    onClick={() => setLeaderboardQuizFilter("daily")}
                    className={`flex-1 py-1.5 text-[11px] font-black rounded-lg transition cursor-pointer ${
                      leaderboardQuizFilter === "daily"
                        ? "bg-white text-amber-900 shadow-xs"
                        : "text-gray-500 hover:text-black"
                    }`}
                  >
                    🏆 {quizConfig.challengeTitle}
                  </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLeaderboardQuizFilter("all")}
                    className={`flex-1 py-1.5 text-[11px] font-black rounded-lg transition cursor-pointer ${
                      leaderboardQuizFilter !== "daily"
                        ? "bg-white text-blue-900 shadow-xs"
                        : "text-gray-500 hover:text-black"
                    }`}
                  >
                    🌐 Overall Standings
                  </button>
                </div>

                {/* Overall Period Tabs (Weekly / Monthly / Yearly IST) vs Challenge Label vs Quiz Difficulty */}
                {leaderboardQuizFilter === "daily" ? (
                  <div className="mb-2.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-black text-amber-950 flex items-center justify-between">
                    <span>{quizConfig.challengeTitle} Standings</span>
                    <span className="font-mono text-[10px] text-amber-800">
                      {quizConfig.challengeCadence === "daily"
                        ? getTodayIstDateStr()
                        : getIstWeekLabel(getCurrentWeekStartIstStr())}
                    </span>
                  </div>
                ) : leaderboardQuizFilter === "all" ? (
                  <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-2.5">
                    {(
                      [
                        ...(quizConfig.showOverallWeekly ? ["weekly" as const] : []),
                        ...(quizConfig.showOverallMonthly ? ["monthly" as const] : []),
                        ...(quizConfig.showOverallYearly ? ["yearly" as const] : []),
                      ]
                    ).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setOverallPeriod(period)}
                        className={`flex-1 py-1.5 text-xs font-black rounded-lg capitalize transition cursor-pointer ${
                          overallPeriod === period
                            ? "bg-white text-blue-900 shadow-xs"
                            : "text-gray-500 hover:text-black"
                        }`}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-xl mb-2.5">
                    <button
                      onClick={() => setLeaderboardDifficulty("easy")}
                      className={`py-1.5 text-xs font-black rounded-lg transition ${
                        leaderboardDifficulty === "easy" || leaderboardDifficulty === "popular"
                          ? "bg-white text-emerald-900 shadow-xs" 
                          : "text-gray-500 hover:text-black"
                      }`}
                    >
                      Easy
                    </button>
                    <button
                      onClick={() => setLeaderboardDifficulty("medium")}
                      className={`py-1.5 text-xs font-black rounded-lg transition ${
                        leaderboardDifficulty === "medium"
                          ? "bg-white text-amber-900 shadow-xs" 
                          : "text-gray-500 hover:text-black"
                      }`}
                    >
                      Medium
                    </button>
                    <button
                      onClick={() => setLeaderboardDifficulty("hard")}
                      className={`py-1.5 text-xs font-black rounded-lg transition ${
                        leaderboardDifficulty === "hard" || leaderboardDifficulty === "master"
                          ? "bg-white text-blue-900 shadow-xs" 
                          : "text-gray-500 hover:text-black"
                      }`}
                    >
                      Hard
                    </button>
                  </div>
                )}

                {/* Leaderboard Rows */}
                {loadingLeaderboard ? (
                  <div className="p-5 text-center text-gray-400 text-xs">
                    Updating scores...
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="p-5 text-center text-gray-400 text-xs">
                    Be the first to enter the leaderboard!
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {leaderboard.slice(0, showExpandedLeaderboard ? 50 : 5).map((entry, idx) => {
                      const isCurrentUserEntry = currentUser && (
                        entry.user_id === currentUser.id || 
                        (currentUser.username && entry.display_name === currentUser.username) ||
                        (currentUser.name && entry.display_name === currentUser.name)
                      );

                      const displayUsername = entry.display_name?.startsWith("@") 
                        ? entry.display_name 
                        : `@${entry.display_name || "Architect"}`;

                      return (
                        <div 
                          key={idx}
                          className={`flex items-center justify-between p-2 rounded-xl border transition ${
                            isCurrentUserEntry 
                              ? "bg-blue-50/90 border-blue-400 ring-1 ring-blue-300 shadow-xs" 
                              : "border-gray-100 hover:bg-gray-50"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                              idx === 0 ? "bg-amber-400 text-amber-950" :
                              idx === 1 ? "bg-gray-300 text-gray-800" :
                              idx === 2 ? "bg-amber-700 text-white" :
                              "text-gray-400 font-mono"
                            }`}>
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-900 truncate flex items-center gap-1">
                                <span className={isCurrentUserEntry ? "text-blue-900 font-black" : ""}>
                                  {displayUsername}
                                </span>
                                {isCurrentUserEntry && (
                                  <span className="bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.2 rounded">
                                    YOU
                                  </span>
                                )}
                              </p>
                              <p className="text-[10px] text-gray-400 uppercase font-mono">
                                {leaderboardQuizFilter === "all" && entry.quizzes_count ? `${entry.quizzes_count} Quizzes • ` : ""}
                                {entry.total_questions || 10} Qs • <span className="text-emerald-700 font-bold">{entry.acc}% Acc</span>
                              </p>
                            </div>
                          </div>
                          <span className={`text-xs font-mono font-extrabold shrink-0 ${
                            isCurrentUserEntry ? "text-blue-700" : "text-blue-600"
                          }`}>
                            {entry.points} PTS
                          </span>
                        </div>
                      );
                    })}

                    {/* Expand/Collapse Standings Toggle (5 default -> up to 50 players) */}
                    {leaderboard.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowExpandedLeaderboard(!showExpandedLeaderboard)}
                        className="w-full mt-2 py-2 px-3 text-xs font-bold text-gray-700 hover:text-black bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {showExpandedLeaderboard ? (
                          <>
                            <span>Show Top 5 Only</span>
                            <ChevronUp size={14} className="text-gray-500" />
                          </>
                        ) : (
                          <>
                            <span>View Full Standings ({Math.min(leaderboard.length, 50)} Players)</span>
                            <ChevronDown size={14} className="text-gray-500" />
                          </>
                        )}
                      </button>
                    )}

                    {/* STICKY ROW FOR CURRENT USER IF RANKED OUTSIDE VISIBLE STANDINGS */}
                    {(() => {
                      const displayLimit = showExpandedLeaderboard ? 50 : 5;
                      const userRank = leaderboard.findIndex(entry => currentUser && (
                        entry.user_id === currentUser.id ||
                        (currentUser.username && entry.display_name === currentUser.username) ||
                        (currentUser.name && entry.display_name === currentUser.name)
                      ));
                      if (userRank < 0 || userRank < displayLimit) return null;
                      const userEntry = leaderboard[userRank];
                      const userDisplay = userEntry.display_name?.startsWith("@") ? userEntry.display_name : `@${userEntry.display_name || "Architect"}`;
                      return (
                        <div className="pt-2 border-t-2 border-dashed border-blue-200 mt-2">
                          <div className="flex items-center justify-between p-2 rounded-xl border bg-blue-50/90 border-blue-400 ring-1 ring-blue-300 shadow-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 bg-blue-600 text-white">
                                {userRank + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-black text-blue-900 truncate flex items-center gap-1">
                                  <span>{userDisplay}</span>
                                  <span className="bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.2 rounded">
                                    YOU
                                  </span>
                                </p>
                                <p className="text-[10px] text-blue-700 uppercase font-mono">
                                  {leaderboardQuizFilter === "all" && userEntry.quizzes_count ? `${userEntry.quizzes_count} Quizzes • ` : ""}
                                  {userEntry.total_questions || 10} Qs • <span className="text-emerald-700 font-bold">{userEntry.acc}% Acc</span>
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-mono font-extrabold text-blue-700 shrink-0">
                              {userEntry.points} PTS
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* 3. RULES & SCORING MECHANICS */}
              <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs text-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-blue-600" /> Rules &amp; Scoring Mechanics
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowRulesModal(true)}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-800 underline underline-offset-2 cursor-pointer"
                  >
                    Full Guide &rarr;
                  </button>
                </div>

                <div className="space-y-2 text-gray-600 leading-normal text-xs">
                  <div className="flex items-start gap-1.5">
                    <span className="font-black text-emerald-800 shrink-0">🟢 Easy:</span>
                    <span>150 Pts &bull; Relaxed 30m Session &bull; 100% Popular Landmarks &bull; -50 pts/clue &bull; No Choice Shuffle</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="font-black text-amber-800 shrink-0">🟡 Medium:</span>
                    <span>300 Pts &bull; Relaxed 30m Session &bull; 50-50 + Balanced Mix &bull; -100 pts/clue &bull; Shuffled Choices</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="font-black text-purple-800 shrink-0">🔴 Hard:</span>
                    <span>450 Pts &bull; Relaxed 30m Session &bull; Master Pool &bull; -150 pts/clue &bull; Sequential Clue Lock 🔒</span>
                  </div>
                  <div className="pt-2 border-t border-gray-100 flex items-start gap-1.5 text-blue-800 font-medium">
                    <span className="font-black">⚡ Modes:</span>
                    <span><strong>Practice:</strong> Untimed learning &bull; <strong>Challenge:</strong> Continuous countdown + Leaderboard.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRulesModal(true)}
                    className="w-full mt-2 py-2 px-3 bg-black hover:bg-gray-800 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition cursor-pointer text-xs"
                  >
                    <BookOpen size={13} className="text-amber-400" />
                    <span>View Complete Tournament Rules &amp; Clues Guide</span>
                  </button>
                </div>
              </div>

            </div>

          </div>
        </div>

        {/* START QUIZ CUSTOMIZATION MODAL (MODES & DIFFICULTY) */}
        {setupModalQuiz && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-hidden">
            <div className="bg-white rounded-3xl border border-gray-200 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
              
              {/* STICKY HEADER WITH ALWAYS-VISIBLE CLOSE BUTTON */}
              <div className="p-4 sm:p-5 border-b border-gray-200 bg-gray-50/90 flex items-center justify-between shrink-0">
                <div className="pr-3 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                      {setupModalQuiz.category || "Quiz Arena"}
                    </span>
                    <span className="text-[11px] font-mono text-gray-500 font-bold">
                      {setupModalQuiz.quiz_questions?.[0]?.count || 65} Questions
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-gray-950 leading-tight truncate">
                    {setupModalQuiz.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSetupModalQuiz(null);
                    setShowGoldModal(false);
                  }}
                  className="w-10 h-10 rounded-full bg-white hover:bg-gray-100 text-gray-500 hover:text-black flex items-center justify-center transition border border-gray-200 shadow-xs cursor-pointer shrink-0"
                  aria-label="Close setup modal"
                >
                  <X size={20} />
                </button>
              </div>

              {/* SCROLLABLE BODY */}
              <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5">
                <div className="mb-1">
                  <p className="text-xs text-gray-500">
                    Customize your game mode, difficulty pace, and question round length.
                  </p>
                </div>

              {/* 1. Game Mode Selection */}
              <div className="mb-5">
                <label className="text-xs font-black uppercase tracking-wider text-gray-700 block mb-2 flex items-center justify-between">
                  <span>1. Game Mode</span>
                  <span className="text-[11px] font-normal text-gray-400 lowercase">select your play style</span>
                </label>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Challenge Mode */}
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode("challenge");
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer relative ${
                      modalMode === "challenge" 
                        ? "bg-amber-500/10 border-amber-500 text-gray-950 ring-2 ring-amber-500/30 shadow-xs" 
                        : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                        <Zap size={11} className="text-amber-600 fill-amber-500" /> Competitive Play
                      </span>
                      {modalMode === "challenge" && (
                        <CheckCircle2 size={16} className="text-amber-600 shrink-0" />
                      )}
                    </div>
                    <h4 className="text-sm font-black text-gray-900 mb-1">
                      Challenge Mode
                    </h4>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      Continuous timer, official leaderboard points, and performance scorecard.
                    </p>
                  </button>

                  {/* Practice Mode (Gold Tier Exclusive) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!isGoldTier) {
                        setShowGoldModal(true);
                      } else {
                        setModalMode("practice");
                      }
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer relative ${
                      modalMode === "practice" 
                        ? "bg-purple-500/10 border-purple-500 text-gray-950 ring-2 ring-purple-500/30 shadow-xs" 
                        : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300 flex items-center gap-1">
                        <Crown size={11} className="text-purple-700 fill-purple-600" /> Gold Tier Benefit
                      </span>
                      {modalMode === "practice" && (
                        <CheckCircle2 size={16} className="text-purple-600 shrink-0" />
                      )}
                    </div>
                    <h4 className="text-sm font-black text-gray-900 mb-1 flex items-center gap-1.5">
                      Practice Mode
                      {!isGoldTier && <Lock size={12} className="text-amber-600" />}
                    </h4>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      Instant answers after each question with relaxed, self-paced exploration.
                    </p>
                  </button>
                </div>
              </div>

              {/* 2. Difficulty Tier Selection */}
              <div className="mb-5">
                <label className="text-xs font-black uppercase tracking-wider text-gray-700 block mb-2 flex items-center justify-between">
                  <span>2. Difficulty Tier</span>
                  <span className="text-[11px] font-normal text-gray-400 lowercase">adjusts points, question mix &amp; pace</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "easy", label: "🟢 Easy", pts: "150 PTS", sub: "100% Popular", time: "30m session", activeClass: "border-emerald-500 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20" },
                    { id: "medium", label: "🟡 Medium", pts: "300 PTS", sub: "50-50 Blend", time: "30m session", activeClass: "border-amber-500 bg-amber-50/70 text-amber-950 ring-2 ring-amber-500/20" },
                    { id: "hard", label: "🔴 Hard", pts: "450 PTS", sub: "Master Pool", time: "30m session", activeClass: "border-purple-600 bg-purple-50/70 text-purple-950 ring-2 ring-purple-500/20" }
                  ].map(d => {
                    const isSelected = modalDifficulty === d.id || (d.id === "easy" && modalDifficulty === "popular") || (d.id === "hard" && modalDifficulty === "master");
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setModalDifficulty(d.id);
                          const totalAvailable = setupModalQuiz?.quiz_questions?.[0]?.count || 60;
                          if (d.id === "easy" && modalCount > 20) setModalCount(10);
                          if (d.id === "medium" && modalCount < 20 && totalAvailable > 35) setModalCount(20);
                          if (modalCount > totalAvailable) setModalCount(totalAvailable);
                        }}
                        className={`p-3 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                          isSelected 
                            ? `${d.activeClass} font-black shadow-xs` 
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60"
                        }`}
                      >
                        <span className="text-xs font-black uppercase tracking-wider mb-0.5">
                          {d.label}
                        </span>
                        <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-md mb-0.5 ${
                          isSelected ? "bg-black/10 text-gray-900" : "bg-gray-100 text-gray-700"
                        }`}>
                          {d.pts}
                        </span>
                        <span className={`text-[10px] font-bold ${isSelected ? "text-gray-900" : "text-gray-500"}`}>
                          {d.sub}
                        </span>
                        <span className="text-[10px] text-gray-400 font-mono mt-0.5">
                          {d.time}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Round Length: Dynamic Time Estimate by Difficulty */}
              <div className="mb-6">
                <label className="text-xs font-black uppercase tracking-wider text-gray-700 block mb-2 flex items-center justify-between">
                  <span>3. Questions Count</span>
                  <span className="text-[11px] font-normal text-gray-400 lowercase">dynamic time for {modalDifficulty}</span>
                </label>
                <div className={`grid gap-2 ${
                  (() => {
                    const totalAvailable = setupModalQuiz?.quiz_questions?.[0]?.count || 60;
                    const isCompactPool = totalAvailable <= 35;
                    const isEasy = modalDifficulty === "easy" || modalDifficulty === "popular";
                    const isMedium = modalDifficulty === "medium";
                    return isEasy ? "grid-cols-2" : (isMedium && !isCompactPool) ? "grid-cols-2" : "grid-cols-3";
                  })()
                }`}>
                  {(() => {
                    const totalAvailable = setupModalQuiz?.quiz_questions?.[0]?.count || 60;
                    const isCompactPool = totalAvailable <= 35;
                    const isEasy = modalDifficulty === "easy" || modalDifficulty === "popular";
                    const isMedium = modalDifficulty === "medium";
                    const countItems = isEasy ? [
                      { count: 10, label: "10 Questions" },
                      { count: Math.min(20, totalAvailable), label: `${Math.min(20, totalAvailable)} Questions` }
                    ] : isMedium ? (
                      isCompactPool ? [
                        { count: 10, label: "10 Questions" },
                        { count: 20, label: "20 Questions" },
                        { count: totalAvailable, label: `All (${totalAvailable} Qs)` }
                      ] : [
                        { count: 20, label: "20 Questions" },
                        { count: 50, label: "50 Questions" }
                      ]
                    ) : (
                      isCompactPool ? [
                        { count: 10, label: "10 Questions" },
                        { count: 20, label: "20 Questions" },
                        { count: totalAvailable, label: `All (${totalAvailable} Qs)` }
                      ] : [
                        { count: 10, label: "10 Questions" },
                        { count: 20, label: "20 Questions" },
                        { count: 50, label: "50 Questions" }
                      ]
                    );

                    return countItems.map(c => {
                      const isSelected = modalCount === c.count;
                      const dynamicTime = getTimeEstimate(c.count, modalDifficulty);
                      return (
                        <button
                          key={c.count}
                          type="button"
                          onClick={() => setModalCount(c.count)}
                          className={`p-3 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                            isSelected 
                              ? "bg-blue-600 text-white border-blue-600 font-black shadow-xs ring-2 ring-blue-500/20" 
                              : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60 font-semibold"
                          }`}
                        >
                          <span className="text-xs block font-black">{c.label}</span>
                          <span className={`text-[11px] font-mono mt-0.5 ${isSelected ? "text-blue-100 font-bold" : "text-gray-500"}`}>
                            ⏱ {dynamicTime}
                          </span>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* View Rules Link */}
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setShowRulesModal(true)}
                  className="text-xs font-bold text-amber-900 hover:text-amber-950 underline underline-offset-2 flex items-center justify-center gap-1 mx-auto cursor-pointer"
                >
                  <BookOpen size={13} /> Read How to Play &amp; Scoring Rules
                </button>
              </div>

            </div>

            {/* STICKY FOOTER ACTION BAR */}
            <div className="p-4 sm:p-5 border-t border-gray-200 bg-gray-50 flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSetupModalQuiz(null);
                  setShowGoldModal(false);
                }}
                className="px-4 py-3 bg-white hover:bg-gray-100 text-gray-700 rounded-xl text-xs font-bold border border-gray-300 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser && typeof window !== "undefined" && sessionStorage.getItem("ti2a_guest_gate_dismissed") !== "true" && localStorage.getItem("ti2a_user_registered") !== "true") {
                    const plays = Math.max(
                      parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10),
                      unclaimedScoresCount
                    );
                    if (plays >= 2) {
                      setSetupModalQuiz(null);
                      setShowGuestGateModal(true);
                      return;
                    }
                  }
                  setSetupModalQuiz(null);
                  setShowGoldModal(false);
                  window.location.href = `/quizzes/${setupModalQuiz.slug}?mode=${modalMode}&difficulty=${modalDifficulty}&count=${modalCount}&autostart=1`;
                }}
                className="flex-1 py-3 bg-black hover:bg-gray-800 text-white rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition cursor-pointer"
              >
                <span>Launch Quiz ({modalCount} Qs &bull; {getTimeEstimate(modalCount, modalDifficulty)})</span>
                <ArrowRight size={16} />
              </button>
            </div>

            </div>
          </div>
        )}

        {/* SEPARATE DEDICATED POPUP MODAL FOR GOLD TIER BENEFIT */}
        {showGoldModal && (
          <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-white rounded-3xl border border-gray-200 max-w-sm sm:max-w-md w-full p-6 sm:p-7 shadow-2xl relative text-center">
              
              {/* Close Button 'X' */}
              <button
                type="button"
                onClick={() => setShowGoldModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-gray-100 transition cursor-pointer"
                aria-label="Close"
              >
                <X size={20} />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-white flex items-center justify-center mx-auto mb-3.5 shadow-md ring-4 ring-amber-100">
                <Crown size={24} className="fill-white" />
              </div>

              <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1 rounded-full inline-block mb-2">
                👑 Gold Tier Exclusive
              </span>

              <h3 className="text-lg sm:text-xl font-black text-gray-950 mb-2 leading-snug">
                Practice Mode Available Only for GOLD Tier Members
              </h3>

              <p className="text-xs text-gray-600 leading-relaxed mb-6 px-1">
                Practice Mode provides <strong>instant answer reveals</strong> after each question with relaxed, self-paced architectural exploration. Register or complete your profile to <strong>Gold Tier (55%+ completion)</strong> to unlock this feature!
              </p>

              <div className="space-y-3">
                <Link
                  href="/profile"
                  onClick={() => setShowGoldModal(false)}
                  className="w-full py-3.5 bg-black hover:bg-gray-800 text-white rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition cursor-pointer"
                >
                  <span>Register / Login to Unlock</span>
                  <ArrowRight size={16} />
                </Link>

                <div>
                  <Link
                    href="/badges-and-perks"
                    onClick={() => setShowGoldModal(false)}
                    className="text-xs font-bold text-amber-900 hover:text-amber-950 underline underline-offset-2 transition"
                  >
                    Learn About GOLD Perks &rarr;
                  </Link>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* HOW TO PLAY & OFFICIAL SCORING RULES POPUP MODAL */}
        <QuizRulesModal 
          isOpen={showRulesModal} 
          onClose={() => setShowRulesModal(false)} 
        />

        {/* 2-GAME GUEST LIMIT REGISTRATION GATE MODAL */}
        <GuestGateModal
          isOpen={showGuestGateModal}
          onClose={() => setShowGuestGateModal(false)}
          savedScoresCount={unclaimedScoresCount}
          quizSlug={pendingScore?.slug || null}
          quizTitle={pendingScore?.quizTitle || null}
        />

      </div>

      <Footer />
    </>
  );
}
