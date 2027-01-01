"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getTodayIstDateStr } from "@/lib/dailyQuiz";
import { calculateProfileCompletion } from "@/utils/profileCompletion";
import { PushSettingsModal } from "@/components/notifications/PushOptInAndSettings";
import { trackQuickPushEvent } from "@/utils/quizAnalytics";
import {
  generateScorecardPng,
  getWhatsAppShareUrlFromCaption,
  shareScorecardViaWebOrWhatsApp,
} from "@/lib/quizScorecard";
import {
  Bell,
  CheckCircle2,
  Download,
  Lock,
  MessageCircle,
  Share2,
  Sparkles,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";

interface QuickQuestion {
  id: string;
  question_text: string;
  media_url?: string | null;
  options: string[];
  correct_answer: string;
  explanation_clue?: string | null;
}

const STORAGE_KEY = "ti2a_quick_quiz_daily_v1";

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getTierDailyLimit(isRegistered: boolean, tier?: string | null): { limit: number; label: string } {
  if (!isRegistered) return { limit: 5, label: "Guest" };
  const t = (tier || "bronze").toLowerCase().trim();
  if (["gold", "platinum", "diamond"].includes(t)) {
    return { limit: 20, label: t.charAt(0).toUpperCase() + t.slice(1) };
  }
  if (t === "silver") {
    return { limit: 15, label: "Silver" };
  }
  return { limit: 10, label: "Bronze" };
}

function isImageOption(opt: string): boolean {
  const s = (opt || "").trim();
  return s.startsWith("/") || s.startsWith("http://") || s.startsWith("https://");
}

export default function DailyQuickQuizCard({
  isRegistered,
  userTier,
  playerName,
  autoOpenSettings = false,
}: {
  isRegistered: boolean;
  userTier?: string | null;
  playerName?: string | null;
  autoOpenSettings?: boolean;
}) {
  const [questions, setQuestions] = useState<QuickQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(autoOpenSettings);
  const [sharingScorecard, setSharingScorecard] = useState(false);
  const [scorecardModalData, setScorecardModalData] = useState<{
    dataUrl: string | null;
    caption: string;
  } | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [liveTier, setLiveTier] = useState<string | null>(userTier || null);
  const [milestonePausedAt, setMilestonePausedAt] = useState<number | null>(null);

  const hasAutoScrolledRef = useRef(false);
  const hasTrackedCardRef = useRef(false);
  const todayIst = getTodayIstDateStr();
  const { limit: dailyLimit, label: tierLabel } = getTierDailyLimit(isRegistered, liveTier || userTier);

  // Dynamically compute accurate tier from Supabase so Gold/Silver/Platinum/Diamond is never misread as Bronze
  useEffect(() => {
    setLiveTier(userTier || null);
    if (!isRegistered) return;
    let uid = "";
    try {
      const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
      uid = stored?.id || "";
    } catch {}
    if (!uid) return;

    (async () => {
      try {
        const [{ data: prof }, { data: edus }, { data: exps }] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
          supabase.from("profile_educations").select("*").eq("user_id", uid),
          supabase.from("profile_experiences").select("*").eq("user_id", uid),
        ]);
        if (prof) {
          const comp = calculateProfileCompletion(prof, edus || [], exps || []);
          const resolved = comp.badgeTier || prof.badge_tier || null;
          if (resolved) setLiveTier(resolved);
        }
      } catch {}
    })();
  }, [isRegistered, userTier]);

  useEffect(() => {
    if (autoOpenSettings) {
      setShowSettingsModal(true);
      return;
    }
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("notif") === "settings") {
        setShowSettingsModal(true);
      }
    } catch {}
  }, [autoOpenSettings]);

  // Scroll cleanly only AFTER questions have finished loading and card is in the DOM
  useEffect(() => {
    if (loading || questions.length === 0) return;
    if (!hasTrackedCardRef.current) {
      hasTrackedCardRef.current = true;
      trackQuickPushEvent("quick_quiz_card_shown", { tier: tierLabel });
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("quick") === "1") {
          trackQuickPushEvent("quick_quiz_notif_opened", { tier: tierLabel }, params.get("qid"));
        }
      } catch {}
    }
    if (hasAutoScrolledRef.current) return;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("quick") === "1") {
        hasAutoScrolledRef.current = true;
        setTimeout(() => {
          document.getElementById("quick-daily-quiz")?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 150);
      }
    } catch {}
  }, [loading, questions.length, tierLabel]);

  useEffect(() => {
    let savedIndex = 0;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.date === todayIst) {
          setAnsweredCount(parsed.answeredCount || 0);
          setCorrectCount(parsed.correctCount || 0);
          savedIndex = parsed.currentIndex || 0;
          setCurrentIndex(savedIndex);
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {}

    const loadQuickQuestions = async () => {
      try {
        const { data } = await supabase
          .from("quiz_questions")
          .select("id, quiz_id, question_text, media_url, options, correct_answer, explanation_clue, quizzes(slug)")
          .eq("question_type", "choose")
          .limit(200);

        const valid = (data || [])
          .filter(
            (q: any) =>
              q.question_text &&
              Array.isArray(q.options) &&
              q.options.length >= 2 &&
              q.correct_answer &&
              !q.is_removed &&
              q.status !== "removed" &&
              !q.archived
          )
          .map((q: any) => {
            const quizSlug = Array.isArray(q.quizzes) ? q.quizzes[0]?.slug : q.quizzes?.slug;
            const shouldHideMedia = quizSlug === "architects-portfolio-match-celebrated-project-name";
            return shouldHideMedia ? { ...q, media_url: null } : q;
          });

        const sorted = [...valid].sort(
          (a, b) => hashStr(`${todayIst}:${a.id}`) - hashStr(`${todayIst}:${b.id}`)
        );

        // If opened from a push notification (?qid=...), pin that exact question at index 0 and jump to it
        try {
          const qid = new URLSearchParams(window.location.search).get("qid");
          if (qid) {
            const matchIdx = sorted.findIndex((q) => String(q.id) === String(qid));
            if (matchIdx >= 0) {
              if (matchIdx > 0) {
                const [pinned] = sorted.splice(matchIdx, 1);
                sorted.unshift(pinned);
              }
              setCurrentIndex(0);
              setSelectedOption(null);
            }
          }
        } catch {}

        setQuestions(sorted.slice(0, 25));
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };

    loadQuickQuestions();
  }, [todayIst]);

  const persistProgress = (nextAnswered: number, nextCorrect: number, nextIdx: number) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          date: todayIst,
          answeredCount: nextAnswered,
          correctCount: nextCorrect,
          currentIndex: nextIdx,
        })
      );
    } catch {}
  };

  const limitReached = answeredCount >= dailyLimit;
  const currentQ = questions[currentIndex % Math.max(questions.length, 1)];

  const handleSelectOption = (opt: string) => {
    if (selectedOption || limitReached || !currentQ) return;
    setSelectedOption(opt);
    const isCorrect = opt.trim().toLowerCase() === currentQ.correct_answer.trim().toLowerCase();
    const nextAnswered = answeredCount + 1;
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    setAnsweredCount(nextAnswered);
    setCorrectCount(nextCorrect);
    persistProgress(nextAnswered, nextCorrect, currentIndex);
    trackQuickPushEvent(
      "quick_quiz_answer",
      { questionNumber: nextAnswered, isCorrect, tier: tierLabel },
      currentQ.id
    );
    if (nextAnswered >= dailyLimit) {
      trackQuickPushEvent("quick_quiz_limit_reached", {
        tier: tierLabel,
        score: nextCorrect,
        dailyLimit,
      });
    }
  };

  const handleNextQuiz = () => {
    const nextIdx = currentIndex + 1;
    setCurrentIndex(nextIdx);
    setSelectedOption(null);
    persistProgress(answeredCount, correctCount, nextIdx);
    // Show milestone Continue checkpoint after Q5, Q10, Q15 when user still has remaining tier questions
    if (answeredCount < dailyLimit && answeredCount > 0 && answeredCount % 5 === 0) {
      setMilestonePausedAt(answeredCount);
    }
  };

  const handleOpenScorecard = async () => {
    if (sharingScorecard) return;
    setSharingScorecard(true);
    try {
      const totalPlayed = Math.max(answeredCount, 1);
      const accuracy = Math.round((correctCount / totalPlayed) * 100);
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://www.trappedintoarchitecture.com";
      const dataUrl = await generateScorecardPng({
        quizTitle: "TI2A Daily Quick Quiz",
        playerTag: playerName || (isRegistered ? tierLabel : "Architect"),
        correctCount,
        totalQuestions: totalPlayed,
        accuracyPercentage: accuracy,
        totalPoints: correctCount * 10,
        totalTimeElapsed: totalPlayed * 12,
        difficulty: "Daily Quick",
      });
      const caption = `🏛️ I scored *${correctCount}/${totalPlayed} (${accuracy}%)* on the *TI2A Daily Quick Quiz*!\n\nTest your architecture knowledge:\n${origin}/quizzes?quick=1`;
      setScorecardModalData({ dataUrl, caption });
    } finally {
      setSharingScorecard(false);
    }
  };

  if (loading || questions.length === 0) return null;

  const isChosenCorrect =
    Boolean(selectedOption) &&
    selectedOption!.trim().toLowerCase() === currentQ.correct_answer.trim().toLowerCase();

  const optionLabels = ["A", "B", "C", "D"];

  return (
    <div id="quick-daily-quiz" className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs mb-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-200 px-3 py-1 rounded-full">
            <Sparkles size={12} className="text-amber-600" />
            Quick Daily Quiz • {Math.min(answeredCount + (selectedOption ? 0 : 1), dailyLimit)} of {dailyLimit}
          </span>
          {answeredCount > 0 && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              Score: {correctCount}/{answeredCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowSettingsModal(true)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-black bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-xl transition cursor-pointer"
        >
          <Bell size={13} />
          <span>Notification Settings</span>
        </button>
      </div>

      {milestonePausedAt !== null && !limitReached ? (
        <div className="py-6 text-center bg-amber-50/60 rounded-2xl border border-amber-200 px-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
            <Sparkles size={22} />
          </div>
          <h3 className="text-lg font-black text-gray-950 mb-1">
            {milestonePausedAt} Questions Completed!
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto mb-4">
            Score so far: <strong>{correctCount} / {answeredCount}</strong>. Your <strong>{tierLabel}</strong> tier unlocks up to <strong>{dailyLimit} questions/day</strong>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setMilestonePausedAt(null)}
              className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition cursor-pointer"
            >
              Continue ({answeredCount + 1}/{dailyLimit}) →
            </button>
            <button
              type="button"
              onClick={handleOpenScorecard}
              disabled={sharingScorecard}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Share2 size={13} />
              <span>{sharingScorecard ? "Generating..." : "Share Scorecard"}</span>
            </button>
          </div>
        </div>
      ) : limitReached && !selectedOption ? (
        <div className="py-6 text-center bg-gray-50 rounded-2xl border border-gray-200 px-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
            <Lock size={22} />
          </div>
          <h3 className="text-lg font-black text-gray-950 mb-1">
            Daily Limit Reached ({dailyLimit}/{dailyLimit} Played!)
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto mb-4">
            You scored <strong>{correctCount} / {dailyLimit}</strong> today ({tierLabel} tier).{" "}
            {!isRegistered
              ? "Register free to get 10 questions/day & unlock answers — or come back at 12:00 AM IST!"
              : dailyLimit < 20
              ? "Complete your profile to reach Silver (15/day) or Gold (20/day) — or come back at 12:00 AM IST!"
              : "Great job! Come back tomorrow after 12:00 AM IST for a fresh set."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {!isRegistered ? (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("openAuth", { detail: "register" }))}
                className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition cursor-pointer"
              >
                Register Free (10/day) →
              </button>
            ) : dailyLimit < 20 ? (
              <Link
                href="/profile"
                className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition"
              >
                Upgrade Tier for More →
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handleOpenScorecard}
              disabled={sharingScorecard}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Share2 size={13} />
              <span>{sharingScorecard ? "Generating..." : "Share Scorecard"}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {(() => {
            const hasImageOpts = currentQ.options.some((o) => isImageOption(o));
            if (hasImageOpts) {
              return (
                <div>
                  <h3 className="text-base sm:text-lg font-black text-gray-950 leading-snug mb-2">
                    {currentQ.question_text}
                  </h3>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-extrabold text-gray-700">
                      🏛️ Inspect the 4 photos below and choose the matching design:
                    </p>
                    <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md hidden sm:inline-block">
                      💡 Tap Zoom on any photo
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {currentQ.options.map((opt, idx) => {
                      const isChosen = selectedOption === opt;
                      const isCorrectOpt =
                        opt.trim().toLowerCase() === currentQ.correct_answer.trim().toLowerCase();
                      const canRevealCorrect = isRegistered || isChosenCorrect;

                      let ringClass = "border-gray-200 hover:border-black";
                      if (selectedOption) {
                        if (isCorrectOpt && canRevealCorrect) {
                          ringClass = "border-emerald-500 ring-2 ring-emerald-400/50";
                        } else if (isChosen) {
                          ringClass = "border-red-500 ring-2 ring-red-400/50";
                        } else {
                          ringClass = "border-gray-200 opacity-65";
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={Boolean(selectedOption)}
                          onClick={() => handleSelectOption(opt)}
                          className={`group relative rounded-2xl border-2 p-1.5 bg-white transition cursor-pointer disabled:cursor-default text-left ${ringClass}`}
                        >
                          <div className="relative w-full aspect-4/3 rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">
                            <img
                              src={opt}
                              alt={`Choice ${optionLabels[idx] || idx + 1}`}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.opacity = "0.25";
                              }}
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <div className="absolute top-2 left-2 w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center bg-black/80 text-white border border-white/20">
                              {optionLabels[idx] || idx + 1}
                            </div>
                            <span
                              role="button"
                              tabIndex={-1}
                              onClick={(e) => {
                                e.stopPropagation();
                                setZoomImageUrl(opt);
                              }}
                              className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold flex items-center gap-1 hover:bg-black"
                            >
                              <ZoomIn size={10} /> Zoom
                            </span>
                            {selectedOption && isCorrectOpt && canRevealCorrect && (
                              <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                                <CheckCircle2 size={15} />
                              </div>
                            )}
                            {selectedOption && isChosen && !isCorrectOpt && (
                              <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow">
                                <XCircle size={15} />
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            const showPromptPhoto = Boolean(currentQ.media_url);
            return (
              <div className={`grid grid-cols-1 ${showPromptPhoto ? "md:grid-cols-12 gap-4 md:gap-5" : "gap-4"} items-stretch`}>
                {showPromptPhoto && (
                  <div className="md:col-span-5 flex flex-col">
                    <div className="relative rounded-2xl overflow-hidden border border-gray-200 bg-slate-950 flex items-center justify-center shadow-xs flex-1 min-h-[140px] max-h-[180px] md:min-h-[220px] md:max-h-[320px] p-1.5 sm:p-2 select-none">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomImageUrl(currentQ.media_url || null);
                        }}
                        className="absolute top-2 right-2 z-20 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-white text-[10px] font-bold flex items-center gap-1.5 shadow-md border border-white/20 transition cursor-pointer"
                      >
                        <ZoomIn size={12} className="text-amber-400" />
                        <span>Zoom Photo</span>
                      </button>
                      <img
                        src={currentQ.media_url!}
                        alt="Architecture Question"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                        className="w-full h-full max-h-[165px] md:max-h-[300px] object-contain"
                      />
                    </div>
                  </div>
                )}

                <div className={showPromptPhoto ? "md:col-span-7 flex flex-col justify-between" : "w-full"}>
                  <h3 className="text-base sm:text-lg font-black text-gray-950 leading-snug mb-3">
                    {currentQ.question_text}
                  </h3>

                  <div className="grid grid-cols-1 gap-2">
                    {currentQ.options.map((opt, idx) => {
                      const isChosen = selectedOption === opt;
                      const isCorrectOpt =
                        opt.trim().toLowerCase() === currentQ.correct_answer.trim().toLowerCase();
                      const canRevealCorrect = isRegistered || isChosenCorrect;

                      let btnClass =
                        "bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-800";
                      if (selectedOption) {
                        if (isCorrectOpt && canRevealCorrect) {
                          btnClass = "bg-emerald-50 border-emerald-500 text-emerald-900 font-bold";
                        } else if (isChosen) {
                          btnClass = "bg-red-50 border-red-400 text-red-900";
                        } else {
                          btnClass = "bg-gray-50 border-gray-200 text-gray-400 opacity-75";
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={Boolean(selectedOption)}
                          onClick={() => handleSelectOption(opt)}
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${btnClass}`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-white border border-gray-200 text-[11px] font-black flex items-center justify-center shrink-0">
                              {optionLabels[idx] || idx + 1}
                            </span>
                            <span>{opt}</span>
                          </span>
                          {selectedOption && isCorrectOpt && canRevealCorrect && (
                            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                          )}
                          {selectedOption && isChosen && !isCorrectOpt && (
                            <XCircle size={16} className="text-red-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {selectedOption && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200">
              <div className="text-xs text-amber-950">
                {isChosenCorrect ? (
                  <strong className="text-emerald-700">✓ Correct! </strong>
                ) : isRegistered ? (
                  <strong className="text-red-700">
                    ✗ Incorrect — Correct Answer:{" "}
                    {isImageOption(currentQ.correct_answer)
                      ? `Option ${
                          optionLabels[
                            currentQ.options.findIndex(
                              (o) =>
                                o.trim().toLowerCase() ===
                                currentQ.correct_answer.trim().toLowerCase()
                            )
                          ] || ""
                        }`
                      : currentQ.correct_answer}
                    .{" "}
                  </strong>
                ) : (
                  <strong className="text-red-700">
                    ✗ Incorrect — Register free to unlock correct answers &amp; explanations!{" "}
                  </strong>
                )}
                {(isRegistered || isChosenCorrect) && currentQ.explanation_clue && (
                  <span className="text-gray-700 line-clamp-2 mt-0.5 block">
                    {currentQ.explanation_clue.split("\n")[0]}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleNextQuiz}
                className="px-4 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>
                  {answeredCount >= dailyLimit
                    ? "See Daily Summary →"
                    : `Next Quiz (${Math.min(answeredCount + 1, dailyLimit)}/${dailyLimit}) →`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Popup-safe Scorecard Preview Modal */}
      {scorecardModalData && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-gray-950">Your TI2A Scorecard</h4>
              <button
                type="button"
                onClick={() => setScorecardModalData(null)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {scorecardModalData.dataUrl && (
              <div className="rounded-2xl overflow-hidden border border-gray-200 max-h-72 flex justify-center bg-slate-950">
                <img
                  src={scorecardModalData.dataUrl}
                  alt="TI2A Quick Quiz Scorecard"
                  className="h-72 w-auto object-contain"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <a
                href={getWhatsAppShareUrlFromCaption(scorecardModalData.caption)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackQuickPushEvent("quick_quiz_scorecard_shared", {
                    channel: "whatsapp",
                    score: correctCount,
                    tier: tierLabel,
                  })
                }
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <MessageCircle size={14} />
                <span>WhatsApp</span>
              </a>

              {scorecardModalData.dataUrl && (
                <a
                  href={scorecardModalData.dataUrl}
                  download="ti2a-quick-quiz-scorecard.png"
                  onClick={() =>
                    trackQuickPushEvent("quick_quiz_scorecard_shared", {
                      channel: "download",
                      score: correctCount,
                      tier: tierLabel,
                    })
                  }
                  className="py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-900 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Download size={14} />
                  <span>Save Image</span>
                </a>
              )}
            </div>

            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <button
                type="button"
                onClick={() => {
                  trackQuickPushEvent("quick_quiz_scorecard_shared", {
                    channel: "web_share",
                    score: correctCount,
                    tier: tierLabel,
                  });
                  shareScorecardViaWebOrWhatsApp({
                    dataUrl: scorecardModalData.dataUrl,
                    quizTitle: "TI2A Daily Quick Quiz",
                    difficulty: "Daily Quick",
                    caption: scorecardModalData.caption,
                  });
                }}
                className="w-full py-2.5 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 size={14} />
                <span>Share via Device</span>
              </button>
            )}
          </div>
        </div>
      )}

      <PushSettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
      />

      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-[90] bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={zoomImageUrl}
            alt="Zoomed Architecture Detail"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
