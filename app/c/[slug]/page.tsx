"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, ExternalLink, Sparkles, XCircle } from "lucide-react";
import SlidingPuzzle from "@/components/challenges/SlidingPuzzle";

export default function PublicMicroChallengePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = String(params?.slug || "");
  const sourceChannel = searchParams.get("utm_source") || "direct";

  const [loading, setLoading] = useState(true);
  const [challenge, setChallenge] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [showReveal, setShowReveal] = useState(false);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/challenges/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) {
          setChallenge(d.challenge);
          setStats(d.stats);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const recordAttempt = async (payload: {
    completed: boolean;
    isCorrect?: boolean;
    movesUsed?: number;
    timeTakenSeconds?: number;
    score?: number;
  }) => {
    try {
      let userId: string | null = null;
      try {
        const u = JSON.parse(localStorage.getItem("currentUser") || "null");
        userId = u?.id || null;
      } catch {}
      await fetch(`/api/challenges/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          userId,
          sourceChannel,
        }),
      });
    } catch {}
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Loading architecture challenge...
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-xl font-black text-slate-900">Challenge Not Found</h1>
        <p className="text-sm text-slate-600">This micro-challenge may have been archived or moved.</p>
        <Link
          href="/quizzes/quick-daily"
          className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold"
        >
          Play Quick Daily Quiz →
        </Link>
      </div>
    );
  }

  const s1 = challenge.stage1_payload || {};
  const s2 = challenge.stage2_payload || {};
  const isPuzzle = challenge.activity_type === "sliding_puzzle";
  const options: string[] = Array.isArray(s1.options) ? s1.options : [];

  const handleSelectOption = (opt: string) => {
    if (selectedOpt) return;
    setSelectedOpt(opt);
    setShowReveal(true);
    const isCorrect = opt === s1.correct_answer;
    void recordAttempt({
      completed: true,
      isCorrect,
      score: isCorrect ? 100 : 20,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        {/* Challenge Card */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold uppercase tracking-wide">
              <Sparkles size={12} />
              TI2A Micro-Challenge
            </span>
            {stats && (
              <span className="text-[11px] font-semibold text-slate-500">
                {stats.completions || 0} completed
              </span>
            )}
          </div>

          <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
            {s1.question}
          </h1>

          {s1.instructions && (
            <p className="text-xs text-slate-600">{s1.instructions}</p>
          )}

          {isPuzzle ? (
            <SlidingPuzzle
              imageUrl={s1.image_url}
              initialBoard={s1.puzzle_config?.initial_board || []}
              moveLimit={s1.puzzle_config?.move_limit || 20}
              timeLimitSec={s1.puzzle_config?.time_limit_sec || 120}
              onComplete={(res) => {
                setShowReveal(true);
                void recordAttempt({
                  completed: res.solved,
                  isCorrect: res.solved,
                  movesUsed: res.moves,
                  timeTakenSeconds: res.timeTakenSeconds,
                  score: res.score,
                });
              }}
            />
          ) : (
            <>
              {s1.image_url && (
                <div className="w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                  <img
                    src={s1.image_url}
                    alt="Architecture Challenge"
                    className="w-full max-h-[260px] object-contain"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5">
                {options.map((opt, idx) => {
                  const isSelected = selectedOpt === opt;
                  const isCorrect = opt === s1.correct_answer;
                  let btnStyle =
                    "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900";
                  if (selectedOpt) {
                    if (isCorrect) {
                      btnStyle = "bg-emerald-50 border-emerald-500 text-emerald-900";
                    } else if (isSelected) {
                      btnStyle = "bg-red-50 border-red-400 text-red-900";
                    } else {
                      btnStyle = "bg-slate-50 border-slate-200 text-slate-400";
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(selectedOpt)}
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-bold transition flex items-center justify-between gap-2 cursor-pointer ${btnStyle}`}
                    >
                      <span>
                        <span className="inline-block w-6 text-slate-400">
                          {["A.", "B.", "C.", "D."][idx]}
                        </span>
                        {opt}
                      </span>
                      {selectedOpt && isCorrect && (
                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                      )}
                      {selectedOpt && isSelected && !isCorrect && (
                        <XCircle size={16} className="text-red-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Stage 2 Reveal Card */}
        {showReveal && (
          <div className="bg-zinc-900 text-white rounded-3xl p-5 space-y-3 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                Architectural Reveal
              </span>
              {s2.year && (
                <span className="text-xs font-bold text-zinc-400">Completed {s2.year}</span>
              )}
            </div>

            <h2 className="text-xl font-black">{s2.building_name}</h2>
            <p className="text-xs text-zinc-300">
              Architect: <strong className="text-white">{s2.architect}</strong>
              {s2.location ? ` • ${s2.location}` : ""}
              {s2.style ? ` • ${s2.style}` : ""}
            </p>

            {Array.isArray(s2.facts) && s2.facts.length > 0 && (
              <ul className="space-y-1.5 text-xs text-zinc-200 list-disc pl-4 pt-1">
                {s2.facts.map((f: string, i: number) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            )}

            <div className="pt-2 flex flex-wrap gap-2">
              {s2.landmark_url && (
                <Link
                  href={s2.landmark_url.replace("https://trappedintoarchitecture.com", "")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-extrabold"
                >
                  Full Landmark Notes <ExternalLink size={12} />
                </Link>
              )}
              <Link
                href="/quizzes/quick-daily"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold"
              >
                Play Today&apos;s Quick Quiz →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
