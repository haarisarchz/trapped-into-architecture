"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import QuizEditor from "@/components/admin/QuizEditor";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { verifyClientAdminSession } from "@/components/admin/AdminRouteGuard";
import { CEO_ONLY_ROLES } from "@/lib/adminRoles";
import { 
  Plus, Play, Edit2, Trash2, Eye, EyeOff, Loader2, Sparkles, 
  HelpCircle, CheckCircle2, Trophy, Clock, Users, ArrowUpRight, Flag, Settings, RotateCcw
} from "lucide-react";
import {
  DEFAULT_QUIZ_ARENA_CONFIG,
  QuizArenaConfig,
} from "@/lib/quizConfig";

const sqlSnippet = `-- 🏛️ Architecture Quizzes Schema Migration
CREATE TABLE IF NOT EXISTS quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'Architects',
  cover_image TEXT,
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  order_index INTEGER DEFAULT 1,
  question_type TEXT NOT NULL DEFAULT 'choose',
  question_text TEXT NOT NULL,
  media_type TEXT DEFAULT 'none',
  media_url TEXT,
  options JSONB DEFAULT '[]'::jsonb,
  correct_answer TEXT NOT NULL,
  accepted_aliases JSONB DEFAULT '[]'::jsonb,
  explanation_clue TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quiz_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  display_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  time_taken_seconds INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view published quizzes" ON quizzes FOR SELECT USING (true);
CREATE POLICY "Admins can manage quizzes" ON quizzes FOR ALL USING (true);
CREATE POLICY "Public can view quiz questions" ON quiz_questions FOR SELECT USING (true);
CREATE POLICY "Admins can manage quiz questions" ON quiz_questions FOR ALL USING (true);
CREATE POLICY "Anyone can insert quiz scores" ON quiz_scores FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can view quiz scores for leaderboards" ON quiz_scores FOR SELECT USING (true);`;

