"use client";

import React, { useState, useMemo } from "react";
import {
  Trophy,
  Play,
  CheckCircle2,
  XCircle,
  UserCheck,
  UserX,
  Clock,
  Target,
  AlertTriangle,
  Copy,
  Check,
  Filter,
  ArrowRight,
  Sparkles,
  UserPlus,
} from "lucide-react";

const MIGRATION_SQL = `-- Run in Supabase SQL Editor (20261203_create_quiz_analytics_tables.sql)
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_token TEXT UNIQUE NOT NULL,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  quiz_slug TEXT NOT NULL,
  quiz_title TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  player_type TEXT NOT NULL DEFAULT 'guest',
  display_name TEXT,
  user_role TEXT DEFAULT 'guest',
  game_mode TEXT NOT NULL DEFAULT 'challenge',
  difficulty TEXT NOT NULL DEFAULT 'medium',
  total_questions INTEGER NOT NULL DEFAULT 20,
  questions_answered INTEGER NOT NULL DEFAULT 0,
  last_question_index INTEGER NOT NULL DEFAULT 1,
  score INTEGER DEFAULT 0,
  accuracy NUMERIC(5,1) DEFAULT 0,
  points INTEGER DEFAULT 0,
  clues_used INTEGER DEFAULT 0,
  time_taken_seconds INTEGER DEFAULT 0,
  timed_out BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'started',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Public can read quiz_attempts" ON public.quiz_attempts FOR SELECT USING (true);
DROP POLICY IF EXISTS "Anyone can insert quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Anyone can insert quiz_attempts" ON public.quiz_attempts FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Anyone can update quiz_attempts" ON public.quiz_attempts FOR UPDATE USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.quiz_registration_funnel (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  funnel_token TEXT UNIQUE NOT NULL,
  guest_session_id TEXT,
  quiz_slug TEXT,
  quiz_title TEXT,
  entry_source TEXT NOT NULL DEFAULT 'other',
  highest_step TEXT NOT NULL DEFAULT 'prompt_shown',
  completed BOOLEAN DEFAULT false,
  email_verified BOOLEAN DEFAULT false,
  scores_claimed BOOLEAN DEFAULT false,
  last_field_touched TEXT,
  drop_reason TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  registered_name TEXT,
  registered_email TEXT,
  profession TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.quiz_registration_funnel ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read quiz_registration_funnel" ON public.quiz_registration_funnel;
CREATE POLICY "Public can read quiz_registration_funnel" ON public.quiz_registration_funnel FOR SELECT USING (true);
DROP POLICY IF EXISTS "Anyone can insert quiz_registration_funnel" ON public.quiz_registration_funnel;
CREATE POLICY "Anyone can insert quiz_registration_funnel" ON public.quiz_registration_funnel FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone can update quiz_registration_funnel" ON public.quiz_registration_funnel;
CREATE POLICY "Anyone can update quiz_registration_funnel" ON public.quiz_registration_funnel FOR UPDATE USING (true) WITH CHECK (true);`;

