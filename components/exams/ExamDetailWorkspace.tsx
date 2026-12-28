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

export type ExamSection = "overview" | "eligibility" | "syllabus" | "samples" | "practice";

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
  access_tier: "free_guest" | "free_registered" | "paid";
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
              const html = item.replace(/\*\*(.*?)\*\*/g, "<strong class='text-gray-950'>$1</strong>");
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
  const [userTier, setUserTier] = useState<"guest" | "registered_free" | "paid">("guest");

  const [practiceMode, setPracticeMode] = useState<"topic" | "papers">("topic");

  // Topic Practice state
  const [selectedTopicId, setSelectedTopicId] = useState<string>("all");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [natInput, setNatInput] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState({ correct: 0, attempted: 0 });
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
      setPracticeMode("topic");
    } else if (modeParam === "papers") {
      setPracticeMode("papers");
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

      const [sylRes, pyqRes, partARes, practiceRes, papersRes, attemptsRes] = await Promise.all([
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
        supabase
          .from("exam_questions")
          .select("*")
          .eq("exam_id", examData.id)
          .eq("question_type", "drawing_prompt")
          .order("created_at", { ascending: true }),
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

      setSyllabus((sylRes.data || []) as SyllabusNode[]);
      setPyqs((pyqRes.data || []) as PyqPaper[]);
      const partAItems = (partARes.data || []) as PracticeQuestion[];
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

  // Refetch topic-specific 10-question slice when switching topics
  useEffect(() => {
    if (!exam || activeSection !== "practice") return;
    let cancelled = false;
    const loadTopicSlice = async () => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(
        `/api/exams/practice?slug=${encodeURIComponent(slug)}&topicId=${encodeURIComponent(selectedTopicId)}`,
        { headers: authHeaders }
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (!cancelled && res?.questions) {
        setQuestions((prev) => {
          const drawings = prev.filter((q) => q.question_type === "drawing_prompt");
          return [...drawings, ...(res.questions as PracticeQuestion[])];
        });
        setPracticeLockedCount(res.lockedCount || 0);
      }
    };
    loadTopicSlice();
    return () => {
      cancelled = true;
    };
  }, [selectedTopicId, activeSection, exam, slug, getAuthHeaders]);

  const partANodes = useMemo(() => syllabus.filter((s) => s.node_type === "part_a"), [syllabus]);
  const partBNodes = useMemo(() => syllabus.filter((s) => s.node_type !== "part_a"), [syllabus]);
  const partAPrompts = useMemo(() => questions.filter((q) => q.question_type === "drawing_prompt"), [questions]);
  const objectiveQuestions = useMemo(() => questions.filter((q) => q.question_type !== "drawing_prompt"), [questions]);

  const filteredQuestions = useMemo(() => {
    if (selectedTopicId === "all") return objectiveQuestions;
    return objectiveQuestions.filter((q) => q.syllabus_node_id === selectedTopicId);
  }, [objectiveQuestions, selectedTopicId]);

  const currentQuestion = filteredQuestions[currentIdx] || null;
  const isGuestLockedTopicQ =
    userTier === "guest" && currentIdx >= 3 && selectedTopicId !== "all";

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
    setScore((prev) => ({
      correct: prev.correct + (ok ? 1 : 0),
      attempted: prev.attempted + 1,
    }));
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

  const sampleGallery = useMemo(() => {
    const photoEx = objectiveQuestions.find((q) => Boolean(q.media_url));
    const svgEx = objectiveQuestions.find((q) => q.question_type === "spatial_svg");
    const natEx = objectiveQuestions.find((q) => q.question_type === "nat");
    const mcqEx = objectiveQuestions.find((q) => q.question_type === "mcq" && !q.media_url);
    return [photoEx, svgEx, natEx, mcqEx].filter(Boolean) as PracticeQuestion[];
  }, [objectiveQuestions]);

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
    { id: "samples", label: "Sample Papers & Examples", href: `/exams/${slug}/samples`, icon: FileText },
    { id: "practice", label: "Practice & Mock Tests", href: `/exams/${slug}/practice`, icon: HelpCircle },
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
          {/* Unified Sticky Top Header + 5 Sub-Page Link Tabs */}
          <div className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-xs">
            <section
              className="pt-4 pb-3.5 px-4 sm:px-6 lg:px-8 border-b border-gray-100"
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
                    <Link
                      href={`/exams/${slug}/syllabus`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white text-gray-900 font-bold text-xs hover:border-black transition"
                    >
                      <Layers size={14} />
                      Study Syllabus
                    </Link>
                    <Link
                      href={`/exams/${slug}/practice?mode=papers`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white font-bold text-xs hover:bg-gray-800 transition"
                    >
                      <Play size={14} />
                      Mock Papers ({papers.length})
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex overflow-x-auto gap-2 py-2 bg-white">
              {navTabs.map((t) => {
                const Icon = t.icon;
                const active = activeSection === t.id;
                return (
                  <Link
                    key={t.id}
                    href={t.href}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
                      active ? "bg-black text-white" : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Icon size={15} />
                    {t.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <section className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {/* SUB-PAGE 1: OVERVIEW (/exams/[slug]) */}
            {activeSection === "overview" && (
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

                  {/* Compact Exam Pattern at a Glance */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg} flex items-center justify-between`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>Exam Pattern at a Glance</h2>
                      <Link href={`/exams/${slug}/syllabus`} className="text-xs font-bold text-gray-700 hover:underline">
                        Full Split-up &rarr;
                      </Link>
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

                  {/* Explore This Exam Sub-Pages */}
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-base sm:text-lg font-black ${neutral.headerText}`}>
                        Next Steps in {exam.short_name} Prep
                      </h2>
                    </div>
                    <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {[
                        {
                          href: `/exams/${slug}/eligibility`,
                          title: "Eligibility & Rules",
                          desc: "Who can appear, admission criteria, and official exam-day guidelines.",
                          icon: ShieldCheck,
                        },
                        {
                          href: `/exams/${slug}/syllabus`,
                          title: "Syllabus & Study Guide",
                          desc: "Section split-up, weightage, Part A visual sketches, and topic notes.",
                          icon: Layers,
                        },
                        {
                          href: `/exams/${slug}/samples`,
                          title: "Sample Papers & Examples",
                          desc: "Official past patterns and solved question formats with explanations.",
                          icon: FileText,
                        },
                        {
                          href: `/exams/${slug}/practice`,
                          title: "Practice & Mock Tests",
                          desc: "10-question section drills, section papers, and timed mock simulator.",
                          icon: HelpCircle,
                        },
                      ].map((card) => {
                        const Icon = card.icon;
                        return (
                          <Link
                            key={card.href}
                            href={card.href}
                            className="group p-4 rounded-xl border border-gray-200 bg-zinc-50 hover:bg-white hover:border-black transition flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 text-sm font-black text-gray-900 group-hover:underline">
                                <Icon size={16} className={accent.icon} />
                                {card.title}
                              </div>
                              <p className="text-xs text-gray-600 leading-relaxed">{card.desc}</p>
                            </div>
                            <ArrowRight size={15} className="text-gray-400 group-hover:text-black shrink-0 mt-1" />
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Sidebar: Verified Official Data + Common Sticky Platform Sidebar */}
                <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-40">
                  <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-2.5 shadow-xs">
                    <div className="flex items-center gap-2 text-sm font-black text-gray-900">
                      <ShieldCheck size={16} className={accent.icon} />
                      Verified Official Data
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      All syllabus topics, eligibility rules, and sample questions follow the official{" "}
                      <strong>{exam.conducting_body}</strong> guidelines.
                    </p>
                  </div>

                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* SUB-PAGE 2: ELIGIBILITY & RULES (/exams/[slug]/eligibility) */}
            {activeSection === "eligibility" && (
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

                <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-40">
                  <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-2.5 shadow-xs">
                    <div className="flex items-center gap-2 text-sm font-black text-gray-900">
                      <ShieldCheck size={16} className={accent.icon} />
                      Verified Official Data
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      Eligibility &amp; exam regulations are mapped directly to{" "}
                      <strong>{exam.conducting_body}</strong> notifications.
                    </p>
                  </div>

                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* SUB-PAGE 3: SYLLABUS & STUDY GUIDE (/exams/[slug]/syllabus) */}
            {activeSection === "syllabus" && (
              <div className="space-y-8">
                {/* Syllabus Overview + Exam Split-Up at Top */}
                <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${accent.border} p-6 shadow-xs space-y-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${accent.pill}`}>
                        Syllabus &amp; Exam Split-Up
                      </span>
                      <h2 className="text-lg sm:text-xl font-black text-gray-950 mt-1.5">
                        What You Need to Study for {exam.short_name} ({syllabus.length} Modules)
                      </h2>
                    </div>
                    <span className="text-xs font-bold text-gray-500">
                      Click any module below to jump directly to its notes
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 leading-relaxed">
                    {partANodes.length > 0
                      ? `The ${exam.short_name} syllabus is divided into Part A (${partANodes.length} offline drawing & 3D composition tasks worth 80 marks) and Part B (${partBNodes.length} computer-based aptitude & quantitative topics worth 120 marks).`
                      : `The ${exam.short_name} syllabus covers ${syllabus.length} core modules weighted by exam importance. Master each module below, then click Practice to test yourself.`}
                  </p>

                  {/* Detailed Pattern & Section Split-Up moved here from Sidebar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
                      <span className="text-gray-500 font-bold uppercase block">Exam Mode</span>
                      <span className="font-black text-gray-900 mt-0.5 block">
                        {exam.exam_pattern_json?.mode || "—"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
                      <span className="text-gray-500 font-bold uppercase block">Duration &amp; Marks</span>
                      <span className="font-black text-gray-900 mt-0.5 block">
                        {exam.exam_pattern_json?.duration_mins || 180} mins • {exam.exam_pattern_json?.total_marks || "—"} Marks
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
                      <span className="text-gray-500 font-bold uppercase block">Marking Rule</span>
                      <span className="font-black text-gray-900 mt-0.5 block">
                        {exam.exam_pattern_json?.negative_marking || "No negative marking"}
                      </span>
                    </div>
                  </div>

                  {Array.isArray(exam.exam_pattern_json?.sections) && exam.exam_pattern_json.sections.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {exam.exam_pattern_json.sections.map((s) => (
                        <div key={s.name} className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                          <div className="font-bold text-gray-900">{s.name}</div>
                          <div className="text-gray-500 mt-0.5">
                            {s.marks} Marks {s.question_types?.length ? `• ${s.question_types.join(", ")}` : ""}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {syllabus.map((node, i) => (
                      <button
                        key={node.id}
                        onClick={() => {
                          const el = document.getElementById(`syllabus-node-${node.id}`);
                          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-black hover:text-white text-xs font-bold text-zinc-900 border border-zinc-200 transition cursor-pointer"
                      >
                        {i + 1}. {node.title}
                        {node.weightage_pct !== null ? ` (${node.weightage_pct}%)` : ""}
                      </button>
                    ))}
                  </div>
                </div>

                {partANodes.length > 0 && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-zinc-200 bg-zinc-900 text-white p-5">
                      <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-white text-zinc-950">
                        Part A • Offline Drawing &amp; 3D Test (80 Marks)
                      </span>
                      <h2 className="text-xl font-black mt-2 text-white">Part A: Drawing, Sketching &amp; 3D Composition</h2>
                      <p className="text-xs sm:text-sm text-zinc-300 mt-0.5">
                        Scan the core rules for each offline task, study the visual reference sketch on the right, and practice with the built-in rubrics.
                      </p>
                    </div>

                    <div className="space-y-5">
                      {partANodes.map((node, idx) => {
                        const { textOnly, svgs } = extractSvgAndText(node.study_notes);
                        const nodePrompts = partAPrompts.filter((p) => p.syllabus_node_id === node.id);
                        const promptsOpen = Boolean(openPartAPrompts[node.id]);

                        return (
                          <div
                            id={`syllabus-node-${node.id}`}
                            key={node.id}
                            className="bg-white rounded-2xl border border-gray-200 border-t-4 border-t-zinc-900 overflow-hidden shadow-xs scroll-mt-40"
                          >
                            <div className="px-6 py-3.5 bg-zinc-100 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="w-7 h-7 rounded-lg bg-zinc-900 text-white text-xs font-black flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <h3 className="text-base sm:text-lg font-black text-zinc-950">{node.title}</h3>
                              </div>
                              {nodePrompts.length > 0 && (
                                <button
                                  onClick={() =>
                                    setOpenPartAPrompts((prev) => ({ ...prev, [node.id]: !promptsOpen }))
                                  }
                                  className="px-3.5 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
                                >
                                  {promptsOpen
                                    ? "Hide Practice Prompts"
                                    : `How to Practice (${nodePrompts.length} Prompts + Rubrics)`}
                                </button>
                              )}
                            </div>

                            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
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
                                <div className="md:col-span-5 flex flex-col items-center justify-center bg-gray-50 border border-gray-200 rounded-2xl p-4">
                                  <div className="text-[11px] font-black uppercase text-gray-500 mb-2">
                                    Visual Reference Sketch
                                  </div>
                                  <div dangerouslySetInnerHTML={{ __html: svgs[0] }} />
                                </div>
                              )}
                            </div>

                            {promptsOpen && nodePrompts.length > 0 && (
                              <div className="px-6 pb-6 pt-2 border-t border-gray-100 bg-gray-50/70">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
                                  {nodePrompts.map((pr) => {
                                    const rOpen = Boolean(openRubrics[pr.id]);
                                    return (
                                      <div key={pr.id} className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
                                        <div className={`text-xs font-bold ${accent.icon}`}>
                                          {pr.marks} Marks • Suggested Time: 30 mins
                                        </div>
                                        <p className="text-sm font-bold text-gray-900">{pr.stem}</p>
                                        {pr.svg_spec && (
                                          <div
                                            className="inline-block border border-gray-200 rounded-lg p-2 bg-gray-50"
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
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-5">
                  <div className={`rounded-2xl border p-5 ${accent.headerBg}`}>
                    <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${accent.pill}`}>
                      {partANodes.length > 0 ? "Part B • Computer-Based Aptitude Test (120 Marks)" : "Core Syllabus Modules"}
                    </span>
                    <h2 className={`text-xl font-black mt-1.5 ${accent.headerText}`}>
                      {partANodes.length > 0 ? "Part B: Core Topics & Teaching Sheets" : `${exam.short_name}: Core Topics & Teaching Sheets`}
                    </h2>
                    <p className={`text-xs sm:text-sm mt-0.5 ${accent.headerText} opacity-85`}>
                      Master each topic below and jump directly into a 10-question topic practice set.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-5">
                    {partBNodes.map((node, idx) => {
                      const styleSet = idx % 2 === 0 ? accent : neutral;
                      const { textOnly } = extractSvgAndText(node.study_notes);
                      return (
                        <div
                          id={`syllabus-node-${node.id}`}
                          key={node.id}
                          className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${styleSet.border} overflow-hidden shadow-xs scroll-mt-40`}
                        >
                          <div className={`px-6 py-3.5 ${styleSet.headerBg} border-b flex flex-wrap items-center justify-between gap-3`}>
                            <div className="flex items-center gap-2.5">
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${styleSet.pill}`}>
                                Topic {idx + 1}
                              </span>
                              <h3 className={`text-base sm:text-lg font-black ${styleSet.headerText}`}>{node.title}</h3>
                              {node.weightage_pct !== null && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white text-gray-800 border border-gray-200">
                                  ~{node.weightage_pct}% Weight
                                </span>
                              )}
                            </div>

                            <Link
                              href={`/exams/${slug}/practice?topicId=${encodeURIComponent(node.id)}`}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                            >
                              Practice Topic {idx + 1} <ArrowRight size={13} />
                            </Link>
                          </div>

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
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-PAGE 4: SAMPLE PAPERS & EXAMPLES (/exams/[slug]/samples) */}
            {activeSection === "samples" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-6">
                  <div className={`bg-white rounded-2xl border border-gray-200 border-t-4 ${neutral.border} overflow-hidden shadow-xs`}>
                    <div className={`px-6 py-3.5 border-b ${neutral.headerBg}`}>
                      <h2 className={`text-lg font-black ${neutral.headerText}`}>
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
                          <Link
                            href={`/exams/${slug}/practice?mode=papers`}
                            className="px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                          >
                            Try Full Mock Papers &rarr;
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4 shadow-xs">
                    <div>
                      <h2 className="text-lg font-black text-gray-900">Solved Exam Examples (All Question Formats)</h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Study real {exam.short_name} question formats—Photo Identification, Spatial SVGs, Numerical (NCQ), and MCQs—right here on our site.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {sampleGallery.map((q, i) => (
                        <div key={q.id} className="p-5 rounded-2xl border border-gray-200 bg-gray-50 space-y-3 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between text-[11px] font-black uppercase text-indigo-700">
                              <span>Example {i + 1}</span>
                              <span>{q.question_type.replace("_", " ")}</span>
                            </div>
                            <p className="text-sm font-bold text-gray-900">{q.stem}</p>
                            <QuestionMedia svgSpec={q.svg_spec} mediaUrl={q.media_url} />
                          </div>
                          {q.explanation_md && (
                            <div className="text-xs text-emerald-950 bg-emerald-50 border border-emerald-200 p-3 rounded-xl">
                              <strong>Solution:</strong> <SimpleMarkdown text={q.explanation_md} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-40">
                  <ExplorePlatformSidebar stickyClass="" />
                </div>
              </div>
            )}

            {/* SUB-PAGE 5: PRACTICE & MOCK TESTS (/exams/[slug]/practice) */}
            {activeSection === "practice" && (
              <div className="space-y-5">
                {/* Mode Toggle (No Raw Question Counts Shown) */}
                <div className="bg-white rounded-2xl border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setActivePaper(null);
                        setPracticeMode("topic");
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        practiceMode === "topic" ? "bg-black text-white" : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      Section-Wise Practice
                    </button>
                    <button
                      onClick={() => setPracticeMode("papers")}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        practiceMode === "papers" ? "bg-black text-white" : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      Mock &amp; Section Papers ({papers.length})
                    </button>
                  </div>

                  {practiceMode === "topic" && (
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
                  )}
                </div>

                {practiceMode === "topic" ? (
                  !currentQuestion ? (
                    <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-sm text-gray-500">
                      No verified practice questions found for this section yet.
                    </div>
                  ) : isGuestLockedTopicQ ? (
                    <div className="bg-white rounded-2xl border border-indigo-200 p-10 text-center space-y-3">
                      <Lock className="mx-auto text-indigo-600" size={32} />
                      <h3 className="text-lg font-black text-gray-900">Sign Up Free to Unlock 10-Question Section Drills</h3>
                      <p className="text-sm text-gray-600 max-w-md mx-auto">
                        Guests can preview the first 3 questions per section. Create a free account to unlock 10 practice questions per section and 50% of all mock &amp; section papers!
                      </p>
                      <div className="flex justify-center gap-2">
                        <Link
                          href="/login"
                          className="inline-block px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold"
                        >
                          Sign In Free &rarr;
                        </Link>
                        <Link
                          href="/register"
                          className="inline-block px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold"
                        >
                          Create Free Account
                        </Link>
                      </div>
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
                          href="/subscriptions"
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
                                <code>{JSON.stringify(currentQuestion.answer_json)}</code>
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
                    </div>
                  )
                ) : !activePaper ? (
                  /* Structured Papers Catalog (50% Free / 50% Paid) */
                  <div className="space-y-8">
                    {paperLoading && (
                      <div className="p-6 bg-white rounded-2xl border border-gray-200 flex items-center justify-center gap-2 text-sm font-bold">
                        <Loader2 className="animate-spin" size={18} /> Loading paper...
                      </div>
                    )}

                    {/* Clean Free vs Exam Pass Upgrade Banner (No Raw Question Counts) */}
                    {practiceLockedCount > 0 && userTier !== "paid" && (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs sm:text-sm font-semibold text-amber-950">
                          <Lock size={14} className="inline mr-1.5" />
                          {userTier === "guest"
                            ? "Create a free account to unlock 10-question section drills and 50% of all mock & section papers."
                            : `Upgrade to the ${exam.short_name} Pro Pass to unlock the full practice bank and all advanced mock papers.`}
                        </div>
                        <Link
                          href={userTier === "guest" ? "/login" : "/subscriptions"}
                          className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                        >
                          {userTier === "guest" ? "Sign In Free →" : "Unlock Pro Pass →"}
                        </Link>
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
                                    : p.access_tier === "free_registered"
                                    ? "Free (Login)"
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
                              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                                <Lock size={13} />
                                {p.access_tier === "free_registered"
                                  ? "Sign in free to unlock this paper"
                                  : `Unlock with ${exam.short_name} Pro Pass`}
                              </div>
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
                                  {p.access_tier === "paid" ? `Pro • ₹${p.price_inr}` : "Free (Login)"}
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
                              <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                                <Lock size={12} />{" "}
                                {p.access_tier === "free_registered" ? "Login Free to Unlock" : "Pro Pass Required"}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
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
                          <Link href="/subscriptions" className="px-3 py-1.5 rounded-lg bg-black text-white font-bold">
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
                                {r.isCorrect ? "✓ Correct" : `✗ Expected: ${JSON.stringify(r.answer_json)}`}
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
                      {/* Compact Mobile Question Palette */}
                      <div className="lg:hidden bg-white rounded-2xl border border-gray-200 p-3">
                        <div className="flex items-center justify-between text-xs font-bold mb-2">
                          <span>Jump to Question ({paperQuestions.length})</span>
                          <button
                            onClick={submitPaper}
                            className="text-red-600 font-black cursor-pointer"
                          >
                            Submit Paper
                          </button>
                        </div>
                        <div className="flex overflow-x-auto gap-1.5 pb-1">
                          {paperQuestions.map((mq, idx) => {
                            const ans = paperAnswers[mq.id];
                            const answered = Boolean(ans?.single || ans?.nat?.trim());
                            return (
                              <button
                                key={mq.id}
                                onClick={() => setPaperIdx(idx)}
                                className={`w-8 h-8 shrink-0 rounded-lg text-xs font-bold border cursor-pointer ${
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
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                            <div>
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
