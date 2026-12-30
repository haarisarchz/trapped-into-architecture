"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getTodayIstDateStr } from "@/lib/dailyQuiz";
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

  const hasAutoScrolledRef = useRef(false);
  const hasTrackedCardRef = useRef(false);
  const todayIst = getTodayIstDateStr();
  const { limit: dailyLimit, label: tierLabel } = getTierDailyLimit(isRegistered, userTier);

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
          .select("id, question_text, media_url, options, correct_answer, explanation_clue")
          .eq("question_type", "choose")
          .limit(200);

        const valid = (data || []).filter(
          (q: any) =>
            q.question_text &&
            Array.isArray(q.options) &&
            q.options.length >= 2 &&
            q.correct_answer
        );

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

      {limitReached && !selectedOption ? (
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
          <div className="flex flex-col md:flex-row gap-4 items-start">
            {currentQ.media_url && (
              <img
                src={currentQ.media_url}
                alt="Architecture Question"
                className="w-full md:w-52 h-40 object-cover rounded-2xl border border-gray-200 shrink-0"
              />
            )}
            <div className="flex-1 w-full">
              <h3 className="text-base sm:text-lg font-black text-gray-950 leading-snug mb-3">
                {currentQ.question_text}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isChosen = selectedOption === opt;
                  const isCorrectOpt =
                    opt.trim().toLowerCase() === currentQ.correct_answer.trim().toLowerCase();
                  const canRevealCorrect = isRegistered || isChosenCorrect;
                  const isImg = isImageOption(opt);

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
                      className={`text-left rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer disabled:cursor-default ${
                        isImg ? "p-2 flex flex-col gap-1.5" : "px-3.5 py-2.5 flex items-center justify-between gap-2"
                      } ${btnClass}`}
                    >
                      {isImg ? (
                        <>
                          <img
                            src={opt}
                            alt={`Option ${optionLabels[idx] || idx + 1}`}
                            className="w-full h-28 object-cover rounded-lg bg-gray-100"
                          />
                          <div className="flex items-center justify-between w-full px-1">
                            <span>Option {optionLabels[idx] || idx + 1}</span>
                            {selectedOption && isCorrectOpt && canRevealCorrect && (
                              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                            )}
                            {selectedOption && isChosen && !isCorrectOpt && (
                              <XCircle size={16} className="text-red-500 shrink-0" />
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <span>{opt}</span>
                          {selectedOption && isCorrectOpt && canRevealCorrect && (
                            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                          )}
                          {selectedOption && isChosen && !isCorrectOpt && (
                            <XCircle size={16} className="text-red-500 shrink-0" />
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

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
    </div>
  );
}
