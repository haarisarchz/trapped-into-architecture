"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ExplorePlatformSidebar from "@/components/exams/ExplorePlatformSidebar";
import { supabase } from "@/lib/supabase";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  FileText,
  Flag,
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";

export type ExamSection = "overview" | "eligibility" | "syllabus" | "samples" | "practice" | "mocks";

type ExamDetail = {
  id: string;
  slug: string;
  title: string;
  short_name: string;
  category: string;
  status: string;
  version_label: string;
  conducting_body: string | null;
  official_urls: { label: string; url: string }[];
  what_is_it: string;
  history: string;
  benefits: string;
  eligibility: string;
  rules_and_regulations: string;
  exam_pattern_json: {
    mode?: string;
    duration_mins?: number;
    total_marks?: number;
    negative_marking?: string;
    sections?: { name: string; marks: number; question_types?: string[] }[];
    comparison?: {
      title: string;
      columns: string[];
      rows: string[][];
    };
  };
};

type SyllabusNode = {
  id: string;
  node_type: string;
  title: string;
  weightage_pct: number | null;
  key_concepts: string[];
  study_notes: string;
};

type PyqPaper = {
  id: string;
  year: number;
  shift_label: string;
  title: string;
  paper_url: string | null;
  answer_key_url: string | null;
  total_questions: number;
  notes: string;
};

type PracticeQuestion = {
  id: string;
  syllabus_node_id: string | null;
  question_type: "mcq" | "msq" | "nat" | "spatial_svg" | "drawing_prompt";
  stem: string;
  svg_spec: string | null;
  media_url: string | null;
  options_json: { id: string; text: string }[];
  answer_json?: {
    correct?: string;
    correct_set?: string[];
    exact?: number;
    min?: number;
    max?: number;
    unit?: string;
  };
  explanation_md?: string;
  marks: number;
  negative_marks: number;
  difficulty: string;
  access_tier: "free" | "paid";
  verification_notes?: string;
};

type ExamPaperMeta = {
  id: string;
  slug: string;
  title: string;
  paper_type: "full_mock" | "section_paper";
  access_tier: "free_guest" | "bronze" | "silver" | "gold" | "free_registered" | "paid";
  duration_mins: number;
  total_marks: number;
  question_count: number;
  price_inr: number;
  unlocked: boolean;
};

type SubmitResult = {
  correctCount: number;
  attemptedCount: number;
  totalQuestions: number;
  scaledMarks: number;
  maxMarks: number;
  negativeDeduction?: number;
  topicBreakdown: { title: string; correct: number; total: number }[];
  review: {
    id: string;
    stem: string;
    question_type: string;
    svg_spec: string | null;
    media_url: string | null;
    answer_json: Record<string, unknown>;
    explanation_md: string;
    isCorrect: boolean;
  }[];
};

type AttemptHistoryItem = {
  id: string;
  mode: string;
  score: number;
  max_score: number;
  total_questions: number;
  time_taken_seconds: number;
  created_at: string;
  details_json?: { paperId?: string; correctCount?: number };
};

