"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { trackEvent } from "@/utils/analytics";
import {
  generateTrackingToken,
  sendQuizAnalytics,
  startQuizRegContext,
  trackQuizRegStep,
} from "@/utils/quizAnalytics";
import { 
  Trophy, Play, Clock, HelpCircle, ArrowRight, ArrowLeft, 
  CheckCircle2, XCircle, Share2, MessageCircle, Copy, 
  RotateCcw, Sparkles, Award, ShieldAlert, Flame, Zap,
  ChevronRight, Building2, Briefcase, BookOpen, GraduationCap,
  Download, Eye, SkipForward, Check, Lock, ChevronDown, ChevronUp, SlidersHorizontal, Crown, X, ZoomIn, Globe, Flag, Calendar
} from "lucide-react";
import {
  DAILY_QUIZ_GUEST_KEY,
  DAILY_QUIZ_QUESTION_COUNT,
  DAILY_QUIZ_SLUG,
  DAILY_QUIZ_TIMER_SECONDS,
  buildDailyQuizQuestions,
  getTodayIstDateStr,
  getCurrentWeekStartIstStr,
  getDailySeededLeaderboardEntries,
  getIstDayRangeUtcIso,
  getIstPeriodStartIso,
  getIstWeekLabel,
  getIstWeekRangeUtcIso,
  getPeriodSeededLeaderboardEntries,
  getPreviousWeekStartIstStr,
  mergeRealWithSeededEntries,
} from "@/lib/dailyQuiz";
import {
  DEFAULT_QUIZ_ARENA_CONFIG,
  QuizArenaConfig,
  formatTimerLabel,
} from "@/lib/quizConfig";
import { 
  getQuestionsForGameDifficulty, 
  getQuestionDifficulty,
  getGameDifficultyPoints,
  getGameDifficultyClueDeduction
} from "@/lib/quizDifficulty";
import QuizRulesModal from "@/components/QuizRulesModal";
import GuestGateModal from "@/components/quizzes/GuestGateModal";
import {
  buildScorecardCaption,
  generateScorecardPng,
  getWhatsAppShareUrlFromCaption,
  shareScorecardViaWebOrWhatsApp,
} from "@/lib/quizScorecard";
import { slugifyLandmark } from "@/lib/landmarks";
import {
  PlayedQuizMeta,
  getLocalPlayedQuizHistory,
  getOrCreateQuizRecSeed,
  getQuizRecommendationScore,
  isQuizPlayedByUser,
  recordPlayedQuiz,
} from "@/lib/quizRecommendation";

interface Question {
  id: string;
  order_index: number;
  question_type: "choose" | "fill_up" | "missing_letters";
  question_text: string;
  media_type: "none" | "image";
  media_url: string;
  options: string[];
  correct_answer: string;
  accepted_aliases: string[];
  explanation_clue: string;
  source_quiz_slug?: string;
}

