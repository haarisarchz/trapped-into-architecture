"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import { supabase } from "@/lib/supabase";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import {
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Database,
  FileText,
  Filter,
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  AlertTriangle,
} from "lucide-react";

type ExamResource = {
  id: string;
  slug: string;
  title: string;
  short_name: string;
  category: string;
  status: "draft" | "qa_review" | "published";
  version_label: string;
  conducting_body: string | null;
  official_urls: { label: string; url: string }[];
  what_is_it: string;
  history: string;
  benefits: string;
  eligibility: string;
  rules_and_regulations: string;
  exam_pattern_json: Record<string, unknown>;
  is_featured: boolean;
  sort_order: number;
};

type SyllabusNode = {
  id: string;
  exam_id: string;
  parent_id: string | null;
  node_type: "section" | "module" | "topic";
  title: string;
  description: string;
  weightage_pct: number | null;
  key_concepts: string[];
  study_notes: string;
  sort_order: number;
};

type PyqPaper = {
  id: string;
  exam_id: string;
  year: number;
  shift_label: string;
  title: string;
  paper_url: string | null;
  answer_key_url: string | null;
  total_questions: number;
  notes: string;
};

type SourceChunk = {
  id: string;
  exam_id: string;
  source_title: string;
  source_url: string | null;
  version_year: string;
  section_tag: string;
  chunk_index: number;
  content: string;
};

type ExamQuestion = {
  id: string;
  exam_id: string;
  syllabus_node_id: string | null;
  source_chunk_id: string | null;
  source_type: string;
  question_type: "mcq" | "msq" | "nat" | "spatial_svg";
  stem: string;
  svg_spec: string | null;
  options_json: { id: string; text: string }[];
  answer_json: Record<string, unknown>;
  explanation_md: string;
  difficulty: string;
  access_tier: "free" | "paid";
  verification_status: "pending" | "verified" | "rejected" | "flagged";
  verification_notes: string;
};

const MIGRATION_HINT = `-- Run supabase/migrations/20261202_create_exam_resources_tables.sql
-- in your Supabase SQL Editor to create the Exam Resources tables.`;

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-amber-100 text-amber-800 border-amber-200",
  qa_review: "bg-blue-100 text-blue-800 border-blue-200",
  published: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const VERIFY_BADGE: Record<string, string> = {
  verified: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  flagged: "bg-orange-100 text-orange-800",
  rejected: "bg-red-100 text-red-800",
};