function extractSvgAndText(text: string): { textOnly: string; svgs: string[] } {
  const svgs: string[] = [];
  const textOnly = (text || "")
    .replace(/(<svg[\s\S]*?<\/svg>)/gi, (match) => {
      svgs.push(match);
      return "";
    })
    .replace(/###\s*Sketch Example:[^\n]*/gi, "")
    .trim();
  return { textOnly, svgs };
}

function SimpleMarkdown({ text }: { text: string }) {
  const svgSplit = (text || "").split(/(<svg[\s\S]*?<\/svg>)/gi);
  return (
    <div className="space-y-2 text-sm text-gray-700 leading-relaxed">
      {svgSplit.map((segment, sIdx) => {
        if (segment.trim().toLowerCase().startsWith("<svg")) {
          return (
            <div
              key={sIdx}
              className="my-2 inline-block max-w-full bg-white p-3 rounded-xl border border-gray-200"
              dangerouslySetInnerHTML={{ __html: segment }}
            />
          );
        }
        return segment.split("\n").map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={`${sIdx}-${i}`} className="h-1" />;
          const html = trimmed
            .replace(/\*\*(.*?)\*\*/g, "<strong class='text-gray-900'>$1</strong>")
            .replace(/\*([^*]+)\*/g, "<em class='italic text-gray-800'>$1</em>")
            .replace(/^- /, "• ");
          if (trimmed.startsWith("### ")) {
            return (
              <h4 key={`${sIdx}-${i}`} className="font-black text-gray-900 pt-2 text-xs uppercase tracking-wider">
                {trimmed.replace(/^###\s+/, "")}
              </h4>
            );
          }
          return <p key={`${sIdx}-${i}`} dangerouslySetInnerHTML={{ __html: html }} />;
        });
      })}
    </div>
  );
}

/**
 * Splits Part A study notes into a crisp Focus line + scannable mini-cards / points.
 */
function PartAReadableNotes({ text }: { text: string }) {
  const lines = (text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const blocks: { heading: string; items: string[] }[] = [];
  let current: { heading: string; items: string[] } = { heading: "Core Focus", items: [] };

  for (const line of lines) {
    if (line.startsWith("### ") || line.startsWith("**") && line.endsWith("**") && line.length < 70) {
      if (current.items.length > 0) blocks.push(current);
      current = {
        heading: line.replace(/^###\s+/, "").replace(/\*\*/g, "").replace(/:$/, ""),
        items: [],
      };
    } else {
      current.items.push(line.replace(/^- /, ""));
    }
  }
  if (current.items.length > 0) blocks.push(current);

  if (blocks.length <= 1) {
    return <SimpleMarkdown text={text} />;
  }

  return (
    <div className="space-y-3.5">
      {blocks.map((blk, idx) => (
        <div
          key={idx}
          className={`rounded-xl border p-4 ${
            idx === 0 ? "bg-indigo-50/50 border-indigo-200" : "bg-zinc-50 border-zinc-200"
          }`}
        >
          <div className="text-[11px] font-black uppercase tracking-wider text-gray-900 mb-2">
            {blk.heading}
          </div>
          <ul className="space-y-1.5 text-sm text-gray-700 leading-relaxed">
            {blk.items.map((item, j) => {
              const html = item
                .replace(/\*\*(.*?)\*\*/g, "<strong class='text-gray-950'>$1</strong>")
                .replace(/\*([^*]+)\*/g, "<em class='italic text-gray-800'>$1</em>");
              return (
                <li key={j} className="flex items-start gap-2">
                  <span className="text-zinc-400 font-bold mt-0.5">•</span>
                  <span dangerouslySetInnerHTML={{ __html: html }} />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * Splits Eligibility text into distinct visual sub-cards (e.g. To Appear vs For Admission).
 */
function splitEligibilityCards(md: string): { badge: string; title: string; body: string }[] {
  const lines = (md || "").split("\n");
  const sections: { badge: string; title: string; lines: string[] }[] = [];
  let active: { badge: string; title: string; lines: string[] } | null = null;

  const isHeadingLine = (trimmed: string) => {
    if (trimmed.startsWith("### ")) return trimmed.replace(/^###\s+/, "");
    const boldOnly = trimmed.match(/^\*\*(.+?)\*\*:?$/);
    if (boldOnly && boldOnly[1].length > 8 && boldOnly[1].length < 80) return boldOnly[1];
    return null;
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    const h = isHeadingLine(trimmed);
    if (h) {
      if (active && active.lines.some((l) => l.trim())) sections.push(active);
      active = {
        badge: sections.length === 0 ? "01 • Exam Eligibility" : "02 • Admission / Credential",
        title: h.replace(/:$/, ""),
        lines: [],
      };
    } else {
      if (!active) {
        active = { badge: "01 • Eligibility", title: "Eligibility Requirements", lines: [] };
      }
      active.lines.push(raw);
    }
  }
  if (active && active.lines.some((l) => l.trim())) sections.push(active);

  return sections.map((s) => ({
    badge: s.badge,
    title: s.title,
    body: s.lines.join("\n").trim(),
  }));
}

function parseBulletItems(md: string): { title: string; detail: string }[] {
  return (md || "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("- "))
    .map((l) => {
      const clean = l.slice(2);
      const match = clean.match(/^\*\*(.*?)\*\*\s*:?\s*(.*)$/);
      if (match) {
        return { title: match[1].replace(/:$/, ""), detail: match[2].replace(/\*\*/g, "") };
      }
      return { title: clean.slice(0, 32), detail: clean };
    });
}

function QuestionMedia({ svgSpec, mediaUrl }: { svgSpec: string | null; mediaUrl: string | null }) {
  if (!svgSpec && !mediaUrl) return null;
  return (
    <div className="space-y-3">
      {mediaUrl && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-100 max-w-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl} alt="Architectural reference visual" className="w-full max-h-72 object-cover" />
        </div>
      )}
      {svgSpec && (
        <div
          className="inline-block max-w-sm border border-gray-200 rounded-xl p-3 bg-gray-50"
          dangerouslySetInnerHTML={{ __html: svgSpec }}
        />
      )}
    </div>
  );
}

function formatExpectedAnswer(ans?: Record<string, unknown> | PracticeQuestion["answer_json"]): string {
  if (!ans) return "—";
  const a = ans as { correct?: string; correct_set?: string[]; exact?: number; min?: number; max?: number; unit?: string };
  if (a.correct) return `Option ${a.correct}`;
  if (Array.isArray(a.correct_set) && a.correct_set.length > 0) return `Options ${a.correct_set.join(", ")}`;
  if (a.exact !== undefined || a.min !== undefined) {
    const unit = a.unit ? ` ${a.unit}` : "";
    if (a.min !== undefined && a.max !== undefined && a.min !== a.max) {
      const val = a.exact !== undefined ? `${a.exact}${unit} ` : "";
      return `${val}(${a.min} – ${a.max}${unit})`;
    }
    return `${a.exact ?? a.min}${unit}`;
  }
  return "—";
}

function isAnswerCorrect(
  q: PracticeQuestion,
  singleVal: string,
  multiVal: string[],
  natVal: string
): boolean {
  if (q.question_type === "mcq" || q.question_type === "spatial_svg") {
    return Boolean(singleVal) && singleVal === q.answer_json?.correct;
  }
  if (q.question_type === "msq") {
    const expected = [...(q.answer_json?.correct_set || [])].sort().join(",");
    const actual = [...multiVal].sort().join(",");
    return expected.length > 0 && expected === actual;
  }
  if (q.question_type === "nat") {
    if (!natVal.trim()) return false;
    const num = Number(natVal);
    const min = Number(q.answer_json?.min ?? q.answer_json?.exact);
    const max = Number(q.answer_json?.max ?? q.answer_json?.exact);
    return Number.isFinite(num) && num >= min && num <= max;
  }
  return false;
}

export default function ExamDetailWorkspace({ activeSection }: { activeSection: ExamSection }) {
  const params = useParams();
  const slug = String(params?.slug || "");

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [syllabus, setSyllabus] = useState<SyllabusNode[]>([]);
  const [pyqs, setPyqs] = useState<PyqPaper[]>([]);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [practiceLockedCount, setPracticeLockedCount] = useState<number>(0);
  const [attempts, setAttempts] = useState<AttemptHistoryItem[]>([]);
  const [papers, setPapers] = useState<ExamPaperMeta[]>([]);
  const [userTier, setUserTier] = useState<"guest" | "bronze" | "silver" | "gold" | "paid">("guest");

  const [activeTab, setActiveTab] = useState<ExamSection>(activeSection);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});

  // Topic Practice state
  const [selectedTopicId, setSelectedTopicId] = useState<string>("all");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [natInput, setNatInput] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState({ correct: 0, attempted: 0 });
  const [answeredPracticeIds, setAnsweredPracticeIds] = useState<Record<string, boolean>>({});
  const [flaggedNotice, setFlaggedNotice] = useState<string | null>(null);

  // Part A Prompt drawer
  const [openPartAPrompts, setOpenPartAPrompts] = useState<Record<string, boolean>>({});
  const [openRubrics, setOpenRubrics] = useState<Record<string, boolean>>({});

  // Structured Paper Runner state (Exam Mode vs Study Mode)
  const [activePaper, setActivePaper] = useState<ExamPaperMeta | null>(null);
  const [paperRunMode, setPaperRunMode] = useState<"exam" | "study">("exam");
  const [paperLoading, setPaperLoading] = useState(false);
  const [paperQuestions, setPaperQuestions] = useState<PracticeQuestion[]>([]);
  const [paperIdx, setPaperIdx] = useState(0);
  const [paperAnswers, setPaperAnswers] = useState<
    Record<string, { single?: string; multi?: string[]; nat?: string }>
  >({});
  const [paperFlagged, setPaperFlagged] = useState<Record<string, boolean>>({});
  const [revealStudyAnswer, setRevealStudyAnswer] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(90 * 60);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [submittingPaper, setSubmittingPaper] = useState(false);
  const [showWrongOnly, setShowWrongOnly] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        headers["Authorization"] = `Bearer ${data.session.access_token}`;
      }
    } catch {
      // ignore auth session errors
    }
    return headers;
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const topicParam = sp.get("topicId");
    const modeParam = sp.get("mode");
    if (topicParam) {
      setSelectedTopicId(topicParam);
      setActiveTab("practice");
    } else if (modeParam === "papers") {
      setActiveTab("mocks");
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const isPreview = new URLSearchParams(window.location.search).get("preview") === "1";

      let q = supabase.from("exam_resources").select("*").eq("slug", slug);
      if (!isPreview) q = q.eq("status", "published");

      const { data: examData } = await q.single();
      if (!examData) {
        setExam(null);
        setLoading(false);
        return;
      }

      setExam(examData as ExamDetail);
      const authHeaders = await getAuthHeaders();

      const [sylRes, pyqRes, practiceRes, papersRes, attemptsRes] = await Promise.all([
        supabase
          .from("exam_syllabus_nodes")
          .select("*")
          .eq("exam_id", examData.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("exam_pyq_papers")
          .select("*")
          .eq("exam_id", examData.id)
          .order("year", { ascending: false }),
        fetch(`/api/exams/practice?slug=${encodeURIComponent(slug)}&topicId=all`, { headers: authHeaders })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/exams/papers?slug=${encodeURIComponent(slug)}`, { headers: authHeaders })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/exams/attempts?slug=${encodeURIComponent(slug)}`, { headers: authHeaders })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      const loadedSyllabus = (sylRes.data || []) as SyllabusNode[];
      setSyllabus(loadedSyllabus);
      if (loadedSyllabus.length > 0) {
        const initExpanded: Record<string, boolean> = {};
        loadedSyllabus.forEach((n) => {
          initExpanded[n.id] = true;
        });
        setExpandedNodes(initExpanded);
      }
      setPyqs((pyqRes.data || []) as PyqPaper[]);
      const partAItems = (practiceRes?.drawingPrompts || []) as PracticeQuestion[];
      const practiceItems = (practiceRes?.questions || []) as PracticeQuestion[];
      setQuestions([...partAItems, ...practiceItems]);
      setPracticeLockedCount(practiceRes?.lockedCount || 0);
      if (papersRes) {
        setPapers(papersRes.papers || []);
        setUserTier(papersRes.userTier || "guest");
      }
      if (attemptsRes?.attempts) {
        setAttempts(attemptsRes.attempts);
      }
      setLoading(false);
    };
    if (slug) load();
  }, [slug, getAuthHeaders]);

  const switchTab = useCallback(
    (tab: ExamSection, query = "") => {
      setActiveTab(tab);
      if (tab === "mocks") setActivePaper(null);
      const sub = tab === "overview" ? "" : `/${tab}`;
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `/exams/${slug}${sub}${query}`);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [slug]
  );

  const partANodes = useMemo(() => syllabus.filter((s) => s.node_type === "part_a"), [syllabus]);
  const partBNodes = useMemo(() => syllabus.filter((s) => s.node_type !== "part_a"), [syllabus]);
  const partAPrompts = useMemo(() => questions.filter((q) => q.question_type === "drawing_prompt"), [questions]);
  const objectiveQuestions = useMemo(() => questions.filter((q) => q.question_type !== "drawing_prompt"), [questions]);

  const filteredQuestions = useMemo(() => {
    if (selectedTopicId === "all") return objectiveQuestions;
    return objectiveQuestions.filter((q) => q.syllabus_node_id === selectedTopicId);
  }, [objectiveQuestions, selectedTopicId]);

  const currentQuestion = filteredQuestions[currentIdx] || null;

  const hasCurrentTopicAnswer = useMemo(() => {
    if (!currentQuestion) return false;
    if (currentQuestion.question_type === "nat") return Boolean(natInput.trim());
    if (currentQuestion.question_type === "msq") return selectedMulti.length > 0;
    return Boolean(selectedOption);
  }, [currentQuestion, natInput, selectedMulti, selectedOption]);

  const resetQuestionState = () => {
    setSelectedOption("");
    setSelectedMulti([]);
    setNatInput("");
    setSubmitted(false);
    setFlaggedNotice(null);
  };

  const handleSubmitAnswer = () => {
    if (!currentQuestion || submitted || !hasCurrentTopicAnswer) return;
    const ok = isAnswerCorrect(currentQuestion, selectedOption, selectedMulti, natInput);
    setSubmitted(true);
    if (!answeredPracticeIds[currentQuestion.id]) {
      setAnsweredPracticeIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
      setScore((prev) => ({
        correct: prev.correct + (ok ? 1 : 0),
        attempted: prev.attempted + 1,
      }));
    }
  };

  const handleFlagQuestion = async (questionId: string) => {
    await fetch("/api/exams/flag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, reason: "Flagged by student for review" }),
    });
    setFlaggedNotice("Question flagged for verification. Thank you!");
  };

  const launchPaper = async (paper: ExamPaperMeta, mode: "exam" | "study") => {
    setPaperLoading(true);
    setSubmitResult(null);
    setShowWrongOnly(false);
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/exams/paper/${encodeURIComponent(paper.id)}?slug=${encodeURIComponent(slug)}&mode=${mode}`,
      { headers }
    );
    const data = await res.json();
    setPaperLoading(false);

    if (!res.ok) {
      alert(data.locked ? `This paper requires ${data.requiredTier.replace("_", " ")} access.` : data.error);
      return;
    }

    setActivePaper(paper);
    setPaperRunMode(mode);
    setPaperQuestions(data.questions || []);
    setPaperIdx(0);
    setPaperAnswers({});
    setPaperFlagged({});
    setRevealStudyAnswer({});
    setSecondsLeft(paper.duration_mins * 60);
  };

  const submitPaper = useCallback(async () => {
    if (!activePaper || submittingPaper || submitResult) return;
    setSubmittingPaper(true);
    const headers = await getAuthHeaders();
    const res = await fetch("/api/exams/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        slug,
        paperId: activePaper.id,
        mode: paperRunMode === "study" ? "topic_practice" : "mock_test",
        questionIds: paperQuestions.map((q) => q.id),
        answers: paperAnswers,
        timeTakenSeconds: activePaper.duration_mins * 60 - secondsLeft,
        totalMarks: activePaper.total_marks,
      }),
    });
    const data = await res.json();
    setSubmittingPaper(false);
    if (res.ok) {
      setSubmitResult(data as SubmitResult);
    }
  }, [activePaper, getAuthHeaders, paperAnswers, paperQuestions, paperRunMode, secondsLeft, slug, submitResult, submittingPaper]);

  useEffect(() => {
    if (!activePaper || paperRunMode !== "exam" || submitResult) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          submitPaper();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activePaper, paperRunMode, submitPaper, submitResult]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const currentPaperQ = paperQuestions[paperIdx] || null;
  const fullMocks = papers.filter((p) => p.paper_type === "full_mock");
  const sectionPapers = papers.filter((p) => p.paper_type === "section_paper");

  const UNDEVELOPED_TITLES: Record<string, string> = {
    "jee-paper-2": "JEE Main Paper 2 (B.Arch / B.Plan)",
    "gate": "GATE Architecture & Planning (AR)",
    "pg-nata": "PG NATA & State PG Architecture",
    "igbc": "IGBC Certifications (AP & AP-Associate)",
    "leed": "LEED Certifications (GA & AP)",
    "well-ap": "WELL Accredited Professional (AP)",
  };
  const fallbackTitle = UNDEVELOPED_TITLES[slug] || slug.toUpperCase().replace(/-/g, " ");
  const historyMilestones = useMemo(() => parseBulletItems(exam?.history || ""), [exam]);
  const benefitCards = useMemo(() => parseBulletItems(exam?.benefits || ""), [exam]);
  const eligibilityCards = useMemo(() => splitEligibilityCards(exam?.eligibility || ""), [exam]);

  const isGreen = exam?.category === "green_rating";
  const accent = isGreen
    ? {
        border: "border-t-emerald-600",
        headerBg: "bg-emerald-50 border-emerald-200",
        headerText: "text-emerald-950",
        pill: "bg-emerald-700 text-white",
        softBg: "bg-emerald-50/70 border-emerald-200",
        line: "border-emerald-300",
        dot: "bg-emerald-600 ring-emerald-100",
        icon: "text-emerald-700",
        badgeSoft: "bg-emerald-100 text-emerald-900",
      }
    : {
        border: "border-t-indigo-600",
        headerBg: "bg-indigo-50 border-indigo-200",
        headerText: "text-indigo-950",
        pill: "bg-indigo-700 text-white",
        softBg: "bg-indigo-50/70 border-indigo-200",
        line: "border-indigo-300",
        dot: "bg-indigo-600 ring-indigo-100",
        icon: "text-indigo-700",
        badgeSoft: "bg-indigo-100 text-indigo-900",
      };

  // Uniform Charcoal/Black header across Overview & Eligibility cards
  const neutral = {
    border: "border-t-zinc-900",
    headerBg: "bg-zinc-100 border-zinc-200",
    headerText: "text-zinc-950",
    pill: "bg-zinc-900 text-white",
  };

  const navTabs: { id: ExamSection; label: string; href: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: "overview", label: "Overview", href: `/exams/${slug}`, icon: BookOpen },
    { id: "eligibility", label: "Eligibility & Rules", href: `/exams/${slug}/eligibility`, icon: ShieldCheck },
    { id: "syllabus", label: "Syllabus & Study Guide", href: `/exams/${slug}/syllabus`, icon: Layers },
    { id: "samples", label: "Sample Papers", href: `/exams/${slug}/samples`, icon: FileText },
    { id: "practice", label: "Practice", href: `/exams/${slug}/practice`, icon: HelpCircle },
    { id: "mocks", label: "Mock Tests", href: `/exams/${slug}/mocks`, icon: Play },
  ];

  return (
    <main className="min-h-screen text-gray-900 flex flex-col" style={{ backgroundColor: "#F4F3EF" }}>
      <Navbar />

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center pt-28 pb-20 gap-3">
          <Loader2 className="animate-spin text-gray-500" size={28} />
          <p className="text-sm text-gray-500">Loading exam syllabus &amp; practice bank...</p>
        </div>
      ) : !exam ? (
        <div className="flex-1 flex flex-col items-center justify-center pt-28 pb-20 px-6 text-center">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-gray-200 p-8 sm:p-10 shadow-sm space-y-5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              Currently Under Development
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">{fallbackTitle}</h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              This exam &amp; certification page is currently under development. Sorry for the inconvenience!
              Meanwhile, feel free to explore our live exams and architecture hubs.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs font-bold">
              <Link href="/exams/nata" className="py-2.5 px-4 rounded-xl bg-black text-white hover:bg-gray-800 transition">
                Try NATA Prep (Live)
              </Link>
              <Link href="/quizzes" className="py-2.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-50 transition">
                Architecture Quizzes
              </Link>
              <Link href="/jobs" className="py-2.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-50 transition">
                Architecture Jobs
              </Link>
              <Link href="/institutions" className="py-2.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-50 transition">
                Architecture Institutions
              </Link>
            </div>
            <div className="pt-2">
              <Link href="/exams" className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-black">
                <ArrowLeft size={14} /> Back to Exams &amp; Certifications
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Exam Hero (Sticky on sm+ desktop; scrolls cleanly on mobile to save screen space) */}
          <section
            className={`sm:sticky sm:top-0 sm:z-30 bg-white pt-4 pb-3.5 px-4 sm:px-6 lg:px-8 border-b border-gray-100 ${
              activeTab === "mocks" && activePaper ? "hidden sm:block" : ""
            }`}
            style={{
              backgroundImage: "radial-gradient(#e5e7eb 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          >
              <div className="max-w-7xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Link href="/exams" className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-black">
                        <ArrowLeft size={13} /> Exams &amp; Certifications
                      </Link>
                      <span className="text-gray-300">/</span>
                      <span className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${accent.badgeSoft}`}>
                        {exam.version_label}
                      </span>
                      {exam.conducting_body && (
                        <span className="text-xs text-gray-500 font-medium hidden sm:inline">{exam.conducting_body}</span>
                      )}
                    </div>
                    <h1 className="text-xl sm:text-3xl font-black tracking-tight text-gray-950">{exam.title}</h1>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => switchTab("syllabus")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white text-gray-900 font-bold text-xs hover:border-black transition cursor-pointer"
                    >
                      <Layers size={14} />
                      Study Syllabus
                    </button>
                    <button
                      onClick={() => {
                        setActivePaper(null);
                        switchTab("mocks");
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white font-bold text-xs hover:bg-gray-800 transition cursor-pointer"
                    >
                      <Play size={14} />
                      Mock Papers ({papers.length})
                    </button>
                  </div>
                </div>
              </div>
          </section>

          {/* Sticky 6-Tab Nav Bar (Direct child of main so sticky top-0 stays pinned while scrolling on mobile!) */}
          <div
            className={`sticky top-0 sm:top-[108px] z-30 bg-white border-b border-gray-200 shadow-xs ${
              activeTab === "mocks" && activePaper ? "hidden sm:block" : ""
            }`}
          >
            <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex overflow-x-auto gap-1.5 sm:gap-2 py-2 bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {navTabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => switchTab(t.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                      active ? "bg-black text-white" : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Icon size={15} />
                    {t.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <section className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {/* TAB 1: OVERVIEW (/exams/[slug]) */}
            {activeTab === "overview" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-6">
                  {/* What is [Exam]? */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>What is {exam.short_name}?</h2>
                    </div>
                    <div className="p-6">
                      <SimpleMarkdown text={exam.what_is_it} />
                    </div>
                  </div>

                  {/* Exam Pattern at a Glance (With Full Section Split-Up) */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg} flex items-center justify-between gap-2`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>Exam Pattern at a Glance</h2>
                      <button
                        onClick={() => switchTab("syllabus")}
                        className="text-xs font-bold text-gray-700 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Detailed Syllabus &rarr;
                      </button>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                          <div className="text-[11px] font-bold uppercase text-gray-500">Mode</div>
                          <div className="text-xs sm:text-sm font-black text-gray-900 mt-1">
                            {exam.exam_pattern_json?.mode || "—"}
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                          <div className="text-[11px] font-bold uppercase text-gray-500">Duration</div>
                          <div className="text-xs sm:text-sm font-black text-gray-900 mt-1">
                            {exam.exam_pattern_json?.duration_mins || 180} Minutes
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                          <div className="text-[11px] font-bold uppercase text-gray-500">Total Marks</div>
                          <div className="text-xs sm:text-sm font-black text-gray-900 mt-1">
                            {exam.exam_pattern_json?.total_marks || "—"} Marks
                          </div>
                        </div>
                      </div>
                      {exam.exam_pattern_json?.negative_marking && (
                        <div className={`text-xs border p-3 rounded-xl ${accent.softBg} ${accent.headerText}`}>
                          <strong>Marking Rule:</strong> {exam.exam_pattern_json.negative_marking}
                        </div>
                      )}
                      {Array.isArray(exam.exam_pattern_json?.sections) && exam.exam_pattern_json.sections.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <div className="text-[11px] font-black uppercase text-gray-500 tracking-wider">
                            Section Split-Up
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {exam.exam_pattern_json.sections.map((s) => (
                              <div key={s.name} className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                                <div className="font-bold text-gray-900">{s.name}</div>
                                <div className="text-gray-600 mt-0.5">
                                  {s.marks} Marks {s.question_types?.length ? `• ${s.question_types.join(", ")}` : ""}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Why Write [Exam]? */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>
                        Why Write {exam.short_name}? (Benefits &amp; Scope)
                      </h2>
                    </div>
                    <div className="p-6">
                      {benefitCards.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                          {benefitCards.map((b, idx) => (
                            <div key={idx} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                              <Award size={18} className={accent.icon} />
                              <div className="text-sm font-black text-gray-900">{b.title}</div>
                              <p className="text-xs text-gray-600 leading-relaxed">{b.detail}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <SimpleMarkdown text={exam.benefits} />
                      )}
                    </div>
                  </div>

                  {/* How [Exam] Evolved (No "(Timeline)") */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg} flex items-center justify-between`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>How {exam.short_name} Evolved</h2>
                      <span className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${neutral.pill}`}>Milestones</span>
                    </div>
                    <div className="p-6">
                      {historyMilestones.length > 0 ? (
                        <div className={`relative pl-6 border-l-2 ${accent.line} space-y-5`}>
                          {historyMilestones.map((m, idx) => (
                            <div key={idx} className="relative">
                              <span className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full ${accent.dot} ring-4`} />
                              <div className={`border rounded-xl p-4 ${accent.softBg}`}>
                                <div className={`text-xs font-black uppercase tracking-wide ${accent.headerText}`}>{m.title}</div>
                                <p className="text-sm text-gray-700 mt-1 leading-relaxed">{m.detail}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <SimpleMarkdown text={exam.history} />
                      )}
                    </div>
                  </div>

                  {/* Comparison Table (IGBC / LEED) */}
                  {exam.exam_pattern_json?.comparison && (
                    <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                      <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                        <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>
                          {exam.exam_pattern_json.comparison.title}
                        </h2>
                      </div>
                      <div className="p-4 sm:p-6 overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b-2 border-gray-200 bg-gray-50">
                              {exam.exam_pattern_json.comparison.columns.map((col) => (
                                <th key={col} className="p-3 font-black text-gray-900">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {exam.exam_pattern_json.comparison.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-gray-50/70">
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`p-3 ${cIdx === 0 ? "font-bold text-gray-900" : "text-gray-700"}`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                </div>

                {/* Right Sidebar: Common Sticky Platform Sidebar */}
                <div className="lg:col-span-4 lg:sticky lg:top-40">
                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* TAB 2: ELIGIBILITY & RULES (/exams/[slug]/eligibility) */}
            {activeTab === "eligibility" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-6">
                  {/* Who Can Write? with clear visual sub-cards */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>
                        Who Can Write {exam.short_name}? (Eligibility Criteria)
                      </h2>
                    </div>
                    <div className="p-6">
                      {eligibilityCards.length > 1 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {eligibilityCards.map((ec, idx) => (
                            <div
                              key={idx}
                              className={`rounded-xl border p-5 space-y-2.5 ${
                                idx === 0 ? "bg-indigo-50/40 border-indigo-200" : "bg-zinc-50 border-zinc-200"
                              }`}
                            >
                              <span
                                className={`inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                  idx === 0 ? accent.pill : neutral.pill
                                }`}
                              >
                                {ec.badge}
                              </span>
                              <h3 className="text-sm sm:text-base font-black text-gray-950">{ec.title}</h3>
                              <SimpleMarkdown text={ec.body} />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <SimpleMarkdown text={exam.eligibility} />
                      )}
                    </div>
                  </div>

                  {/* Rules & Exam Guidelines */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>
                        Rules &amp; Exam Guidelines
                      </h2>
                    </div>
                    <div className="p-6">
                      <SimpleMarkdown text={exam.rules_and_regulations} />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 lg:sticky lg:top-40">
                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* TAB 3: SYLLABUS & STUDY GUIDE (/exams/[slug]/syllabus) */}
            {activeTab === "syllabus" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 min-w-0 space-y-6">
                  {/* Clean Syllabus Division Header + Expand/Collapse Controls */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} p-5 shadow-xs space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${accent.pill}`}>
                          {partANodes.length > 0 ? "Part A + Part B Syllabus" : `${syllabus.length} Core Modules`}
                        </span>
                        <h2 className="text-base sm:text-lg font-black text-gray-950 mt-1.5">
                          {`${exam.short_name} Syllabus & Study Guide`}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            const all: Record<string, boolean> = {};
                            syllabus.forEach((n) => (all[n.id] = true));
                            setExpandedNodes(all);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-gray-300 bg-white text-xs font-bold hover:border-black cursor-pointer"
                        >
                          Expand All
                        </button>
                        <button
                          onClick={() => setExpandedNodes({})}
                          className="px-3 py-1.5 rounded-xl border border-gray-300 bg-white text-xs font-bold hover:border-black cursor-pointer"
                        >
                          Collapse All
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-gray-600 leading-relaxed">
                      {partANodes.length > 0
                        ? `Divided into Part A (${partANodes.length} offline drawing & 3D tasks — 80 Marks) and Part B (${partBNodes.length} computer-based aptitude sections — 120 Marks). Click any module below to expand its study notes and visual reference.`
                        : `Organized into ${syllabus.length} weighted study modules. Click any module below to expand its key concepts, formulas, and study notes, then jump straight into 10-question practice.`}
                    </p>
                  </div>

                  {/* PART A: Expandable Modules */}
                  {partANodes.length > 0 && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-zinc-200 bg-zinc-900 text-white px-5 py-4">
                        <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-white text-zinc-950">
                          Part A • Offline Drawing &amp; 3D Test (80 Marks)
                        </span>
                        <h3 className="text-base sm:text-lg font-black mt-1.5 text-white">
                          Part A: Drawing, Sketching &amp; 3D Composition
                        </h3>
                      </div>

                      <div className="space-y-3.5">
                        {partANodes.map((node, idx) => {
                          const isOpen = Boolean(expandedNodes[node.id]);
                          const { textOnly, svgs } = extractSvgAndText(node.study_notes);
                          const nodePrompts = partAPrompts.filter((p) => p.syllabus_node_id === node.id);
                          const promptsOpen = Boolean(openPartAPrompts[node.id]);

                          return (
                            <div
                              id={`syllabus-node-${node.id}`}
                              key={node.id}
                              className="bg-white rounded-2xl border border-gray-200 border-t-4 border-t-zinc-900 overflow-hidden shadow-xs scroll-mt-40"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedNodes((prev) => ({ ...prev, [node.id]: !isOpen }))
                                }
                                className="w-full px-5 py-4 bg-zinc-50 hover:bg-zinc-100 border-b border-zinc-200 flex items-center justify-between gap-3 text-left cursor-pointer transition"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-7 h-7 rounded-lg bg-zinc-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                                    A{idx + 1}
                                  </span>
                                  <span className="text-sm sm:text-base font-black text-zinc-950 truncate">
                                    {node.title}
                                  </span>
                                </div>
                                <ChevronDown
                                  size={18}
                                  className={`text-zinc-600 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                                />
                              </button>

                              {isOpen && (
                                <div className="p-6 space-y-5">
                                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                                    <div className={svgs.length > 0 ? "md:col-span-7 space-y-4" : "md:col-span-12 space-y-4"}>
                                      <PartAReadableNotes text={textOnly} />
                                      {Array.isArray(node.key_concepts) && node.key_concepts.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                          {node.key_concepts.map((c) => (
                                            <span
                                              key={c}
                                              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-900"
                                            >
                                              {c}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    {svgs.length > 0 && (
                                      <div className="md:col-span-5 flex flex-col items-center justify-center bg-gray-50 border border-gray-200 rounded-2xl p-3 sm:p-4 overflow-hidden">
                                        <div className="text-[11px] font-black uppercase text-gray-500 mb-2">
                                          Visual Reference Sketch
                                        </div>
                                        <div
                                          className="w-full max-w-full [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:mx-auto"
                                          dangerouslySetInnerHTML={{ __html: svgs[0] }}
                                        />
                                      </div>
                                    )}
                                  </div>

                                  {nodePrompts.length > 0 && (
                                    <div className="pt-3 border-t border-gray-100 space-y-3">
                                      <button
                                        onClick={() =>
                                          setOpenPartAPrompts((prev) => ({ ...prev, [node.id]: !promptsOpen }))
                                        }
                                        className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
                                      >
                                        {promptsOpen
                                          ? "Hide Practice Prompts"
                                          : `How to Practice (${nodePrompts.length} Prompts + Rubrics)`}
                                      </button>

                                      {promptsOpen && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                          {nodePrompts.map((pr) => {
                                            const rOpen = Boolean(openRubrics[pr.id]);
                                            return (
                                              <div key={pr.id} className="bg-zinc-50 rounded-xl border border-gray-200 p-4 space-y-3">
                                                <div className={`text-xs font-bold ${accent.icon}`}>
                                                  {pr.marks} Marks • Suggested Time: 30 mins
                                                </div>
                                                <p className="text-sm font-bold text-gray-900">{pr.stem}</p>
                                                {pr.svg_spec && (
                                                  <div
                                                    className="inline-block border border-gray-200 rounded-lg p-2 bg-white"
                                                    dangerouslySetInnerHTML={{ __html: pr.svg_spec }}
                                                  />
                                                )}
                                                <button
                                                  onClick={() =>
                                                    setOpenRubrics((prev) => ({ ...prev, [pr.id]: !rOpen }))
                                                  }
                                                  className="w-full py-2 rounded-lg bg-black text-white text-xs font-bold cursor-pointer"
                                                >
                                                  {rOpen ? "Hide Self-Check Rubric" : "View Self-Check Rubric"}
                                                </button>
                                                {rOpen && pr.explanation_md && (
                                                  <div className={`p-3 rounded-lg border ${accent.softBg}`}>
                                                    <SimpleMarkdown text={pr.explanation_md} />
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* PART B / CORE MODULES: Expandable Modules */}
                  <div className="space-y-4">
                    <div className={`rounded-2xl border px-5 py-4 ${accent.headerBg}`}>
                      <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${accent.pill}`}>
                        {partANodes.length > 0 ? "Part B • Computer-Based Aptitude (120 Marks)" : "Core Syllabus Modules"}
                      </span>
                      <h3 className={`text-base sm:text-lg font-black mt-1.5 ${accent.headerText}`}>
                        {partANodes.length > 0 ? "Part B: Aptitude & Quantitative Study Guide" : `${exam.short_name}: Core Modules & Study Notes`}
                      </h3>
                    </div>

                    <div className="space-y-3.5">
                      {partBNodes.map((node, idx) => {
                        const isOpen = Boolean(expandedNodes[node.id]);
                        const { textOnly } = extractSvgAndText(node.study_notes);
                        return (
                          <div
                            id={`syllabus-node-${node.id}`}
                            key={node.id}
                            className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs scroll-mt-40`}
                          >
                            <div className="px-5 py-4 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedNodes((prev) => ({ ...prev, [node.id]: !isOpen }))
                                }
                                className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                              >
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black shrink-0 ${neutral.pill}`}>
                                  Topic {idx + 1}
                                </span>
                                <span className="text-sm sm:text-base font-black text-zinc-950 leading-snug">
                                  {node.title}
                                </span>
                                {node.weightage_pct !== null && (
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-gray-700 border border-gray-200 shrink-0">
                                    ~{node.weightage_pct}%
                                  </span>
                                )}
                                <ChevronDown
                                  size={16}
                                  className={`text-zinc-500 shrink-0 ml-auto transition-transform ${isOpen ? "rotate-180" : ""}`}
                                />
                              </button>

                              <button
                                onClick={() => {
                                  setSelectedTopicId(node.id);
                                  setCurrentIdx(0);
                                  resetQuestionState();
                                  switchTab("practice", `?topicId=${encodeURIComponent(node.id)}`);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer shrink-0"
                              >
                                Practice <ArrowRight size={12} />
                              </button>
                            </div>

                            {isOpen && (
                              <div className="p-6 space-y-4">
                                {textOnly && <SimpleMarkdown text={textOnly} />}
                                {Array.isArray(node.key_concepts) && node.key_concepts.length > 0 && (
                                  <div className="pt-2 border-t border-gray-100">
                                    <div className="text-[11px] font-black uppercase text-gray-400 mb-2">
                                      Key Concepts Covered
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {node.key_concepts.map((concept) => (
                                        <span
                                          key={concept}
                                          className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 text-gray-800 border border-gray-200"
                                        >
                                          {concept}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Common Landmarks-Style Sticky Sidebar on Syllabus */}
                <div className="lg:col-span-4 lg:sticky lg:top-40">
                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* TAB 4: SAMPLE PAPERS (/exams/[slug]/samples) */}
            {activeTab === "samples" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-6">
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>
                        Official Exam Paper Structure &amp; Past Pattern Reference
                      </h2>
                    </div>
                    <div className="p-6 divide-y divide-gray-100">
                      {pyqs.map((p) => (
                        <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <div className="font-bold text-sm text-gray-900">
                              {p.year} — {p.title}
                            </div>
                            <div className="text-xs text-gray-600 mt-0.5">{p.notes}</div>
                          </div>
                          <button
                            onClick={() => {
                              setActivePaper(null);
                              switchTab("mocks");
                            }}
                            className="px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
                          >
                            Try Mock Tests &rarr;
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 lg:sticky lg:top-40">
                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* TAB 5: SECTION-WISE PRACTICE (/exams/[slug]/practice) */}
            {activeTab === "practice" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 min-w-0 space-y-5">
                  <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-gray-950">Section-Wise Practice</h2>
                      <p className="text-xs text-gray-500">
                        Curated section-wise practice drills with instant step-by-step explanations.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={selectedTopicId}
                        onChange={(e) => {
                          setSelectedTopicId(e.target.value);
                          setCurrentIdx(0);
                          resetQuestionState();
                        }}
                        className="px-3 py-1.5 text-xs font-bold border border-gray-300 rounded-xl bg-white"
                      >
                        <option value="all">All Sections (Practice Set)</option>
                        {partBNodes.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                      <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">
                        Score: {score.correct} / {score.attempted}
                      </span>
                    </div>
                  </div>

                  {/* Current Tier Status Strip */}
                  {userTier !== "paid" && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-amber-950 space-y-0.5">
                        <div className="font-black uppercase tracking-wider text-[10px] text-amber-800">
                          {userTier === "guest"
                            ? "Guest Preview Mode"
                            : `Current Tier: ${userTier.toUpperCase()} Member`}
                        </div>
                        <div className="font-semibold">
                          {userTier === "guest"
                            ? "Sign in free to save your scores and unlock Bronze practice drills, more mocks, and section papers."
                            : userTier === "bronze"
                            ? "Verify Email & Phone and complete 45% profile for Silver, or 66% for Gold (200 Qs + 4 Mocks + 6 Section Papers)."
                            : userTier === "silver"
                            ? "Reach Gold (66%+ profile) to unlock 200 practice questions, 4 Full Mocks, and all 6 Free Section Papers."
                            : "You have unlocked all Gold free content! Upgrade to Pro Pass for 100% access & all Advanced Mocks."}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {userTier === "guest" ? (
                          <Link href="/login" className="px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800">
                            Sign In Free &rarr;
                          </Link>
                        ) : userTier !== "gold" ? (
                          <Link href="/profile" className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:border-black">
                            Complete Profile &rarr;
                          </Link>
                        ) : null}
                        <Link href="/subscriptions?section=exams" className="px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800">
                          Pro Pass &rarr;
                        </Link>
                      </div>
                    </div>
                  )}

                  {!currentQuestion ? (
                    <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-sm text-gray-500">
                      No verified practice questions found for this section yet.
                    </div>
                  ) : currentQuestion.access_tier === "paid" && userTier !== "paid" ? (
                    <div className="bg-white rounded-2xl border border-amber-200 p-10 text-center space-y-3">
                      <Lock className="mx-auto text-amber-600" size={32} />
                      <h3 className="text-lg font-black text-gray-900">Pro Practice Question</h3>
                      <p className="text-sm text-gray-600 max-w-md mx-auto">
                        This advanced question is part of the Paid 50% tier. Unlock full section banks and all timed mock papers with the {exam.short_name} Pro Pass.
                      </p>
                      <div className="flex justify-center gap-2 pt-1">
                        <Link
                          href="/subscriptions?section=exams"
                          className="px-5 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                        >
                          Upgrade to Pro Pass &rarr;
                        </Link>
                        {currentIdx > 0 && (
                          <button
                            onClick={() => {
                              setCurrentIdx((i) => i - 1);
                              resetQuestionState();
                            }}
                            className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold cursor-pointer"
                          >
                            Previous
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-gray-500">
                          Question {currentIdx + 1} of {filteredQuestions.length} •{" "}
                          <span className="uppercase">{currentQuestion.question_type}</span> •{" "}
                          <span className="capitalize">{currentQuestion.difficulty}</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            <Sparkles size={11} /> {currentQuestion.verification_notes || "Verified"}
                          </span>
                          <button
                            onClick={() => handleFlagQuestion(currentQuestion.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-amber-100 hover:text-amber-900 text-[10px] font-bold cursor-pointer"
                          >
                            <AlertTriangle size={11} /> Report
                          </button>
                        </div>
                      </div>

                      {flaggedNotice && (
                        <div className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                          {flaggedNotice}
                        </div>
                      )}

                      <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug">{currentQuestion.stem}</h3>

                      <QuestionMedia svgSpec={currentQuestion.svg_spec} mediaUrl={currentQuestion.media_url} />

                      {(currentQuestion.question_type === "mcq" || currentQuestion.question_type === "spatial_svg") && (
                        <div className="space-y-2.5">
                          {currentQuestion.options_json.map((opt) => {
                            const isSelected = selectedOption === opt.id;
                            const isCorrectOpt = submitted && opt.id === currentQuestion.answer_json?.correct;
                            return (
                              <button
                                key={opt.id}
                                disabled={submitted}
                                onClick={() => setSelectedOption(opt.id)}
                                className={`w-full text-left p-3.5 rounded-xl border text-sm font-medium transition cursor-pointer ${
                                  isCorrectOpt
                                    ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                                    : isSelected
                                    ? "border-black bg-gray-900 text-white"
                                    : "border-gray-200 hover:border-gray-400 bg-white"
                                }`}
                              >
                                <strong className="mr-2">{opt.id}.</strong> {opt.text}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {currentQuestion.question_type === "msq" && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-bold text-indigo-700">
                            Multiple Select Question — Select all correct options:
                          </div>
                          {currentQuestion.options_json.map((opt) => {
                            const checked = selectedMulti.includes(opt.id);
                            return (
                              <button
                                key={opt.id}
                                disabled={submitted}
                                onClick={() =>
                                  setSelectedMulti((prev) =>
                                    prev.includes(opt.id) ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                                  )
                                }
                                className={`w-full text-left p-3.5 rounded-xl border text-sm font-medium transition cursor-pointer ${
                                  checked
                                    ? "border-black bg-gray-900 text-white"
                                    : "border-gray-200 hover:border-gray-400 bg-white"
                                }`}
                              >
                                <strong className="mr-2">[{checked ? "✓" : " "}] {opt.id}.</strong> {opt.text}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {currentQuestion.question_type === "nat" && (
                        <div>
                          <label className="block text-xs font-bold text-gray-600 mb-1">
                            Enter Numerical Answer{" "}
                            {currentQuestion.answer_json?.unit ? `(${currentQuestion.answer_json.unit})` : ""}
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={submitted}
                            value={natInput}
                            onChange={(e) => setNatInput(e.target.value)}
                            placeholder="Type your numerical value..."
                            className="w-full max-w-xs px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-bold"
                          />
                        </div>
                      )}

                      {submitted && (
                        <div
                          className={`p-4 rounded-xl border text-sm space-y-1.5 ${
                            isAnswerCorrect(currentQuestion, selectedOption, selectedMulti, natInput)
                              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                              : "bg-red-50 border-red-200 text-red-950"
                          }`}
                        >
                          <div className="font-black flex items-center gap-1.5">
                            {isAnswerCorrect(currentQuestion, selectedOption, selectedMulti, natInput) ? (
                              <>
                                <CheckCircle2 size={16} /> Correct!
                              </>
                            ) : (
                              <>
                                <XCircle size={16} /> Incorrect — Expected:{" "}
                                <span className="font-bold">{formatExpectedAnswer(currentQuestion.answer_json)}</span>
                              </>
                            )}
                          </div>
                          {currentQuestion.explanation_md && <SimpleMarkdown text={currentQuestion.explanation_md} />}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2">
                        <button
                          disabled={currentIdx === 0}
                          onClick={() => {
                            setCurrentIdx((i) => i - 1);
                            resetQuestionState();
                          }}
                          className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                          Previous
                        </button>

                        <div className="flex items-center gap-2">
                          {!submitted ? (
                            <button
                              disabled={!hasCurrentTopicAnswer}
                              onClick={handleSubmitAnswer}
                              className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-40 cursor-pointer"
                            >
                              Check Answer
                            </button>
                          ) : (
                            currentIdx < filteredQuestions.length - 1 && (
                              <button
                                onClick={() => {
                                  setCurrentIdx((i) => i + 1);
                                  resetQuestionState();
                                }}
                                className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
                              >
                                Next Question <ArrowRight size={13} />
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {/* End-of-Slice Next-Tier Unlock Card */}
                      {submitted && currentIdx === filteredQuestions.length - 1 && practiceLockedCount > 0 && userTier !== "paid" && (
                        <div className="mt-4 p-5 rounded-2xl bg-zinc-950 text-white flex flex-wrap items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                              Section Preview Complete
                            </div>
                            <div className="text-sm font-black">
                              {userTier === "guest"
                                ? "Sign up free to unlock more section practice & 2 Full Mocks"
                                : userTier === "bronze"
                                ? "Complete your profile to Silver (45%) or Gold (66%) to unlock more questions"
                                : userTier === "silver"
                                ? "Reach Gold (66%+ profile) for 200 practice questions & all 6 Free Section Papers"
                                : `Upgrade to ${exam.short_name} Pro Pass for 100% of all questions & Advanced Mocks`}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {userTier === "guest" ? (
                              <Link href="/login" className="px-4 py-2 rounded-xl bg-amber-400 text-black text-xs font-black hover:bg-amber-300">
                                Sign In Free &rarr;
                              </Link>
                            ) : userTier !== "gold" ? (
                              <Link href="/profile" className="px-4 py-2 rounded-xl bg-white text-black text-xs font-black hover:bg-gray-200">
                                Complete Profile &rarr;
                              </Link>
                            ) : null}
                            <Link href="/subscriptions?section=exams" className="px-4 py-2 rounded-xl bg-amber-400 text-black text-xs font-black hover:bg-amber-300">
                              Pro Pass &rarr;
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Sticky Sidebar on Practice */}
                <div className="lg:col-span-4 lg:sticky lg:top-40">
                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* TAB 6: MOCK & SECTION TESTS (/exams/[slug]/mocks) */}
            {activeTab === "mocks" && (
              <div>
                {!activePaper ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-8 min-w-0 space-y-8">
                    {paperLoading && (
                      <div className="p-6 bg-white rounded-2xl border border-gray-200 flex items-center justify-center gap-2 text-sm font-bold">
                        <Loader2 className="animate-spin" size={18} /> Loading paper...
                      </div>
                    )}

                    {/* Tier Status Strip + Upgrade Banner */}
                    {userTier !== "paid" && (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-amber-950 space-y-0.5">
                          <div className="font-black uppercase tracking-wider text-[10px] text-amber-800">
                            {userTier === "guest"
                              ? "Guest Preview Mode (1 Sample Mock Unlocked)"
                              : `Current Tier: ${userTier.toUpperCase()} Member`}
                          </div>
                          <div className="font-semibold">
                            {userTier === "guest"
                              ? "Register free for Bronze (2 Mocks + 1 Section Paper), reach Silver (45%) for 3 + 3, or Gold (66%) for 4 + 6."
                              : userTier === "bronze"
                              ? "Complete your profile to Silver (45%) for 3 Mocks + 3 Section Papers, or Gold (66%) for 4 Mocks + 6 Section Papers."
                              : userTier === "silver"
                              ? "Complete your profile to Gold (66%) to unlock all 4 Free Mocks and all 6 Free Section Papers."
                              : `Upgrade to ${exam.short_name} Pro Pass to unlock all Advanced Mocks & Section Papers.`}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {userTier === "guest" ? (
                            <Link
                              href="/login"
                              className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                            >
                              Sign In Free &rarr;
                            </Link>
                          ) : userTier !== "gold" ? (
                            <Link
                              href="/profile"
                              className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:border-black"
                            >
                              Complete Profile &rarr;
                            </Link>
                          ) : null}
                          <Link
                            href="/subscriptions?section=exams"
                            className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                          >
                            Pro Pass &rarr;
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* My Attempt History */}
                    {attempts.length > 0 && (
                      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                        <h3 className="text-sm font-black text-gray-900">Your Recent Attempts</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {attempts.slice(0, 6).map((a) => (
                            <div key={a.id} className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                              <div className="font-bold text-gray-900">
                                {a.details_json?.paperId || a.mode}
                              </div>
                              <div className="text-emerald-700 font-black mt-0.5">
                                {a.score} / {a.max_score} Marks ({a.details_json?.correctCount ?? 0}/{a.total_questions})
                              </div>
                              <div className="text-gray-400 text-[11px] mt-0.5">
                                {new Date(a.created_at).toLocaleDateString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Full-Length Mocks */}
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-lg font-black text-gray-900">
                            Full-Length Mock Papers ({fullMocks.length} Papers)
                          </h2>
                          <p className="text-xs text-gray-500">
                            50% Free for Practice &amp; Trust · 50% Paid Advanced Series (Exam Mode &amp; Study Mode)
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {fullMocks.map((p) => (
                          <div
                            key={p.id}
                            className={`bg-white rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                              p.unlocked ? "border-gray-200" : "border-amber-200 bg-amber-50/20"
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="text-[11px] font-bold uppercase text-gray-500">
                                  {p.duration_mins} Mins • {p.total_marks} Marks
                                </span>
                                <span
                                  className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                                    p.access_tier === "paid"
                                      ? "bg-amber-100 text-amber-900"
                                      : "bg-emerald-100 text-emerald-800"
                                  }`}
                                >
                                  {p.access_tier === "free_guest"
                                    ? "Free (Open)"
                                    : p.access_tier === "bronze" || p.access_tier === "free_registered"
                                    ? "Bronze (Free)"
                                    : p.access_tier === "silver"
                                    ? "Silver (45%+)"
                                    : p.access_tier === "gold"
                                    ? "Gold (66%+)"
                                    : `Pro • ₹${p.price_inr}`}
                                </span>
                              </div>
                              <h3 className="text-base font-black text-gray-900">{p.title}</h3>
                            </div>

                            {p.unlocked ? (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  onClick={() => launchPaper(p, "exam")}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
                                >
                                  <Clock size={13} /> Exam Mode
                                </button>
                                {userTier !== "guest" && (
                                  <button
                                    onClick={() => launchPaper(p, "study")}
                                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-gray-300 text-xs font-bold hover:bg-gray-50 cursor-pointer"
                                  >
                                    <Eye size={13} /> Study Mode
                                  </button>
                                )}
                              </div>
                            ) : (
                              <Link
                                href={
                                  p.access_tier === "bronze" || p.access_tier === "free_registered"
                                    ? "/login"
                                    : p.access_tier === "silver" || p.access_tier === "gold"
                                    ? "/profile"
                                    : "/subscriptions?section=exams"
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 hover:text-black hover:underline"
                              >
                                <Lock size={13} />
                                {p.access_tier === "bronze" || p.access_tier === "free_registered"
                                  ? "Sign in free (Bronze) to unlock →"
                                  : p.access_tier === "silver"
                                  ? "Complete profile to Silver (45%+) →"
                                  : p.access_tier === "gold"
                                  ? "Complete profile to Gold (66%+) →"
                                  : `Unlock with ${exam.short_name} Pro Pass →`}
                              </Link>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Section-Wise Papers */}
                    <div className="space-y-4">
                      <div>
                        <h2 className="text-lg font-black text-gray-900">
                          Section-Wise Practice Papers ({sectionPapers.length} Papers)
                        </h2>
                        <p className="text-xs text-gray-500">
                          Focused 25-minute papers targeting individual exam sections (50% Free + 50% Paid).
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {sectionPapers.map((p) => (
                          <div key={p.id} className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col justify-between space-y-3">
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="text-[10px] font-bold text-gray-500">
                                  {p.duration_mins} Mins • {p.total_marks} Marks
                                </span>
                                <span
                                  className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                    p.access_tier === "paid"
                                      ? "bg-amber-100 text-amber-900"
                                      : "bg-emerald-100 text-emerald-800"
                                  }`}
                                >
                                  {p.access_tier === "paid"
                                    ? `Pro • ₹${p.price_inr}`
                                    : p.access_tier === "gold"
                                    ? "Gold (66%+)"
                                    : p.access_tier === "silver"
                                    ? "Silver (45%+)"
                                    : "Bronze (Free)"}
                                </span>
                              </div>
                              <h3 className="text-sm font-black text-gray-900 leading-snug">{p.title}</h3>
                            </div>

                            {p.unlocked ? (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => launchPaper(p, "exam")}
                                  className="flex-1 py-2 rounded-lg bg-black text-white text-xs font-bold cursor-pointer"
                                >
                                  Exam
                                </button>
                                <button
                                  onClick={() => launchPaper(p, "study")}
                                  className="flex-1 py-2 rounded-lg border border-gray-300 text-xs font-bold cursor-pointer"
                                >
                                  Study
                                </button>
                              </div>
                            ) : (
                              <Link
                                href={
                                  p.access_tier === "paid"
                                    ? "/subscriptions?section=exams"
                                    : p.access_tier === "silver" || p.access_tier === "gold"
                                    ? "/profile"
                                    : "/login"
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 hover:text-black hover:underline"
                              >
                                <Lock size={12} />{" "}
                                {p.access_tier === "paid"
                                  ? "Pro Pass Required →"
                                  : p.access_tier === "gold"
                                  ? "Gold (66%+) Required →"
                                  : p.access_tier === "silver"
                                  ? "Silver (45%+) Required →"
                                  : "Sign in Free (Bronze) →"}
                              </Link>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    </div>
                    <div className="lg:col-span-4 lg:sticky lg:top-40">
                      <ExplorePlatformSidebar stickyClass="" />
                    </div>
                  </div>
                ) : submitResult ? (
                  /* Scorecard + Topic Breakdown + Full Review WITH IMAGES & Wrong-Only Toggle */
                  <div className="space-y-6">
                    <div className="bg-white rounded-2xl border border-emerald-200 p-8 text-center space-y-3">
                      <Trophy className="mx-auto text-emerald-600" size={38} />
                      <h2 className="text-2xl font-black text-gray-900">{activePaper.title} — Results</h2>
                      <div className="text-3xl font-black text-emerald-700">
                        {submitResult.scaledMarks} / {submitResult.maxMarks} Marks
                      </div>
                      <p className="text-sm text-gray-600">
                        {submitResult.correctCount} / {submitResult.totalQuestions} Correct • Attempted:{" "}
                        {submitResult.attemptedCount}
                        {submitResult.negativeDeduction ? ` • Negative Marking: -${submitResult.negativeDeduction}` : ""}
                      </p>

                      {userTier !== "paid" && (
                        <div className="max-w-xl mx-auto p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-amber-950">
                            Unlock all Advanced Mocks &amp; Full Section Banks to push your score higher.
                          </span>
                          <Link href="/subscriptions?section=exams" className="px-3 py-1.5 rounded-lg bg-black text-white font-bold">
                            View Pro Pass &rarr;
                          </Link>
                        </div>
                      )}

                      {submitResult.topicBreakdown.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-w-3xl mx-auto pt-3 text-left">
                          {submitResult.topicBreakdown.map((tb) => (
                            <div key={tb.title} className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                              <div className="font-bold text-gray-900 line-clamp-1">{tb.title}</div>
                              <div className="text-emerald-700 font-black mt-0.5">
                                {tb.correct} / {tb.total} ({Math.round((tb.correct / tb.total) * 100)}%)
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-3 flex justify-center gap-2">
                        <button
                          onClick={() => setActivePaper(null)}
                          className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold cursor-pointer"
                        >
                          &larr; Back to All Papers
                        </button>
                        <button
                          onClick={() => launchPaper(activePaper, paperRunMode)}
                          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                        >
                          <RotateCcw size={13} /> Retake Paper
                        </button>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-lg font-black">Detailed Answer Review</h3>
                        <button
                          onClick={() => setShowWrongOnly((v) => !v)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                            showWrongOnly
                              ? "bg-red-600 text-white border-red-600"
                              : "bg-gray-50 text-gray-700 border-gray-300 hover:border-black"
                          }`}
                        >
                          {showWrongOnly ? "Showing Wrong Answers Only" : "Show Wrong Answers Only"}
                        </button>
                      </div>
                      {submitResult.review
                        .filter((r) => !showWrongOnly || !r.isCorrect)
                        .map((r, i) => (
                          <div
                            key={r.id}
                            className={`p-4 rounded-xl border space-y-3 ${
                              r.isCorrect ? "border-emerald-200 bg-emerald-50/40" : "border-red-200 bg-red-50/40"
                            }`}
                          >
                            <div className="text-xs font-bold flex items-center justify-between">
                              <span>
                                Q{i + 1} • {r.question_type.toUpperCase()}
                              </span>
                              <span className={r.isCorrect ? "text-emerald-700" : "text-red-700"}>
                                {r.isCorrect ? "✓ Correct" : `✗ Expected: ${formatExpectedAnswer(r.answer_json)}`}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-gray-900">{r.stem}</p>
                            <QuestionMedia svgSpec={r.svg_spec} mediaUrl={r.media_url} />
                            <SimpleMarkdown text={r.explanation_md} />
                          </div>
                        ))}
                    </div>
                  </div>
                ) : (
                  /* Active Paper Runner (Exam Mode OR Study Mode + Mobile Palette!) */
                  currentPaperQ && (
                    <div className="space-y-4">
                      {/* Compact Collapsible Mobile Question Palette */}
                      <div className="lg:hidden bg-white rounded-2xl border border-gray-200 p-3 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-bold gap-2">
                          <button
                            type="button"
                            onClick={() => setMobilePaletteOpen((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-900 font-black cursor-pointer"
                          >
                            <span>
                              Question Palette ({paperIdx + 1}/{paperQuestions.length})
                            </span>
                            <ChevronDown
                              size={14}
                              className={`transition-transform ${mobilePaletteOpen ? "rotate-180" : ""}`}
                            />
                          </button>
                          <button
                            onClick={submitPaper}
                            className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 font-black cursor-pointer"
                          >
                            Submit Paper
                          </button>
                        </div>
                        {mobilePaletteOpen && (
                          <div className="grid grid-cols-10 gap-1 pt-1">
                            {paperQuestions.map((mq, idx) => {
                              const ans = paperAnswers[mq.id];
                              const answered = Boolean(ans?.single || ans?.nat?.trim() || ans?.multi?.length);
                              return (
                                <button
                                  key={mq.id}
                                  onClick={() => {
                                    setPaperIdx(idx);
                                    setMobilePaletteOpen(false);
                                  }}
                                  className={`h-7 rounded text-[11px] font-bold border cursor-pointer ${
                                    idx === paperIdx
                                      ? "bg-black text-white border-black"
                                      : answered
                                      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                      : "bg-gray-50 text-gray-700 border-gray-200"
                                  }`}
                                >
                                  {idx + 1}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-8 min-w-0 bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                            <div>
                              <div className="flex items-center gap-2 mb-0.5">
                                <button
                                  onClick={() => setActivePaper(null)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 hover:text-black cursor-pointer"
                                >
                                  <ArrowLeft size={12} /> Exit to Mock Tests
                                </button>
                              </div>
                              <div className="text-[11px] font-black uppercase text-indigo-700">
                                {activePaper.title} ({paperRunMode === "study" ? "Study Mode" : "Exam Mode"})
                              </div>
                              <span className="text-xs font-bold text-gray-500">
                                Question {paperIdx + 1} of {paperQuestions.length} •{" "}
                                <span className="uppercase">{currentPaperQ.question_type}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() =>
                                  setPaperFlagged((prev) => ({
                                    ...prev,
                                    [currentPaperQ.id]: !prev[currentPaperQ.id],
                                  }))
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                  paperFlagged[currentPaperQ.id]
                                    ? "bg-amber-100 text-amber-900"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                <Flag size={12} /> Review
                              </button>
                              {paperRunMode === "exam" && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-black text-white text-xs font-mono font-bold">
                                  <Clock size={13} /> {formatTimer(secondsLeft)}
                                </span>
                              )}
                            </div>
                          </div>

                          <h3 className="text-base font-bold text-gray-900">{currentPaperQ.stem}</h3>
                          <QuestionMedia svgSpec={currentPaperQ.svg_spec} mediaUrl={currentPaperQ.media_url} />

                          {(currentPaperQ.question_type === "mcq" || currentPaperQ.question_type === "spatial_svg") && (
                            <div className="space-y-2">
                              {currentPaperQ.options_json.map((opt) => {
                                const picked = paperAnswers[currentPaperQ.id]?.single === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    onClick={() =>
                                      setPaperAnswers((prev) => ({
                                        ...prev,
                                        [currentPaperQ.id]: { ...prev[currentPaperQ.id], single: opt.id },
                                      }))
                                    }
                                    className={`w-full text-left p-3 rounded-xl border text-sm font-medium cursor-pointer ${
                                      picked
                                        ? "border-black bg-gray-900 text-white"
                                        : "border-gray-200 hover:border-gray-400"
                                    }`}
                                  >
                                    <strong className="mr-2">{opt.id}.</strong> {opt.text}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {currentPaperQ.question_type === "msq" && (
                            <div className="space-y-2">
                              <div className="text-xs font-bold text-indigo-700">
                                Multiple Select — choose all correct options:
                              </div>
                              {currentPaperQ.options_json.map((opt) => {
                                const currentSet = paperAnswers[currentPaperQ.id]?.multi || [];
                                const checked = currentSet.includes(opt.id);
                                return (
                                  <button
                                    key={opt.id}
                                    onClick={() => {
                                      const next = checked
                                        ? currentSet.filter((x) => x !== opt.id)
                                        : [...currentSet, opt.id];
                                      setPaperAnswers((prev) => ({
                                        ...prev,
                                        [currentPaperQ.id]: { ...prev[currentPaperQ.id], multi: next },
                                      }));
                                    }}
                                    className={`w-full text-left p-3 rounded-xl border text-sm font-medium cursor-pointer ${
                                      checked
                                        ? "border-black bg-gray-900 text-white"
                                        : "border-gray-200 hover:border-gray-400"
                                    }`}
                                  >
                                    <strong className="mr-2">[{checked ? "✓" : " "}] {opt.id}.</strong> {opt.text}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {currentPaperQ.question_type === "nat" && (
                            <input
                              type="number"
                              step="any"
                              value={paperAnswers[currentPaperQ.id]?.nat || ""}
                              onChange={(e) =>
                                setPaperAnswers((prev) => ({
                                  ...prev,
                                  [currentPaperQ.id]: { ...prev[currentPaperQ.id], nat: e.target.value },
                                }))
                              }
                              placeholder="Enter numerical answer..."
                              className="w-full max-w-xs px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-bold"
                            />
                          )}

                          {/* Study Mode: Instant Answer Reveal */}
                          {paperRunMode === "study" && currentPaperQ.answer_json && (
                            <div className="pt-1">
                              <button
                                onClick={() =>
                                  setRevealStudyAnswer((prev) => ({
                                    ...prev,
                                    [currentPaperQ.id]: !prev[currentPaperQ.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
                              >
                                <Eye size={13} />{" "}
                                {revealStudyAnswer[currentPaperQ.id] ? "Hide Answer & Solution" : "Show Answer & Solution"}
                              </button>
                              {revealStudyAnswer[currentPaperQ.id] && (
                                <div className="mt-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                                  <div className="font-black text-emerald-900">
                                    Answer: <code>{JSON.stringify(currentPaperQ.answer_json)}</code>
                                  </div>
                                  {currentPaperQ.explanation_md && <SimpleMarkdown text={currentPaperQ.explanation_md} />}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                            <button
                              disabled={paperIdx === 0}
                              onClick={() => setPaperIdx((i) => i - 1)}
                              className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              Previous
                            </button>
                            <div className="flex gap-2">
                              {paperIdx < paperQuestions.length - 1 ? (
                                <button
                                  onClick={() => setPaperIdx((i) => i + 1)}
                                  className="px-5 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                                >
                                  Save &amp; Next
                                </button>
                              ) : (
                                <button
                                  disabled={submittingPaper}
                                  onClick={submitPaper}
                                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                                >
                                  {submittingPaper ? "Grading..." : "Submit Paper"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Desktop Palette */}
                        <div className="hidden lg:block lg:col-span-4 bg-white rounded-2xl border border-gray-200 p-5 space-y-4 h-fit">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-black uppercase text-gray-500">Question Palette</h4>
                            <button
                              onClick={submitPaper}
                              className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                            >
                              Submit Early
                            </button>
                          </div>
                          <div className="grid grid-cols-5 gap-2">
                            {paperQuestions.map((mq, idx) => {
                              const ans = paperAnswers[mq.id];
                              const answered = Boolean(ans?.single || ans?.nat?.trim() || ans?.multi?.length);
                              const flagged = Boolean(paperFlagged[mq.id]);
                              const active = idx === paperIdx;
                              return (
                                <button
                                  key={mq.id}
                                  onClick={() => setPaperIdx(idx)}
                                  className={`h-9 rounded-lg text-xs font-bold border cursor-pointer ${
                                    active
                                      ? "ring-2 ring-black bg-black text-white border-black"
                                      : flagged
                                      ? "bg-amber-100 text-amber-900 border-amber-300"
                                      : answered
                                      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                      : "bg-gray-50 text-gray-700 border-gray-200"
                                  }`}
                                >
                                  {idx + 1}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </section>
        </>
      )}

      <Footer />
    </main>
  );
}