type GameMode = "challenge" | "practice";
type Difficulty = "popular" | "master" | "easy" | "medium" | "hard";

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const getFeaturedQuizImage = (quizSlug: string, fallbackCover?: string) => {
  switch (quizSlug) {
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

export default function QuizPlayPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const isDailyQuiz = slug === DAILY_QUIZ_SLUG;
  const [quizConfig, setQuizConfig] = useState<QuizArenaConfig>({ ...DEFAULT_QUIZ_ARENA_CONFIG });
  const dailyDateParam = searchParams.get("date");
  const todayIstDate = useMemo(
    () => (quizConfig.challengeCadence === "daily" ? getTodayIstDateStr() : getCurrentWeekStartIstStr()),
    [quizConfig.challengeCadence]
  );
  const yesterdayIstDate = useMemo(() => getPreviousWeekStartIstStr(), []);
  const activeDailyDate = useMemo(
    () => (dailyDateParam && /^\d{4}-\d{2}-\d{2}$/.test(dailyDateParam) ? dailyDateParam : todayIstDate),
    [dailyDateParam, todayIstDate]
  );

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

  // Challenge URL parameters
  const challengerName = searchParams.get("challenger");
  const challengerScore = searchParams.get("score");
  const challengerDiff = searchParams.get("difficulty");
  const challengerAccuracy = searchParams.get("accuracy");

  // Quiz play continuous session duration rounded to nearer 30 minutes
  const getQuizPlaySessionMinutes = (count: number) => {
    return Math.max(30, Math.round(count / 30) * 30);
  };

  const getTimeEstimate = (count: number, _diff?: string) => {
    const mins = getQuizPlaySessionMinutes(count);
    return `${mins} mins`;
  };

  const [quiz, setQuiz] = useState<any>(null);
  const [allQuestionsPool, setAllQuestionsPool] = useState<Question[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionCountChoice, setQuestionCountChoice] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const c = parseInt(p.get("count") || "", 10);
      if (c > 0) return c;
    }
    return 20;
  });
  const [loading, setLoading] = useState(true);

  // Pre-game config states
  const [gameMode, setGameMode] = useState<GameMode>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const m = p.get("mode") as GameMode;
      if (m) return m;
    }
    return "challenge";
  });
  const [difficulty, setDifficulty] = useState<Difficulty>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const d = p.get("difficulty") as Difficulty;
      if (d) return d;
    }
    return "medium";
  });
  const [gameStarted, setGameStarted] = useState(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      const cached = localStorage.getItem(`ti2a_last_result_${slug}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.summary && Date.now() - (parsed.timestamp || 0) < 24 * 3600 * 1000) {
          return true;
        }
      }
    } catch (e) {}
    return false;
  });
  const [showCustomOptions, setShowCustomOptions] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);

  // Play Again Modal State
  const [showPlayAgainModal, setShowPlayAgainModal] = useState<boolean>(false);
  const [playAgainMode, setPlayAgainMode] = useState<GameMode>("challenge");
  const [playAgainDiff, setPlayAgainDiff] = useState<Difficulty>("medium");
  const [playAgainCount, setPlayAgainCount] = useState<number>(20);

  // Sidebar: Leaderboard & other quizzes
  const [leaderboardScope, setLeaderboardScope] = useState<"quiz" | "overall">("quiz");
  const [overallPeriod, setOverallPeriod] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [leaderboardDifficulty, setLeaderboardDifficulty] = useState<Difficulty>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const d = p.get("difficulty") as Difficulty;
      if (d) return d;
    }
    return "medium";
  });
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);
  const [showExpandedLeaderboard, setShowExpandedLeaderboard] = useState<boolean>(false);

  // Global Question Report Modal State
  const [reportTargetQ, setReportTargetQ] = useState<Question | null>(null);
  const [reportReason, setReportReason] = useState<string>("Wrong or unclear image");
  const [reportMessage, setReportMessage] = useState<string>("");
  const [submittingReport, setSubmittingReport] = useState<boolean>(false);
  const [reportFeedbackMsg, setReportFeedbackMsg] = useState<string | null>(null);
  const [otherQuizzes, setOtherQuizzes] = useState<any[]>([]);
  const [playedQuizMap, setPlayedQuizMap] = useState<Record<string, PlayedQuizMeta>>({});

  // Active Game State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [skippedQuestions, setSkippedQuestions] = useState<Record<number, boolean>>({});
  const [visitedQuestions, setVisitedQuestions] = useState<Record<number, boolean>>({ 0: true });
  const [fillInput, setFillInput] = useState("");
  const [practiceFeedback, setPracticeFeedback] = useState<Record<number, { isSubmitted: boolean; isCorrect: boolean }>>({});
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [isQuestionReady, setIsQuestionReady] = useState(false);
  const [preparingQuiz, setPreparingQuiz] = useState(false);
  const isQuestionReadyRef = useRef(false);
  const fallbackWatchdogRef = useRef<NodeJS.Timeout | null>(null);
  const loadedImagesRef = useRef<Set<string>>(new Set());
  const questionImgRef = useRef<HTMLImageElement | null>(null);
  const [isGoldTier, setIsGoldTier] = useState<boolean>(false);
  const [showGoldModal, setShowGoldModal] = useState<boolean>(false);
  const [isTimerDisabled, setIsTimerDisabled] = useState<boolean>(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<{ url: string; title: string } | null>(null);
  const [pressedZoomImage, setPressedZoomImage] = useState<string | null>(null);
  const [showMobilePalette, setShowMobilePalette] = useState(false);

  // Notify floating widgets when quiz is active to avoid obstructing gameplay
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (gameStarted && !isGameOver) {
        window.dispatchEvent(new CustomEvent("ti2a-quiz-started"));
      } else {
        window.dispatchEvent(new CustomEvent("ti2a-quiz-ended"));
      }
    }
  }, [gameStarted, isGameOver]);

  // Continuous Total Timer & Duration State (Rounded to nearer 30-min session: 1800s)
  const [totalAllottedTime, setTotalAllottedTime] = useState<number>(1800);
  const [timerSeconds, setTimerSeconds] = useState<number>(1800);
  const [totalTimeElapsed, setTotalTimeElapsed] = useState<number>(0);

  // Clues & Catalog Metadata for progressive hints
  const [unlockedClues, setUnlockedClues] = useState<Record<number, { location?: boolean; architect?: boolean }>>({});
  const [catalogMap, setCatalogMap] = useState<Record<string, { building_name?: string; base_building_name?: string; display_name?: string; city?: string; country?: string; architect?: string; opened_year?: any; architectural_style?: string; puzzle_clues?: string; building_photo?: string }>>({});

  // Results State
  const [resultsSummary, setResultsSummary] = useState<{
    attemptId: string | null;
    baseScore: number;
    timeBonus: number;
    totalPoints: number;
    accuracyPercentage: number;
    correctCount: number;
    incorrectCount: number;
    skippedCount: number;
    unansweredCount: number;
    totalQuestions: number;
    totalTimeElapsed: number;
    totalAllottedTime: number;
    timedOut: boolean;
    cluesUsed?: number;
  } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const cached = localStorage.getItem(`ti2a_last_result_${slug}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.summary && Date.now() - (parsed.timestamp || 0) < 24 * 3600 * 1000) {
          return parsed.summary;
        }
      }
    } catch (e) {}
    return null;
  });

  const [showQuestionReview, setShowQuestionReview] = useState(false);
  const [generatingScorecard, setGeneratingScorecard] = useState(false);
  const [scorecardPreviewUrl, setScorecardPreviewUrl] = useState<string | null>(null);
  const [showScorecardModal, setShowScorecardModal] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [pendingClaimNotice, setPendingClaimNotice] = useState<string | null>(null);

  // User state
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [guestId, setGuestId] = useState("");
  const [showGuestGateModal, setShowGuestGateModal] = useState(false);
  const [unclaimedScoresCount, setUnclaimedScoresCount] = useState(0);

  // Refs for timers & analytics tracking
  const totalTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionStopwatchRef = useRef<NodeJS.Timeout | null>(null);
  const scorecardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const attemptTokenRef = useRef<string | null>(null);
  const attemptProgressRef = useRef<{
    answered: number;
    lastQ: number;
    elapsed: number;
    started: boolean;
    over: boolean;
  }>({ answered: 0, lastQ: 1, elapsed: 0, started: false, over: false });

  // Sync progress ref & send abandon beacon if player leaves mid-quiz
  useEffect(() => {
    const answeredCount = Object.values(userAnswers).filter((v) => v && v !== "__SKIPPED__" && v !== "__TIMEOUT__").length;
    const visitedNums = Object.keys(visitedQuestions).map((k) => Number(k) + 1);
    const maxQ = Math.max(1, currentIndex + 1, ...(visitedNums.length ? visitedNums : [1]));
    attemptProgressRef.current = {
      answered: answeredCount,
      lastQ: maxQ,
      elapsed: totalTimeElapsed,
      started: gameStarted,
      over: isGameOver,
    };

    if (gameStarted && !isGameOver && attemptTokenRef.current && (answeredCount > 0 || maxQ > 1)) {
      sendQuizAnalytics({
        kind: "attempt_progress",
        attemptToken: attemptTokenRef.current,
        questionsAnswered: answeredCount,
        lastQuestionIndex: maxQ,
        timeTakenSeconds: totalTimeElapsed,
      });
    }
  }, [userAnswers, currentIndex, visitedQuestions, gameStarted, isGameOver]);

  useEffect(() => {
    attemptProgressRef.current.elapsed = totalTimeElapsed;
  }, [totalTimeElapsed]);

  useEffect(() => {
    const handleLeave = () => {
      const p = attemptProgressRef.current;
      if (attemptTokenRef.current && p.started && !p.over) {
        sendQuizAnalytics(
          {
            kind: "attempt_abandon",
            attemptToken: attemptTokenRef.current,
            questionsAnswered: p.answered,
            lastQuestionIndex: p.lastQ,
            timeTakenSeconds: p.elapsed,
          },
          true
        );
        trackEvent("quiz_abandon", {
          quiz_slug: slug,
          questions_answered: p.answered,
          last_question: p.lastQ,
          time_elapsed: p.elapsed,
        });
      }
    };

    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("beforeunload", handleLeave);
    return () => {
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("beforeunload", handleLeave);
      handleLeave();
    };
  }, [slug]);

  // Initialize user & guest session
  useEffect(() => {
    let gid = localStorage.getItem("quiz_guest_id");
    if (!gid) {
      gid = "anon_" + Math.random().toString(36).substring(2, 9);
      localStorage.setItem("quiz_guest_id", gid);
    }
    setGuestId(gid);

    const stored = localStorage.getItem("currentUser");
    let parsedUser: any = null;
    if (stored) {
      try { 
        parsedUser = JSON.parse(stored);
        setCurrentUser(parsedUser);
        const tier = (parsedUser.tier || parsedUser.user_metadata?.tier || "").toLowerCase();
        const completion = typeof parsedUser.completion === "number" ? parsedUser.completion : 0;
        const isGold = ["gold", "platinum", "diamond"].includes(tier) || completion >= 66 || parsedUser.role === "admin" || parsedUser.is_gold === true;
        setIsGoldTier(isGold);
      } catch (e) {}
    }

    // Load user's played quiz history (localStorage + Supabase quiz_scores) for "Try Next" ordering
    (async () => {
      const merged: Record<string, PlayedQuizMeta> = { ...getLocalPlayedQuizHistory() };
      try {
        let sq = supabase.from("quiz_scores").select("quiz_id, score, total_questions, points");
        if (parsedUser?.id) {
          sq = sq.eq("user_id", parsedUser.id);
        } else if (gid) {
          sq = sq.is("user_id", null).eq("guest_session_id", gid);
        }
        if (parsedUser?.id || gid) {
          const { data: rows } = await sq.limit(150);
          if (rows) {
            for (const r of rows) {
              if (!r.quiz_id) continue;
              const acc = (r.total_questions || 10) > 0 ? Math.round(((r.score || 0) / (r.total_questions || 10)) * 100) : 0;
              const prev = merged[r.quiz_id] || {};
              merged[r.quiz_id] = {
                quizId: r.quiz_id,
                bestAccuracy: Math.max(prev.bestAccuracy || 0, acc),
                bestPoints: Math.max(prev.bestPoints || 0, r.points || 0),
              };
            }
          }
        }
      } catch (e) {}
      setPlayedQuizMap(merged);
    })();

    // Check if there is a pending guest attempt to claim on login
    checkAndClaimPendingAttempt(parsedUser);

    if (!parsedUser && gid) {
      // Query unclaimed guest scores for this browser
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

    // If the user recently completed this quiz, restore scorecard state so reload never wipes it
    try {
      const lastResultStr = localStorage.getItem(`ti2a_last_result_${slug}`);
      if (lastResultStr) {
        const lastResult = JSON.parse(lastResultStr);
        if (lastResult?.summary && Date.now() - (lastResult.timestamp || 0) < 24 * 3600 * 1000) {
          setResultsSummary(lastResult.summary);
          setIsGameOver(true);
          if (Array.isArray(lastResult.questions) && lastResult.questions.length > 0) {
            setQuestions(lastResult.questions);
          }
          if (lastResult.userAnswers) {
            setUserAnswers(lastResult.userAnswers);
          }
          if (lastResult.skippedQuestions) {
            setSkippedQuestions(lastResult.skippedQuestions);
          }
          if (lastResult.unlockedClues) {
            setUnlockedClues(lastResult.unlockedClues);
          }
          if (lastResult.difficulty) {
            setDifficulty(lastResult.difficulty);
            setLeaderboardDifficulty(lastResult.difficulty);
          }
          if (lastResult.gameMode) {
            setGameMode(lastResult.gameMode);
          }
        }
      }
    } catch (e) {}

    fetchQuizData();
  }, [slug]);

  // Listen for login/registration event from Navbar to link scores seamlessly without page reload
  useEffect(() => {
    const handleAuthLogin = (e: any) => {
      setShowGuestGateModal(false);
      const stored = localStorage.getItem("currentUser");
      if (stored) {
        try {
          const user = JSON.parse(stored);
          setCurrentUser(user);
          checkAndClaimPendingAttempt(user);
        } catch (err) {}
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
  }, [slug, guestId]);

  // Sync leaderboard when scope, difficulty tab, overall period, or quiz changes
  useEffect(() => {
    fetchLeaderboard();
  }, [leaderboardScope, leaderboardDifficulty, overallPeriod, activeDailyDate, quiz?.id]);

  // Claim pending attempt if user just logged in
  const checkAndClaimPendingAttempt = async (user: any) => {
    if (!user || !user.id) return;
    try {
      const pendingStr = localStorage.getItem("pending_quiz_attempt");
      let pending: any = null;
      if (pendingStr) {
        try { pending = JSON.parse(pendingStr); } catch (e) {}
      }

      const activeGuestId = pending?.guestSessionId || guestId || localStorage.getItem("quiz_guest_id");
      if (!activeGuestId) return;

      const displayName = user.displayName || user.fullName || user.username || "Architect";

      // 1. Claim ALL unlinked attempts from this device/browser session
      const { data: claimedRows, error: claimErr } = await supabase
        .from("quiz_scores")
        .update({
          user_id: user.id,
          display_name: displayName,
        })
        .is("user_id", null)
        .eq("guest_session_id", activeGuestId)
        .select("id");

      // 2. Also claim pending attemptId if specified separately
      if (pending?.attemptId) {
        await supabase
          .from("quiz_scores")
          .update({
            user_id: user.id,
            display_name: displayName,
          })
          .is("user_id", null)
          .eq("id", pending.attemptId);
      }

      if (!claimErr && (claimedRows && claimedRows.length > 0 || pending?.attemptId)) {
        localStorage.removeItem("pending_quiz_attempt");
        setPendingClaimNotice(
          `🎉 Welcome ${displayName}! Your previous quiz scores from this browser have been successfully linked to your verified account!`
        );
        fetchLeaderboard();
      } else if (!claimErr) {
        fetchLeaderboard();
      }
    } catch (e) {
      console.warn("Failed claiming pending quiz attempt:", e);
    }
  };

  const isImageUrlLike = (val?: string) =>
    Boolean(
      val &&
        (val.startsWith("/") ||
          val.startsWith("http") ||
          val.endsWith(".jpg") ||
          val.endsWith(".jpeg") ||
          val.endsWith(".png") ||
          val.endsWith(".webp"))
    );

  const getEffectiveQuizSlug = (q?: Question | null): string => q?.source_quiz_slug || slug;

  const getQuestionRequiredImages = (q?: Question | null): string[] => {
    if (!q) return [];
    const urls: string[] = [];
    const qSlug = getEffectiveQuizSlug(q);
    const isPortfolio = qSlug === "architects-portfolio-match-celebrated-project-name";
    const isVisualRec =
      qSlug === "visual-recognition-match-architect-building-photo" ||
      qSlug === "architects-oeuvre-pair-the-masterpieces";
    if (!isPortfolio && !isVisualRec && q.media_url) {
      urls.push(q.media_url);
    }
    if (isVisualRec && Array.isArray(q.options)) {
      q.options.forEach(opt => {
        if (isImageUrlLike(opt)) urls.push(opt);
      });
    }
    return urls;
  };

  const preloadSingleImage = (url: string): Promise<boolean> => {
    if (!url || typeof window === "undefined") return Promise.resolve(true);
    if (loadedImagesRef.current.has(url)) return Promise.resolve(true);

    return new Promise((resolve) => {
      const img = new window.Image();
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (ok) loadedImagesRef.current.add(url);
        resolve(ok);
      };
      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().catch(() => {}).finally(() => done(true));
        } else {
          done(true);
        }
      };
      img.onerror = () => done(false);
      img.src = url;
      if (img.complete && img.naturalWidth > 0) {
        done(true);
      }
      setTimeout(() => done(false), 3500);
    });
  };

  const fetchQuizData = async () => {
    try {
      const [
        { data: qData, error: qErr },
        { data: oqData },
        { data: catData }
      ] = await Promise.all([
        supabase
          .from("quizzes")
          .select("*")
          .eq("slug", slug)
          .single(),
        supabase
          .from("quizzes")
          .select("id, title, slug, category, cover_image, quiz_questions(count), quiz_scores(count)")
          .eq("is_published", true)
          .neq("slug", slug)
          .limit(10),
        supabase
          .from("architecture_catalog")
          .select("data")
      ]);

      if (qErr || !qData) throw new Error("Quiz not found");
      setQuiz(qData);
      if (oqData) setOtherQuizzes(oqData);

      if (catData) {
        const cmap: Record<string, any> = {};
        catData.forEach((row: any) => {
          const d = row.data || {};
          const name = (d.building_name || d.display_name || d.base_building_name || "").toLowerCase().trim();
          const baseName = (d.base_building_name || (d.building_name ? d.building_name.split(',')[0].trim() : '')).toLowerCase().trim();
          const photo = (d.building_photo || "").toLowerCase().trim();
          const cleanBase = d.base_building_name || (d.building_name ? d.building_name.split(',')[0].trim() : (d.display_name ? d.display_name.split(',')[0].trim() : ''));
          const entry = {
            building_name: d.building_name || d.display_name || d.base_building_name,
            base_building_name: cleanBase,
            city: d.city,
            country: d.country,
            architect: d.architect,
            opened_year: d.opened_year,
            architectural_style: d.architectural_style,
            puzzle_clues: d.puzzle_clues,
            building_photo: d.building_photo
          };
          if (name) {
            cmap[name] = entry;
          }
          if (baseName) {
            cmap[baseName] = entry;
          }
          if (photo) {
            cmap[photo] = entry;
          }
        });
        setCatalogMap(cmap);
      }

      let quesData: any[] | null = null;
      if (isDailyQuiz) {
        const [{ data: allPubQuizzes }, { data: allQs }] = await Promise.all([
          supabase.from("quizzes").select("id, slug, title, is_published").eq("is_published", true),
          supabase.from("quiz_questions").select("*").order("order_index", { ascending: true })
        ]);
        if (allPubQuizzes && allQs) {
          const quizSlugMap = new Map<string, string>();
          for (const pq of allPubQuizzes) {
            if (pq?.id && pq?.slug) quizSlugMap.set(pq.id, pq.slug);
          }
          const activeAll = allQs.filter((q: any) => {
            const aliases = Array.isArray(q.accepted_aliases) ? q.accepted_aliases : [];
            const isRemoved = q.is_removed === true || aliases.some((a: string) => typeof a === "string" && (a === "status:removed" || a === "archived:true"));
            return !isRemoved;
          });
          quesData = buildDailyQuizQuestions(
            allPubQuizzes,
            activeAll,
            activeDailyDate,
            quizConfig.challengeQuestionCount || DAILY_QUIZ_QUESTION_COUNT
          ).map(
            (q: any) => ({
              ...q,
              source_quiz_slug: quizSlugMap.get(q.quiz_id) || slug,
            })
          );
        }
      } else {
        const { data: singleQuesData } = await supabase
          .from("quiz_questions")
          .select("*")
          .eq("quiz_id", qData.id)
          .order("order_index", { ascending: true });
        quesData = singleQuesData;
      }

      if (quesData) {
        // Exclude removed/archived questions from active gameplay
        const activeOnly = quesData.filter(q => {
          const aliases = Array.isArray(q.accepted_aliases) ? q.accepted_aliases : [];
          const isRemoved = (q as any).is_removed === true || aliases.some((a: string) => typeof a === "string" && (a === "status:removed" || a === "archived:true"));
          return !isRemoved;
        });

        const formatted = activeOnly.map(q => ({
          ...q,
          question_type: (q.question_type as any) || "choose",
          options: Array.isArray(q.options) ? q.options : [],
          accepted_aliases: Array.isArray(q.accepted_aliases) ? q.accepted_aliases : []
        }));
        setAllQuestionsPool(formatted);
        setQuestions(formatted);
        if (isDailyQuiz) {
          setDifficulty(quizConfig.challengeDifficulty || "medium");
          setQuestionCountChoice(formatted.length || quizConfig.challengeQuestionCount || DAILY_QUIZ_QUESTION_COUNT);
        }

        // Sequential background preloading of initial questions so browser cache is warm before launch
        if (typeof window !== "undefined") {
          (async () => {
            for (const q of formatted.slice(0, 6)) {
              for (const url of getQuestionRequiredImages(q)) {
                await preloadSingleImage(url);
              }
            }
          })();
        }
      }
    } catch (err) {
      console.warn("Error fetching quiz:", err);
    } finally {
      setLoading(false);
    }
  };

  // Leaderboard fetch: 3 tiers (Easy, Medium, Hard) with 1 Personal Best per user and Overall points aggregation
  const fetchLeaderboard = async () => {
    setLoadingLeaderboard(true);
    try {
      let query = supabase
        .from("quiz_scores")
        .select("id, display_name, points, score, total_questions, difficulty, time_taken_seconds, created_at, user_id, guest_session_id, quiz_id");

      if (leaderboardScope === "overall") {
        // Overall Standings: sum regular quizzes & difficulties within IST Weekly / Monthly / Yearly period
        const periodStartIso = getIstPeriodStartIso(overallPeriod);
        query = query.gte("created_at", periodStartIso);
        const { data: wcQuiz } = await supabase.from("quizzes").select("id").eq("slug", DAILY_QUIZ_SLUG).maybeSingle();
        if (wcQuiz?.id && !quizConfig.includeChallengeInOverall) {
          query = query.neq("quiz_id", wcQuiz.id);
        }
      } else {
        let diffValues = ["medium"];
        if (isDailyQuiz) {
          diffValues = [quizConfig.challengeDifficulty || "medium"];
          const { startIso, endIso } =
            quizConfig.challengeCadence === "daily"
              ? getIstDayRangeUtcIso(activeDailyDate)
              : getIstWeekRangeUtcIso(activeDailyDate);
          query = query.gte("created_at", startIso).lte("created_at", endIso);
        } else if (leaderboardDifficulty === "easy" || leaderboardDifficulty === "popular") {
          diffValues = ["easy", "popular"];
        } else if (leaderboardDifficulty === "hard" || leaderboardDifficulty === "master") {
          diffValues = ["hard", "master"];
        }
        query = query.in("difficulty", diffValues);
        if (quiz?.id) {
          query = query.eq("quiz_id", quiz.id);
        }
      }

      const { data, error } = await query.limit(500);
      if (error) throw error;

      if (data) {
        let playerEntries: any[] = [];

        if (leaderboardScope === "quiz") {
          // "THIS QUIZ": Deduplicate by player so each user has strictly ONE entry (their Personal Best)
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

          // Daily Quiz Leaderboard: ensure at least 5 usernames appear even before 5 real players finish today
          if (isDailyQuiz && quizConfig.seededFallbackEnabled) {
            playerEntries = mergeRealWithSeededEntries(
              playerEntries,
              getDailySeededLeaderboardEntries(activeDailyDate),
              5
            );
          }
        } else {
          // "OVERALL QUIZZES": Aggregate cumulative points, total questions, and quizzes played across all categories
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
            return (b.points || 0) - (a.points || 0); // Higher points first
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

  // Continuous Total Countdown Timer (Challenge Mode) & Elapsed Stopwatch
  useEffect(() => {
    if (!gameStarted || isGameOver) {
      if (totalTimerRef.current) clearInterval(totalTimerRef.current);
      if (sessionStopwatchRef.current) clearInterval(sessionStopwatchRef.current);
      return;
    }

    // Session stopwatch (runs across both Practice and Challenge modes)
    // ONLY increments when question is ready (photo loaded) and timer is not disabled
    sessionStopwatchRef.current = setInterval(() => {
      if (!isQuestionReadyRef.current || isTimerDisabled) return;
      setTotalTimeElapsed(prev => prev + 1);
    }, 1000);

    // Continuous Countdown Timer (Challenge Mode Only)
    // ONLY decrements when question is ready (photo loaded)
    if (gameMode === "challenge") {
      totalTimerRef.current = setInterval(() => {
        if (!isQuestionReadyRef.current) return;
        setTimerSeconds(prev => (prev <= 1 ? 0 : prev - 1));
      }, 1000);
    }

    return () => {
      if (totalTimerRef.current) clearInterval(totalTimerRef.current);
      if (sessionStopwatchRef.current) clearInterval(sessionStopwatchRef.current);
    };
  }, [gameStarted, isGameOver, gameMode, isTimerDisabled]);

  // Trigger expiration outside the setState updater to avoid React StrictMode double-invocations
  useEffect(() => {
    if (gameStarted && !isGameOver && gameMode === "challenge" && timerSeconds === 0) {
      handleTimeExpired();
    }
  }, [timerSeconds, gameStarted, isGameOver, gameMode]);

  // Start game handler: prepares question pool, preloads Q1 before revealing quiz, and computes allotted time
  const handleStartGame = async (overrideDiff?: Difficulty, overrideCount?: number, overrideMode?: GameMode) => {
    if (preparingQuiz) return;

    // Daily Quiz Guest Limit: configurable free Challenge plays for unregistered users
    if (isDailyQuiz && !currentUser && quizConfig.guestChallengeLimit > 0 && typeof window !== "undefined") {
      try {
        const playedDates: string[] = JSON.parse(localStorage.getItem(DAILY_QUIZ_GUEST_KEY) || "[]");
        if (playedDates.length >= quizConfig.guestChallengeLimit) {
          setShowGuestGateModal(true);
          return;
        }
      } catch {
        // Ignore JSON parse error
      }
    }

    // 2-Game Free Guest Limit Enforcement: Unregistered players get exactly 2 free games
    if (
      !isDailyQuiz &&
      !currentUser &&
      typeof window !== "undefined" &&
      sessionStorage.getItem("ti2a_guest_gate_dismissed") !== "true" &&
      localStorage.getItem("ti2a_user_registered") !== "true"
    ) {
      const plays = Math.max(
        parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10),
        unclaimedScoresCount
      );
      if (plays >= 2) {
        setShowGuestGateModal(true);
        return;
      }
    }

    const activeDiff = isDailyQuiz ? "medium" : (overrideDiff || difficulty);
    const activeCount = isDailyQuiz ? DAILY_QUIZ_QUESTION_COUNT : (overrideCount || questionCountChoice);
    const activeMode = overrideMode || gameMode;

    const pool = allQuestionsPool.length > 0 ? allQuestionsPool : questions;
    const targeted = isDailyQuiz
      ? pool.slice(0, DAILY_QUIZ_QUESTION_COUNT)
      : getQuestionsForGameDifficulty(pool, activeDiff, activeCount);
    const shouldShuffleChoices = (activeDiff || "").toLowerCase() !== "easy" && (activeDiff || "").toLowerCase() !== "popular";
    const sampled = targeted.map(q => ({
      ...q,
      options: shouldShuffleChoices ? shuffleArray(q.options || []) : (q.options || [])
    }));

    // Preload Q1 (and its option images if visual quiz) BEFORE opening the quiz & starting the timer
    const firstQImages = getQuestionRequiredImages(sampled[0]);
    if (firstQImages.length > 0 && !firstQImages.every(u => loadedImagesRef.current.has(u))) {
      setPreparingQuiz(true);
      try {
        await Promise.race([
          Promise.all(firstQImages.map(preloadSingleImage)),
          new Promise(resolve => setTimeout(resolve, 2500))
        ]);
      } finally {
        setPreparingQuiz(false);
      }
    }

    const firstReady = firstQImages.length === 0 || firstQImages.every(u => loadedImagesRef.current.has(u));

    setQuestions(sampled);
    setImageLoadError(false);
    setImageLoaded(firstReady);
    setIsQuestionReady(firstReady);
    isQuestionReadyRef.current = firstReady;
    setGameMode(activeMode);
    setDifficulty(activeDiff);
    setQuestionCountChoice(activeCount);
    setIsGameOver(false);
    setCurrentIndex(0);
    setUserAnswers({});
    setSkippedQuestions({});
    setVisitedQuestions({ 0: true });
    setPracticeFeedback({});
    setFillInput("");
    setResultsSummary(null);
    setShowQuestionReview(false);
    setGameStarted(true);

    const activeAttemptToken = generateTrackingToken("qa");
    attemptTokenRef.current = activeAttemptToken;
    attemptProgressRef.current = {
      answered: 0,
      lastQ: 1,
      elapsed: 0,
      started: true,
      over: false,
    };

    sendQuizAnalytics({
      kind: "attempt_start",
      attemptToken: activeAttemptToken,
      quizId: quiz?.id || null,
      quizSlug: slug,
      quizTitle: quiz?.title || slug,
      userId: currentUser?.id || null,
      guestSessionId: guestId || localStorage.getItem("quiz_guest_id") || null,
      playerType: currentUser?.id ? "registered" : "guest",
      displayName: currentUser?.displayName || currentUser?.name || currentUser?.username || null,
      userRole: currentUser?.role || (currentUser?.id ? "user" : "guest"),
      gameMode: activeMode,
      difficulty: activeDiff,
      totalQuestions: sampled.length,
    });

    trackEvent("quiz_start_click", {
      quiz_slug: slug,
      quiz_title: quiz?.title,
      difficulty: activeDiff,
      game_mode: activeMode,
      question_count: sampled.length,
      player_type: currentUser?.id ? "registered" : "guest",
    });
    try {
      localStorage.removeItem(`ti2a_last_result_${slug}`);
    } catch (e) {}

    // Sequentially preload remaining round questions in small non-blocking batches so Q2..Qn are ready smoothly
    if (typeof window !== "undefined") {
      (async () => {
        for (let i = 1; i < sampled.length; i++) {
          const urls = getQuestionRequiredImages(sampled[i]);
          if (urls.length > 0) {
            await Promise.all(urls.map(preloadSingleImage));
          }
        }
      })();
    }

    // Quiz play timer: Challenge uses admin-configured timer; standard quizzes use 30-min blocks
    const totalAllotted = isDailyQuiz
      ? (quizConfig.challengeTimerSeconds || DAILY_QUIZ_TIMER_SECONDS)
      : getQuizPlaySessionMinutes(sampled.length) * 60;
    setTotalAllottedTime(totalAllotted);
    setTimerSeconds(totalAllotted);
    setTotalTimeElapsed(0);
  };

  // Immediate Autostart if requested in query params (e.g. ?autostart=1)
  useEffect(() => {
    const autostart = searchParams.get("autostart");
    if ((autostart === "1" || autostart === "true") && allQuestionsPool.length > 0 && !gameStarted && !isGameOver) {
      const qMode = (searchParams.get("mode") as GameMode) || gameMode;
      const qDiff = (searchParams.get("difficulty") as Difficulty) || difficulty;
      const qCount = parseInt(searchParams.get("count") || "", 10) || questionCountChoice;
      handleStartGame(qDiff, qCount, qMode);
    }
  }, [allQuestionsPool, searchParams]);

  // Synchronized question readiness, cached image check, genuine timer pause while loading, and sequential queue prefetch
  useEffect(() => {
    if (!gameStarted || isGameOver) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    if (fallbackWatchdogRef.current) {
      clearTimeout(fallbackWatchdogRef.current);
      fallbackWatchdogRef.current = null;
    }

    const requiredUrls = getQuestionRequiredImages(currentQ);
    const allCached =
      requiredUrls.length === 0 ||
      requiredUrls.every(u => loadedImagesRef.current.has(u)) ||
      (requiredUrls.length === 1 &&
        Boolean(questionImgRef.current?.complete && (questionImgRef.current?.naturalWidth || 0) > 0));

    setImageLoadError(false);

    if (allCached) {
      requiredUrls.forEach(u => loadedImagesRef.current.add(u));
      setImageLoaded(true);
      setIsQuestionReady(true);
      isQuestionReadyRef.current = true;
    } else {
      // Truly pause the countdown timer & elapsed stopwatch until this photo finishes loading!
      setImageLoaded(false);
      setIsQuestionReady(false);
      isQuestionReadyRef.current = false;

      let cancelled = false;
      Promise.all(requiredUrls.map(preloadSingleImage)).then((results) => {
        if (cancelled) return;
        const anySucceeded = results.some(Boolean);
        if (anySucceeded) {
          setImageLoaded(true);
        } else {
          setImageLoadError(true);
        }
        setIsQuestionReady(true);
        isQuestionReadyRef.current = true;
        if (fallbackWatchdogRef.current) {
          clearTimeout(fallbackWatchdogRef.current);
          fallbackWatchdogRef.current = null;
        }
      });

      // Safety watchdog: never leave timer paused forever if a photo stalls on network
      fallbackWatchdogRef.current = setTimeout(() => {
        if (cancelled) return;
        if (questionImgRef.current?.complete && (questionImgRef.current?.naturalWidth || 0) > 0) {
          requiredUrls.forEach(u => loadedImagesRef.current.add(u));
          setImageLoaded(true);
        } else {
          setImageLoadError(true);
        }
        setIsQuestionReady(true);
        isQuestionReadyRef.current = true;
      }, 5000);

      return () => {
        cancelled = true;
        if (fallbackWatchdogRef.current) {
          clearTimeout(fallbackWatchdogRef.current);
          fallbackWatchdogRef.current = null;
        }
      };
    }

    // Sequentially warm up next 3 upcoming questions ahead in queue
    if (typeof window !== "undefined") {
      (async () => {
        for (let i = 1; i <= 3; i++) {
          const nextQ = questions[currentIndex + i];
          const nextUrls = getQuestionRequiredImages(nextQ);
          if (nextUrls.length > 0) {
            await Promise.all(nextUrls.map(preloadSingleImage));
          }
        }
      })();
    }

    return () => {
      if (fallbackWatchdogRef.current) {
        clearTimeout(fallbackWatchdogRef.current);
        fallbackWatchdogRef.current = null;
      }
    };
  }, [currentIndex, questions, gameStarted, isGameOver]);

  const handleImageLoaded = (loadedUrl?: string) => {
    if (loadedUrl) {
      loadedImagesRef.current.add(loadedUrl);
    }
    if (fallbackWatchdogRef.current) {
      clearTimeout(fallbackWatchdogRef.current);
      fallbackWatchdogRef.current = null;
    }
    setImageLoaded(true);
    setIsQuestionReady(true);
    isQuestionReadyRef.current = true;
  };

  const handleTimeExpired = () => {
    finishGame(true);
  };

  const normalize = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, "").trim();

  const isAnswerCorrect = (question: Question, selected: string) => {
    if (!selected || selected === "__TIMEOUT__" || selected === "__SKIPPED__") return false;
    const target = normalize(question.correct_answer);
    if (normalize(selected) === target) return true;

    if (question.accepted_aliases && question.accepted_aliases.length > 0) {
      return question.accepted_aliases.some(a => normalize(a) === normalize(selected));
    }
    return false;
  };

  // Base Points formula: Strictly based on Game Difficulty (Easy = 150 pts, Medium = 300 pts, Hard = 450 pts)
  const getQuestionBasePoints = (_q?: Question) => {
    return getGameDifficultyPoints(difficulty);
  };

  // Option building photo resolver for Architect's Portfolio Quiz
  const getBuildingPhotoForOption = (optName: string): string | null => {
    if (!optName) return null;
    if (optName.startsWith('/')) return optName;
    const clean = optName.toLowerCase().trim();
    if (catalogMap[clean]?.building_photo) return catalogMap[clean].building_photo || null;
    for (const [key, val] of Object.entries(catalogMap)) {
      if (val?.building_photo && (clean.includes(key) || key.includes(clean))) {
        return val.building_photo;
      }
    }
    return null;
  };

  // Dynamic Clue Resolver from Catalog & Question Metadata (Context-Aware per Quiz Type)
  const getQuestionClues = (q: Question) => {
    const defaultClue1 = {
      label: "Location Clue",
      revealedLabel: "Location Revealed",
      bannerTitle: "Location Hint:",
      icon: "📍",
      text: "International Architectural Landmark",
      badgeColor: "blue"
    };
    const defaultClue2 = {
      label: "Architect Clue",
      revealedLabel: "Architect Revealed",
      bannerTitle: "Architect / Era Hint:",
      icon: "👤",
      text: "Celebrated Master Architect",
      badgeColor: "purple",
      revealedSubtext: undefined as string | undefined,
      isPhoto: false as boolean | undefined
    };

    if (!q) {
      return {
        clue1: defaultClue1,
        clue2: defaultClue2,
        location: defaultClue1.text,
        architect: defaultClue2.text
      };
    }

    // 1. Primary lookup by media_url or correct_answer (100% exact match across catalog)
    let match: any = q.media_url ? catalogMap[q.media_url.toLowerCase().trim()] : null;
    if (!match && q.correct_answer) {
      match = catalogMap[q.correct_answer.toLowerCase().trim()] || null;
    }

    // 2. Secondary fallback lookup by answer or text
    if (!match) {
      const targetKey = normalize(q.correct_answer || "");
      const qTextNorm = normalize(q.question_text || "");
      match = Object.entries(catalogMap).find(([k]) => {
        const kNorm = normalize(k);
        return kNorm === targetKey || targetKey.includes(kNorm) || kNorm.includes(targetKey) || qTextNorm.includes(kNorm);
      })?.[1];
    }

    const bName = match?.building_name || match?.display_name || "Iconic Architectural Landmark";
    const cleanBuildingName = match?.base_building_name || (match?.building_name ? match.building_name.split(',')[0].trim() : '') || (match?.display_name ? match.display_name.split(',')[0].trim() : '') || "Iconic Architectural Landmark";
    const loc = (match?.city || match?.country) 
      ? [match.city, match.country].filter(Boolean).join(", ") 
      : (q.explanation_clue || "Global Landmark");
    const arch = match?.architect
      ? `${match.architect}${match.opened_year ? ' (Opened ' + match.opened_year + ')' : ''}${match.architectural_style ? ' • ' + match.architectural_style : ''}`
      : (q.explanation_clue || "Celebrated Master Architect");

    let clue1: any = {
      label: "Location Clue",
      revealedLabel: "Location Revealed",
      bannerTitle: "Location Hint:",
      icon: "📍",
      text: loc,
      badgeColor: "blue"
    };

    let clue2: any = {
      label: "Architect & Era Clue",
      revealedLabel: "Architect Revealed",
      bannerTitle: "Architect & Era Hint:",
      icon: "👤",
      text: arch,
      badgeColor: "purple",
      revealedSubtext: undefined as string | undefined,
      isPhoto: false as boolean | undefined
    };

    // Quiz-specific clue customization (Zero spoilers!)
    const effectiveSlug = getEffectiveQuizSlug(q);
    const isVisionariesQuiz = 
      effectiveSlug === "the-visionaries-faces-of-architecture";

    const isMasterArchitects = 
      !isVisionariesQuiz && (
        effectiveSlug === "master-architects-who-designed-it" || 
        effectiveSlug === "master-architects-guess-the-creator" ||
        (!q.source_quiz_slug && (quiz?.category || "").toLowerCase().includes("master architect"))
      );

    const isGeographyQuiz = 
      effectiveSlug === "where-in-the-world-guess-the-city-country" || 
      (!q.source_quiz_slug && (quiz?.category || "").toLowerCase().includes("geography")) || 
      (!q.source_quiz_slug && (quiz?.title || "").toLowerCase().includes("geography")) ||
      effectiveSlug.includes("where-in-the-world") ||
      effectiveSlug.includes("geography");

    if (isVisionariesQuiz) {
      // In The Visionaries: Target is the Architect's Portrait photo.
      // Explanation clue format: "Nationality & Era || Signature Landmark, Location || Photo URL"
      const parts = (q.explanation_clue || "").split("||").map((s: string) => s.trim());
      const eraNationality = parts[0] || (match?.architectural_style ? `${match.architectural_style} Master` : "Celebrated Modern Master");
      const signatureBuilding = parts[1] || `${bName}${loc ? ', ' + loc : ''}`;
      const buildingPhoto = parts[2] || match?.building_photo || "";

      clue1 = {
        label: "Era & Style Clue",
        revealedLabel: "Era & Style Revealed",
        bannerTitle: "Era & Movement Hint:",
        icon: "🌐",
        text: eraNationality,
        badgeColor: "blue"
      };
      clue2 = {
        label: "Celebrated Project Clue",
        revealedLabel: "Celebrated Project Revealed",
        bannerTitle: "Masterpiece Hint:",
        icon: "🏛️",
        text: buildingPhoto,
        revealedSubtext: `Designed: ${signatureBuilding}`,
        isPhoto: Boolean(buildingPhoto),
        badgeColor: "purple"
      };
    } else if (isMasterArchitects) {
      // In Master Architects: Architect is the TARGET ANSWER. Clues must be Location & Building Name!
      clue1 = {
        label: "Location Clue",
        revealedLabel: "Location Revealed",
        bannerTitle: "Location Hint:",
        icon: "📍",
        text: loc,
        badgeColor: "blue"
      };
      clue2 = {
        label: "Building Name Clue",
        revealedLabel: "Building Name Revealed",
        bannerTitle: "Building Name Hint:",
        icon: "🏛️",
        text: bName,
        badgeColor: "purple",
      isPhoto: false as boolean | undefined
      };
    } else if (isGeographyQuiz) {
      // In Building Geography: Location is the TARGET ANSWER. Clue 1 is Architect, Clue 2 is Building Name!
      clue1 = {
        label: "Architect Clue",
        revealedLabel: "Architect Revealed",
        bannerTitle: "Architect Hint:",
        icon: "👤",
        text: match?.architect ? `${match.architect}${match.opened_year ? ' (Opened ' + match.opened_year + ')' : ''}` : "Master Architect",
        badgeColor: "blue"
      };
      clue2 = {
        label: "Building Name Clue",
        revealedLabel: "Building Name Revealed",
        bannerTitle: "Building Name Hint:",
        icon: "🏛️",
        text: cleanBuildingName,
        badgeColor: "purple",
        isPhoto: false as boolean | undefined
      };
    } else if (effectiveSlug === "timeline-challenge-when-was-it-built") {
      // In Timeline: Year is the TARGET ANSWER.
      clue1 = {
        label: "Location Clue",
        revealedLabel: "Location Revealed",
        bannerTitle: "Location Hint:",
        icon: "📍",
        text: loc,
        badgeColor: "blue"
      };
      clue2 = {
        label: "Building & Architect Clue",
        revealedLabel: "Building & Architect Revealed",
        bannerTitle: "Building & Architect Hint:",
        icon: "🏛️",
        text: `${bName}${match?.architect ? ' by ' + match.architect : ''}`,
        badgeColor: "purple",
        isPhoto: false as boolean | undefined
      };
    } else if (effectiveSlug === "architectural-styles-and-movements") {
      // In Styles: Clue 1 is Architect / Firm. Clue 2 is Building Name (strictly NO location revealed!).
      clue1 = {
        label: "Architect Clue",
        revealedLabel: "Architect Revealed",
        bannerTitle: "Architect / Firm Hint:",
        icon: "👤",
        text: match?.architect || "Master Architect",
        badgeColor: "blue"
      };
      clue2 = {
        label: "Building Name Clue",
        revealedLabel: "Building Name Revealed",
        bannerTitle: "Building Name Hint:",
        icon: "🏛️",
        text: cleanBuildingName || bName,
        badgeColor: "purple",
        isPhoto: false as boolean | undefined
      };
    } else if (
      effectiveSlug === "visual-recognition-match-architect-building-photo" ||
      effectiveSlug === "architects-oeuvre-pair-the-masterpieces"
    ) {
      // In Visual Recognition: Choices are 4 photos. Clue 1 is Location. Clue 2 is Architectural Style.
      clue1 = {
        label: "Location Clue",
        revealedLabel: "Location Revealed",
        bannerTitle: "Location Hint:",
        icon: "📍",
        text: loc || "International Landmark",
        badgeColor: "blue"
      };
      clue2 = {
        label: "Architectural Style Clue",
        revealedLabel: "Architectural Style Revealed",
        bannerTitle: "Architectural Style Hint:",
        icon: "🏛️",
        text: match?.architectural_style || "Architectural Movement",
        badgeColor: "purple",
        isPhoto: false as boolean | undefined
      };
    } else if (effectiveSlug === "architects-portfolio-match-celebrated-project-name") {
      // In Architect's Portfolio: Choices are 4 names. Clue 1 is Architectural Style. Clue 2 is Building Photo Reveal.
      const photoUrl = match?.building_photo || q.media_url;
      clue1 = {
        label: "Architectural Style Clue",
        revealedLabel: "Architectural Style Revealed",
        bannerTitle: "Architectural Style Hint:",
        icon: "🏛️",
        text: match?.architectural_style || "Architectural Movement",
        badgeColor: "blue"
      };
      clue2 = {
        label: "Building Photo Clue",
        revealedLabel: "Building Photo Revealed",
        bannerTitle: "Building Photo Hint:",
        icon: "📷",
        text: photoUrl,
        isPhoto: true,
        badgeColor: "purple"
      };
    }

    return {
      clue1,
      clue2,
      location: clue1.text,
      architect: clue2.text
    };
  };

  const handleUnlockClue = (type: "location" | "architect") => {
    setUnlockedClues(prev => ({
      ...prev,
      [currentIndex]: {
        ...(prev[currentIndex] || {}),
        [type]: true
      }
    }));
  };

  // Select or change answer
  const handleSelectAnswer = (selected: string) => {
    const currentQ = questions[currentIndex];
    setUserAnswers(prev => ({ ...prev, [currentIndex]: selected }));
    setSkippedQuestions(prev => ({ ...prev, [currentIndex]: false }));

    // In Practice Mode: reveal immediate answer feedback
    if (gameMode === "practice") {
      const correct = isAnswerCorrect(currentQ, selected);
      setPracticeFeedback(prev => ({
        ...prev,
        [currentIndex]: { isSubmitted: true, isCorrect: correct }
      }));
    }
  };

  // Skip question action
  const handleSkipQuestion = () => {
    setSkippedQuestions(prev => ({ ...prev, [currentIndex]: true }));
    if (!userAnswers[currentIndex]) {
      setUserAnswers(prev => ({ ...prev, [currentIndex]: "" }));
    }
    // Move to next question or stay
    if (currentIndex + 1 < questions.length) {
      jumpToQuestion(currentIndex + 1);
    }
  };

  // Jump to specific question via Question Navigation Palette
  const jumpToQuestion = (idx: number) => {
    if (idx < 0 || idx >= questions.length) return;
    setCurrentIndex(idx);
    setVisitedQuestions(prev => ({ ...prev, [idx]: true }));
    setFillInput(userAnswers[idx] || "");
  };

  // Finish quiz and calculate final scores
  const finishGame = async (timedOut: boolean = false) => {
    attemptProgressRef.current.over = true;
    setIsGameOver(true);
    if (totalTimerRef.current) clearInterval(totalTimerRef.current);
    if (sessionStopwatchRef.current) clearInterval(sessionStopwatchRef.current);

    let correctCount = 0;
    let baseScore = 0;
    let skippedCount = 0;
    let unansweredCount = 0;
    let totalCluesUsed = 0;

    questions.forEach((q, idx) => {
      const ans = userAnswers[idx];
      const clues = unlockedClues[idx] || {};
      const cluesCount = (clues.location ? 1 : 0) + (clues.architect ? 1 : 0);
      totalCluesUsed += cluesCount;

      if (isAnswerCorrect(q, ans)) {
        correctCount++;
        const base = getGameDifficultyPoints(difficulty);
        const deductionPerClue = getGameDifficultyClueDeduction(difficulty);
        const earned = Math.max(0, base - (cluesCount * deductionPerClue));
        baseScore += earned;
      } else if (skippedQuestions[idx]) {
        skippedCount++;
      } else if (!ans) {
        unansweredCount++;
      }
    });

    const incorrectCount = questions.length - correctCount - skippedCount - unansweredCount;
    const accuracyPercentage = questions.length > 0 ? Math.round((correctCount / questions.length) * 1000) / 10 : 0;

    // Proportional speed bonus scaled by accuracy so early quits with 1/15 cannot outscore full completers
    let timeBonus = 0;
    if (gameMode === "challenge" && !timedOut && correctCount > 0 && questions.length > 0) {
      let maxBonus = 350;
      if (difficulty === "hard" || difficulty === "master") maxBonus = 500;
      else if (difficulty === "easy" || difficulty === "popular") maxBonus = 250;
      const accuracyRatio = correctCount / questions.length;
      timeBonus = Math.max(0, Math.floor(maxBonus * (timerSeconds / totalAllottedTime) * accuracyRatio));
    }

    const totalPoints = baseScore + timeBonus;
    let savedAttemptId: string | null = null;

    // Save to official database if Challenge Mode
    if (gameMode === "challenge") {
      try {
        let displayName = currentUser?.displayName || currentUser?.name || currentUser?.username;
        if (!displayName) {
          try {
            const { count } = await supabase
              .from("quiz_scores")
              .select("*", { count: "exact", head: true })
              .is("user_id", null);
            const num = String((count || 0) + 1).padStart(3, "0");
            displayName = `Guest User #${num}`;
          } catch (e) {
            displayName = `Guest User #${Math.floor(100 + Math.random() * 900)}`;
          }
        }

        // Database Retention Policy: Keep strictly the Top 2 Best Scores per player for this quiz + difficulty
        let playerQuery = supabase
          .from("quiz_scores")
          .select("id, points, created_at")
          .eq("quiz_id", quiz.id)
          .eq("difficulty", difficulty);

        if (currentUser?.id) {
          playerQuery = playerQuery.eq("user_id", currentUser.id);
        } else {
          playerQuery = playerQuery.eq("guest_session_id", guestId);
        }

        const { data: existingAttempts } = await playerQuery.order("points", { ascending: false });

        if (existingAttempts && existingAttempts.length >= 2) {
          // If 2 or more attempts already exist: check if new score beats the 2nd best
          const secondBest = existingAttempts[1];
          if (totalPoints > (secondBest.points || 0)) {
            // Superior score: insert new attempt
            const { data: scoreRow } = await supabase
              .from("quiz_scores")
              .insert([{
                quiz_id: quiz.id,
                user_id: currentUser?.id || null,
                guest_session_id: guestId,
                display_name: displayName,
                score: correctCount,
                total_questions: questions.length,
                points: totalPoints,
                difficulty,
                time_taken_seconds: totalTimeElapsed
              }])
              .select("id")
              .single();

            if (scoreRow?.id) savedAttemptId = scoreRow.id;

            // Prune any attempt(s) ranked 3rd or lower to keep strictly the Top 2
            const idsToDelete = existingAttempts.slice(1).map(r => r.id);
            if (idsToDelete.length > 0) {
              await supabase.from("quiz_scores").delete().in("id", idsToDelete);
            }
          } else {
            // New score did not beat top 2: preserve best existing attempts
            savedAttemptId = existingAttempts[0].id;
          }
        } else {
          // Under 2 attempts: insert normally
          const { data: scoreRow } = await supabase
            .from("quiz_scores")
            .insert([{
              quiz_id: quiz.id,
              user_id: currentUser?.id || null,
              guest_session_id: guestId,
              display_name: displayName,
              score: correctCount,
              total_questions: questions.length,
              points: totalPoints,
              difficulty,
              time_taken_seconds: totalTimeElapsed
            }])
            .select("id")
            .single();

          if (scoreRow?.id) savedAttemptId = scoreRow.id;
        }

        // If guest, track plays and preserve pending attempt in localStorage so they can claim it upon registration
        if (!currentUser) {
          if (isDailyQuiz) {
            try {
              const prevDaily: string[] = JSON.parse(localStorage.getItem(DAILY_QUIZ_GUEST_KEY) || "[]");
              if (!prevDaily.includes(activeDailyDate)) {
                localStorage.setItem(DAILY_QUIZ_GUEST_KEY, JSON.stringify([...prevDaily, activeDailyDate]));
              }
            } catch {
              localStorage.setItem(DAILY_QUIZ_GUEST_KEY, JSON.stringify([activeDailyDate]));
            }
          }
          const nextPlays = parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10) + 1;
          localStorage.setItem("tia_guest_plays_count", String(nextPlays));
          setUnclaimedScoresCount(prev => prev + 1);

          localStorage.setItem("pending_quiz_attempt", JSON.stringify({
            attemptId: savedAttemptId,
            guestSessionId: guestId,
            quizId: quiz.id,
            quizTitle: quiz.title,
            slug,
            difficulty,
            totalPoints,
            baseScore,
            timeBonus,
            accuracy: accuracyPercentage,
            correctCount,
            totalQuestions: questions.length
          }));
        }

        fetchLeaderboard();
      } catch (e) {
        console.warn("Failed saving quiz score:", e);
      }
    }

    const summaryObj = {
      attemptId: savedAttemptId,
      baseScore,
      timeBonus,
      totalPoints,
      accuracyPercentage,
      correctCount,
      incorrectCount,
      skippedCount,
      unansweredCount,
      totalQuestions: questions.length,
      totalTimeElapsed,
      totalAllottedTime,
      timedOut,
      cluesUsed: totalCluesUsed
    };

    setResultsSummary(summaryObj);
    setLeaderboardDifficulty(difficulty);
    setLeaderboardScope("quiz");

    // Record completion locally & in memory so hub & "Other Quizzes" immediately prioritize unplayed quizzes
    recordPlayedQuiz(quiz?.id, slug, accuracyPercentage, totalPoints);
    setPlayedQuizMap(getLocalPlayedQuizHistory());

    // Save scorecard to localStorage so page refresh or login never loses the score
    try {
      localStorage.setItem(`ti2a_last_result_${slug}`, JSON.stringify({
        summary: summaryObj,
        questions,
        userAnswers,
        skippedQuestions,
        unlockedClues,
        difficulty,
        gameMode,
        timestamp: Date.now()
      }));

      // Strip ?autostart=1 from URL so any future reload does not restart a new quiz automatically
      if (typeof window !== "undefined" && window.location.search.includes("autostart")) {
        const url = new URL(window.location.href);
        url.searchParams.delete("autostart");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
      }
    } catch (saveErr) {
      console.warn("Failed caching quiz result in storage:", saveErr);
    }

    if (attemptTokenRef.current) {
      const answeredCount = Object.values(userAnswers).filter((v) => v && v !== "__SKIPPED__" && v !== "__TIMEOUT__").length;
      const visitedNums = Object.keys(visitedQuestions).map((k) => Number(k) + 1);
      const maxVisitedQ = Math.max(answeredCount, currentIndex + 1, ...(visitedNums.length ? visitedNums : [1]));
      sendQuizAnalytics({
        kind: "attempt_complete",
        attemptToken: attemptTokenRef.current,
        userId: currentUser?.id || null,
        displayName: currentUser?.displayName || currentUser?.name || currentUser?.username || undefined,
        userRole: currentUser?.role || (currentUser?.id ? "user" : "guest"),
        questionsAnswered: answeredCount,
        lastQuestionIndex: Math.min(questions.length || maxVisitedQ, maxVisitedQ),
        score: correctCount,
        accuracy: accuracyPercentage,
        points: totalPoints,
        cluesUsed: totalCluesUsed,
        timeTakenSeconds: totalTimeElapsed,
        timedOut,
      });
    }

    trackEvent("quiz_complete", {
      quiz_slug: slug,
      quiz_title: quiz?.title,
      difficulty,
      game_mode: gameMode,
      player_type: currentUser?.id ? "registered" : "guest",
      total_points: totalPoints,
      accuracy: accuracyPercentage,
      correct_count: correctCount,
      total_questions: questions.length,
    });
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Generate shareable challenge URL
  const getChallengeShareUrl = () => {
    if (typeof window === "undefined") return "";
    const name = encodeURIComponent(currentUser?.username || currentUser?.name || "Architect");
    const scoreVal = resultsSummary?.totalPoints || 0;
    const accVal = resultsSummary?.accuracyPercentage || 0;
    return `${window.location.origin}/quizzes/${slug}?challenger=${name}&score=${scoreVal}&difficulty=${difficulty}&accuracy=${accVal}`;
  };

  const getScorecardCaption = () => {
    return buildScorecardCaption({
      quizTitle: quiz?.title || "Architecture Quiz",
      difficulty,
      totalPoints: resultsSummary?.totalPoints || 0,
      accuracyPercentage: resultsSummary?.accuracyPercentage || 0,
      challengeUrl: getChallengeShareUrl(),
    });
  };

  const getWhatsAppShareLink = () => {
    return getWhatsAppShareUrlFromCaption(getScorecardCaption());
  };

  const copyScorecardCaption = async () => {
    try {
      await navigator.clipboard.writeText(getScorecardCaption());
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleShareScorecard = async () => {
    let dataUrl = scorecardPreviewUrl;
    if (!dataUrl) {
      dataUrl = await generateScorecardDataUrl();
    }
    await shareScorecardViaWebOrWhatsApp({
      dataUrl,
      quizTitle: quiz?.title || "Architecture Quiz",
      difficulty,
      caption: getScorecardCaption(),
    });
  };

  const getLinkedInShareLink = () => {
    const url = encodeURIComponent(getChallengeShareUrl());
    return `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
  };

  const getTwitterShareLink = () => {
    const url = encodeURIComponent(getChallengeShareUrl());
    const text = encodeURIComponent(`🏛️ I scored ${resultsSummary?.totalPoints || 0} Points (${resultsSummary?.accuracyPercentage || 0}% Accuracy) in the TI2A Architecture Challenge! Can you beat my score?`);
    return `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
  };

  const getFacebookShareLink = () => {
    const url = encodeURIComponent(getChallengeShareUrl());
    return `https://www.facebook.com/sharer/sharer.php?u=${url}`;
  };

  const copyChallengeLink = () => {
    navigator.clipboard.writeText(getChallengeShareUrl());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Client-side HTML5 Canvas Scorecard Generator (9:16 WhatsApp Status & Stories - 1080x1920)
  const generateScorecardDataUrl = async (): Promise<string | null> => {
    if (scorecardPreviewUrl) return scorecardPreviewUrl;
    setGeneratingScorecard(true);
    try {
      const rawUsername = currentUser?.username?.trim();
      const playerTag = rawUsername
        ? rawUsername.startsWith("@")
          ? rawUsername
          : `@${rawUsername}`
        : currentUser?.displayName || currentUser?.name || "Guest Architect";

      const dataUrl = await generateScorecardPng({
        quizTitle: quiz?.title || "Famous Buildings & Architects Quiz",
        playerTag,
        correctCount: resultsSummary?.correctCount || 0,
        totalQuestions: resultsSummary?.totalQuestions || 10,
        accuracyPercentage: resultsSummary?.accuracyPercentage || 0,
        totalPoints: resultsSummary?.totalPoints || 0,
        totalTimeElapsed: resultsSummary?.totalTimeElapsed || 0,
        difficulty,
      });
      if (dataUrl) setScorecardPreviewUrl(dataUrl);
      return dataUrl;
    } catch (err) {
      console.error("Scorecard generation error:", err);
      return null;
    } finally {
      setGeneratingScorecard(false);
    }
  };

  const handleViewScorecard = async () => {
    if (scorecardPreviewUrl) {
      setShowScorecardModal(true);
      return;
    }
    const dataUrl = await generateScorecardDataUrl();
    if (dataUrl) {
      setShowScorecardModal(true);
    }
  };

  const downloadScorecardImage = async () => {
    let dataUrl = scorecardPreviewUrl;
    if (!dataUrl) {
      dataUrl = await generateScorecardDataUrl();
    }
    if (dataUrl) {
      const link = document.createElement("a");
      link.download = `ti2a-architecture-scorecard-story-${difficulty}.png`;
      link.href = dataUrl;
      link.click();
    }
  };

  const handleSubmitQuestionReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetQ) return;
    setSubmittingReport(true);
    try {
      const reporterName = currentUser?.username || currentUser?.name || "Guest";
      const payload = {
        quiz_id: quiz?.id || null,
        question_id: reportTargetQ.id,
        quiz_slug: slug,
        question_text: reportTargetQ.question_text,
        reason: reportReason,
        message: reportMessage.trim() || null,
        reporter_user_id: currentUser?.id || null,
        reporter_name: reporterName,
        status: "open",
      };
      const { error } = await supabase.from("quiz_question_reports").insert([payload]);
      if (error) {
        // Fallback log to quiz_analytics_events if quiz_question_reports table is not yet migrated
        await supabase.from("quiz_analytics_events").insert([{
          event_type: "question_report",
          quiz_id: quiz?.id || null,
          quiz_slug: slug,
          question_id: reportTargetQ.id,
          user_id: currentUser?.id || null,
          guest_session_id: guestId || null,
          metadata: payload,
        }]);
      }
      setReportTargetQ(null);
      setReportMessage("");
      setReportFeedbackMsg("Thank you! Your question report was sent to the TI2A team.");
      setTimeout(() => setReportFeedbackMsg(null), 4000);
    } catch (err) {
      console.warn("Failed submitting report:", err);
      setReportTargetQ(null);
    } finally {
      setSubmittingReport(false);
    }
  };

  const renderLeaderboard = () => (
    <div id="leaderboard-section" className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs scroll-mt-28">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
          <Trophy size={18} className="text-amber-500" /> Leaderboard
        </h3>
        <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
          Live Points
        </span>
      </div>

      {/* Scope selector: This Quiz vs Overall Quizzes */}
      <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-xl mb-3">
        <button
          onClick={() => setLeaderboardScope("quiz")}
          className={`py-1.5 text-xs font-bold rounded-lg transition ${
            leaderboardScope === "quiz" ? "bg-white text-black shadow-xs" : "text-gray-500 hover:text-black"
          }`}
        >
          🎯 This Quiz
        </button>
        <button
          onClick={() => setLeaderboardScope("overall")}
          className={`py-1.5 text-xs font-bold rounded-lg transition ${
            leaderboardScope === "overall" ? "bg-white text-black shadow-xs" : "text-gray-500 hover:text-black"
          }`}
        >
          🌐 Overall Quizzes
        </button>
      </div>

      {/* Period Tabs for Overall (Weekly / Monthly / Yearly IST) vs Tier Tabs for Regular Quiz */}
      {leaderboardScope === "overall" ? (
        <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-xl mb-3">
          {(["weekly", "monthly", "yearly"] as const).map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => setOverallPeriod(period)}
              className={`py-1.5 text-xs font-black rounded-lg capitalize transition cursor-pointer ${
                overallPeriod === period
                  ? "bg-white text-blue-900 shadow-xs"
                  : "text-gray-500 hover:text-black"
              }`}
            >
              {period}
            </button>
          ))}
        </div>
      ) : isDailyQuiz ? (
        <div className="mb-3 px-3 py-1.5 rounded-xl bg-amber-100/70 border border-amber-200 text-[11px] font-black text-amber-950 flex items-center justify-between">
          <span>⚡ Medium Mode • 15 Qs</span>
          <span className="font-mono text-[10px] text-amber-800">{activeDailyDate} IST</span>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-xl mb-3">
          <button
            type="button"
            onClick={() => setLeaderboardDifficulty("easy")}
            className={`py-1.5 text-xs font-black rounded-lg transition cursor-pointer ${
              leaderboardDifficulty === "easy" || leaderboardDifficulty === "popular"
                ? "bg-white text-emerald-900 shadow-xs" 
                : "text-gray-500 hover:text-black"
            }`}
          >
            Easy
          </button>
          <button
            type="button"
            onClick={() => setLeaderboardDifficulty("medium")}
            className={`py-1.5 text-xs font-black rounded-lg transition cursor-pointer ${
              leaderboardDifficulty === "medium"
                ? "bg-white text-amber-900 shadow-xs" 
                : "text-gray-500 hover:text-black"
            }`}
          >
            Medium
          </button>
          <button
            type="button"
            onClick={() => setLeaderboardDifficulty("hard")}
            className={`py-1.5 text-xs font-black rounded-lg transition cursor-pointer ${
              leaderboardDifficulty === "hard" || leaderboardDifficulty === "master"
                ? "bg-white text-blue-900 shadow-xs" 
                : "text-gray-500 hover:text-black"
            }`}
          >
            Hard
          </button>
        </div>
      )}

      {/* Active Scope & Quiz Name Indicator */}
      {leaderboardScope === "quiz" ? (
        <div className="mb-3.5 px-3 py-2 bg-amber-50/90 border border-amber-200/90 rounded-xl text-xs font-bold text-amber-950 flex items-center gap-2 shadow-2xs">
          <Trophy size={14} className="text-amber-600 shrink-0" />
          <span className="truncate" title={quiz?.title || "This Quiz"}>
            {isDailyQuiz ? `Weekly Challenge (${getIstWeekLabel(activeDailyDate)})` : (quiz?.title || "This Quiz")}
          </span>
        </div>
      ) : (
        <div className="mb-3.5 px-3 py-2 bg-blue-50/90 border border-blue-200/90 rounded-xl text-xs font-bold text-blue-950 flex items-center gap-2 shadow-2xs">
          <Globe size={14} className="text-blue-600 shrink-0" />
          <span className="truncate">
            Overall Standings • {overallPeriod.charAt(0).toUpperCase() + overallPeriod.slice(1)} (IST)
          </span>
        </div>
      )}

      {loadingLeaderboard ? (
        <div className="p-8 text-center text-xs text-gray-400 font-medium">
          Updating ranks...
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="p-8 text-center text-xs text-gray-400">
          Be among the first to enter the TI2A Quiz leaderboard!
        </div>
      ) : (
        <div className="space-y-2">
          {leaderboard.slice(0, showExpandedLeaderboard ? 50 : 5).map((entry, idx) => {
            const acc = entry.total_questions > 0 
              ? Math.round((entry.score / entry.total_questions) * 100) 
              : 0;

            const isCurrentUserEntry = currentUser && (
              entry.user_id === currentUser.id || 
              (currentUser.username && entry.display_name === currentUser.username) ||
              (currentUser.name && entry.display_name === currentUser.name)
            );

            return (
              <div 
                key={idx}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                  isCurrentUserEntry 
                    ? "bg-blue-50/90 border-blue-400 ring-1 ring-blue-300 shadow-xs" 
                    : "border-gray-100 hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                    idx === 0 ? "bg-amber-400 text-amber-950 shadow-2xs" :
                    idx === 1 ? "bg-gray-300 text-gray-800" :
                    idx === 2 ? "bg-amber-700 text-white" :
                    "text-gray-400"
                  }`}>
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 truncate flex items-center gap-1.5">
                      <span className={isCurrentUserEntry ? "text-blue-900 font-black" : ""}>
                        {entry.display_name}
                      </span>
                      {isCurrentUserEntry && (
                        <span className="bg-blue-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-md">
                          YOU
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-gray-400 uppercase font-mono">
                      {leaderboardScope === "overall" && entry.quizzes_count ? `${entry.quizzes_count} Quizzes • ` : ""}
                      {entry.total_questions || 10} Qs • <span className="text-emerald-700 font-bold">{acc}% Acc</span>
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

          {/* Expand/Collapse Standings Toggle */}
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

          {/* Current User Sticky Row */}
          {(() => {
            const displayLimit = showExpandedLeaderboard ? 50 : 5;
            const userRank = leaderboard.findIndex(entry => currentUser && (
              entry.user_id === currentUser.id ||
              (currentUser.username && entry.display_name === currentUser.username) ||
              (currentUser.name && entry.display_name === currentUser.name)
            ));
            if (userRank < 0 || userRank < displayLimit) return null;
            const userEntry = leaderboard[userRank];
            return (
              <div className="pt-2 border-t-2 border-dashed border-blue-200 mt-2">
                <div className="flex items-center justify-between p-2.5 rounded-xl border bg-blue-50/90 border-blue-400 ring-1 ring-blue-300 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 bg-blue-600 text-white shadow-2xs">
                      {userRank + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-blue-900 truncate flex items-center gap-1.5">
                        <span>{userEntry.display_name}</span>
                        <span className="bg-blue-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-md">
                          YOU
                        </span>
                      </p>
                      <p className="text-[10px] text-blue-700 uppercase font-mono">
                        {leaderboardScope === "overall" && userEntry.quizzes_count ? `${userEntry.quizzes_count} Quizzes • ` : ""}
                        {userEntry.total_questions || 10} Qs • <span className="text-emerald-700 font-bold">{userEntry.acc || 0}% Acc</span>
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

      <div className="mt-5 pt-3 border-t border-gray-100 text-center">
        <Link href="/quizzes" className="text-xs font-bold text-gray-600 hover:text-black flex items-center justify-center gap-1 transition">
          View All Quizzes &amp; High Scores →
        </Link>
      </div>
    </div>
  );

  const renderOtherQuizzes = () => {
    if (otherQuizzes.length === 0) return null;
    const maxPlays = otherQuizzes.reduce((m, q) => Math.max(m, q.quiz_scores?.[0]?.count || 0), 0);
    const seed = getOrCreateQuizRecSeed(currentUser?.id, guestId);
    const sortedOtherQuizzes = [...otherQuizzes].sort((a, b) =>
      getQuizRecommendationScore(b, {
        playedMap: playedQuizMap,
        profession: currentUser?.profession || null,
        userSeed: seed,
        maxGlobalPlays: maxPlays,
      }) -
      getQuizRecommendationScore(a, {
        playedMap: playedQuizMap,
        profession: currentUser?.profession || null,
        userSeed: seed,
        maxGlobalPlays: maxPlays,
      })
    ).slice(0, 6);

    return (
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider flex items-center gap-2">
            <span>🎯</span> Try Next Quizzes
          </h3>
          <Link href="/quizzes" className="text-[11px] font-bold text-blue-600 hover:underline">
            View All
          </Link>
        </div>

        <div className="space-y-3">
          {sortedOtherQuizzes.map((oq, idx) => {
            const qCount = oq.quiz_questions?.[0]?.count || 60;
            const coverPhoto = getFeaturedQuizImage(oq.slug, oq.cover_image);
            const alreadyPlayed = isQuizPlayedByUser(oq, playedQuizMap);
            return (
              <Link 
                key={oq.id} 
                href={`/quizzes/${oq.slug}`}
                className={`p-3 rounded-2xl border hover:border-black hover:bg-gray-50/80 transition flex items-center gap-3 group shadow-2xs bg-white ${
                  idx === 0 && !alreadyPlayed ? "border-amber-300 ring-1 ring-amber-200" : "border-gray-200"
                }`}
              >
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden relative bg-slate-900 shrink-0 border border-gray-100">
                  <img 
                    referrerPolicy="no-referrer"
                    src={coverPhoto} 
                    alt={oq.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                  />
                  <span className="absolute bottom-1 right-1 bg-black/80 backdrop-blur-xs text-[9px] font-mono font-bold text-white px-1.5 py-0.2 rounded">
                    {qCount} Qs
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    {!alreadyPlayed && idx === 0 && (
                      <span className="text-[9px] font-black uppercase tracking-wider text-amber-950 bg-amber-300 px-2 py-0.5 rounded-full border border-amber-400">
                        ✨ Try Next
                      </span>
                    )}
                    {alreadyPlayed && (
                      <span className="text-[9px] font-black uppercase tracking-wider text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                        ✓ Played
                      </span>
                    )}
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 inline-block">
                      {oq.category}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-black text-gray-950 truncate group-hover:text-blue-600 transition leading-snug">
                    {oq.title}
                  </h4>
                  <span className="text-[11px] font-bold text-gray-500 group-hover:text-black flex items-center gap-1 mt-1 transition">
                    Play Quiz <ArrowRight size={12} className="group-hover:translate-x-1 transition" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    );
  };

  const currentQ = questions[currentIndex];
  const qDiff = currentQ ? (getQuestionDifficulty(currentQ.correct_answer || currentQ.question_text || "", currentQ.accepted_aliases) as Difficulty) : difficulty;

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center pt-[80px]">
          <p className="text-gray-500 font-bold">Loading Architecture Quiz...</p>
        </div>
      </>
    );
  }

  if (!quiz) {
    return (
      <>
        <Navbar />
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center pt-[80px] p-4 text-center">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Quiz not found</h2>
          <Link href="/quizzes" className="text-sm font-bold text-blue-600 hover:underline">
            ← Return to Quizzes Hub
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={gameStarted && !isGameOver ? "hidden md:block" : "block"}>
        <Navbar />
      </div>

      <div className={`min-h-screen bg-gray-50/70 ${gameStarted && !isGameOver ? "pt-2 md:pt-[80px] pb-4 md:pb-20" : isGameOver ? "pt-[70px] md:pt-[76px] pb-12" : "pt-[80px] pb-20"}`}>
        
        {/* PENDING ATTEMPT CLAIM CONFIRMATION BANNER */}
        {pendingClaimNotice && !gameStarted && (
          <div className="bg-emerald-600 text-white text-xs font-bold py-2.5 px-4 text-center shadow-sm flex items-center justify-center gap-2">
            <span>{pendingClaimNotice}</span>
            <button onClick={() => setPendingClaimNotice(null)} className="underline ml-2 hover:opacity-80">
              Dismiss
            </button>
          </div>
        )}

        <div className={`max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 ${gameStarted && !isGameOver ? "pt-1 md:pt-6" : isGameOver ? "pt-1 md:pt-3" : "pt-6"}`}>

          {/* TOP BREADCRUMB & TI2A CROSS-NAVIGATION PILLS (HIDDEN ON SCORECARD / GAME OVER SCREEN) */}
          <div className={`${(gameStarted && !isGameOver) || isGameOver ? "hidden" : "flex"} flex-wrap items-center justify-between gap-4 mb-6 text-xs`}>
            <div className="flex items-center gap-2 text-gray-500">
              <Link href="/quizzes" className="hover:text-black font-semibold">
                Quizzes
              </Link>
              <span>/</span>
              <span className="font-bold text-gray-900 truncate max-w-[200px] sm:max-w-xs">
                {quiz.title}
              </span>
            </div>

            {/* Platform Cross-Links & Rules Button */}
            <div className="flex flex-wrap items-center gap-2 font-bold text-[11px]">
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 rounded-full border border-amber-300 shadow-2xs transition flex items-center gap-1.5 cursor-pointer font-black"
                title="View How to Play & Scoring Rules"
              >
                <BookOpen size={13} className="text-amber-600" />
                <span>How to Play &amp; Rules</span>
              </button>
              <Link 
                href="/jobs" 
                className="px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 rounded-full border border-gray-200 shadow-2xs transition flex items-center gap-1.5"
              >
                <span>💼</span> Architecture Jobs
              </Link>
              <Link 
                href="/internships" 
                className="px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 rounded-full border border-gray-200 shadow-2xs transition flex items-center gap-1.5"
              >
                <span>🎓</span> Internships
              </Link>
              <Link 
                href="/companies" 
                className="px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 rounded-full border border-gray-200 shadow-2xs transition flex items-center gap-1.5"
              >
                <span>🏢</span> Design Firms
              </Link>
              <Link 
                href="/practice-exams" 
                className="px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 rounded-full border border-gray-200 shadow-2xs transition flex items-center gap-1.5"
              >
                <span>📝</span> Practice Exams
              </Link>
            </div>
          </div>

          {/* 2-COLUMN MAIN CONTENT GRID (8 cols main, 4 cols sidebar) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

            {/* LEFT / MAIN COLUMN (8 cols): Quiz container + Portals */}
            <div className="lg:col-span-8 flex flex-col gap-8">

              {/* 1. POST-GAME SUMMARY & SCORECARD SCREEN (Persists across reload until user starts a new game) */}
              {isGameOver && resultsSummary ? (
                <div className="bg-white rounded-3xl border-2 border-gray-200 p-6 sm:p-10 shadow-sm text-center">
                  
                  {/* ENLARGED 96px CELEBRATORY GOLDEN TROPHY VISUAL */}
                  <div className="relative mx-auto mb-4 w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 flex items-center justify-center text-5xl shadow-xl shadow-amber-500/25 border-2 border-amber-200 animate-in zoom-in duration-300">
                    <span>🏆</span>
                    <div className="absolute -top-1.5 -right-1.5 w-7 h-7 rounded-full bg-slate-950 text-amber-300 flex items-center justify-center text-xs font-black shadow-md border-2 border-white">
                      ✨
                    </div>
                  </div>

                  {quiz?.title && (
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold mb-3 shadow-2xs">
                      <span>🎯</span> {quiz.title}
                    </div>
                  )}

                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 mb-1">
                    {gameMode === "challenge" ? "Challenge Complete!" : "Practice Complete!"}
                  </h2>

                  {/* PROMINENT HERO SCORE DISPLAY */}
                  <div className="my-5 bg-gradient-to-b from-amber-50/60 to-orange-50/30 border-2 border-amber-300 rounded-3xl p-5 max-w-md mx-auto shadow-xs">
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-900 bg-amber-200/90 border border-amber-300 px-3 py-1 rounded-full inline-block mb-2">
                      Your Final Score
                    </span>
                    <div className="text-4xl sm:text-6xl font-black text-gray-950 tracking-tight leading-none mb-1.5">
                      {resultsSummary.correctCount} <span className="text-gray-300 font-light">/</span> {resultsSummary.totalQuestions}
                    </div>
                    <div className="text-base sm:text-xl font-black text-amber-700">
                      {resultsSummary.totalPoints} Total Points
                    </div>
                  </div>

                  {/* MOTIVATIONAL PERFORMANCE BANNER */}
                  <div className="max-w-md mx-auto mb-6 px-4 py-2.5 rounded-2xl bg-slate-950 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm">
                    <span>
                      {resultsSummary.accuracyPercentage >= 90
                        ? "🏆 Outstanding Mastery! Top 1% Architectural Rank"
                        : resultsSummary.accuracyPercentage >= 70
                        ? "📐 Excellent Architectural Knowledge & Recall!"
                        : "🏛️ Great Effort! Keep exploring world architectural history"}
                    </span>
                  </div>

                  {/* SLEEK CONSOLIDATED SECONDARY STATS STRIP (CLUES REMOVED AS REQUESTED) */}
                  <div className="grid grid-cols-3 gap-2 max-w-md mx-auto my-5 bg-gray-50 border border-gray-200 p-3 rounded-2xl text-center">
                    <div>
                      <span className="text-[10px] font-bold text-gray-500 uppercase block">Accuracy</span>
                      <span className="text-sm sm:text-base font-black text-emerald-600 block">{resultsSummary.accuracyPercentage}%</span>
                      <span className="text-[10px] text-gray-400 block">{resultsSummary.correctCount}/{resultsSummary.totalQuestions}</span>
                    </div>
                    <div className="border-x border-gray-200">
                      <span className="text-[10px] font-bold text-gray-500 uppercase block">Total Time</span>
                      <span className="text-sm sm:text-base font-black text-gray-900 font-mono block">{formatTime(resultsSummary.totalTimeElapsed)}</span>
                      <span className="text-[10px] text-gray-400 block">{resultsSummary.timedOut ? "Time Expired" : `${Math.round(resultsSummary.totalTimeElapsed / resultsSummary.totalQuestions)}s / Q`}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-gray-500 uppercase block">Speed Bonus</span>
                      <span className="text-sm sm:text-base font-black text-amber-600 block">+{resultsSummary.timeBonus} PTS</span>
                      <span className="text-[10px] text-gray-400 block">{resultsSummary.timeBonus > 0 ? "Fast Bonus" : "Standard"}</span>
                    </div>
                  </div>

                  {/* REGISTERED USER: AUTOMATIC SCORECARD UPDATE CONFIRMATION */}
                  {currentUser && (
                    <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-green-50 border-2 border-emerald-300 rounded-3xl p-5 sm:p-6 text-left mb-8 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-xl shadow-xs shrink-0">
                            ✓
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950 border border-emerald-300">
                                🌟 Official Scoreboard Updated
                              </span>
                              <span className="text-xs font-bold text-emerald-800">
                                {difficulty.toUpperCase()} MODE
                              </span>
                            </div>
                            <h3 className="text-sm sm:text-base font-black text-gray-950 mt-1">
                              Recorded under @{currentUser.username || currentUser.name || currentUser.displayName || "Architect"}
                            </h3>
                            <p className="text-xs text-emerald-800 mt-0.5">
                              Your {resultsSummary.totalPoints} PTS and {resultsSummary.accuracyPercentage}% Accuracy have been posted to the live leaderboard.
                            </p>
                          </div>
                        </div>

                        <a 
                          href="#leaderboard-section" 
                          className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold rounded-xl transition shadow-xs text-center shrink-0"
                        >
                          View Your Rank in Leaderboard →
                        </a>
                      </div>
                    </div>
                  )}

                  {/* GUEST PARTICIPATION BRIDGE (Item 13: Full Results Visible + Clear Call to Action) */}
                  {!currentUser && (
                    <div className="bg-gradient-to-r from-amber-50/80 via-orange-50/60 to-indigo-50/60 border-2 border-amber-300 rounded-3xl p-6 text-left mb-8 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                              ⚠️ Unverified Guest Score
                            </span>
                            <span className="text-xs font-bold text-gray-700">
                              Earned: {resultsSummary.totalPoints} PTS ({resultsSummary.accuracyPercentage}% Accuracy)
                            </span>
                          </div>
                          <h3 className="text-base sm:text-lg font-black text-gray-950">
                            Your quiz is complete! Your score is ready. Register or log in to save your result and join the TI2A leaderboard.
                          </h3>
                          <p className="text-xs text-gray-600 leading-relaxed">
                            Your attempt has been securely saved in this browser session. Creating a free account or logging in will automatically transfer your score onto your permanent profile and rank you on the official All-India Leaderboard.
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 self-stretch sm:self-center">
                          <button 
                            type="button"
                            onClick={() => {
                              startQuizRegContext({
                                entrySource: "scorecard_claim",
                                quizSlug: slug,
                                quizTitle: quiz?.title || null,
                                guestSessionId: guestId || null,
                              });
                              trackQuizRegStep("form_opened");
                              window.dispatchEvent(new CustomEvent('openAuth', { detail: 'register' }));
                            }}
                            className="px-5 py-3 bg-black hover:bg-gray-800 text-white text-xs font-extrabold rounded-xl transition shadow-md text-center cursor-pointer"
                          >
                            Register and Save My Score
                          </button>
                          <button 
                            type="button"
                            onClick={() => {
                              window.dispatchEvent(new CustomEvent('openAuth', { detail: 'login' }));
                            }}
                            className="px-4 py-3 bg-white hover:bg-gray-100 text-gray-900 border border-gray-300 text-xs font-extrabold rounded-xl transition shadow-2xs text-center cursor-pointer"
                          >
                            Login and Save My Score
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SCORECARD DOWNLOAD & VIRAL SOCIAL SHARING */}
                  <div className="bg-gray-50 p-5 rounded-2xl border border-gray-200 mb-8">
                    <p className="text-xs font-extrabold text-gray-900 mb-3 flex items-center justify-center gap-1.5">
                      <Share2 size={15} className="text-amber-500" /> Sharable Scorecard &amp; Social Challenge:
                    </p>
                    
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {/* 1. View & Share Scorecard (Opens dedicated preview modal) */}
                      <button
                        type="button"
                        onClick={handleViewScorecard}
                        disabled={generatingScorecard}
                        className="px-5 py-2.5 bg-black hover:bg-gray-800 text-white font-black rounded-xl text-xs transition flex items-center gap-2 shadow-md hover:shadow-lg cursor-pointer ring-2 ring-black/10"
                        title="View your official vertical blueprint scorecard before sharing"
                      >
                        <Eye size={15} className="text-amber-400" />
                        <span>{generatingScorecard ? "Generating Scorecard..." : "👁️ View & Share Scorecard"}</span>
                      </button>

                      {/* 2. Download High-Res Canvas Scorecard (9:16 WhatsApp Status) */}
                      <button
                        type="button"
                        onClick={downloadScorecardImage}
                        disabled={generatingScorecard}
                        className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-extrabold rounded-xl text-xs transition flex items-center gap-2 shadow-xs cursor-pointer"
                        title="Download 9:16 vertical scorecard formatted for WhatsApp Status and Instagram Stories"
                      >
                        <Download size={15} /> 
                        <span>📱 Download PNG</span>
                      </button>

                      {/* 3. WhatsApp Share */}
                      <a
                        href={getWhatsAppShareLink()}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </a>

                      {/* 3. LinkedIn Share */}
                      <a
                        href={getLinkedInShareLink()}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 bg-[#0A66C2] hover:bg-[#084e96] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      >
                        LinkedIn
                      </a>

                      {/* 4. Twitter / X Share */}
                      <a
                        href={getTwitterShareLink()}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      >
                        X (Twitter)
                      </a>

                      {/* 5. Copy Link */}
                      <button
                        onClick={copyChallengeLink}
                        className="px-4 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs"
                      >
                        <Copy size={14} /> {copiedLink ? "Link Copied! ✓" : "Copy Challenge Link"}
                      </button>
                    </div>
                  </div>

                  {/* ANSWERS & PHOTO REVIEW SECTION */}
                  <div className="mb-8 text-left">
                    <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-xs">
                      {/* Accordion Header */}
                      <button
                        onClick={() => setShowQuestionReview(!showQuestionReview)}
                        className="w-full flex items-center justify-between p-4 sm:p-5 bg-gradient-to-r from-gray-50 to-white hover:bg-gray-100/80 transition text-xs font-black text-gray-900 cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center text-xs shrink-0 shadow-xs">
                            {currentUser ? <BookOpen size={16} /> : <Lock size={15} className="text-amber-400" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black">Answers ({questions.length} Questions)</span>
                              {currentUser ? (
                                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-200">
                                  ✓ Member Access
                                </span>
                              ) : (
                                <span className="bg-amber-100 text-amber-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-amber-200 flex items-center gap-1">
                                  <Lock size={10} /> Members Only
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-medium text-gray-500 mt-0.5">
                              {currentUser 
                                ? "Click to view full photo comparisons, correct answers, and architectural tectonic clues."
                                : "Register or log in to view detailed photo solutions and correct answers."}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-gray-500 shrink-0">
                          <span className="text-[11px] font-bold hidden sm:inline">
                            {showQuestionReview ? "Hide Answers" : "View Answers"}
                          </span>
                          {showQuestionReview ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </div>
                      </button>

                      {showQuestionReview && (
                        <div className="p-4 sm:p-6 border-t border-gray-200 bg-gray-50/50">
                          {/* If user is NOT logged in: Show Registration / Login Paywall Card */}
                          {!currentUser ? (
                            <div className="bg-white rounded-2xl border-2 border-dashed border-gray-300 p-6 sm:p-8 text-center max-w-xl mx-auto shadow-sm">
                              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                                <Lock size={26} />
                              </div>
                              
                              <h4 className="text-base sm:text-lg font-black text-gray-900 mb-1">
                                Unlock Detailed Answers & Building Photo Solutions
                              </h4>
                              <p className="text-xs text-gray-600 leading-relaxed max-w-md mx-auto mb-5">
                                Full question-by-question architectural answers, high-resolution building photos, and tectonic clues are reserved for registered Trapped Into Architecture members.
                              </p>

                              {/* Perks */}
                              <div className="bg-gray-50 rounded-xl p-3.5 mb-5 text-left text-xs space-y-1.5 border border-gray-100">
                                <div className="flex items-center gap-2 text-gray-700 font-semibold">
                                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                                  <span>Side-by-side photo comparison for every landmark & masterwork</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-700 font-semibold">
                                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                                  <span>Curated tectonic clues, architect studio facts, and design years</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-700 font-semibold">
                                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                                  <span>Save your official score and claim your place on the verified leaderboard</span>
                                </div>
                              </div>

                              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    startQuizRegContext({
                                      entrySource: "scorecard_solutions",
                                      quizSlug: slug,
                                      quizTitle: quiz?.title || null,
                                      guestSessionId: guestId || null,
                                    });
                                    trackQuizRegStep("form_opened");
                                    window.dispatchEvent(new CustomEvent('openAuth', { detail: 'register' }));
                                  }}
                                  className="w-full sm:w-auto px-6 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer"
                                >
                                  Create Free Account
                                </button>
                                <button
                                  type="button"
                                  onClick={() => window.dispatchEvent(new CustomEvent('openAuth', { detail: 'login' }))}
                                  className="w-full sm:w-auto px-6 py-2.5 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-xl text-xs font-bold transition cursor-pointer"
                                >
                                  Log In
                                </button>
                              </div>
                              <p className="text-[10px] text-gray-400 mt-3">
                                100% Free for architecture students, graduates, and professionals.
                              </p>
                            </div>
                          ) : (
                            /* Registered Member: Full Question-by-Question Photo & Answer Review */
                            <div className="space-y-4">
                              {questions.map((q, idx) => {
                                const userAns = userAnswers[idx];
                                const correct = isAnswerCorrect(q, userAns);
                                const wasSkipped = skippedQuestions[idx];

                                return (
                                  <div 
                                    key={idx} 
                                    className={`bg-white rounded-2xl border p-4 sm:p-5 transition shadow-2xs ${
                                      correct ? "border-emerald-200 ring-1 ring-emerald-100" :
                                      wasSkipped ? "border-amber-200 ring-1 ring-amber-100" :
                                      "border-red-200 ring-1 ring-red-100"
                                    }`}
                                  >
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                                      
                                      {/* Building Image Thumbnail */}
                                      {q.media_url ? (
                                        <div 
                                          onClick={() => setZoomImageUrl({ url: q.media_url, title: q.correct_answer || "Building photo" })}
                                          className="md:col-span-4 rounded-xl overflow-hidden bg-slate-950 border border-gray-200 relative aspect-video sm:aspect-4/3 max-h-48 group cursor-pointer flex items-center justify-center shadow-2xs"
                                          title="Click to view full photo"
                                        >
                                          <img 
                                            referrerPolicy="no-referrer"
                                            src={q.media_url} 
                                            alt={q.question_text || "Building image"} 
                                            className="w-full h-full object-contain p-1 group-hover:scale-105 transition duration-300"
                                            onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                          />
                                          <div className="absolute top-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[9px] font-mono font-bold px-2 py-0.5 rounded-md">
                                            Q{idx + 1}
                                          </div>
                                        </div>
                                      ) : null}

                                      {/* Question Details & Answers */}
                                      <div className={q.media_url ? "md:col-span-8" : "md:col-span-12"}>
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                                              Question {idx + 1} of {questions.length}
                                            </span>
                                            {getQuestionDifficulty(q.correct_answer || q.question_text || "", q.accepted_aliases) === "master" ? (
                                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-100 text-blue-900 border border-blue-200 uppercase tracking-wide">
                                                Architecture Master • 300 pts
                                              </span>
                                            ) : (
                                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-100 text-amber-900 border border-amber-200 uppercase tracking-wide">
                                                Popular • 100 pts
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-2 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setReportTargetQ(q);
                                                setReportReason("Wrong or unclear image");
                                                setReportMessage("");
                                              }}
                                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 inline-flex items-center gap-1 transition cursor-pointer"
                                              title="Report an issue with this question"
                                            >
                                              <Flag size={10} /> Report
                                            </button>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                              correct ? "bg-emerald-100 text-emerald-800 border border-emerald-300" :
                                              wasSkipped ? "bg-amber-100 text-amber-800 border border-amber-300" :
                                              "bg-red-100 text-red-800 border border-red-300"
                                            }`}>
                                              {correct ? "✓ Correct" : wasSkipped ? "⏭ Skipped" : "✗ Incorrect"}
                                            </span>
                                          </div>
                                        </div>

                                        <h5 className="text-xs sm:text-sm font-bold text-gray-900 mb-3">
                                          {q.question_text}
                                        </h5>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mb-3">
                                          {/* User Answer */}
                                          <div className={`p-2.5 rounded-xl border ${
                                            correct 
                                              ? "bg-emerald-50/70 border-emerald-200 text-emerald-900" 
                                              : "bg-red-50/70 border-red-200 text-red-900"
                                          }`}>
                                            <span className="text-[10px] font-bold uppercase tracking-wider block opacity-75">
                                              Your Selection:
                                            </span>
                                            <strong className="font-black text-xs">
                                              {userAns || (wasSkipped ? "(Skipped)" : "(Unanswered)")}
                                            </strong>
                                          </div>

                                          {/* Correct Answer */}
                                          <div className="p-2.5 rounded-xl border bg-gray-50 border-gray-200 text-gray-900">
                                            <span className="text-[10px] font-bold uppercase tracking-wider block text-gray-500">
                                              Correct Answer:
                                            </span>
                                            <strong className="font-black text-xs text-emerald-700">
                                              {q.correct_answer}
                                            </strong>
                                          </div>
                                        </div>

                                        {/* Explanation / Clue */}
                                        {q.explanation_clue && (
                                          <div className="text-[11px] text-gray-600 bg-amber-50/60 p-2.5 rounded-xl border border-amber-200/60 flex items-start gap-1.5">
                                            <span className="text-amber-600 shrink-0">💡</span>
                                            <span><strong>Tectonic Fact:</strong> {q.explanation_clue}</span>
                                          </div>
                                        )}
                                        {(() => {
                                          const matchedCat =
                                            catalogMap[(q.media_url || "").toLowerCase().trim()] ||
                                            catalogMap[(q.correct_answer || "").toLowerCase().trim()];
                                          const baseName = matchedCat?.base_building_name;
                                          if (!baseName) return null;
                                          return (
                                            <div className="mt-2">
                                              <Link
                                                href={`/resources/landmarks/${slugifyLandmark(baseName)}`}
                                                target="_blank"
                                                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg transition"
                                              >
                                                <BookOpen size={12} />
                                                <span>Study {baseName} Guide &rarr;</span>
                                              </Link>
                                            </div>
                                          );
                                        })()}
                                      </div>

                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-center gap-3">
                    <button
                      onClick={() => {
                        setPlayAgainMode(gameMode);
                        setPlayAgainDiff(difficulty);
                        setPlayAgainCount(questionCountChoice || questions.length || 20);
                        setShowPlayAgainModal(true);
                      }}
                      className="px-5 py-2.5 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-sm hover:shadow"
                    >
                      <RotateCcw size={14} /> Play Again
                    </button>
                    <Link
                      href="/quizzes"
                      className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold rounded-xl transition border border-gray-300"
                    >
                      Browse Other Quizzes
                    </Link>
                  </div>
                </div>
              ) : !gameStarted ? (

                /* 2. PRE-GAME SETUP SCREEN */
                <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-10 shadow-sm text-center">
                  
                  {challengerName && challengerScore && (
                    <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-red-500/10 border-2 border-amber-400 text-left flex items-center gap-3.5">
                      <span className="text-3xl">⚔️</span>
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                          Challenge Received!
                        </p>
                        <p className="text-sm font-bold text-gray-900">
                          <span className="text-blue-600 underline font-black">{challengerName}</span> scored{" "}
                          <span className="font-mono text-amber-700 font-extrabold">{challengerScore} Points</span>
                          {challengerAccuracy ? ` (${challengerAccuracy}% Accuracy)` : ""} on {challengerDiff || "medium"} mode!
                        </p>
                        <p className="text-xs text-gray-500">Can you outscore them and win this challenge?</p>
                      </div>
                    </div>
                  )}

                  <div className="relative w-full h-48 sm:h-64 rounded-2xl mb-6 overflow-hidden bg-gradient-to-br from-gray-900 to-black border border-gray-200 shadow-xs flex items-center justify-center">
                    <img referrerPolicy="no-referrer"
                      src={quiz.cover_image || "/quizzes/fallingwater-kaufmann-residence.jpg"} 
                      alt={quiz.title} 
                      className="w-full h-full object-cover"
                      onError={(e) => { 
                        const target = e.target as HTMLImageElement;
                        target.src = "/quizzes/fallingwater-kaufmann-residence.jpg";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />
                    <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
                      <span className="px-3 py-1 bg-black/75 backdrop-blur-md text-amber-300 text-xs font-black rounded-full border border-amber-400/30">
                        ⚡ Tournament Ready
                      </span>
                      <span className="px-3 py-1 bg-white/90 backdrop-blur-md text-black text-xs font-bold rounded-full">
                        {allQuestionsPool.length || 65} Questions
                      </span>
                    </div>
                  </div>

                  <span className="px-3 py-1 bg-gray-100 text-gray-700 text-xs font-bold rounded-full uppercase tracking-wider">
                    {quiz.category}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-2 mb-2">
                    {quiz.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-gray-600 max-w-xl mx-auto leading-relaxed mb-6">
                    {quiz.description || "Test your architectural visual recall, beat the continuous countdown timer, and claim your spot on the official leaderboard."}
                  </p>

                  {/* PROMINENT QUICK START SECTION */}
                  <div className="bg-gradient-to-b from-amber-50/90 to-orange-50/40 border-2 border-amber-400 rounded-3xl p-6 sm:p-8 mb-6 text-center shadow-xs">
                    <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
                      <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 bg-black text-white rounded-full">
                        ⚡ Quick Start Recommended
                      </span>
                      <span className="text-xs font-bold text-amber-900 bg-amber-100/90 border border-amber-300 px-3 py-1 rounded-full">
                        {questionCountChoice} Questions &bull; {gameMode === "challenge" ? "Challenge Mode" : "Practice Mode"} &bull; {difficulty.toUpperCase()} ({getTimeEstimate(questionCountChoice, difficulty)})
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mb-5 max-w-md mx-auto">
                      Jump straight into the quiz challenge with tournament settings and earn your spot on the leaderboard.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={() => handleStartGame(difficulty, questionCountChoice, gameMode)}
                        disabled={preparingQuiz}
                        className="w-full sm:w-auto px-10 py-4 bg-black hover:bg-gray-800 disabled:opacity-75 text-white text-base font-extrabold rounded-2xl transition shadow-lg flex items-center justify-center gap-2.5 cursor-pointer"
                      >
                        {preparingQuiz ? (
                          <>
                            <span className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                            <span>Preparing Quiz Photos...</span>
                          </>
                        ) : (
                          <>
                            <Play size={18} fill="currentColor" />
                            <span>Quick Start Quiz</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRulesModal(true)}
                        className="w-full sm:w-auto px-5 py-4 bg-white hover:bg-gray-50 text-gray-900 text-xs font-bold rounded-2xl transition border border-gray-300 flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <BookOpen size={15} className="text-amber-500" />
                        <span>How to Play &amp; Rules</span>
                      </button>
                    </div>
                  </div>

                  {/* ADVANCED CUSTOMIZATION TOGGLE */}
                  <div className="border border-gray-200 rounded-2xl overflow-hidden mb-6 text-left">
                    <button
                      type="button"
                      onClick={() => setShowCustomOptions(!showCustomOptions)}
                      className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition text-xs font-bold text-gray-700 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <SlidersHorizontal size={14} className="text-gray-500" />
                        <span>Customize Game Options (Mode, Difficulty, Question Count)</span>
                      </span>
                      <ChevronDown size={16} className={`transition-transform duration-200 ${showCustomOptions ? 'rotate-180' : ''}`} />
                    </button>

                    {showCustomOptions && (
                      <div className="p-5 border-t border-gray-200 bg-white space-y-6 animate-in fade-in duration-150">
                        {/* Step 1: Select Game Mode (Challenge vs Practice) */}
                        <div>
                          <label className="block text-xs font-extrabold text-gray-900 uppercase tracking-wider mb-2">
                            1. Select Gameplay Mode:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                              onClick={() => setGameMode("challenge")}
                              className={`p-4 rounded-2xl border text-left transition ${
                                gameMode === "challenge" 
                                  ? "bg-amber-50/70 border-amber-500 shadow-xs ring-1 ring-amber-500" 
                                  : "bg-white border-gray-200 hover:border-gray-300"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                                  🏆 Challenge Mode
                                </p>
                                <span className="text-[10px] font-bold bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full uppercase">
                                  Official Leaderboard
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-gray-800 mt-1.5">Continuous Countdown & Speed Bonus</p>
                              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                                Total session countdown timer, no answers revealed during gameplay. Full scorecard & speed bonuses awarded upon submission.
                              </p>
                            </button>

                            <button
                              onClick={() => setGameMode("practice")}
                              className={`p-4 rounded-2xl border text-left transition ${
                                gameMode === "practice" 
                                  ? "bg-blue-50/70 border-blue-500 shadow-xs ring-1 ring-blue-500" 
                                  : "bg-white border-gray-200 hover:border-gray-300"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-extrabold text-blue-900 flex items-center gap-1.5">
                                  💡 Practice & Study Mode
                                </p>
                                <span className="text-[10px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full uppercase">
                                  Untimed Learning
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-gray-800 mt-1.5">Immediate Trivia & Clues</p>
                              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                                No timer pressure. Reveals correct answers and architectural clues immediately after each selection.
                              </p>
                            </button>
                          </div>
                        </div>

                        {/* Step 2 & 3: Daily Quiz Fixed Format OR Regular Difficulty & Round Length */}
                        {isDailyQuiz ? (
                          <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-black text-amber-950 uppercase tracking-wider">
                                  🏆 Weekly Challenge Rules ({getIstWeekLabel(activeDailyDate)} • Sun–Sat IST)
                                </p>
                                <p className="text-[11px] text-amber-900/90 font-semibold mt-0.5">
                                  15 Mixed Questions across All Quizzes • Medium Mode (300 PTS/Q) • {gameMode === "challenge" ? "7m 30s Timer (30s/Q)" : "Untimed Practice"}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/quizzes/${DAILY_QUIZ_SLUG}`}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                    activeDailyDate === todayIstDate
                                      ? "bg-black text-white border-black"
                                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  This Week
                                </Link>
                                <Link
                                  href={`/quizzes/${DAILY_QUIZ_SLUG}?date=${yesterdayIstDate}`}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition inline-flex items-center gap-1 ${
                                    activeDailyDate === yesterdayIstDate
                                      ? "bg-black text-white border-black"
                                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  <Calendar size={11} /> Last Week&apos;s Questions
                                </Link>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                        {/* Step 2: Select Difficulty Mode (3 Tiers: Easy, Medium, Hard) */}
                        <div>
                          <label className="block text-xs font-extrabold text-gray-900 uppercase tracking-wider mb-2">
                            2. Select Difficulty Mode:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setDifficulty("easy");
                                if (questionCountChoice > 20) setQuestionCountChoice(10);
                              }}
                              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                                difficulty === "easy" || difficulty === "popular"
                                  ? "bg-emerald-50/90 border-emerald-500 shadow-xs ring-2 ring-emerald-500/20" 
                                  : "bg-white border-gray-200 hover:border-gray-300"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                                  🟢 Easy Mode
                                </p>
                                <span className="text-[10px] font-black bg-emerald-200/80 text-emerald-900 px-2 py-0.5 rounded-full">
                                  150 PTS/Q
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-gray-800 mt-1">100% Popular Landmarks</p>
                              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                                Relaxed 30m Session • No Choice Shuffle • Clue deduction: -50 pts
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setDifficulty("medium");
                                if (questionCountChoice < 20) setQuestionCountChoice(20);
                              }}
                              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                                difficulty === "medium"
                                  ? "bg-amber-50/90 border-amber-500 shadow-xs ring-2 ring-amber-500/20" 
                                  : "bg-white border-gray-200 hover:border-gray-300"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-black text-amber-950 uppercase tracking-wider">
                                  🟡 Medium Mode
                                </p>
                                <span className="text-[10px] font-black bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full">
                                  300 PTS/Q
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-gray-800 mt-1">50-50 + Balanced Mix</p>
                              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                                Relaxed 30m Session • Shuffled Choices • Clue deduction: -100 pts
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDifficulty("hard")}
                              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                                difficulty === "hard" || difficulty === "master"
                                  ? "bg-purple-50/90 border-purple-600 shadow-xs ring-2 ring-purple-500/20" 
                                  : "bg-white border-gray-200 hover:border-gray-300"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-black text-purple-950 uppercase tracking-wider">
                                  🔴 Hard Mode
                                </p>
                                <span className="text-[10px] font-black bg-purple-200/80 text-purple-900 px-2 py-0.5 rounded-full">
                                  450 PTS/Q
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-gray-800 mt-1">Architecture Master Pool</p>
                              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                                Relaxed 30m Session • Sequential Clue Lock 🔒 • Clue deduction: -150 pts
                              </p>
                            </button>
                          </div>
                        </div>

                        {/* Step 3: Select Round Length (Strictly dynamically conditioned on selected difficulty) */}
                        <div>
                          <label className="block text-xs font-extrabold text-gray-900 uppercase tracking-wider mb-2">
                            3. Round Length (Questions):
                          </label>
                          <div className={`grid gap-3 ${
                            (() => {
                              const totalAvailable = allQuestionsPool.length > 0 ? allQuestionsPool.length : 60;
                              const isCompactPool = totalAvailable <= 35;
                              const isEasy = difficulty === "easy" || difficulty === "popular";
                              const isMedium = difficulty === "medium";
                              return isEasy ? "grid-cols-2" : (isMedium && !isCompactPool) ? "grid-cols-2" : "grid-cols-3";
                            })()
                          }`}>
                            {(() => {
                              const isEasy = difficulty === "easy" || difficulty === "popular";
                              const isMedium = difficulty === "medium";
                              const totalAvailable = allQuestionsPool.length > 0 ? allQuestionsPool.length : 60;
                              const isCompactPool = totalAvailable <= 35;

                              const countOptions = isEasy ? [
                                { count: 10, label: "10 Questions", time: getTimeEstimate(10, difficulty), desc: "100% Popular" },
                                { count: Math.min(20, totalAvailable), label: `${Math.min(20, totalAvailable)} Questions`, time: getTimeEstimate(Math.min(20, totalAvailable), difficulty), desc: "Popular + 50-50" }
                              ] : isMedium ? (
                                isCompactPool ? [
                                  { count: 10, label: "10 Questions", time: getTimeEstimate(10, difficulty), desc: "Popular & 50-50" },
                                  { count: 20, label: "20 Questions", time: getTimeEstimate(20, difficulty), desc: "All 50-50 + Split" },
                                  { count: totalAvailable, label: `All (${totalAvailable} Qs)`, time: getTimeEstimate(totalAvailable, difficulty), desc: "Full Master Roster" }
                                ] : [
                                  { count: 20, label: "20 Questions", time: getTimeEstimate(20, difficulty), desc: "All 50-50 + Split" },
                                  { count: 50, label: "50 Questions", time: getTimeEstimate(50, difficulty), desc: "Full Balanced Marathon" }
                                ]
                              ) : (
                                isCompactPool ? [
                                  { count: 10, label: "10 Questions", time: getTimeEstimate(10, difficulty), desc: "100% Master" },
                                  { count: 20, label: "20 Questions", time: getTimeEstimate(20, difficulty), desc: "100% Master" },
                                  { count: totalAvailable, label: `All (${totalAvailable} Qs)`, time: getTimeEstimate(totalAvailable, difficulty), desc: "Full Master Roster" }
                                ] : [
                                  { count: 10, label: "10 Questions", time: getTimeEstimate(10, difficulty), desc: "100% Master" },
                                  { count: 20, label: "20 Questions", time: getTimeEstimate(20, difficulty), desc: "100% Master" },
                                  { count: 50, label: "50 Questions", time: getTimeEstimate(50, difficulty), desc: "75% Master • 15% 50-50 • 10% Pop" }
                                ]
                              );

                              return countOptions.map(item => (
                                <button
                                  key={item.count}
                                  type="button"
                                  onClick={() => setQuestionCountChoice(item.count)}
                                  className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                                    questionCountChoice === item.count
                                      ? "bg-black text-white border-black shadow-xs font-bold"
                                      : "bg-white text-gray-800 border-gray-200 hover:border-gray-300"
                                  }`}
                                >
                                  <p className="text-xs font-bold">{item.label}</p>
                                  <p className={`text-[10px] mt-0.5 ${questionCountChoice === item.count ? "text-gray-300" : "text-gray-400"}`}>
                                    {gameMode === "challenge" ? `Time: ${item.time}` : "Untimed"}
                                  </p>
                                  <p className={`text-[9px] mt-0.5 font-medium ${questionCountChoice === item.count ? "text-amber-300" : "text-gray-500"}`}>
                                    {item.desc}
                                  </p>
                                </button>
                              ));
                            })()}
                          </div>
                        </div>
                          </>
                        )}

                        <div className="pt-2 text-center">
                          <button
                            onClick={() => handleStartGame()}
                            disabled={preparingQuiz}
                            className="w-full sm:w-auto px-8 py-3 bg-black hover:bg-gray-800 disabled:opacity-75 text-white text-sm font-extrabold rounded-2xl transition shadow-md flex items-center justify-center gap-2 mx-auto cursor-pointer"
                          >
                            {preparingQuiz ? (
                              <>
                                <span className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                                <span>Preparing Quiz Photos...</span>
                              </>
                            ) : (
                              <>
                                <Play size={15} fill="currentColor" />
                                <span>Start with Custom Settings</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (

                /* 3. ACTIVE QUESTION CARD WITH QUESTION PALETTE */
                <div className="bg-white rounded-2xl sm:rounded-3xl border-2 border-gray-200 p-3 sm:p-8 shadow-sm flex flex-col justify-between">
                  <div>

                    {/* STICKY EYE-CATCHING IN-GAME MOBILE HUD WITH ROUND CIRCULAR DIAL TIMER */}
                    <div className="md:hidden sticky top-2 z-30 flex flex-col p-2.5 mb-3 bg-slate-950/95 backdrop-blur-md text-white rounded-2xl shadow-xl border border-white/15">
                      {/* Top Depleting Countdown Progress Bar */}
                      {gameMode === "challenge" && (
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-2">
                          <div 
                            className={`h-full transition-all duration-1000 ${
                              !isQuestionReady
                                ? "bg-amber-400 animate-pulse"
                                : timerSeconds <= 30
                                ? "bg-red-500 animate-pulse"
                                : timerSeconds <= 60
                                ? "bg-amber-400"
                                : "bg-emerald-400"
                            }`}
                            style={{ width: `${Math.max(0, Math.min(100, (timerSeconds / totalAllottedTime) * 100))}%` }}
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            onClick={() => finishGame(false)}
                            className="text-[10px] font-black text-red-300 hover:text-white px-2 py-0.5 rounded-lg bg-red-950/80 border border-red-500/40 cursor-pointer"
                          >
                            ✕ Exit
                          </button>
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-200">
                            <span>Q {currentIndex + 1}/{questions.length}</span>
                            {qDiff === "master" || qDiff === "hard" ? (
                              <span className="text-[9px] font-black bg-blue-500/20 text-blue-300 px-1.5 py-0.2 rounded border border-blue-400/30">Master</span>
                            ) : (
                              <span className="text-[9px] font-black bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded border border-amber-400/30">100 pts</span>
                            )}
                          </div>
                        </div>

                        {/* PROMINENT ROUND CIRCULAR SVG COUNTDOWN DIAL (Mobile Focal Element) */}
                        {(() => {
                          const isPaused = !isQuestionReady;
                          const isCritical = timerSeconds <= 30;
                          const isWarn = timerSeconds <= 60;
                          const size = 58;
                          const stroke = 4.5;
                          const radius = (size - stroke) / 2;
                          const circ = 2 * Math.PI * radius;
                          const pct = gameMode === "challenge" && totalAllottedTime > 0
                            ? Math.max(0, Math.min(1, timerSeconds / totalAllottedTime))
                            : 1;
                          const offset = circ * (1 - pct);
                          const displayTime = gameMode === "challenge" ? formatTime(timerSeconds) : isTimerDisabled ? "∞" : formatTime(totalTimeElapsed);
                          const strokeColor = isPaused
                            ? "#f59e0b"
                            : isCritical
                            ? "#ef4444"
                            : isWarn
                            ? "#fbbf24"
                            : "#34d399";

                          return (
                            <div className="flex items-center gap-2">
                              {isPaused && (
                                <span className="text-[9px] font-black uppercase bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full animate-pulse">
                                  Paused
                                </span>
                              )}
                              <div
                                className={`relative rounded-full flex items-center justify-center bg-slate-900 shadow-lg shrink-0 ${
                                  isPaused
                                    ? "ring-2 ring-amber-400"
                                    : isCritical
                                    ? "ring-2 ring-red-500 animate-pulse shadow-red-500/40"
                                    : isWarn
                                    ? "ring-2 ring-amber-400/70"
                                    : "ring-2 ring-emerald-400/50"
                                }`}
                                style={{ width: size, height: size }}
                              >
                                <svg width={size} height={size} className="-rotate-90 block">
                                  <circle
                                    cx={size / 2}
                                    cy={size / 2}
                                    r={radius}
                                    fill="none"
                                    stroke="rgba(255,255,255,0.12)"
                                    strokeWidth={stroke}
                                  />
                                  <circle
                                    cx={size / 2}
                                    cy={size / 2}
                                    r={radius}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeWidth={stroke}
                                    strokeLinecap="round"
                                    strokeDasharray={circ}
                                    strokeDashoffset={offset}
                                    className="transition-all duration-700"
                                  />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                                  <span className={`text-[7px] font-black uppercase tracking-wider mb-0.5 ${
                                    isPaused ? "text-amber-300" : isCritical ? "text-red-300" : "text-emerald-300"
                                  }`}>
                                    {isPaused ? "PAUSED" : gameMode === "challenge" ? "TIME" : "ELAPSED"}
                                  </span>
                                  <span className="text-[11px] font-black font-mono text-white tracking-tight">
                                    {displayTime}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    
                    {/* CONTINUOUS COUNTDOWN TIMER & HEADER (Desktop - Distinct Round Circular Dial) */}
                    <div className="hidden md:flex items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-100 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-gray-500">
                          Question {currentIndex + 1} of {questions.length}
                        </span>

                        {qDiff === "master" || qDiff === "hard" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-900 flex items-center gap-1 border border-blue-200 uppercase tracking-wide">
                            Architecture Master • 300 pts
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 flex items-center gap-1 border border-amber-200 uppercase tracking-wide">
                            Popular • 100 pts
                          </span>
                        )}

                        {gameMode === "practice" && (
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-[10px] font-extrabold">
                            💡 Practice Mode
                          </span>
                        )}
                      </div>

                      {/* ROUND CIRCULAR COUNTDOWN DIAL (Desktop) */}
                      <div className="flex items-center gap-3">
                        {gameMode === "challenge" ? (
                          (() => {
                            const isPaused = !isQuestionReady;
                            const isCritical = timerSeconds <= 30;
                            const isWarn = timerSeconds <= 60;
                            const size = 68;
                            const stroke = 5;
                            const radius = (size - stroke) / 2;
                            const circ = 2 * Math.PI * radius;
                            const pct = totalAllottedTime > 0
                              ? Math.max(0, Math.min(1, timerSeconds / totalAllottedTime))
                              : 1;
                            const offset = circ * (1 - pct);
                            const strokeColor = isPaused
                              ? "#f59e0b"
                              : isCritical
                              ? "#ef4444"
                              : isWarn
                              ? "#fbbf24"
                              : "#34d399";

                            return (
                              <div className="flex items-center gap-2.5">
                                {isPaused && (
                                  <span className="text-[10px] font-sans font-black bg-amber-200 text-amber-950 px-2.5 py-1 rounded-full uppercase border border-amber-400 animate-pulse">
                                    ⏸ Paused • Loading Photo
                                  </span>
                                )}
                                <div
                                  className={`relative rounded-full flex items-center justify-center bg-slate-950 shadow-lg shrink-0 ${
                                    isPaused
                                      ? "ring-2 ring-amber-400"
                                      : isCritical
                                      ? "ring-4 ring-red-500/50 animate-pulse"
                                      : isWarn
                                      ? "ring-2 ring-amber-400"
                                      : "ring-2 ring-emerald-400/50"
                                  }`}
                                  style={{ width: size, height: size }}
                                  title="Remaining Challenge Time"
                                >
                                  <svg width={size} height={size} className="-rotate-90 block">
                                    <circle
                                      cx={size / 2}
                                      cy={size / 2}
                                      r={radius}
                                      fill="none"
                                      stroke="rgba(255,255,255,0.12)"
                                      strokeWidth={stroke}
                                    />
                                    <circle
                                      cx={size / 2}
                                      cy={size / 2}
                                      r={radius}
                                      fill="none"
                                      stroke={strokeColor}
                                      strokeWidth={stroke}
                                      strokeLinecap="round"
                                      strokeDasharray={circ}
                                      strokeDashoffset={offset}
                                      className="transition-all duration-700"
                                    />
                                  </svg>
                                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                                    <span className={`text-[8px] font-black uppercase tracking-wider mb-0.5 ${
                                      isPaused ? "text-amber-300" : isCritical ? "text-red-300" : "text-emerald-300"
                                    }`}>
                                      {isPaused ? "PAUSED" : "TIME LEFT"}
                                    </span>
                                    <span className="text-xs font-black font-mono text-white tracking-tight">
                                      {formatTime(timerSeconds)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })()
                        ) : isTimerDisabled ? (
                          <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-full text-xs font-bold shadow-2xs">
                            <Crown size={12} className="text-amber-600" />
                            <span>♾️ Untimed Study Mode</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-mono font-bold">
                              <Clock size={12} className={!isQuestionReady ? "text-amber-600 animate-spin" : "text-gray-400"} />
                              <span>{formatTime(totalTimeElapsed)}</span>
                              {!isQuestionReady && (
                                <span className="text-[10px] font-sans font-bold text-amber-700 bg-amber-200/60 px-1.5 py-0.5 rounded-full ml-1">
                                  Paused
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                if (isGoldTier) {
                                  setIsTimerDisabled(true);
                                } else {
                                  setShowGoldModal(true);
                                }
                              }}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/10 via-orange-500/15 to-amber-500/10 hover:from-amber-500/20 hover:to-orange-500/20 border border-amber-400/50 text-amber-900 text-[10px] font-bold transition cursor-pointer shadow-2xs animate-pulse"
                              title="Click to remove timer for untimed practice"
                            >
                              <Crown size={12} className="text-amber-600 shrink-0" />
                              <span className="font-extrabold hover:underline">Want untimed study? Remove Timer</span>
                              <span className="px-1.5 py-0.2 bg-amber-300 text-amber-950 rounded font-black text-[9px] uppercase">Gold</span>
                            </button>
                          </div>
                        )}

                        <button
                          onClick={() => finishGame(false)}
                          className="text-[11px] font-extrabold text-red-600 hover:text-red-700 hover:bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 transition cursor-pointer"
                        >
                          Finish Quiz
                        </button>
                      </div>
                    </div>

                    {/* MOBILE QUESTION PALETTE TOGGLE */}
                    <div className="md:hidden mb-2.5">
                      <button
                        type="button"
                        onClick={() => setShowMobilePalette(!showMobilePalette)}
                        className="w-full py-1.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold flex items-center justify-between border border-gray-200 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <span>📋</span> Question Palette ({currentIndex + 1}/{questions.length})
                        </span>
                        <span className="text-[10px] text-gray-500 font-semibold">
                          {showMobilePalette ? "Hide Palette ▲" : "Jump to Question ▼"}
                        </span>
                      </button>
                      {showMobilePalette && (
                        <div className="mt-2 p-2 bg-gray-50 rounded-xl border border-gray-200 flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                          {questions.map((q, idx) => {
                            const isCurrent = currentIndex === idx;
                            const hasAnswer = !!userAnswers[idx];
                            const isSkipped = skippedQuestions[idx];

                            let btnClass = "bg-white text-gray-700 border-gray-300";
                            if (hasAnswer) btnClass = "bg-slate-900 text-white border-slate-900 font-bold";
                            else if (isSkipped) btnClass = "bg-amber-100 text-amber-900 border-amber-400 font-bold";
                            if (isCurrent) btnClass += " ring-2 ring-blue-600 font-black";

                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  jumpToQuestion(idx);
                                  setShowMobilePalette(false);
                                }}
                                className={`w-7 h-7 rounded-lg text-[10px] border flex items-center justify-center shrink-0 cursor-pointer ${btnClass}`}
                              >
                                {idx + 1}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* QUESTION NAVIGATION PALETTE (Answered, Skipped, Unvisited, Current - Desktop) */}
                    <div className="hidden md:block mb-5 p-3.5 bg-gray-50 rounded-2xl border border-gray-200">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-gray-500 uppercase tracking-wider mb-2.5">
                        <span className="flex items-center gap-1.5 text-gray-700">
                          <span>📋</span> Question Palette ({currentIndex + 1}/{questions.length})
                        </span>
                        <div className="flex items-center gap-3 font-semibold text-[10px]">
                          <span className="flex items-center gap-1.5 text-gray-800">
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block" /> Answered
                          </span>
                          <span className="flex items-center gap-1.5 text-amber-800">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Skipped
                          </span>
                          <span className="flex items-center gap-1.5 text-gray-500">
                            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-300 inline-block" /> Unvisited
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                        {questions.map((q, idx) => {
                          const isCurrent = currentIndex === idx;
                          const hasAnswer = !!userAnswers[idx];
                          const isSkipped = skippedQuestions[idx];

                          let btnClass = "bg-white text-gray-700 border-gray-300 hover:border-gray-500 font-semibold";
                          if (hasAnswer) {
                            btnClass = "bg-slate-900 text-white border-slate-900 font-black shadow-xs";
                          } else if (isSkipped) {
                            btnClass = "bg-amber-100 text-amber-900 border-amber-400 font-bold";
                          }

                          if (isCurrent) {
                            btnClass += " ring-2 ring-blue-600 ring-offset-1 scale-105 z-10 font-black";
                          }

                          return (
                            <button
                              key={idx}
                              onClick={() => jumpToQuestion(idx)}
                              className={`w-7 h-7 rounded-lg text-[11px] border flex items-center justify-center transition shrink-0 cursor-pointer ${btnClass}`}
                              title={`Question ${idx + 1}: ${hasAnswer ? "Answered" : isSkipped ? "Skipped" : "Unvisited"}`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Question Prompt & Pinned Header Clue Ribbon (Option C) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                      <h2 className="text-base sm:text-lg font-black text-gray-900 leading-snug flex-1">
                        {currentQ.question_text}
                      </h2>

                      {/* CLUE RIBBON BUTTONS (Option C: Pinned Header Ribbon - Dynamic Context-Aware & Strict Hard Lock) */}
                      {(() => {
                        const cluesInfo = getQuestionClues(currentQ);
                        const isHard = difficulty === "hard" || difficulty === "master";
                        const clue1Revealed = Boolean(unlockedClues[currentIndex]?.location);
                        const clue2Revealed = Boolean(unlockedClues[currentIndex]?.architect);
                        const clue2Locked = isHard && !clue1Revealed;
                        const deduction = getGameDifficultyClueDeduction(difficulty);

                        return (
                          <div className="flex items-center gap-2 shrink-0">
                            {/* Clue 1: Location */}
                            <button
                              type="button"
                              onClick={() => handleUnlockClue("location")}
                              disabled={clue1Revealed}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs ${
                                clue1Revealed
                                  ? "bg-blue-100 text-blue-900 border border-blue-300 font-extrabold cursor-default"
                                  : "bg-blue-50 hover:bg-blue-100 text-blue-950 border border-blue-200 cursor-pointer"
                              }`}
                              title={`Reveal ${cluesInfo.clue1.label} (-${deduction} pts)`}
                            >
                              <span>{cluesInfo.clue1.icon}</span>
                              <span>{clue1Revealed ? cluesInfo.clue1.revealedLabel : cluesInfo.clue1.label}</span>
                              {!clue1Revealed && (
                                <span className="text-[10px] text-blue-700 font-extrabold bg-blue-100 px-1.5 py-0.2 rounded-md">
                                  -{deduction} pts
                                </span>
                              )}
                            </button>

                            {/* Clue 2: Architect (Strict Lock on Hard Mode) */}
                            <button
                              type="button"
                              onClick={() => {
                                if (clue2Locked) return;
                                handleUnlockClue("architect");
                              }}
                              disabled={clue2Revealed || clue2Locked}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs ${
                                clue2Revealed
                                  ? "bg-purple-100 text-purple-900 border border-purple-300 font-extrabold cursor-default"
                                  : clue2Locked
                                  ? "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed opacity-75"
                                  : "bg-purple-50 hover:bg-purple-100 text-purple-950 border border-purple-200 cursor-pointer"
                              }`}
                              title={
                                clue2Locked 
                                  ? "🔒 Locked: On Hard Mode, reveal Clue 1 (Location) first!" 
                                  : `Reveal ${cluesInfo.clue2.label} (-${deduction} pts)`
                              }
                            >
                              <span>{clue2Locked ? "🔒" : cluesInfo.clue2.icon}</span>
                              <span>{clue2Revealed ? cluesInfo.clue2.revealedLabel : clue2Locked ? "Clue 2 (Locked)" : cluesInfo.clue2.label}</span>
                              {!clue2Revealed && (
                                <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-md ${
                                  clue2Locked ? "text-gray-500 bg-gray-200" : "text-purple-700 bg-purple-100"
                                }`}>
                                  -{deduction} pts
                                </span>
                              )}
                            </button>

                            {/* Global Report Question Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setReportTargetQ(currentQ);
                                setReportReason("Wrong or unclear image");
                                setReportMessage("");
                              }}
                              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition inline-flex items-center gap-1 cursor-pointer"
                              title="Report an issue with this question, photo, answer, or clue"
                            >
                              <Flag size={12} />
                              <span className="hidden sm:inline">Report</span>
                            </button>
                          </div>
                        );
                      })()}
                    </div>

                    {/* REVEALED CLUES DISPLAY (Positioned above photo, 100% visible, zero photo obstruction!) */}
                    {(() => {
                      const cluesInfo = getQuestionClues(currentQ);
                      const showClue1 = Boolean(unlockedClues[currentIndex]?.location);
                      const showClue2 = Boolean(unlockedClues[currentIndex]?.architect);
                      if (!showClue1 && !showClue2) return null;

                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 animate-in fade-in slide-in-from-top-1 duration-150">
                          {showClue1 && (
                            <div className="p-3 bg-blue-50/90 border border-blue-200 rounded-xl flex items-center gap-2 text-xs font-bold text-blue-950 shadow-2xs">
                              <span className="text-base">{cluesInfo.clue1.icon}</span>
                              <div>
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 block">{cluesInfo.clue1.bannerTitle}</span>
                                <span>{cluesInfo.clue1.text}</span>
                              </div>
                            </div>
                          )}
                          {showClue2 && (
                            <div className="p-3 bg-purple-50/90 border border-purple-200 rounded-xl flex items-center gap-3 text-xs font-bold text-purple-950 shadow-2xs">
                              {cluesInfo.clue2.isPhoto && cluesInfo.clue2.text ? (
                                <div className="flex items-center gap-3 w-full">
                                  <div 
                                    className="relative w-16 h-14 sm:w-20 sm:h-16 rounded-lg overflow-hidden bg-slate-900 shrink-0 cursor-pointer border border-purple-300 group select-none"
                                    onMouseDown={() => setPressedZoomImage(cluesInfo.clue2.text)}
                                    onMouseUp={() => setPressedZoomImage(null)}
                                    onMouseLeave={() => setPressedZoomImage(null)}
                                    onTouchStart={() => setPressedZoomImage(cluesInfo.clue2.text)}
                                    onTouchEnd={() => setPressedZoomImage(null)}
                                  >
                                    <img key={`clue2-img-${currentIndex}-${cluesInfo.clue2.text}`} src={cluesInfo.clue2.text} alt="Building Clue" className="w-full h-full object-cover" />
                                    <span className="absolute bottom-0.5 right-0.5 bg-black/80 text-[8px] text-white px-1 py-0.2 rounded font-bold">Zoom</span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 block">{cluesInfo.clue2.bannerTitle}</span>
                                    <span className="text-xs text-purple-900 font-bold block">{(cluesInfo.clue2 as any).revealedSubtext || cluesInfo.clue2.revealedLabel || cluesInfo.clue2.label}</span>
                                    <span className="text-[10px] text-purple-700 font-medium">Press &amp; hold photo to zoom details</span>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <span className="text-base">{cluesInfo.clue2.icon}</span>
                                  <div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 block">{cluesInfo.clue2.bannerTitle}</span>
                                    <span>{cluesInfo.clue2.text}</span>
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Active Question Content: Distinct 4-Photo Choice Grid for Visual Recognition Quiz */}
                    {(() => {
                      const currentEffectiveSlug = getEffectiveQuizSlug(currentQ);
                      const isVisualRecognition = 
                        currentEffectiveSlug === "visual-recognition-match-architect-building-photo" || 
                        currentEffectiveSlug === "architects-oeuvre-pair-the-masterpieces";

                      if (isVisualRecognition && currentQ.question_type === "choose" && currentQ.options) {
                        return (
                          <div className="mb-6">
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5">
                                <span>🏛️ Inspect the 4 building photos below and choose the matching design:</span>
                              </p>
                              <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md hidden sm:inline-block">
                                💡 Press &amp; hold any photo to zoom
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:gap-4">
                              {currentQ.options.map((opt, optIdx) => {
                                const isSelected = userAnswers[currentIndex] === opt;
                                const showPracticeCorrect = gameMode === "practice" && practiceFeedback[currentIndex]?.isSubmitted && opt === currentQ.correct_answer;
                                const showPracticeWrong = gameMode === "practice" && practiceFeedback[currentIndex]?.isSubmitted && isSelected && !practiceFeedback[currentIndex]?.isCorrect;
                                const optPhoto = opt;
                                const bInfo = catalogMap[opt.toLowerCase().trim()];

                                let cardClass = "border-gray-200 hover:border-gray-400 bg-white hover:bg-gray-50/50";
                                if (isSelected) {
                                  cardClass = "border-black ring-2 ring-black bg-gray-50 shadow-md";
                                }
                                if (showPracticeCorrect) {
                                  cardClass = "border-emerald-500 ring-2 ring-emerald-500 bg-emerald-50/60 shadow-sm";
                                } else if (showPracticeWrong) {
                                  cardClass = "border-red-500 ring-2 ring-red-500 bg-red-50/60 shadow-sm";
                                }

                                return (
                                  <div
                                    key={optIdx}
                                    onClick={() => handleSelectAnswer(opt)}
                                    className={`rounded-2xl border-2 p-2 sm:p-2.5 flex flex-col justify-between transition cursor-pointer shadow-xs group select-none ${cardClass}`}
                                  >
                                    {/* Option Photo Container with Press-and-Hold Zoom */}
                                    <div
                                      className="relative w-full aspect-4/3 rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center cursor-pointer"
                                      onMouseDown={() => setPressedZoomImage(optPhoto)}
                                      onMouseUp={() => setPressedZoomImage(null)}
                                      onMouseLeave={() => setPressedZoomImage(null)}
                                      onTouchStart={() => setPressedZoomImage(optPhoto)}
                                      onTouchEnd={() => setPressedZoomImage(null)}
                                    >
                                      <img
                                        referrerPolicy="no-referrer"
                                        src={optPhoto}
                                        alt={`Choice ${String.fromCharCode(65 + optIdx)}`}
                                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                                        draggable={false}
                                        onLoad={() => {
                                          loadedImagesRef.current.add(optPhoto);
                                        }}
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).style.opacity = "0.25";
                                        }}
                                      />
                                      <div className={`absolute top-2 left-2 w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 border ${
                                        isSelected ? "bg-black text-white border-black" : "bg-black/75 text-white border-white/20 backdrop-blur-xs"
                                      }`}>
                                        {String.fromCharCode(65 + optIdx)}
                                      </div>
                                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold backdrop-blur-xs flex items-center gap-1 opacity-70 group-hover:opacity-100 transition pointer-events-none">
                                        <ZoomIn size={10} /> Hold to Zoom
                                      </div>
                                      {isSelected && (
                                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black text-white flex items-center justify-center shadow">
                                          <Check size={14} />
                                        </div>
                                      )}
                                      {showPracticeCorrect && (
                                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                                          <CheckCircle2 size={16} />
                                        </div>
                                      )}
                                      {showPracticeWrong && (
                                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow">
                                          <XCircle size={16} />
                                        </div>
                                      )}
                                    </div>

                                    {/* Reveal building name when submitted in practice mode */}
                                    {(showPracticeCorrect || showPracticeWrong) && bInfo?.building_name && (
                                      <div className="pt-2 px-1 text-center">
                                        <span className="text-xs font-extrabold text-gray-900 block truncate">
                                          {bInfo.building_name}
                                        </span>
                                        {bInfo.city && (
                                          <span className="text-[10px] text-gray-500 block truncate">
                                            {bInfo.city}, {bInfo.country}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      // Standard Quiz Layout: Left Question Image + Right Answer Options
                      // For Architect's Portfolio, prompt photo is strictly withheld (revealed only in Clue 2) to avoid direct giveaway
                      const isPortfolioQuiz = getEffectiveQuizSlug(currentQ) === "architects-portfolio-match-celebrated-project-name";
                      const showPromptPhoto = Boolean(currentQ.media_url) && !isPortfolioQuiz;

                      return (
                        <div className={`grid grid-cols-1 ${showPromptPhoto ? 'md:grid-cols-12 gap-5' : 'gap-4'} mb-6 items-stretch`}>
                          
                          {/* Left: Question Architectural Photo (Matches height of answers, un-cropped natural aspect ratio) */ }
                          {showPromptPhoto && (
                            <div key={`photo-col-${currentQ.id || currentIndex}-${currentQ.media_url}`} className="md:col-span-5 flex flex-col mb-3 md:mb-0">
                              <div 
                                key={`photo-box-${currentQ.id || currentIndex}-${currentQ.media_url}`}
                                className="relative rounded-2xl overflow-hidden border border-gray-200 bg-slate-950 flex items-center justify-center shadow-xs group flex-1 min-h-[130px] max-h-[175px] md:min-h-[230px] md:max-h-[380px] p-1.5 sm:p-2 select-none"
                              >
                                {/* DEDICATED ZOOM BUTTON (Never interferes with scrolling!) */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setZoomImageUrl({ url: currentQ.media_url, title: currentQ.question_text || "Architectural Landmark" });
                                  }}
                                  className="absolute top-2 right-2 z-20 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-white text-[10px] font-bold flex items-center gap-1.5 shadow-md border border-white/20 transition cursor-pointer"
                                  title="Zoom photo details"
                                >
                                  <ZoomIn size={12} className="text-amber-400" />
                                  <span>Zoom Photo</span>
                                </button>

                                {!imageLoaded && !imageLoadError && (
                                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/95 text-gray-300 z-10 p-4 text-center">
                                    <span className="w-8 h-8 rounded-full border-3 border-amber-400 border-t-transparent animate-spin mb-2.5"></span>
                                    <span className="text-xs font-bold text-white tracking-wide">Loading photo...</span>
                                    <span className="text-[11px] font-mono text-amber-300 font-bold mt-1 bg-amber-950/70 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                                      ⏱️ Timer is paused until photo appears
                                    </span>
                                  </div>
                                )}
                                {imageLoadError ? (
                                  <div className="flex flex-col items-center justify-center p-6 text-center text-gray-300 z-10">
                                    <span className="text-3xl mb-2">🏛️</span>
                                    <p className="text-xs font-bold text-white mb-1">Architectural Visual Reference</p>
                                    <p className="text-[11px] text-gray-400 font-mono mb-3">Photo temporarily unavailable on network</p>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setImageLoadError(false);
                                        setImageLoaded(false);
                                      }}
                                      className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-black rounded-lg transition shadow-xs"
                                    >
                                      Reload Image
                                    </button>
                                  </div>
                                ) : (
                                  <img 
                                    ref={questionImgRef}
                                    key={`photo-img-${currentQ.id || currentIndex}-${currentQ.media_url}`}
                                    referrerPolicy="no-referrer"
                                    src={currentQ.media_url} 
                                    alt="Question photo" 
                                    className={`w-full h-full object-contain transition-transform duration-200 group-hover:scale-[1.02] ${imageLoaded ? "opacity-100" : "opacity-0"}`}
                                    onLoad={() => handleImageLoaded(currentQ.media_url)}
                                    onError={() => {
                                      setImageLoadError(true);
                                      handleImageLoaded();
                                    }}
                                  />
                                )}
                              </div>
                            </div>
                          )}

                          {/* Right: Answer Choices (Height-matched alongside photo or full 2-col width when photo is withheld) */}
                          <div className={`${showPromptPhoto ? 'md:col-span-7' : 'w-full'} flex flex-col justify-center`}>
                            {currentQ.question_type === "choose" && currentQ.options && (
                              <div className={`grid grid-cols-1 ${showPromptPhoto ? 'gap-2.5' : 'sm:grid-cols-2 gap-3'} transition-opacity duration-200 ${!isQuestionReady ? "opacity-60 pointer-events-none" : "opacity-100"}`}>
                                {currentQ.options.map((opt, optIdx) => {
                                  const isSelected = userAnswers[currentIndex] === opt;
                                  const showPracticeCorrect = gameMode === "practice" && practiceFeedback[currentIndex]?.isSubmitted && opt === currentQ.correct_answer;
                                  const showPracticeWrong = gameMode === "practice" && practiceFeedback[currentIndex]?.isSubmitted && isSelected && !practiceFeedback[currentIndex]?.isCorrect;

                                  let optionClass = "bg-white border-gray-200 hover:border-gray-400 hover:bg-gray-50/60 text-gray-800";
                                  if (isSelected) {
                                    optionClass = "bg-black text-white border-black shadow-xs font-bold";
                                  }
                                  if (showPracticeCorrect) {
                                    optionClass = "bg-emerald-50 border-emerald-500 text-emerald-900 font-bold ring-1 ring-emerald-500";
                                  } else if (showPracticeWrong) {
                                    optionClass = "bg-red-50 border-red-500 text-red-900 font-bold ring-1 ring-red-500";
                                  }

                                  return (
                                    <button
                                      key={optIdx}
                                      onClick={() => handleSelectAnswer(opt)}
                                      disabled={!isQuestionReady}
                                      className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border text-left text-xs sm:text-sm transition flex items-center justify-between cursor-pointer shadow-2xs ${optionClass}`}
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <span className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center shrink-0 border ${
                                          isSelected ? "bg-white text-black border-white" : "bg-gray-100 text-gray-600 border-gray-200"
                                        }`}>
                                          {String.fromCharCode(65 + optIdx)}
                                        </span>
                                        <span className="font-semibold truncate">{opt}</span>
                                      </div>
                                      {isSelected && <Check size={16} className="shrink-0" />}
                                      {showPracticeCorrect && <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />}
                                      {showPracticeWrong && <XCircle size={16} className="text-red-600 shrink-0" />}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Fill Up / Missing Letters */}
                            {currentQ.question_type !== "choose" && (
                              <div className={`transition-opacity duration-200 ${!isQuestionReady ? "opacity-60 pointer-events-none" : "opacity-100"}`}>
                                <form 
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    if (fillInput.trim()) handleSelectAnswer(fillInput.trim());
                                  }}
                                  className="flex gap-2"
                                >
                              <input 
                                type="text"
                                placeholder="Type the exact name or architect..."
                                value={fillInput}
                                disabled={!isQuestionReady}
                                onChange={(e) => setFillInput(e.target.value)}
                                className="flex-1 px-4 py-3 border border-gray-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-black bg-white"
                              />
                              <button
                                type="submit"
                                disabled={!fillInput.trim() || !isQuestionReady}
                                className="px-5 py-3 bg-black hover:bg-gray-800 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                              >
                                Save
                              </button>
                            </form>
                          </div>
                        )}
                      </div>

                    </div>
                  );
                })()}

                    {/* PRACTICE MODE IMMEDIATE TRIVIA FEEDBACK */}
                    {gameMode === "practice" && practiceFeedback[currentIndex]?.isSubmitted && (
                      <div className={`p-4 rounded-2xl border mb-6 text-xs transition ${
                        practiceFeedback[currentIndex].isCorrect
                          ? "bg-emerald-50/70 border-emerald-300 text-emerald-900" 
                          : "bg-red-50/70 border-red-300 text-red-900"
                      }`}>
                        <p className="font-bold flex items-center gap-1.5 mb-1">
                          {practiceFeedback[currentIndex].isCorrect ? (
                            <>🎉 Correct! (+{getQuestionBasePoints(currentQ)} Point{getQuestionBasePoints(currentQ) > 1 ? "s" : ""})</>
                          ) : (
                            <>❌ The correct answer is: <strong>{currentQ.correct_answer}</strong></>
                          )}
                        </p>
                        {currentQ.explanation_clue && (
                          <p className="text-[11px] text-gray-700 italic mt-1 leading-relaxed">
                            💡 {currentQ.explanation_clue}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* NAVIGATION CONTROLS: PREVIOUS, SKIP, NEXT & SUBMIT */}
                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => jumpToQuestion(currentIndex - 1)}
                      disabled={currentIndex === 0}
                      className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-30 text-gray-800 text-xs font-bold rounded-xl transition flex items-center gap-1.5 border border-gray-200"
                    >
                      <ArrowLeft size={14} /> Previous
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleSkipQuestion}
                        className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold rounded-xl transition flex items-center gap-1.5 border border-amber-200"
                      >
                        <SkipForward size={14} /> Skip
                      </button>

                      {currentIndex + 1 < questions.length ? (
                        <button
                          onClick={() => jumpToQuestion(currentIndex + 1)}
                          className="px-5 py-2.5 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm"
                        >
                          Next <ArrowRight size={14} />
                        </button>
                      ) : (
                        <button
                          onClick={() => finishGame(false)}
                          className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl transition flex items-center gap-1.5 shadow-sm"
                        >
                          Submit Quiz <Trophy size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              )}

              {/* MOBILE-FIRST POST-GAME ORDER (Scorecard -> Leaderboard -> Other Quizzes -> Explore Portals) */}
              {isGameOver && (
                <div className="lg:hidden flex flex-col gap-6 mb-2">
                  {renderLeaderboard()}
                  {renderOtherQuizzes()}
                </div>
              )}

              {/* 4. EXPLORE MORE ARCHITECTURE PORTALS (Colorful engaging cards - Hidden during active gameplay) */}
              {(!gameStarted || isGameOver) && (
                <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                      <Sparkles size={16} className="text-amber-500" /> Explore More Architecture Portals
                    </h3>
                    <span className="text-xs text-gray-400 font-medium">Careers &amp; Portals</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <Link 
                      href="/jobs" 
                      className="p-4 rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/60 via-indigo-50/30 to-white hover:border-blue-600 hover:shadow-md transition group flex flex-col justify-between"
                    >
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center text-lg font-bold mb-3 shadow-xs">
                          💼
                        </div>
                        <h4 className="text-sm font-black text-gray-900 group-hover:text-blue-600 transition">
                          Architecture Jobs
                        </h4>
                        <p className="text-[11px] text-gray-600 mt-1 leading-normal">
                          Browse active openings for Junior, Senior &amp; Project Architects across India.
                        </p>
                      </div>
                      <span className="text-[11px] font-black text-blue-700 mt-3 flex items-center gap-1 group-hover:translate-x-1 transition">
                        Explore Jobs →
                      </span>
                    </Link>

                    <Link 
                      href="/internships" 
                      className="p-4 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 via-teal-50/30 to-white hover:border-emerald-600 hover:shadow-md transition group flex flex-col justify-between"
                    >
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-lg font-bold mb-3 shadow-xs">
                          🎓
                        </div>
                        <h4 className="text-sm font-black text-gray-900 group-hover:text-emerald-600 transition">
                          Architecture Internships
                        </h4>
                        <p className="text-[11px] text-gray-600 mt-1 leading-normal">
                          Find verified architecture student internships, traineeships &amp; practical training.
                        </p>
                      </div>
                      <span className="text-[11px] font-black text-emerald-700 mt-3 flex items-center gap-1 group-hover:translate-x-1 transition">
                        View Internships →
                      </span>
                    </Link>

                    <Link 
                      href="/companies" 
                      className="p-4 rounded-2xl border border-purple-200/80 bg-gradient-to-br from-purple-50/60 via-pink-50/30 to-white hover:border-purple-600 hover:shadow-md transition group flex flex-col justify-between"
                    >
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center text-lg font-bold mb-3 shadow-xs">
                          🏢
                        </div>
                        <h4 className="text-sm font-black text-gray-900 group-hover:text-purple-600 transition">
                          Design Firms &amp; Studios
                        </h4>
                        <p className="text-[11px] text-gray-600 mt-1 leading-normal">
                          Discover top architectural practices, verified studios, and office cultures.
                        </p>
                      </div>
                      <span className="text-[11px] font-black text-purple-700 mt-3 flex items-center gap-1 group-hover:translate-x-1 transition">
                        View Firms →
                      </span>
                    </Link>

                    <Link 
                      href="/practice-exams" 
                      className="p-4 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-white hover:border-amber-600 hover:shadow-md transition group flex flex-col justify-between"
                    >
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-amber-500 text-amber-950 flex items-center justify-center text-lg font-bold mb-3 shadow-xs">
                          📝
                        </div>
                        <h4 className="text-sm font-black text-gray-900 group-hover:text-amber-700 transition">
                          Practice Exams &amp; More
                        </h4>
                        <p className="text-[11px] text-gray-600 mt-1 leading-normal">
                          GATE Architecture mock tests, study materials, and many new portals to come.
                        </p>
                      </div>
                      <span className="text-[11px] font-black text-amber-800 mt-3 flex items-center gap-1 group-hover:translate-x-1 transition">
                        Start Prep →
                      </span>
                    </Link>
                  </div>
                </div>
              )}

            </div>

            {/* RIGHT SIDEBAR (4 cols): 3-Tier Leaderboard + Other Quizzes (Hidden on mobile during active gameplay, hidden on mobile when game over since shown above) */}
            <div className={`${gameStarted && !isGameOver ? "hidden lg:flex" : isGameOver ? "hidden lg:flex" : "flex"} lg:col-span-4 flex-col gap-6 sticky top-[96px]`}>
              {renderLeaderboard()}
              {renderOtherQuizzes()}
            </div>

          </div>

        </div>
      </div>

      {/* FULL WEBSITE FOOTER */}
      {(!gameStarted || isGameOver) && <Footer />}

      {/* FULL-SIZE IMAGE ZOOM LIGHTBOX MODAL (44px Top-Right Close Button) */}
      {zoomImageUrl && (
        <div 
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 cursor-pointer animate-in fade-in duration-150"
        >
          {/* ALWAYS VISIBLE 44px CLOSE BUTTON FIXED AT TOP RIGHT */}
          <button 
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="fixed top-3 right-3 sm:top-5 sm:right-5 z-[90] w-11 h-11 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition shadow-2xl border-2 border-white/60 cursor-pointer"
            aria-label="Close zoomed photo"
            title="Close (or tap anywhere)"
          >
            <X size={22} className="stroke-[2.5]" />
          </button>

          <div 
            onClick={e => e.stopPropagation()} 
            className="relative bg-slate-950 border border-white/20 rounded-3xl overflow-hidden max-w-4xl max-h-[85vh] w-full flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between p-3.5 sm:p-4 border-b border-white/10 bg-black/60">
              <p className="text-xs sm:text-sm font-bold text-white truncate pr-4 flex items-center gap-2">
                <ZoomIn size={14} className="text-amber-400 shrink-0" />
                <span>{zoomImageUrl.title || "Architectural Landmark Visual Reference"}</span>
              </p>
              <button 
                type="button"
                onClick={() => setZoomImageUrl(null)}
                className="px-3 py-1 bg-white/20 hover:bg-white/30 text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Close
              </button>
            </div>
            
            <div 
              onClick={() => setZoomImageUrl(null)} 
              className="p-2 sm:p-4 flex-1 flex items-center justify-center overflow-auto bg-black cursor-pointer"
            >
              <img 
                referrerPolicy="no-referrer"
                src={zoomImageUrl.url} 
                alt="Enlarged architectural reference" 
                className="max-h-[66vh] max-w-[92vw] w-auto h-auto object-contain rounded-xl select-none"
              />
            </div>
            
            <div className="p-2.5 sm:p-3 bg-slate-950 text-center text-[11px] sm:text-xs text-gray-400 border-t border-white/10 flex items-center justify-between px-4">
              <span>High-resolution visual reference</span>
              <button 
                type="button"
                onClick={() => setZoomImageUrl(null)}
                className="text-amber-400 hover:underline font-bold"
              >
                Tap anywhere to dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK PRESS-AND-HOLD ZOOM OVERLAY */}
      {pressedZoomImage && (
        <div 
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 pointer-events-none animate-in fade-in duration-100"
        >
          <div className="relative max-w-xl max-h-[82vh] rounded-2xl overflow-hidden border-2 border-white/40 shadow-2xl bg-black flex flex-col items-center">
            <img 
              referrerPolicy="no-referrer"
              src={pressedZoomImage} 
              alt="Zoomed preview" 
              className="w-full h-auto max-h-[75vh] object-contain select-none"
            />
            <div className="py-2 px-4 bg-black/90 w-full text-center text-white/90 text-xs font-bold border-t border-white/10">
              Release to close preview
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
              Untimed Study Mode is a GOLD Tier Perk
            </h3>

            <p className="text-xs text-gray-600 leading-relaxed mb-6 px-1">
              Practice without any countdown or timer pressure! Relax and study architectural masterpieces at your own pace with untimed learning. Register or complete your profile to <strong>Gold Tier (55%+ completion)</strong> to unlock untimed study!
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

      {/* PLAY AGAIN: SELECT GAME MODE & DIFFICULTY MODAL */}
      {showPlayAgainModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-gray-200 max-w-lg w-full p-6 sm:p-7 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 my-8">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setShowPlayAgainModal(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-gray-100 transition cursor-pointer"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>

            {/* Header */}
            <div className="mb-5 pr-8 text-left">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  {quiz?.category || "Quiz Arena"}
                </span>
                <span className="text-xs font-mono text-gray-400 font-bold">
                  {allQuestionsPool.length || questions.length || 60} Questions Available
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-gray-950 leading-tight">
                Play Again: Choose Game Mode
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Select your game mode, difficulty pace, and question round length for the next challenge.
              </p>
            </div>

            {/* 1. Game Mode Selection */}
            <div className="mb-5 text-left">
              <label className="text-xs font-black uppercase tracking-wider text-gray-700 block mb-2 flex items-center justify-between">
                <span>1. Game Mode</span>
                <span className="text-[11px] font-normal text-gray-400 lowercase">select your play style</span>
              </label>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Challenge Mode */}
                <button
                  type="button"
                  onClick={() => setPlayAgainMode("challenge")}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer relative ${
                    playAgainMode === "challenge" 
                      ? "bg-amber-500/10 border-amber-500 text-gray-950 ring-2 ring-amber-500/30 shadow-xs" 
                      : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                      <Zap size={11} className="text-amber-600 fill-amber-500" /> Competitive Play
                    </span>
                    {playAgainMode === "challenge" && (
                      <CheckCircle2 size={16} className="text-amber-600 shrink-0" />
                    )}
                  </div>
                  <h4 className="text-sm font-black text-gray-900 mb-1">
                    Challenge Mode
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Continuous countdown timer, leaderboard ranking, and speed bonus.
                  </p>
                </button>

                {/* Practice Mode */}
                <button
                  type="button"
                  onClick={() => {
                    if (!isGoldTier) {
                      setShowGoldModal(true);
                    } else {
                      setPlayAgainMode("practice");
                    }
                  }}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer relative ${
                    playAgainMode === "practice" 
                      ? "bg-purple-500/10 border-purple-500 text-gray-950 ring-2 ring-purple-500/30 shadow-xs" 
                      : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300 flex items-center gap-1">
                      <Crown size={11} className="text-purple-700 fill-purple-600" /> Gold Tier Benefit
                    </span>
                    {playAgainMode === "practice" && (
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
            <div className="mb-5 text-left">
              <label className="text-xs font-black uppercase tracking-wider text-gray-700 block mb-2 flex items-center justify-between">
                <span>2. Difficulty Tier</span>
                <span className="text-[11px] font-normal text-gray-400 lowercase">adjusts points, question mix & pace</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "easy", label: "🟢 Easy", pts: "150 PTS", sub: "100% Popular", time: "15s / Q", activeClass: "border-emerald-500 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20" },
                  { id: "medium", label: "🟡 Medium", pts: "300 PTS", sub: "50-50 Blend", time: "10s / Q", activeClass: "border-amber-500 bg-amber-50/70 text-amber-950 ring-2 ring-amber-500/20" },
                  { id: "hard", label: "🔴 Hard", pts: "450 PTS", sub: "Master Pool", time: "5s / Q", activeClass: "border-purple-600 bg-purple-50/70 text-purple-950 ring-2 ring-purple-500/20" }
                ].map(d => {
                  const isSelected = playAgainDiff === d.id || (d.id === "easy" && playAgainDiff === "popular") || (d.id === "hard" && playAgainDiff === "master");
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setPlayAgainDiff(d.id as Difficulty);
                        const totalAvailable = allQuestionsPool.length || questions.length || 60;
                        if (d.id === "easy" && playAgainCount > 20) setPlayAgainCount(10);
                        if (d.id === "medium" && playAgainCount < 20 && totalAvailable > 35) setPlayAgainCount(20);
                        if (playAgainCount > totalAvailable) setPlayAgainCount(totalAvailable);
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

            {/* 3. Questions Count */}
            <div className="mb-6 text-left">
              <label className="text-xs font-black uppercase tracking-wider text-gray-700 block mb-2 flex items-center justify-between">
                <span>3. Questions Count</span>
                <span className="text-[11px] font-normal text-gray-400 lowercase">dynamic round time</span>
              </label>
              <div className={`grid gap-2 ${
                (() => {
                  const totalAvailable = allQuestionsPool.length || questions.length || 60;
                  const isCompactPool = totalAvailable <= 35;
                  const isEasy = playAgainDiff === "easy" || playAgainDiff === "popular";
                  const isMedium = playAgainDiff === "medium";
                  return isEasy ? "grid-cols-2" : (isMedium && !isCompactPool) ? "grid-cols-2" : "grid-cols-3";
                })()
              }`}>
                {(() => {
                  const totalAvailable = allQuestionsPool.length || questions.length || 60;
                  const isCompactPool = totalAvailable <= 35;
                  const isEasy = playAgainDiff === "easy" || playAgainDiff === "popular";
                  const isMedium = playAgainDiff === "medium";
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
                    const isSelected = playAgainCount === c.count;
                    const dynamicTime = getTimeEstimate(c.count, playAgainDiff);
                    return (
                      <button
                        key={c.count}
                        type="button"
                        onClick={() => setPlayAgainCount(c.count)}
                        className={`p-3 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                          isSelected 
                            ? "bg-black text-white border-black font-black shadow-xs ring-2 ring-black/20" 
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/60 font-semibold"
                        }`}
                      >
                        <span className="text-xs block font-black">{c.label}</span>
                        <span className={`text-[11px] font-mono mt-0.5 ${isSelected ? "text-gray-300 font-bold" : "text-gray-500"}`}>
                          ⏱ {playAgainMode === "challenge" ? dynamicTime : "Untimed"}
                        </span>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Start Button */}
            <button
              type="button"
              onClick={() => {
                if (!currentUser && typeof window !== "undefined" && sessionStorage.getItem("ti2a_guest_gate_dismissed") !== "true" && localStorage.getItem("ti2a_user_registered") !== "true") {
                  const plays = Math.max(
                    parseInt(localStorage.getItem("tia_guest_plays_count") || "0", 10),
                    unclaimedScoresCount
                  );
                  if (plays >= 2) {
                    setShowPlayAgainModal(false);
                    setShowGuestGateModal(true);
                    return;
                  }
                }
                setShowPlayAgainModal(false);
                setShowGoldModal(false);
                try {
                  localStorage.removeItem(`ti2a_last_result_${slug}`);
                } catch (e) {}
                handleStartGame(playAgainDiff, playAgainCount, playAgainMode);
              }}
              className="w-full py-3.5 bg-black hover:bg-gray-800 text-white rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>Launch Quiz ({playAgainCount} Qs &bull; {playAgainDiff.toUpperCase()})</span>
            </button>

            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => setShowPlayAgainModal(false)}
                className="text-xs text-gray-500 hover:text-gray-800 font-bold underline transition cursor-pointer"
              >
                Cancel &amp; Keep Viewing Scorecard
              </button>
            </div>

          </div>
        </div>
      )}

      {/* SCORECARD PREVIEW & VIRAL SHARE MODAL */}
      {showScorecardModal && scorecardPreviewUrl && (
        <div 
          onClick={() => setShowScorecardModal(false)}
          className="fixed inset-0 z-[85] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 cursor-pointer animate-in fade-in duration-200"
        >
          <div 
            onClick={e => e.stopPropagation()} 
            className="relative bg-slate-950 border-2 border-amber-400/40 rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl flex flex-col items-center max-h-[92vh] overflow-y-auto"
          >
            {/* Close button */}
            <button 
              type="button"
              onClick={() => setShowScorecardModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer"
              aria-label="Close scorecard preview"
            >
              <X size={20} />
            </button>

            <div className="text-center mb-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-950/80 border border-amber-500/30 px-3 py-1 rounded-full inline-block mb-1">
                📱 9:16 WhatsApp Status &amp; Story Ready
              </span>
              <h3 className="text-base sm:text-lg font-black text-white">
                Official Architectural Scorecard
              </h3>
            </div>

            {/* Scorecard Preview Image */}
            <div className="relative rounded-2xl overflow-hidden border border-white/20 bg-black shadow-xl max-h-[58vh] flex items-center justify-center mb-4">
              <img 
                src={scorecardPreviewUrl} 
                alt="Architectural Quiz Scorecard" 
                className="max-h-[58vh] w-auto object-contain rounded-xl"
              />
            </div>

            {/* Actions */}
            <div className="w-full space-y-2">
              <button
                type="button"
                onClick={downloadScorecardImage}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-black rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <Download size={16} />
                <span>Download High-Res Scorecard (PNG)</span>
              </button>

              <button
                type="button"
                onClick={handleShareScorecard}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <MessageCircle size={15} />
                <span>Share Scorecard on WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={copyScorecardCaption}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy size={14} />
                <span>{copiedCaption ? "Caption Copied! ✓" : "Copy Caption & Quiz Link"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowScorecardModal(false)}
                className="w-full py-2 bg-transparent hover:bg-white/10 text-gray-400 hover:text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Close Preview
              </button>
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
        quizSlug={slug}
        quizTitle={quiz?.title || null}
      />

      {/* GLOBAL REPORT QUESTION MODAL */}
      {reportTargetQ && (
        <div
          onClick={() => setReportTargetQ(null)}
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-gray-200 max-w-md w-full p-5 sm:p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                <Flag size={16} className="text-red-600" />
                Report Question Issue
              </h3>
              <button
                type="button"
                onClick={() => setReportTargetQ(null)}
                className="text-gray-400 hover:text-black p-1 rounded-full cursor-pointer"
                aria-label="Close report modal"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-gray-600 mb-3 line-clamp-2 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
              {reportTargetQ.question_text}
            </p>
            <form onSubmit={handleSubmitQuestionReport} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">What&apos;s wrong with this question?</label>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    "Wrong or unclear image",
                    "Answer seems wrong or ambiguous",
                    "Clue gives away / exposes the answer",
                    "Typo or other issue",
                  ].map((r) => (
                    <label
                      key={r}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                        reportReason === r
                          ? "bg-red-50 border-red-400 text-red-900"
                          : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        value={r}
                        checked={reportReason === r}
                        onChange={() => setReportReason(r)}
                        className="accent-red-600"
                      />
                      <span>{r}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Details (optional)</label>
                <textarea
                  rows={2}
                  value={reportMessage}
                  onChange={(e) => setReportMessage(e.target.value)}
                  placeholder="Tell us what looks wrong so we can fix it..."
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportTargetQ(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 text-white disabled:opacity-60 cursor-pointer"
                >
                  {submittingReport ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REPORT CONFIRMATION TOAST */}
      {reportFeedbackMsg && (
        <div className="fixed bottom-5 right-5 z-[95] bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-emerald-500/40 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
          <span>{reportFeedbackMsg}</span>
        </div>
      )}
    </>
  );
}