export default function AdminExamResourcesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [exams, setExams] = useState<ExamResource[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"guide" | "syllabus" | "pyqs" | "questions" | "sources">("guide");
  const swipeHandlers = useSwipeTabs({
    tabs: ["guide", "syllabus", "pyqs", "questions", "sources"] as const,
    activeTab,
    onChangeTab: setActiveTab,
  });

  // Child data for selected exam
  const [syllabusNodes, setSyllabusNodes] = useState<SyllabusNode[]>([]);
  const [pyqs, setPyqs] = useState<PyqPaper[]>([]);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [sourceChunks, setSourceChunks] = useState<SourceChunk[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Filters for Question Bank
  const [qStatusFilter, setQStatusFilter] = useState<string>("all");
  const [qTierFilter, setQTierFilter] = useState<string>("all");
  const [qTypeFilter, setQTypeFilter] = useState<string>("all");

  // Guide editing state
  const [guideForm, setGuideForm] = useState<Partial<ExamResource>>({});
  const [savingGuide, setSavingGuide] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // New exam modal state
  const [showNewExamModal, setShowNewExamModal] = useState(false);
  const [newExam, setNewExam] = useState({
    slug: "",
    title: "",
    short_name: "",
    category: "ug_entrance",
    version_label: "2026",
    conducting_body: "",
  });

  // New syllabus node form
  const [newNode, setNewNode] = useState({
    title: "",
    node_type: "module" as "section" | "module" | "topic",
    weightage_pct: "",
    study_notes: "",
  });

  // New PYQ form
  const [newPyq, setNewPyq] = useState({
    year: new Date().getFullYear() - 1,
    shift_label: "Main",
    title: "",
    paper_url: "",
    answer_key_url: "",
    total_questions: 0,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchExams = useCallback(async () => {
    const { data, error } = await supabase
      .from("exam_resources")
      .select("*")
      .order("sort_order", { ascending: true });

    if (error) {
      if (
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message?.includes("does not exist") ||
        error.message?.includes("Could not find the table")
      ) {
        setSetupRequired(true);
      } else {
        console.error("Failed to fetch exam_resources:", error);
      }
      return;
    }

    setSetupRequired(false);
    const list = (data || []) as ExamResource[];
    setExams(list);
    if (list.length > 0) {
      const examParam = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("exam") : null;
      const matched = examParam
        ? list.find((e) => e.slug === examParam || e.id === examParam)
        : null;
      if (matched) {
        setSelectedExamId(matched.id);
      } else if (!selectedExamId) {
        setSelectedExamId(list[0].id);
      }
    }
  }, [selectedExamId]);

  const checkAccessAndLoad = useCallback(async () => {
    setLoading(true);
    try {
      const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (!stored) {
        router.push("/admin");
        return;
      }
      const lookupField = stored.username ? "username" : "email";
      const lookupValue = stored.username || stored.email;
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq(lookupField, lookupValue)
        .single();

      const role = (profile?.role || "").toLowerCase().replace(/[\s_]+/g, "");
      if (role !== "ceo") {
        router.push("/admin");
        return;
      }

      await fetchExams();
    } catch (err) {
      console.error("Admin resources init error:", err);
    } finally {
      setLoading(false);
    }
  }, [fetchExams, router]);

  useEffect(() => {
    checkAccessAndLoad();
  }, [checkAccessAndLoad]);

  const loadExamDetails = useCallback(async (examId: string) => {
    setLoadingDetails(true);
    try {
      const [sylRes, pyqRes, qRes, srcRes] = await Promise.all([
        supabase.from("exam_syllabus_nodes").select("*").eq("exam_id", examId).order("sort_order", { ascending: true }),
        supabase.from("exam_pyq_papers").select("*").eq("exam_id", examId).order("year", { ascending: false }),
        supabase.from("exam_questions").select("*").eq("exam_id", examId).order("created_at", { ascending: false }),
        supabase.from("exam_source_chunks").select("*").eq("exam_id", examId).order("chunk_index", { ascending: true }),
      ]);

      setSyllabusNodes((sylRes.data || []) as SyllabusNode[]);
      setPyqs((pyqRes.data || []) as PyqPaper[]);
      setQuestions((qRes.data || []) as ExamQuestion[]);
      setSourceChunks((srcRes.data || []) as SourceChunk[]);
    } catch (err) {
      console.error("Failed loading exam details:", err);
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || null;

  useEffect(() => {
    if (selectedExam) {
      setGuideForm(selectedExam);
      loadExamDetails(selectedExam.id);
    }
  }, [selectedExamId, exams, loadExamDetails, selectedExam]);

  const handleSaveGuide = async () => {
    if (!selectedExam) return;
    setSavingGuide(true);
    try {
      const { error } = await supabase
        .from("exam_resources")
        .update({
          title: guideForm.title,
          short_name: guideForm.short_name,
          category: guideForm.category,
          status: guideForm.status,
          version_label: guideForm.version_label,
          conducting_body: guideForm.conducting_body,
          what_is_it: guideForm.what_is_it,
          history: guideForm.history,
          benefits: guideForm.benefits,
          eligibility: guideForm.eligibility,
          rules_and_regulations: guideForm.rules_and_regulations,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedExam.id);

      if (error) throw error;
      showToast("Saved exam guide & status");
      await fetchExams();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save";
      showToast(`Error: ${msg}`);
    } finally {
      setSavingGuide(false);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExam.slug.trim() || !newExam.title.trim()) return;
    const { data, error } = await supabase
      .from("exam_resources")
      .insert({
        slug: newExam.slug.trim().toLowerCase(),
        title: newExam.title.trim(),
        short_name: newExam.short_name.trim() || newExam.slug.trim().toUpperCase(),
        category: newExam.category,
        version_label: newExam.version_label,
        conducting_body: newExam.conducting_body,
        status: "draft",
        sort_order: exams.length + 1,
      })
      .select()
      .single();

    if (error) {
      showToast(`Create failed: ${error.message}`);
      return;
    }
    setShowNewExamModal(false);
    setNewExam({ slug: "", title: "", short_name: "", category: "ug_entrance", version_label: "2026", conducting_body: "" });
    await fetchExams();
    if (data?.id) setSelectedExamId(data.id);
    showToast("Created new exam in draft mode");
  };

  const handleAddSyllabusNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !newNode.title.trim()) return;
    const { error } = await supabase.from("exam_syllabus_nodes").insert({
      exam_id: selectedExam.id,
      node_type: newNode.node_type,
      title: newNode.title.trim(),
      weightage_pct: newNode.weightage_pct ? Number(newNode.weightage_pct) : null,
      study_notes: newNode.study_notes,
      sort_order: syllabusNodes.length + 1,
    });
    if (error) {
      showToast(`Error adding node: ${error.message}`);
      return;
    }
    setNewNode({ title: "", node_type: "module", weightage_pct: "", study_notes: "" });
    await loadExamDetails(selectedExam.id);
    showToast("Added syllabus item");
  };

  const handleDeleteSyllabusNode = async (id: string) => {
    if (!selectedExam) return;
    await supabase.from("exam_syllabus_nodes").delete().eq("id", id);
    await loadExamDetails(selectedExam.id);
  };

  const handleAddPyq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !newPyq.title.trim()) return;
    const { error } = await supabase.from("exam_pyq_papers").insert({
      exam_id: selectedExam.id,
      year: Number(newPyq.year),
      shift_label: newPyq.shift_label,
      title: newPyq.title.trim(),
      paper_url: newPyq.paper_url || null,
      answer_key_url: newPyq.answer_key_url || null,
      total_questions: Number(newPyq.total_questions) || 0,
    });
    if (error) {
      showToast(`Error adding PYQ: ${error.message}`);
      return;
    }
    setNewPyq({ year: new Date().getFullYear() - 1, shift_label: "Main", title: "", paper_url: "", answer_key_url: "", total_questions: 0 });
    await loadExamDetails(selectedExam.id);
    showToast("Added PYQ paper");
  };

  const handleToggleQuestionTier = async (q: ExamQuestion) => {
    const nextTier = q.access_tier === "free" ? "paid" : "free";
    await supabase.from("exam_questions").update({ access_tier: nextTier }).eq("id", q.id);
    setQuestions((prev) => prev.map((item) => (item.id === q.id ? { ...item, access_tier: nextTier } : item)));
  };

  const handleUpdateVerification = async (q: ExamQuestion, status: ExamQuestion["verification_status"]) => {
    await supabase.from("exam_questions").update({ verification_status: status }).eq("id", q.id);
    setQuestions((prev) => prev.map((item) => (item.id === q.id ? { ...item, verification_status: status } : item)));
  };

  const filteredQuestions = questions.filter((q) => {
    if (qStatusFilter !== "all" && q.verification_status !== qStatusFilter) return false;
    if (qTierFilter !== "all" && q.access_tier !== qTierFilter) return false;
    if (qTypeFilter !== "all" && q.question_type !== qTypeFilter) return false;
    return true;
  });

  const verifiedCount = questions.filter((q) => q.verification_status === "verified").length;
  const freeCount = questions.filter((q) => q.access_tier === "free").length;
  const paidCount = questions.filter((q) => q.access_tier === "paid").length;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight">Exam Resources Database</h1>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-900 text-white uppercase">
                  Private Staging
                </span>
              </div>
              <p className="text-sm text-gray-500">
                Manage NATA, GATE AR, IGBC AP &amp; LEED GA guides, syllabus trees, PYQs, and verified practice banks.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchExams()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition cursor-pointer"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
            <button
              onClick={() => setShowNewExamModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-black text-white rounded-xl hover:bg-gray-800 transition cursor-pointer"
            >
              <Plus size={16} />
              Add Exam
            </button>
          </div>
        </div>

        {toast && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold flex items-center gap-2 shadow">
            <CheckCircle2 size={16} className="text-emerald-400" />
            {toast}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-gray-500" size={28} />
            <p className="text-sm text-gray-500 font-medium">Checking database schema &amp; loading exams...</p>
          </div>
        ) : setupRequired ? (
          <div className="bg-white rounded-2xl border border-amber-200 p-8 shadow-sm">
            <div className="flex items-start gap-3 mb-4">
              <Database className="text-amber-600 shrink-0 mt-0.5" size={24} />
              <div>
                <h2 className="text-lg font-bold text-gray-900">Exam Resources Tables Not Created Yet</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Run the migration file{" "}
                  <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs font-mono">
                    supabase/migrations/20261202_create_exam_resources_tables.sql
                  </code>{" "}
                  in your Supabase SQL Editor, then click <strong>Refresh</strong>.
                </p>
              </div>
            </div>
            <div className="bg-gray-900 text-gray-100 rounded-xl p-4 text-xs font-mono flex items-center justify-between gap-4">
              <span>{MIGRATION_HINT}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText("supabase/migrations/20261202_create_exam_resources_tables.sql");
                  setCopiedSql(true);
                  setTimeout(() => setCopiedSql(false), 2000);
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-sans font-semibold cursor-pointer"
              >
                <ClipboardCopy size={14} />
                {copiedSql ? "Copied path!" : "Copy path"}
              </button>
            </div>
          </div>
        ) : exams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <Sparkles className="mx-auto text-gray-400 mb-3" size={32} />
            <h2 className="text-lg font-bold">No exams seeded yet</h2>
            <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
              Run the automated ingestion script in <code className="bg-gray-100 px-1 rounded">scripts/exam_pipeline/</code> or click{" "}
              <strong>Add Exam</strong> to create NATA or GATE AR in draft mode.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Sidebar: Exam List */}
            <div className="lg:col-span-3 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-gray-400 px-1 mb-2">
                Exams ({exams.length})
              </div>
              {exams.map((exam) => {
                const active = exam.id === selectedExamId;
                return (
                  <button
                    key={exam.id}
                    onClick={() => setSelectedExamId(exam.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                      active
                        ? "bg-black text-white border-black shadow-sm"
                        : "bg-white text-gray-800 border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{exam.short_name}</span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                          active ? "bg-white/15 text-white border-white/20" : STATUS_BADGE[exam.status] || ""
                        }`}
                      >
                        {exam.status}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 line-clamp-1 ${active ? "text-gray-300" : "text-gray-500"}`}>
                      {exam.title}
                    </p>
                    <div className={`text-[11px] mt-1.5 ${active ? "text-gray-400" : "text-gray-400"}`}>
                      {exam.version_label} • {exam.category.replace("_", " ")}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Main Panel */}
            {selectedExam && (
              <div className="lg:col-span-9 space-y-5">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-gray-200">
                    <div className="text-xs text-gray-500 font-medium">Syllabus Nodes</div>
                    <div className="text-2xl font-black mt-1">{syllabusNodes.length}</div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-gray-200">
                    <div className="text-xs text-gray-500 font-medium">PYQ Papers</div>
                    <div className="text-2xl font-black mt-1">{pyqs.length}</div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-gray-200">
                    <div className="text-xs text-gray-500 font-medium">Verified Questions</div>
                    <div className="text-2xl font-black mt-1 text-emerald-700">
                      {verifiedCount} <span className="text-xs font-semibold text-gray-400">/ {questions.length}</span>
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-gray-200">
                    <div className="text-xs text-gray-500 font-medium">Free / Paid Split</div>
                    <div className="text-2xl font-black mt-1">
                      {freeCount} <span className="text-xs font-semibold text-gray-400">free</span> · {paidCount}{" "}
                      <span className="text-xs font-semibold text-gray-400">paid</span>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden" {...swipeHandlers}>
                  <div className="flex flex-wrap border-b border-gray-200 bg-gray-50/70 px-3 pt-2 gap-1">
                    {[
                      { id: "guide", label: "Guide & Rules", icon: BookOpen },
                      { id: "syllabus", label: `Syllabus (${syllabusNodes.length})`, icon: Layers },
                      { id: "pyqs", label: `PYQs (${pyqs.length})`, icon: FileText },
                      { id: "questions", label: `Question Bank (${questions.length})`, icon: HelpCircle },
                      { id: "sources", label: `Sources (${sourceChunks.length})`, icon: ShieldCheck },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id as typeof activeTab)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition cursor-pointer ${
                            isActive
                              ? "border-black text-black bg-white"
                              : "border-transparent text-gray-500 hover:text-gray-800"
                          }`}
                        >
                          <Icon size={15} />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-5">
                    {loadingDetails ? (
                      <div className="py-12 flex justify-center">
                        <Loader2 className="animate-spin text-gray-400" size={24} />
                      </div>
                    ) : activeTab === "guide" ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">Visibility Status</label>
                            <select
                              value={guideForm.status || "draft"}
                              onChange={(e) => setGuideForm({ ...guideForm, status: e.target.value as ExamResource["status"] })}
                              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                            >
                              <option value="draft">Draft (Hidden from public)</option>
                              <option value="qa_review">QA Review (Hidden from public)</option>
                              <option value="published">Published (Live)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">Version / Year</label>
                            <input
                              type="text"
                              value={guideForm.version_label || ""}
                              onChange={(e) => setGuideForm({ ...guideForm, version_label: e.target.value })}
                              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">Conducting Body</label>
                            <input
                              type="text"
                              value={guideForm.conducting_body || ""}
                              onChange={(e) => setGuideForm({ ...guideForm, conducting_body: e.target.value })}
                              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                            />
                          </div>
                        </div>

                        {[
                          { key: "what_is_it", label: "1. What It Is (Overview)" },
                          { key: "history", label: "2. History & Evolution" },
                          { key: "benefits", label: "3. Benefits & Career Scope" },
                          { key: "eligibility", label: "4. Who Can Write (Eligibility)" },
                          { key: "rules_and_regulations", label: "5. Rules & Regulations" },
                        ].map((field) => (
                          <div key={field.key}>
                            <label className="block text-xs font-bold text-gray-700 mb-1">{field.label}</label>
                            <textarea
                              rows={4}
                              value={(guideForm[field.key as keyof ExamResource] as string) || ""}
                              onChange={(e) => setGuideForm({ ...guideForm, [field.key]: e.target.value })}
                              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl font-mono"
                              placeholder="Markdown supported..."
                            />
                          </div>
                        ))}

                        <div className="flex justify-end pt-2">
                          <button
                            onClick={handleSaveGuide}
                            disabled={savingGuide}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-sm font-bold rounded-xl hover:bg-gray-800 transition cursor-pointer disabled:opacity-50"
                          >
                            {savingGuide ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                            Save Exam Guide
                          </button>
                        </div>
                      </div>
                    ) : activeTab === "syllabus" ? (
                      <div className="space-y-5">
                        <form onSubmit={handleAddSyllabusNode} className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                          <input
                            type="text"
                            placeholder="Topic / Module title"
                            value={newNode.title}
                            onChange={(e) => setNewNode({ ...newNode, title: e.target.value })}
                            className="sm:col-span-5 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                            required
                          />
                          <select
                            value={newNode.node_type}
                            onChange={(e) => setNewNode({ ...newNode, node_type: e.target.value as SyllabusNode["node_type"] })}
                            className="sm:col-span-3 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                          >
                            <option value="section">Section</option>
                            <option value="module">Module</option>
                            <option value="topic">Topic</option>
                          </select>
                          <input
                            type="number"
                            step="0.5"
                            placeholder="Weight %"
                            value={newNode.weightage_pct}
                            onChange={(e) => setNewNode({ ...newNode, weightage_pct: e.target.value })}
                            className="sm:col-span-2 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                          />
                          <button
                            type="submit"
                            className="sm:col-span-2 px-3 py-2 bg-black text-white text-sm font-bold rounded-xl hover:bg-gray-800 cursor-pointer"
                          >
                            + Add
                          </button>
                        </form>

                        <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl">
                          {syllabusNodes.length === 0 ? (
                            <p className="p-6 text-sm text-gray-500 text-center">No syllabus nodes yet.</p>
                          ) : (
                            syllabusNodes.map((node) => (
                              <div key={node.id} className="p-3.5 flex items-start justify-between gap-4">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                                      {node.node_type}
                                    </span>
                                    <span className="font-bold text-sm">{node.title}</span>
                                    {node.weightage_pct !== null && (
                                      <span className="text-xs font-semibold text-emerald-700">
                                        {node.weightage_pct}% weight
                                      </span>
                                    )}
                                  </div>
                                  {node.study_notes && (
                                    <p className="text-xs text-gray-600 mt-1">{node.study_notes}</p>
                                  )}
                                </div>
                                <button
                                  onClick={() => handleDeleteSyllabusNode(node.id)}
                                  className="text-gray-400 hover:text-red-600 p-1 cursor-pointer"
                                  title="Delete syllabus node"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    ) : activeTab === "pyqs" ? (
                      <div className="space-y-5">
                        <form onSubmit={handleAddPyq} className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                          <input
                            type="number"
                            placeholder="Year"
                            value={newPyq.year}
                            onChange={(e) => setNewPyq({ ...newPyq, year: Number(e.target.value) })}
                            className="sm:col-span-2 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                            required
                          />
                          <input
                            type="text"
                            placeholder="Paper title (e.g. GATE AR 2025 Official)"
                            value={newPyq.title}
                            onChange={(e) => setNewPyq({ ...newPyq, title: e.target.value })}
                            className="sm:col-span-5 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                            required
                          />
                          <input
                            type="url"
                            placeholder="Official Paper URL"
                            value={newPyq.paper_url}
                            onChange={(e) => setNewPyq({ ...newPyq, paper_url: e.target.value })}
                            className="sm:col-span-3 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                          />
                          <button
                            type="submit"
                            className="sm:col-span-2 px-3 py-2 bg-black text-white text-sm font-bold rounded-xl hover:bg-gray-800 cursor-pointer"
                          >
                            + Add PYQ
                          </button>
                        </form>

                        <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl">
                          {pyqs.length === 0 ? (
                            <p className="p-6 text-sm text-gray-500 text-center">No PYQ papers added yet.</p>
                          ) : (
                            pyqs.map((p) => (
                              <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                                <div>
                                  <div className="font-bold text-sm">
                                    {p.year} — {p.title}
                                  </div>
                                  <div className="text-xs text-gray-500 mt-0.5">
                                    Shift: {p.shift_label} • Questions: {p.total_questions}
                                  </div>
                                </div>
                                {p.paper_url && (
                                  <a
                                    href={p.paper_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs font-bold text-blue-600 hover:underline"
                                  >
                                    Official Link ↗
                                  </a>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    ) : activeTab === "questions" ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200">
                          <Filter size={15} className="text-gray-500" />
                          <select
                            value={qStatusFilter}
                            onChange={(e) => setQStatusFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg bg-white"
                          >
                            <option value="all">All Statuses</option>
                            <option value="verified">Verified</option>
                            <option value="pending">Pending</option>
                            <option value="flagged">Flagged</option>
                            <option value="rejected">Rejected</option>
                          </select>
                          <select
                            value={qTierFilter}
                            onChange={(e) => setQTierFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg bg-white"
                          >
                            <option value="all">Free &amp; Paid</option>
                            <option value="free">Free Only</option>
                            <option value="paid">Paid Only</option>
                          </select>
                          <select
                            value={qTypeFilter}
                            onChange={(e) => setQTypeFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg bg-white"
                          >
                            <option value="all">All Types</option>
                            <option value="mcq">MCQ</option>
                            <option value="msq">MSQ</option>
                            <option value="nat">NAT (Numerical)</option>
                            <option value="spatial_svg">Spatial SVG</option>
                          </select>
                          <span className="ml-auto text-xs text-gray-500 font-semibold">
                            Showing {filteredQuestions.length} of {questions.length}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {filteredQuestions.length === 0 ? (
                            <p className="p-8 text-sm text-gray-500 text-center border border-gray-200 rounded-xl">
                              No questions match this filter yet.
                            </p>
                          ) : (
                            filteredQuestions.map((q, idx) => (
                              <div key={q.id} className="p-4 border border-gray-200 rounded-xl space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-gray-400">#{idx + 1}</span>
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-800">
                                      {q.question_type}
                                    </span>
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                                      {q.source_type}
                                    </span>
                                    <span
                                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                        VERIFY_BADGE[q.verification_status] || "bg-gray-100"
                                      }`}
                                    >
                                      {q.verification_status}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => handleToggleQuestionTier(q)}
                                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer ${
                                        q.access_tier === "paid"
                                          ? "bg-amber-100 text-amber-900"
                                          : "bg-emerald-100 text-emerald-900"
                                      }`}
                                    >
                                      {q.access_tier === "paid" ? <Lock size={12} /> : <Unlock size={12} />}
                                      {q.access_tier.toUpperCase()}
                                    </button>
                                    {q.verification_status !== "verified" && (
                                      <button
                                        onClick={() => handleUpdateVerification(q, "verified")}
                                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                    )}
                                    {q.verification_status !== "flagged" && (
                                      <button
                                        onClick={() => handleUpdateVerification(q, "flagged")}
                                        className="text-[11px] font-bold px-2 py-1 rounded-lg bg-gray-100 text-gray-700 hover:bg-orange-100 hover:text-orange-800 cursor-pointer"
                                        title="Flag for review"
                                      >
                                        <AlertTriangle size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <p className="text-sm font-semibold text-gray-900">{q.stem}</p>

                                {q.svg_spec && (
                                  <div
                                    className="max-w-xs border border-gray-200 rounded-lg p-2 bg-white"
                                    dangerouslySetInnerHTML={{ __html: q.svg_spec }}
                                  />
                                )}

                                {Array.isArray(q.options_json) && q.options_json.length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                                    {q.options_json.map((opt) => (
                                      <div key={opt.id} className="px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200">
                                        <strong>{opt.id}.</strong> {opt.text}
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="text-xs text-gray-600 bg-gray-50 p-2.5 rounded-lg">
                                  <strong>Answer:</strong> <code>{JSON.stringify(q.answer_json)}</code>
                                  {q.explanation_md && <p className="mt-1">{q.explanation_md}</p>}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sourceChunks.length === 0 ? (
                          <p className="p-8 text-sm text-gray-500 text-center border border-gray-200 rounded-xl">
                            No official source chunks ingested yet.
                          </p>
                        ) : (
                          sourceChunks.map((chunk) => (
                            <div key={chunk.id} className="p-4 border border-gray-200 rounded-xl space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-gray-900">
                                  {chunk.source_title} ({chunk.version_year})
                                </span>
                                <span className="px-2 py-0.5 rounded bg-gray-100 font-mono text-[11px]">
                                  {chunk.section_tag} #{chunk.chunk_index}
                                </span>
                              </div>
                              <p className="text-xs text-gray-600 whitespace-pre-wrap line-clamp-4">{chunk.content}</p>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Exam Modal */}
      {showNewExamModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-black">Add New Exam Resource (Draft)</h2>
            <form onSubmit={handleCreateExam} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Slug</label>
                <input
                  type="text"
                  placeholder="e.g. nata, gate, igbc, leed"
                  value={newExam.slug}
                  onChange={(e) => setNewExam({ ...newExam, slug: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Full Title</label>
                <input
                  type="text"
                  placeholder="e.g. NATA (National Aptitude Test in Architecture)"
                  value={newExam.title}
                  onChange={(e) => setNewExam({ ...newExam, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">Short Name</label>
                  <input
                    type="text"
                    placeholder="NATA"
                    value={newExam.short_name}
                    onChange={(e) => setNewExam({ ...newExam, short_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">Category</label>
                  <select
                    value={newExam.category}
                    onChange={(e) => setNewExam({ ...newExam, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
                  >
                    <option value="ug_entrance">UG Entrance</option>
                    <option value="pg_entrance">PG Entrance</option>
                    <option value="green_rating">Green Rating</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewExamModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-bold bg-black text-white rounded-xl hover:bg-gray-800 cursor-pointer"
                >
                  Create Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