const formatTime = (secs: number) => {
  const s = Math.max(0, Math.round(Number(secs) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
};

const formatDateTimeIST = (iso: string) => {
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

const STEP_LABELS: Record<string, string> = {
  prompt_shown: "Saw 2-Game Gate Prompt",
  prompt_dismissed: "Dismissed Gate Popup",
  form_opened: "Opened Register Form",
  form_started: "Started Filling Form",
  validation_failed: "Hit Validation Blocker",
  submit_clicked: "Clicked Register Submit",
  auth_failed: "Signup Auth Error",
  account_created: "Account Created",
  email_verified: "Email Verified (OTP)",
};

export default function QuizAnalyticsTab({
  quizAnalytics,
  gaQuizEvents,
}: {
  quizAnalytics: any;
  gaQuizEvents?: { starts?: number; completions?: number; completionRate?: number };
}) {
  const [attemptFilter, setAttemptFilter] = useState<
    "all" | "completed" | "abandoned" | "registered" | "guest" | "challenge" | "practice"
  >("all");
  const [selectedQuizSlug, setSelectedQuizSlug] = useState<string>("all");
  const [regFilter, setRegFilter] = useState<"all" | "completed" | "dropped">("all");
  const [copiedSql, setCopiedSql] = useState(false);

  const summary = quizAnalytics?.summary || {};
  const tablesReady = quizAnalytics?.tablesReady || { quizAttempts: true, quizRegistrationFunnel: true };
  const needsMigration = !tablesReady.quizAttempts || !tablesReady.quizRegistrationFunnel;

  const gameplayDropoff = quizAnalytics?.gameplayDropoff || { steps: [], stoppedAtBuckets: [] };
  const byQuiz: any[] = quizAnalytics?.byQuiz || [];
  const byOriginChannel: any[] = quizAnalytics?.byOriginChannel || [];
  const byDevice: any[] = quizAnalytics?.byDevice || [];
  const recentAttempts: any[] = quizAnalytics?.recentAttempts || [];
  const regFunnel = quizAnalytics?.registrationFunnel || {
    totalEntered: 0,
    totalFormOpened: 0,
    totalFormStarted: 0,
    totalSubmitClicked: 0,
    totalCreated: 0,
    totalVerified: 0,
    totalScoresClaimed: 0,
    conversionRate: 0,
    steps: [],
    bySource: [],
    dropReasons: [],
    recentJourneys: [],
  };

  const filteredAttempts = useMemo(() => {
    return recentAttempts.filter((a) => {
      if (selectedQuizSlug !== "all" && a.quizSlug !== selectedQuizSlug && a.quizTitle !== selectedQuizSlug) {
        return false;
      }
      if (attemptFilter === "completed") return a.status === "completed";
      if (attemptFilter === "abandoned") return a.status === "abandoned";
      if (attemptFilter === "registered") return a.playerType === "registered";
      if (attemptFilter === "guest") return a.playerType === "guest";
      if (attemptFilter === "challenge") return a.gameMode === "challenge";
      if (attemptFilter === "practice") return a.gameMode === "practice";
      return true;
    });
  }, [recentAttempts, attemptFilter, selectedQuizSlug]);

  const filteredJourneys = useMemo(() => {
    const list: any[] = regFunnel.recentJourneys || [];
    if (regFilter === "completed") return list.filter((j) => j.completed);
    if (regFilter === "dropped") return list.filter((j) => !j.completed);
    return list;
  }, [regFunnel.recentJourneys, regFilter]);

  const regPct = summary.totalTried > 0 ? Math.round((summary.registeredTried / summary.totalTried) * 100) : 0;
  const guestPct = summary.totalTried > 0 ? 100 - regPct : 0;

  return (
    <div className="space-y-5">
      {/* SQL MIGRATION BANNER (shown only if quiz_attempts / quiz_registration_funnel tables don't exist yet) */}
      {needsMigration && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                Enable Full Drop-Off &amp; Quiz Registration Tracking (1-Time Supabase Setup)
              </h3>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Historical Challenge completions from <code className="font-mono bg-amber-100 px-1 rounded">quiz_scores</code> are already shown below.
                Run the SQL migration (<code className="font-mono bg-amber-100 px-1 rounded">20261203_create_quiz_analytics_tables.sql</code>) in your Supabase SQL Editor to also track mid-game drop-offs, Practice Mode, and step-by-step Quiz Registration funnels.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(MIGRATION_SQL);
              setCopiedSql(true);
              setTimeout(() => setCopiedSql(false), 2500);
            }}
            className="px-3.5 py-2 bg-amber-900 hover:bg-black text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            {copiedSql ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedSql ? "Copied SQL!" : "Copy Setup SQL"}</span>
          </button>
        </div>
      )}

      {/* 1. TOP KPI SUMMARY STRIP */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Tried to Play */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <Play size={12} className="text-blue-600" /> Tried to Play
            </p>
            <p className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
              {summary.totalTried || 0}
            </p>
          </div>
          <p className="text-[11px] text-gray-500 mt-2">
            {summary.challengeCount || 0} Challenge · {summary.practiceCount || 0} Practice
            {typeof gaQuizEvents?.starts === "number" && gaQuizEvents.starts > (summary.totalTried || 0)
              ? ` · GA4: ${gaQuizEvents.starts}`
              : ""}
          </p>
        </div>

        {/* Completed Plays */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 size={12} className="text-emerald-600" /> Completed
            </p>
            <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">
              {summary.totalCompleted || 0}
            </p>
          </div>
          <p className="text-[11px] text-gray-500 mt-2">
            <span className="font-bold text-emerald-700">{summary.completionRate || 0}%</span> finish rate
          </p>
        </div>

        {/* Stopped / Dropped Off */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
              <XCircle size={12} className="text-rose-600" /> Dropped Off
            </p>
            <p className="text-2xl sm:text-3xl font-black text-rose-600 mt-1">
              {summary.totalAbandoned || 0}
            </p>
          </div>
          <p className="text-[11px] text-gray-500 mt-2">
            {summary.inProgress || 0} currently playing live
          </p>
        </div>

        {/* Registered vs Unregistered */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
              <UserCheck size={12} className="text-indigo-600" /> Player Split
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl sm:text-2xl font-black text-indigo-700">
                {summary.registeredTried || 0}
              </span>
              <span className="text-xs font-bold text-gray-400">vs</span>
              <span className="text-xl sm:text-2xl font-black text-amber-600">
                {summary.guestTried || 0}
              </span>
            </div>
          </div>
          <div>
            <div className="w-full h-1.5 bg-amber-200 rounded-full overflow-hidden flex mt-2">
              <div className="bg-indigo-600 h-full" style={{ width: `${regPct}%` }} />
            </div>
            <p className="text-[10px] text-gray-500 mt-1">
              {regPct}% Registered · {guestPct}% Unregistered
            </p>
          </div>
        </div>

        {/* Avg Accuracy & Score */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
              <Target size={12} className="text-purple-600" /> Avg Accuracy
            </p>
            <p className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
              {summary.avgAccuracy || 0}%
            </p>
          </div>
          <p className="text-[11px] text-gray-500 mt-2">
            Avg <span className="font-bold text-gray-800">{summary.avgPoints || 0}</span> pts · Best {summary.bestPoints || 0}
          </p>
        </div>

        {/* Quiz -> Register Conversions */}
        <div className="bg-gradient-to-br from-white to-emerald-50/60 p-4 rounded-2xl border border-emerald-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
              <UserPlus size={12} className="text-emerald-600" /> Quiz Signups
            </p>
            <p className="text-2xl sm:text-3xl font-black text-emerald-800 mt-1">
              {regFunnel.totalCreated || 0}
            </p>
          </div>
          <p className="text-[11px] text-emerald-800/80 mt-2">
            {regFunnel.totalEntered || 0} tried · {regFunnel.conversionRate || 0}% conv · {regFunnel.totalVerified || 0} verified
          </p>
        </div>
      </div>

      {/* 2. GAMEPLAY DROP-OFF FUNNEL & WHERE PLAYERS STOPPED */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: 4-step retention funnel */}
        <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-gray-100">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900">
                Gameplay Progression &amp; Drop-Off Funnel
              </h2>
              <p className="text-xs text-gray-500">
                How far players get once they click Start Quiz ({formatTime(summary.avgTimeSeconds || 0)} avg completion time)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {(gameplayDropoff.steps || []).map((st: any, i: number) => {
              const barColors = ["bg-blue-600", "bg-indigo-600", "bg-purple-600", "bg-emerald-600"];
              return (
                <div key={i}>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-bold text-gray-800">
                      {i + 1}. {st.label}
                    </span>
                    <span className="font-mono font-bold text-gray-900">
                      {st.count} <span className="text-gray-400 font-normal">({st.pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColors[i] || "bg-black"}`}
                      style={{ width: `${Math.max(st.count > 0 ? 4 : 0, st.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Where Drop-offs Stopped */}
        <div className="lg:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="pb-2.5 mb-3 border-b border-gray-100">
              <h2 className="text-base sm:text-lg font-bold text-gray-900">
                Where Players Stopped (Drop-Offs)
              </h2>
              <p className="text-xs text-gray-500">
                Exact question stage where incomplete players exited
              </p>
            </div>

            {summary.totalAbandoned === 0 ? (
              <div className="py-6 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <p className="text-xs font-semibold text-gray-500">
                  No abandoned quiz attempts recorded in this timeframe.
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Players who exit mid-quiz will appear here with their exact last question number.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {(gameplayDropoff.stoppedAtBuckets || []).map((b: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/50 border border-rose-100">
                    <span className="text-xs font-semibold text-gray-800">{b.label}</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-mono font-bold text-xs">
                      {b.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. WHICH QUIZZES WERE PLAYED (PER-QUIZ BREAKDOWN) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-100">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <Trophy size={18} className="text-amber-500" />
              <span>Which Quizzes Were Played &amp; Scores Breakdown</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Click any quiz row to filter the individual player activity log below
            </p>
          </div>
          {selectedQuizSlug !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedQuizSlug("all")}
              className="text-xs font-bold text-blue-600 hover:underline cursor-pointer self-start sm:self-auto"
            >
              Show All Quizzes
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <th className="py-2.5 pr-3">Quiz Game</th>
                <th className="py-2.5 px-2 text-right">Tried</th>
                <th className="py-2.5 px-2 text-right">Completed</th>
                <th className="py-2.5 px-2 text-right">Dropped</th>
                <th className="py-2.5 px-2 text-right">Registered / Guest</th>
                <th className="py-2.5 px-2 text-right">Avg Score</th>
                <th className="py-2.5 px-2 text-right">Best Pts</th>
                <th className="py-2.5 pl-2 text-right">Avg Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {byQuiz.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400 italic text-xs">
                    No quizzes found.
                  </td>
                </tr>
              ) : (
                byQuiz.map((q: any) => {
                  const isSelected = selectedQuizSlug === (q.slug || q.title);
                  return (
                    <tr
                      key={q.slug || q.title}
                      onClick={() => setSelectedQuizSlug(isSelected ? "all" : q.slug || q.title)}
                      className={`cursor-pointer transition ${
                        isSelected ? "bg-blue-50/70" : "hover:bg-gray-50"
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5">
                          <span>{q.title}</span>
                          {isSelected && (
                            <span className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-bold">
                              Filtered
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-400">{q.category}</span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-gray-900">{q.tried}</td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-emerald-700">
                        {q.completed}{" "}
                        <span className="text-[10px] text-gray-400 font-normal">({q.completionRate}%)</span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-rose-600 font-semibold">{q.abandoned}</td>
                      <td className="py-3 px-2 text-right text-xs">
                        <span className="text-indigo-700 font-bold">{q.registeredCount} Reg</span>
                        <span className="text-gray-300 mx-1">/</span>
                        <span className="text-amber-700 font-bold">{q.guestCount} Guest</span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        {q.completed > 0 ? (
                          <span className="font-bold text-gray-900">
                            {q.avgScore}/{q.avgTotal}{" "}
                            <span className="text-emerald-700">({q.avgAccuracy}%)</span>
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-purple-700">
                        {q.bestPoints > 0 ? q.bestPoints.toLocaleString() : "—"}
                      </td>
                      <td className="py-3 pl-2 text-right font-mono text-gray-600">
                        {q.completed > 0 ? formatTime(q.avgTimeSeconds) : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3B. WHERE QUIZ PLAYERS CAME FROM & HOW THEY PLAYED */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs">
          <h3 className="text-sm font-bold text-gray-900">Where Quiz Players Came From</h3>
          <p className="text-[11px] text-gray-500 mb-3">
            Which app, search engine, or link brought people into a quiz — and whether they finished.
          </p>
          {byOriginChannel.length === 0 ? (
            <p className="text-xs text-gray-400 italic py-4 text-center">
              Origin tracking will populate automatically for new quiz sessions after the SQL migration runs.
            </p>
          ) : (
            <div className="space-y-2">
              {byOriginChannel.map((row: any) => {
                const compPct = row.tried > 0 ? Math.round((row.completed / row.tried) * 100) : 0;
                return (
                  <div key={row.channel} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-gray-800">{row.channel}</span>
                      <span className="font-semibold text-gray-600 tabular-nums">
                        {row.tried} tried · <span className="text-emerald-700">{row.completed} finished ({compPct}%)</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span>{row.registered} registered · {row.guest} guest</span>
                      <div className="w-28 bg-gray-200 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${compPct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs">
          <h3 className="text-sm font-bold text-gray-900">How They Played (Device Split)</h3>
          <p className="text-[11px] text-gray-500 mb-3">
            Breakdown of Mobile vs. Laptop/Desktop vs. Tablet across recorded quiz starts.
          </p>
          {byDevice.length === 0 ? (
            <p className="text-xs text-gray-400 italic py-4 text-center">
              Device split appears once new quiz attempts include device data.
            </p>
          ) : (
            (() => {
              const totalDevices = byDevice.reduce((acc: number, d: any) => acc + (d.count || 0), 0);
              return (
                <div className="space-y-2.5">
                  {byDevice.map((d: any) => {
                    const pct = totalDevices > 0 ? Math.round((d.count / totalDevices) * 100) : 0;
                    return (
                      <div key={d.device}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-bold text-gray-800">{d.device}</span>
                          <span className="font-semibold text-gray-600 tabular-nums">{d.count} ({pct}%)</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()
          )}
        </div>
      </div>

      {/* 4. QUIZ-TO-REGISTRATION FUNNEL & DROP-OFF DIAGNOSTICS */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <UserPlus size={18} className="text-emerald-600" />
              <span>Registrations Through Quizzes — Process &amp; Where Users Stopped</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Tracks every user trying to register from a quiz prompt, guest gate, or scorecard all the way to OTP email verification
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
              {regFunnel.totalCreated || 0} Created · {regFunnel.totalScoresClaimed || 0} Scores Claimed
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Step-by-step pipeline + By Entry Source */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Step-by-Step Registration Pipeline
              </p>
              {(regFunnel.steps || []).map((st: any, i: number) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-gray-800">
                      Step {i + 1}: {st.label}
                    </span>
                    <span className="font-mono font-bold text-gray-900">
                      {st.count} <span className="text-gray-400 font-normal">({st.pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${Math.max(st.count > 0 ? 4 : 0, st.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-gray-100">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                Entry Source Breakdown (Which Button Triggered Signup)
              </p>
              {(regFunnel.bySource || []).length === 0 ? (
                <p className="text-xs text-gray-400 italic py-3">
                  No quiz registration attempts recorded in this timeframe yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {regFunnel.bySource.map((s: any, i: number) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs"
                    >
                      <span className="font-semibold text-gray-800">{s.label}</span>
                      <span className="font-mono text-gray-700">
                        <strong>{s.entered}</strong> tried ·{" "}
                        <strong className="text-emerald-700">{s.created}</strong> created ({s.conversionRate}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Exact Drop Reasons & Blockers */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                Exact Reasons &amp; Form Steps Where Users Stopped
              </p>
              {(regFunnel.dropReasons || []).length === 0 ? (
                <div className="p-4 rounded-xl bg-gray-50 border border-dashed border-gray-200 text-center text-xs text-gray-400">
                  No drop-off blockers recorded yet (shows validation errors, closed modals &amp; abandoned fields).
                </div>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {regFunnel.dropReasons.map((d: any, i: number) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs"
                    >
                      <span className="font-semibold text-amber-950 truncate pr-2">{d.reason}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold shrink-0">
                        {d.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Individual Registration Journeys */}
            <div className="pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Recent Quiz Registration Journeys
                </p>
                <div className="flex bg-gray-100 p-0.5 rounded-lg text-[11px] font-bold">
                  {(["all", "completed", "dropped"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setRegFilter(t)}
                      className={`px-2 py-0.5 rounded-md capitalize cursor-pointer ${
                        regFilter === t ? "bg-white text-black shadow-2xs" : "text-gray-500"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {filteredJourneys.length === 0 ? (
                  <p className="text-xs text-gray-400 italic py-4 text-center">
                    No quiz registration journeys in this filter.
                  </p>
                ) : (
                  filteredJourneys.map((j: any) => (
                    <div
                      key={j.id}
                      className="p-2.5 rounded-xl border border-gray-100 bg-gray-50/60 text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-gray-900">
                            {j.registeredName || j.registeredEmail || "Anonymous Guest"}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              j.completed
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {j.completed ? (j.emailVerified ? "Verified" : "Created") : "Stopped"}
                          </span>
                          {j.scoresClaimed && (
                            <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded">
                              Score Claimed
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                          {j.entryLabel} · {j.quizTitle}
                        </p>
                        <p className="text-[11px] text-gray-700 mt-0.5">
                          Furthest step:{" "}
                          <span className="font-semibold">
                            {STEP_LABELS[j.highestStep] || j.highestStep}
                          </span>
                          {j.dropReason ? (
                            <span className="text-rose-700 font-semibold"> — {j.dropReason}</span>
                          ) : null}
                        </p>
                      </div>
                      <span className="text-[10px] text-gray-400 font-mono shrink-0">
                        {formatDateTimeIST(j.timestamp)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. DETAILED PLAYERS, SCORES & ATTEMPTS LOG */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <Sparkles size={17} className="text-indigo-600" />
              <span>Player Attempts, Scores &amp; Drop-Off Log ({filteredAttempts.length})</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Individual record of who tried or completed each quiz, whether Registered or Unregistered Guest, and exact scores
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            {(
              [
                { k: "all", label: "All" },
                { k: "completed", label: "Completed" },
                { k: "abandoned", label: "Dropped Off" },
                { k: "registered", label: "Registered" },
                { k: "guest", label: "Unregistered" },
                { k: "challenge", label: "Challenge" },
                { k: "practice", label: "Practice" },
              ] as const
            ).map((f) => (
              <button
                key={f.k}
                type="button"
                onClick={() => setAttemptFilter(f.k)}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  attemptFilter === f.k
                    ? "bg-black text-white shadow-2xs"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-white z-10 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="py-2.5 pr-3">Player</th>
                <th className="py-2.5 px-2">Account Status</th>
                <th className="py-2.5 px-2">Quiz Game</th>
                <th className="py-2.5 px-2">Mode / Diff</th>
                <th className="py-2.5 px-2">From Where · Device</th>
                <th className="py-2.5 px-2">Status / Where Stopped</th>
                <th className="py-2.5 px-2 text-right">Score &amp; Accuracy</th>
                <th className="py-2.5 px-2 text-right">Points</th>
                <th className="py-2.5 px-2 text-right">Duration</th>
                <th className="py-2.5 pl-2 text-right">Time (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredAttempts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-gray-400 italic">
                    No quiz attempts match this filter &amp; timeline.
                  </td>
                </tr>
              ) : (
                filteredAttempts.map((a: any) => {
                  const isAdmin = ["admin", "superadmin", "ceo", "jobadmin"].includes(
                    (a.userRole || "").toLowerCase().replace(/[\s_]+/g, "")
                  );
                  return (
                    <tr key={a.id} className="hover:bg-gray-50/70 transition">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5">
                          <span>{a.displayName}</span>
                          {isAdmin && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">
                              Admin
                            </span>
                          )}
                        </div>
                        {a.userEmail && (
                          <span className="text-[10px] text-gray-400 block">{a.userEmail}</span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {a.playerType === "registered" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-[10px]">
                            <UserCheck size={11} /> Registered
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                            <UserX size={11} /> Unregistered
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 font-semibold text-gray-800 max-w-[200px] truncate" title={a.quizTitle}>
                        {a.quizTitle}
                      </td>
                      <td className="py-3 px-2 capitalize text-gray-600">
                        <span className="font-semibold">{a.gameMode}</span> · {a.difficulty}
                      </td>
                      <td className="py-3 px-2 text-[11px] text-gray-600">
                        <div className="font-semibold text-gray-800">
                          {a.originChannel || <span className="text-gray-400 font-normal">Legacy / Unknown</span>}
                        </div>
                        <div className="text-[10px] text-gray-500">
                          {a.deviceType ? `${a.deviceType}${a.browserName ? ` · ${a.browserName}` : ""}` : "—"}
                        </div>
                        {a.entryTrigger && (
                          <div className="text-[10px] text-blue-600 truncate max-w-[160px]" title={a.entryTrigger}>
                            Via: {a.entryTrigger}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {a.status === "completed" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 size={12} /> Completed ({a.totalQuestions}/{a.totalQuestions})
                          </span>
                        ) : a.status === "abandoned" ? (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                            <XCircle size={12} /> Stopped at Q{a.lastQuestionIndex} of {a.totalQuestions} ({a.questionsAnswered} answered)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-blue-700 font-bold">
                            <Clock size={12} /> Playing Q{a.lastQuestionIndex} of {a.totalQuestions}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        {a.status === "completed" ? (
                          <span className="font-bold text-gray-900">
                            {a.score}/{a.totalQuestions}{" "}
                            <span className="text-emerald-700">({a.accuracy}%)</span>
                          </span>
                        ) : (
                          <span className="text-gray-400">Incomplete</span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-purple-700">
                        {a.status === "completed" ? a.points.toLocaleString() : "—"}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-gray-600">
                        {a.timeTakenSeconds > 0 ? formatTime(a.timeTakenSeconds) : "—"}
                      </td>
                      <td className="py-3 pl-2 text-right font-mono text-[11px] text-gray-500 whitespace-nowrap">
                        {formatDateTimeIST(a.timestamp)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