export default function AdminQuizzesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sortBy, setSortBy] = useState<string>("latest_modified");
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [reports, setReports] = useState<any[]>([]);
  const [reportsSource, setReportsSource] = useState<"table" | "analytics">("table");
  const [quizConfig, setQuizConfig] = useState<QuizArenaConfig>({ ...DEFAULT_QUIZ_ARENA_CONFIG });
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [resettingScope, setResettingScope] = useState<string | null>(null);
  const [pushSummary, setPushSummary] = useState<{
    subscribers: { total: number; guests: number; registered: number; quizEnabled: number; jobsEnabled: number };
    funnel: {
      promptShown: number;
      promptAllow: number;
      allowRatePct: number;
      notifOpened: number;
      cardShown: number;
      answersTotal: number;
      answersToday: number;
      limitsReached: number;
      scorecardShares: number;
    };
  } | null>(null);

  const checkAccessAndDatabase = async () => {
    setLoading(true);
    const auth = await verifyClientAdminSession(CEO_ONLY_ROLES);
    if (!auth.ok) {
      router.push(auth.reason === "insufficient_role" ? "/admin" : "/");
      return;
    }

    const { error } = await supabase.from("quizzes").select("id").limit(1);
    if (error && (error.code === "42P01" || error.code === "PGRST205")) {
      setSetupRequired(true);
      setLoading(false);
      return;
    }

    fetch("/api/analytics/push-summary")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) setPushSummary(d);
      })
      .catch(() => {});

    fetchQuizConfig();
    setSetupRequired(false);
    fetchQuizzes();
  };

  const getAdminAuthHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
    return headers;
  };

  const fetchQuizConfig = async () => {
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/quiz-config", { headers });
      const json = await res.json();
      if (json?.success && json.config) {
        setQuizConfig(json.config);
      }
    } catch {}
  };

  const saveQuizConfig = async () => {
    setSavingConfig(true);
    setConfigMsg(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/quiz-config", {
        method: "POST",
        headers,
        body: JSON.stringify({ config: quizConfig }),
      });
      const json = await res.json();
      if (json?.success && json.config) {
        setQuizConfig(json.config);
        setConfigMsg("Saved! Homepage, Quizzes & Leaderboard updated.");
      } else {
        setConfigMsg(json?.error || "Failed to save settings.");
      }
    } catch (e: any) {
      setConfigMsg(e?.message || "Failed to save settings.");
    } finally {
      setSavingConfig(false);
    }
  };

  const resetChallengeScores = async (scope: "challenge_current" | "challenge_all") => {
    const label = scope === "challenge_current" ? "the current period's Challenge" : "ALL Challenge";
    if (!confirm(`Clear all real player scores for ${label} leaderboard? Seeded entries will remain if enabled.`)) return;
    setResettingScope(scope);
    setConfigMsg(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch(`/api/admin/quiz-config?scope=${scope}`, {
        method: "DELETE",
        headers,
      });
      const json = await res.json();
      if (json?.success) {
        setConfigMsg(`Cleared ${json.deleted ?? 0} real score(s) from ${label} leaderboard.`);
      } else {
        setConfigMsg(json?.error || "Failed to clear scores.");
      }
    } catch (e: any) {
      setConfigMsg(e?.message || "Failed to clear scores.");
    } finally {
      setResettingScope(null);
    }
  };

  const fetchReports = async () => {
    const { data, error } = await supabase
      .from("quiz_question_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && data) {
      setReportsSource("table");
      setReports(data);
      return;
    }

    // Fallback: read from quiz_analytics_events if quiz_question_reports table isn't created yet
    const { data: evData } = await supabase
      .from("quiz_analytics_events")
      .select("id, quiz_id, quiz_slug, question_id, metadata, created_at")
      .eq("event_type", "question_report")
      .order("created_at", { ascending: false })
      .limit(50);

    if (evData) {
      setReportsSource("analytics");
      setReports(
        evData.map((ev: any) => ({
          id: ev.id,
          quiz_id: ev.quiz_id,
          quiz_slug: ev.quiz_slug,
          question_id: ev.question_id,
          question_text: ev.metadata?.question_text || "",
          reason: ev.metadata?.reason || "Reported issue",
          message: ev.metadata?.message || "",
          reporter_name: ev.metadata?.reporter_name || "User",
          status: "open",
          created_at: ev.created_at,
        }))
      );
    }
  };

  const resolveReport = async (reportId: string) => {
    setReports(prev => prev.map(r => (r.id === reportId ? { ...r, status: "resolved" } : r)));
    if (reportsSource === "table") {
      await supabase.from("quiz_question_reports").update({ status: "resolved" }).eq("id", reportId);
    }
  };

  const fetchQuizzes = async () => {
    const { data, error } = await supabase
      .from("quizzes")
      .select("*, quiz_questions(count), quiz_scores(count)")
      .order("created_at", { ascending: false });

    if (data) setQuizzes(data);
    await fetchReports();
    setLoading(false);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const editId = params.get("edit");
      if (editId) {
        router.replace(`/admin/quizzes/edit/${editId}`);
        return;
      }
    }
    checkAccessAndDatabase();
  }, []);

  const togglePublish = async (quiz: any) => {
    const newState = !quiz.is_published;
    setQuizzes(quizzes.map(q => q.id === quiz.id ? { ...q, is_published: newState } : q));
    await supabase.from("quizzes").update({ is_published: newState }).eq("id", quiz.id);
  };

  const deleteQuiz = async (quizId: string) => {
    if (!confirm("Are you sure you want to delete this quiz? All its questions and scores will be deleted.")) return;
    setQuizzes(quizzes.filter(q => q.id !== quizId));
    await supabase.from("quizzes").delete().eq("id", quizId);
  };

  const copySql = () => {
    navigator.clipboard.writeText(sqlSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // If in Editor Mode (creating or editing)
  if (isCreatingNew || editingQuizId) {
    return (
      <>
        <div className="min-h-screen bg-gray-50 pt-[80px]">
          <QuizEditor 
            quizId={editingQuizId || undefined} 
            onBack={() => {
              setIsCreatingNew(false);
              setEditingQuizId(null);
              fetchQuizzes();
            }} 
          />
        </div>
      </>
    );
  }

  const totalQuestions = quizzes.reduce((sum, q) => sum + (q.quiz_questions?.[0]?.count || 0), 0);
  const totalPlays = quizzes.reduce((sum, q) => sum + (q.quiz_scores?.[0]?.count || 0), 0);

  return (
    <>
      <div className="min-h-screen bg-gray-50 pt-[80px] pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          {/* Header Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 py-6 border-b border-gray-200">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <AdminQuickMenu />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                  🏛️ Architecture Quiz Manager
                  <span className="text-xs bg-black text-white px-2.5 py-0.5 rounded-full font-bold uppercase">
                    Admin
                  </span>
                </h1>
                <p className="text-xs text-gray-500 mt-1">
                  Create multiple choice and fill-up quizzes directly linked with the Architecture Catalog.
                </p>
              </div>
            </div>

            {!setupRequired && !loading && (
              <div className="flex items-center gap-2">
                <Link 
                  href="/admin/quizzes/new"
                  className="flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition shadow-sm"
                >
                  <Plus size={16} /> Create New Quiz
                </Link>
              </div>
            )}
          </div>

          {/* SETUP REQUIRED SCREEN */}
          {setupRequired ? (
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-200 max-w-3xl mx-auto mt-10">
              <h2 className="text-2xl font-bold text-red-600 mb-4">Database Setup Required</h2>
              <p className="text-gray-600 mb-6 text-sm">
                The Architecture Quiz tables (<code className="font-mono text-xs bg-gray-100 p-1 rounded">quizzes</code>, <code className="font-mono text-xs bg-gray-100 p-1 rounded">quiz_questions</code>, <code className="font-mono text-xs bg-gray-100 p-1 rounded">quiz_scores</code>) do not exist yet. Please run this script in your Supabase SQL editor:
              </p>
              <div className="relative">
                <pre className="bg-gray-900 text-green-400 p-6 rounded-xl overflow-x-auto text-xs font-mono mb-6 max-h-96">
                  {sqlSnippet}
                </pre>
                <button
                  onClick={copySql}
                  className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1"
                >
                  {copied ? <CheckCircle2 size={13} className="text-green-400" /> : null}
                  {copied ? "Copied!" : "Copy SQL"}
                </button>
              </div>
              <button 
                onClick={checkAccessAndDatabase} 
                className="w-full py-3.5 bg-black text-white font-bold rounded-xl hover:bg-gray-800 transition text-sm"
              >
                I have run the SQL script. Reload Quiz Manager.
              </button>
            </div>
          ) : loading ? (
            <div className="py-24 text-center text-gray-500 font-bold flex flex-col items-center gap-2">
              <Loader2 className="animate-spin text-black" size={24} />
              <span>Loading Quizzes...</span>
            </div>
          ) : (
            <>
              {/* STATS OVERVIEW CARDS */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-6">
                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Quizzes</p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-1">{quizzes.length}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Published Live</p>
                  <p className="text-2xl font-extrabold text-emerald-600 mt-1">
                    {quizzes.filter(q => q.is_published).length}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Questions</p>
                  <p className="text-2xl font-extrabold text-blue-600 mt-1">{totalQuestions}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Plays</p>
                  <p className="text-2xl font-extrabold text-purple-600 mt-1">{totalPlays}</p>
                </div>
              </div>

              {/* PUSH NOTIFICATIONS & DAILY QUICK QUIZ ANALYTICS */}
              {pushSummary && (
                <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-xs mb-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-black uppercase tracking-wider text-gray-900">
                      🔔 Push Notifications &amp; Daily Quick Quiz Funnel
                    </h2>
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      Allow Rate: {pushSummary.funnel.allowRatePct}% ({pushSummary.funnel.promptAllow}/{pushSummary.funnel.promptShown})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                      <p className="font-bold text-gray-500 uppercase text-[10px]">Push Subscribers</p>
                      <p className="text-xl font-black text-gray-900 mt-0.5">{pushSummary.subscribers.total}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {pushSummary.subscribers.guests} Guests • {pushSummary.subscribers.registered} Registered
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                      <p className="font-bold text-gray-500 uppercase text-[10px]">Alert Opt-Ins</p>
                      <p className="text-xl font-black text-amber-600 mt-0.5">{pushSummary.subscribers.quizEnabled} Quiz</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {pushSummary.subscribers.jobsEnabled} Job Summary
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                      <p className="font-bold text-gray-500 uppercase text-[10px]">Quick Quiz Plays</p>
                      <p className="text-xl font-black text-blue-600 mt-0.5">{pushSummary.funnel.answersToday} Today</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {pushSummary.funnel.cardShown} Cards Shown • {pushSummary.funnel.answersTotal} Total
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                      <p className="font-bold text-gray-500 uppercase text-[10px]">Opens &amp; Shares</p>
                      <p className="text-xl font-black text-emerald-600 mt-0.5">{pushSummary.funnel.notifOpened} Opens</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {pushSummary.funnel.limitsReached} Finished • {pushSummary.funnel.scorecardShares} Shared
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* MANUAL CHALLENGE & LEADERBOARD CONTROLS */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
                      <Settings size={15} className="text-amber-600" />
                      Challenge &amp; Leaderboard Controls
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Operate Weekly Challenge / Daily Quiz and live leaderboard tabs manually — changes apply immediately across Homepage &amp; Quizzes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={saveQuizConfig}
                    disabled={savingConfig}
                    className="px-4 py-2 bg-black hover:bg-gray-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                  >
                    {savingConfig ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                    {savingConfig ? "Saving..." : "Save Controls"}
                  </button>
                </div>

                {configMsg && (
                  <div className="mb-4 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                    {configMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Mixed Challenge Settings */}
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-gray-800">
                        🏆 Mixed Challenge Mode
                      </span>
                      <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quizConfig.challengeEnabled}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, challengeEnabled: e.target.checked }))}
                          className="rounded border-gray-300"
                        />
                        Enabled Live
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Cadence</label>
                        <select
                          value={quizConfig.challengeCadence}
                          onChange={(e) => {
                            const next = e.target.value as "weekly" | "daily";
                            setQuizConfig((c) => ({
                              ...c,
                              challengeCadence: next,
                              challengeTitle:
                                c.challengeTitle === "Weekly Challenge" || c.challengeTitle === "Daily Quiz"
                                  ? next === "daily" ? "Daily Quiz" : "Weekly Challenge"
                                  : c.challengeTitle,
                            }));
                          }}
                          className="w-full text-xs font-bold border border-gray-200 bg-white rounded-lg px-2.5 py-1.5"
                        >
                          <option value="weekly">Weekly (Sun–Sat IST)</option>
                          <option value="daily">Daily (24h Midnight IST)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Display Title</label>
                        <input
                          type="text"
                          value={quizConfig.challengeTitle}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, challengeTitle: e.target.value }))}
                          className="w-full text-xs font-bold border border-gray-200 bg-white rounded-lg px-2.5 py-1.5"
                          placeholder="Weekly Challenge"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Questions</label>
                        <select
                          value={quizConfig.challengeQuestionCount}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, challengeQuestionCount: Number(e.target.value) }))}
                          className="w-full text-xs font-bold border border-gray-200 bg-white rounded-lg px-2 py-1.5"
                        >
                          <option value={10}>10 Qs</option>
                          <option value={15}>15 Qs</option>
                          <option value={20}>20 Qs</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Timer</label>
                        <select
                          value={quizConfig.challengeTimerSeconds}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, challengeTimerSeconds: Number(e.target.value) }))}
                          className="w-full text-xs font-bold border border-gray-200 bg-white rounded-lg px-2 py-1.5"
                        >
                          <option value={300}>5m 00s</option>
                          <option value={450}>7m 30s</option>
                          <option value={600}>10m 00s</option>
                          <option value={900}>15m 00s</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Difficulty</label>
                        <select
                          value={quizConfig.challengeDifficulty}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, challengeDifficulty: e.target.value as "easy" | "medium" | "hard" }))}
                          className="w-full text-xs font-bold border border-gray-200 bg-white rounded-lg px-2 py-1.5"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Guest Limit</label>
                        <select
                          value={quizConfig.guestChallengeLimit}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, guestChallengeLimit: Number(e.target.value) }))}
                          className="w-full text-xs font-bold border border-gray-200 bg-white rounded-lg px-2 py-1.5"
                        >
                          <option value={1}>1 Free Play</option>
                          <option value={0}>Unlimited</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Right: Leaderboard Settings */}
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-gray-800">
                        📊 Leaderboard Controls
                      </span>
                      <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quizConfig.leaderboardEnabled}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, leaderboardEnabled: e.target.checked }))}
                          className="rounded border-gray-300"
                        />
                        Show Standings
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-gray-700">
                      <label className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-2.5 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quizConfig.seededFallbackEnabled}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, seededFallbackEnabled: e.target.checked }))}
                        />
                        Seeded Placeholders (5)
                      </label>
                      <label className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-2.5 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quizConfig.includeChallengeInOverall}
                          onChange={(e) => setQuizConfig((c) => ({ ...c, includeChallengeInOverall: e.target.checked }))}
                        />
                        Add Challenge to Overall
                      </label>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold uppercase text-gray-500 mb-1.5">Visible Overall Period Tabs</p>
                      <div className="flex flex-wrap gap-2 text-xs font-bold">
                        <label className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={quizConfig.showOverallWeekly}
                            onChange={(e) => setQuizConfig((c) => ({ ...c, showOverallWeekly: e.target.checked }))}
                          />
                          Weekly
                        </label>
                        <label className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={quizConfig.showOverallMonthly}
                            onChange={(e) => setQuizConfig((c) => ({ ...c, showOverallMonthly: e.target.checked }))}
                          />
                          Monthly
                        </label>
                        <label className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={quizConfig.showOverallYearly}
                            onChange={(e) => setQuizConfig((c) => ({ ...c, showOverallYearly: e.target.checked }))}
                          />
                          Yearly
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-200">
                      <button
                        type="button"
                        onClick={() => resetChallengeScores("challenge_current")}
                        disabled={resettingScope !== null}
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold transition cursor-pointer flex items-center gap-1"
                      >
                        <RotateCcw size={11} />
                        {resettingScope === "challenge_current" ? "Clearing..." : "Reset Current Challenge Scores"}
                      </button>
                      <button
                        type="button"
                        onClick={() => resetChallengeScores("challenge_all")}
                        disabled={resettingScope !== null}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 text-[11px] font-bold transition cursor-pointer"
                      >
                        {resettingScope === "challenge_all" ? "Clearing..." : "Clear All Challenge History"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* QUIZZES LIST HEADER & SORT TOOLBAR */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6 bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-gray-700">Sort By:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="text-xs font-bold border border-gray-200 bg-gray-50 rounded-xl px-3 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-black cursor-pointer"
                  >
                    <option value="latest_modified">Latest Modified (Default)</option>
                    <option value="latest_added">Latest Added</option>
                    <option value="oldest_added">Oldest Added</option>
                    <option value="most_questions">Most Questions</option>
                    <option value="alphabetical">Title (A - Z)</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Search quiz title..."
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    className="text-xs border border-gray-200 bg-gray-50 rounded-xl px-3 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-black w-48 sm:w-64"
                  />
                  {searchFilter && (
                    <button
                      onClick={() => setSearchFilter("")}
                      className="text-xs text-gray-400 hover:text-black font-bold"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* QUIZZES LIST */}
              {quizzes.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center max-w-lg mx-auto my-8">
                  <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
                    🏛️
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-1">No Quizzes Created Yet</h3>
                  <p className="text-xs text-gray-500 mb-6">
                    Create your first quiz! You can import questions, photos, and answers directly from the Architecture Catalog with 1 click.
                  </p>
                  <Link 
                    href="/admin/quizzes/new"
                    className="px-5 py-2.5 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition shadow-sm inline-block"
                  >
                    + Create First Quiz
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[...quizzes]
                    .filter(q => {
                      if (!searchFilter) return true;
                      const term = searchFilter.toLowerCase();
                      return (q.title || "").toLowerCase().includes(term) || (q.category || "").toLowerCase().includes(term);
                    })
                    .sort((a, b) => {
                      if (sortBy === "latest_added") {
                        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
                      }
                      if (sortBy === "oldest_added") {
                        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
                      }
                      if (sortBy === "latest_modified") {
                        return new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime();
                      }
                      if (sortBy === "most_questions") {
                        const countA = a.quiz_questions?.[0]?.count || 0;
                        const countB = b.quiz_questions?.[0]?.count || 0;
                        return countB - countA;
                      }
                      if (sortBy === "alphabetical") {
                        return (a.title || "").localeCompare(b.title || "");
                      }
                      return 0;
                    })
                    .map((quiz) => {
                      const questionCount = quiz.quiz_questions?.[0]?.count || 0;
                      const playsCount = quiz.quiz_scores?.[0]?.count || 0;

                    return (
                      <div 
                        key={quiz.id}
                        className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col group"
                      >
                        {/* Cover Image */}
                        <div className="h-40 bg-gray-100 relative overflow-hidden">
                          {quiz.cover_image ? (
                            <img 
                              src={quiz.cover_image} 
                              alt={quiz.title} 
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300" 
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400">
                              <span className="text-4xl mb-1">🏛️</span>
                              <span className="text-xs font-semibold">Architecture Quiz</span>
                            </div>
                          )}

                          {/* Status Badge */}
                          <div className="absolute top-3 left-3">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-xs ${
                              quiz.is_published 
                                ? "bg-emerald-500 text-white" 
                                : "bg-gray-900/80 text-white backdrop-blur-xs"
                            }`}>
                              {quiz.is_published ? "Live" : "Draft"}
                            </span>
                          </div>

                          <div className="absolute top-3 right-3">
                            <span className="bg-white/90 backdrop-blur-xs text-gray-800 text-[11px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                              {quiz.category}
                            </span>
                          </div>
                        </div>

                        {/* Content */}
                        <div className="p-5 flex-1 flex flex-col">
                          <h3 className="text-base font-bold text-gray-900 line-clamp-1 mb-1">
                            {quiz.title}
                          </h3>
                          <p className="text-xs text-gray-500 line-clamp-2 mb-4 flex-1">
                            {quiz.description || "No description provided."}
                          </p>

                          {/* Meta Counters */}
                          <div className="flex items-center justify-between text-xs text-gray-500 pt-3 border-t border-gray-100 mb-4 font-medium">
                            <span className="flex items-center gap-1">
                              <HelpCircle size={13} className="text-blue-600" /> {questionCount} Questions
                            </span>
                            <span className="flex items-center gap-1">
                              <Users size={13} className="text-purple-600" /> {playsCount} Plays
                            </span>
                            <span className="text-gray-400 font-mono text-[11px]">
                              /{quiz.slug}
                            </span>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2">
                            <Link 
                              href={`/admin/quizzes/edit/${quiz.id}`}
                              className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-xl text-xs transition flex items-center justify-center gap-1 border border-gray-200"
                            >
                              <Edit2 size={13} /> Edit
                            </Link>

                            <a 
                              href={`/quizzes/${quiz.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition border border-gray-200"
                              title="Preview / Play Quiz"
                            >
                              <Eye size={15} />
                            </a>

                            <button 
                              onClick={() => togglePublish(quiz)}
                              className={`p-2 rounded-xl transition border ${
                                quiz.is_published 
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" 
                                  : "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200"
                              }`}
                              title={quiz.is_published ? "Unpublish to Draft" : "Publish to Live"}
                            >
                              {quiz.is_published ? <CheckCircle2 size={15} /> : <EyeOff size={15} />}
                            </button>

                            <button 
                              onClick={() => deleteQuiz(quiz.id)}
                              className="p-2 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-xl transition border border-red-200"
                              title="Delete Quiz"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* REPORTED QUESTIONS MODERATION PANEL */}
              <div className="mt-10 bg-white rounded-3xl border border-gray-200 p-6 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
                    <Flag size={16} className="text-red-600" />
                    Reported Questions ({reports.filter(r => r.status !== "resolved").length} Open)
                  </h2>
                  <button
                    type="button"
                    onClick={fetchReports}
                    className="text-xs font-bold text-gray-600 hover:text-black px-3 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>

                {reports.length === 0 ? (
                  <p className="text-xs text-gray-500 py-4 text-center">
                    No question reports yet. Players can flag issues using the Report button on any quiz question.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          rep.status === "resolved"
                            ? "bg-gray-50 border-gray-200 opacity-65"
                            : "bg-red-50/40 border-red-200"
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              rep.status === "resolved" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                            }`}>
                              {rep.status || "open"}
                            </span>
                            <span className="text-xs font-extrabold text-gray-900">{rep.reason}</span>
                            {rep.quiz_slug && (
                              <span className="text-[10px] font-mono text-gray-500">({rep.quiz_slug})</span>
                            )}
                          </div>
                          {rep.question_text && (
                            <p className="text-xs text-gray-800 font-semibold truncate">{rep.question_text}</p>
                          )}
                          {rep.message && (
                            <p className="text-xs text-gray-600 italic">&ldquo;{rep.message}&rdquo;</p>
                          )}
                          <p className="text-[10px] text-gray-400">
                            By {rep.reporter_name || "User"} • {rep.created_at ? new Date(rep.created_at).toLocaleString() : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {rep.quiz_id && (
                            <Link
                              href={`/admin/quizzes/edit/${rep.quiz_id}`}
                              className="px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800"
                            >
                              Edit Quiz
                            </Link>
                          )}
                          {rep.status !== "resolved" && (
                            <button
                              type="button"
                              onClick={() => resolveReport(rep.id)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
