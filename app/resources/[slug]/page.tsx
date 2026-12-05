"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";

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
  question_type: "mcq" | "msq" | "nat" | "spatial_svg";
  stem: string;
  svg_spec: string | null;
  options_json: { id: string; text: string }[];
  answer_json: { correct?: string; correct_set?: string[]; exact?: number; min?: number; max?: number; unit?: string };
  explanation_md: string;
  marks: number;
  negative_marks: number;
  difficulty: string;
  access_tier: "free" | "paid";
};

function SimpleMarkdown({ text }: { text: string }) {
  const svgSplit = (text || "").split(/(<svg[\s\S]*?<\/svg>)/gi);
  return (
    <div className="space-y-2 text-sm text-gray-700 leading-relaxed">
      {svgSplit.map((segment, sIdx) => {
        if (segment.trim().toLowerCase().startsWith("<svg")) {
          return (
            <div
              key={sIdx}
              className="my-3 inline-block max-w-full bg-white p-3 rounded-xl border border-gray-200"
              dangerouslySetInnerHTML={{ __html: segment }}
            />
          );
        }
        return segment.split("\n").map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={`${sIdx}-${i}`} className="h-1" />;
          const html = trimmed
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/^- /, "• ");
          if (trimmed.startsWith("### ")) {
            return (
              <h4 key={`${sIdx}-${i}`} className="font-bold text-gray-900 pt-2">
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

export default function ExamSubPage() {
  const params = useParams();
  const slug = String(params?.slug || "");

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [syllabus, setSyllabus] = useState<SyllabusNode[]>([]);
  const [pyqs, setPyqs] = useState<PyqPaper[]>([]);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [activeTab, setActiveTab] = useState<"overview" | "syllabus" | "pyqs" | "practice">("overview");

  // Practice session state
  const [selectedTopicId, setSelectedTopicId] = useState<string>("all");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [natInput, setNatInput] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState({ correct: 0, attempted: 0 });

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

      const [sylRes, pyqRes, qRes] = await Promise.all([
        supabase.from("exam_syllabus_nodes").select("*").eq("exam_id", examData.id).order("sort_order", { ascending: true }),
        supabase.from("exam_pyq_papers").select("*").eq("exam_id", examData.id).order("year", { ascending: false }),
        supabase
          .from("exam_questions")
          .select("*")
          .eq("exam_id", examData.id)
          .eq("verification_status", "verified")
          .order("access_tier", { ascending: true }),
      ]);

      setSyllabus((sylRes.data || []) as SyllabusNode[]);
      setPyqs((pyqRes.data || []) as PyqPaper[]);
      setQuestions((qRes.data || []) as PracticeQuestion[]);
      setLoading(false);
    };
    if (slug) load();
  }, [slug]);

  const filteredQuestions = useMemo(() => {
    if (selectedTopicId === "all") return questions;
    return questions.filter((q) => q.syllabus_node_id === selectedTopicId);
  }, [questions, selectedTopicId]);

  const currentQuestion = filteredQuestions[currentIdx] || null;

  const resetQuestionState = () => {
    setSelectedOption("");
    setSelectedMulti([]);
    setNatInput("");
    setSubmitted(false);
  };

  const checkIsCorrect = (q: PracticeQuestion): boolean => {
    if (q.question_type === "mcq" || q.question_type === "spatial_svg") {
      return selectedOption === q.answer_json?.correct;
    }
    if (q.question_type === "msq") {
      const expected = [...(q.answer_json?.correct_set || [])].sort().join(",");
      const actual = [...selectedMulti].sort().join(",");
      return expected.length > 0 && expected === actual;
    }
    if (q.question_type === "nat") {
      const num = Number(natInput);
      const min = Number(q.answer_json?.min ?? q.answer_json?.exact);
      const max = Number(q.answer_json?.max ?? q.answer_json?.exact);
      return Number.isFinite(num) && num >= min && num <= max;
    }
    return false;
  };

  const handleSubmitAnswer = () => {
    if (!currentQuestion || submitted) return;
    const ok = checkIsCorrect(currentQuestion);
    setSubmitted(true);
    setScore((prev) => ({
      correct: prev.correct + (ok ? 1 : 0),
      attempted: prev.attempted + 1,
    }));
  };

  const freeSampleQuestions = questions.filter((q) => q.access_tier === "free").slice(0, 3);

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      <Navbar />

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center pt-28 pb-20 gap-3">
          <Loader2 className="animate-spin text-gray-500" size={28} />
          <p className="text-sm text-gray-500">Loading exam syllabus &amp; practice bank...</p>
        </div>
      ) : !exam ? (
        <div className="flex-1 flex flex-col items-center justify-center pt-28 pb-20 px-6 text-center">
          <h1 className="text-2xl font-black">Exam Resource Not Published Yet</h1>
          <p className="text-sm text-gray-500 mt-2 max-w-md">
            This exam guide is either in draft staging or does not exist.
          </p>
          <Link
            href="/resources"
            className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-sm font-bold"
          >
            <ArrowLeft size={15} /> Back to Resources
          </Link>
        </div>
      ) : (
        <>
          {/* Hero */}
          <section className="pt-28 pb-10 px-4 sm:px-6 lg:px-8 bg-black text-white">
            <div className="max-w-6xl mx-auto">
              <Link
                href="/resources"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-white mb-4"
              >
                <ArrowLeft size={14} /> All Exam Resources
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-white/15">
                      {exam.version_label}
                    </span>
                    {exam.conducting_body && (
                      <span className="text-xs text-gray-300">{exam.conducting_body}</span>
                    )}
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{exam.title}</h1>
                </div>

                <button
                  onClick={() => setActiveTab("practice")}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-black font-bold text-sm hover:bg-gray-100 transition cursor-pointer"
                >
                  <Play size={16} />
                  Start Practice ({questions.filter((q) => q.access_tier === "free").length} Free)
                </button>
              </div>
            </div>
          </section>

          {/* Navigation Tabs */}
          <div className="bg-white border-b border-gray-200 sticky top-16 z-20">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex overflow-x-auto gap-2 py-2">
              {[
                { id: "overview", label: "Overview & Rules", icon: BookOpen },
                { id: "syllabus", label: `Syllabus & Portions (${syllabus.length})`, icon: Layers },
                { id: "pyqs", label: `Question Papers & Examples (${pyqs.length})`, icon: FileText },
                { id: "practice", label: `Practice Sessions (${questions.length})`, icon: HelpCircle },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id as typeof activeTab)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                      active ? "bg-black text-white" : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Icon size={15} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <section className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {activeTab === "overview" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-6">
                  {[
                    { title: `What is ${exam.short_name}?`, body: exam.what_is_it },
                    { title: "History & Evolution", body: exam.history },
                    { title: "Benefits & Career Scope", body: exam.benefits },
                    { title: "Who Can Write (Eligibility)", body: exam.eligibility },
                    { title: "Rules & Regulations", body: exam.rules_and_regulations },
                  ].map((sec) => (
                    <div key={sec.title} className="bg-white rounded-2xl border border-gray-200 p-6">
                      <h2 className="text-lg font-black text-gray-900 mb-3">{sec.title}</h2>
                      <SimpleMarkdown text={sec.body} />
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-4 space-y-6">
                  <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
                    <h3 className="text-base font-black text-gray-900">Exam Pattern</h3>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1.5 border-b border-gray-100">
                        <span className="text-gray-500">Mode</span>
                        <span className="font-bold text-right">{exam.exam_pattern_json?.mode || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-gray-100">
                        <span className="text-gray-500">Duration</span>
                        <span className="font-bold">{exam.exam_pattern_json?.duration_mins || 180} mins</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-gray-100">
                        <span className="text-gray-500">Total Marks</span>
                        <span className="font-bold">{exam.exam_pattern_json?.total_marks || "—"}</span>
                      </div>
                    </div>
                    {exam.exam_pattern_json?.negative_marking && (
                      <p className="text-xs text-gray-600 bg-gray-50 p-3 rounded-xl">
                        <strong>Marking Rule:</strong> {exam.exam_pattern_json.negative_marking}
                      </p>
                    )}
                    {Array.isArray(exam.exam_pattern_json?.sections) && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-gray-500 uppercase">Sections</div>
                        {exam.exam_pattern_json.sections.map((s) => (
                          <div key={s.name} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                            <div className="font-bold text-gray-900">{s.name}</div>
                            <div className="text-gray-500 mt-0.5">{s.marks} Marks</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3">
                    <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                      <ShieldCheck size={17} className="text-emerald-700" />
                      Official Sources
                    </h3>
                    <div className="space-y-2">
                      {(exam.official_urls || []).map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-900 transition"
                        >
                          <span>{link.label}</span>
                          <ExternalLink size={13} />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "syllabus" && (
              <div className="space-y-4">
                {syllabus.map((node, idx) => (
                  <div key={node.id} className="bg-white rounded-2xl border border-gray-200 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-black text-white text-xs font-black flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <h3 className="text-lg font-black text-gray-900">{node.title}</h3>
                        {node.weightage_pct !== null && (
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800">
                            ~{node.weightage_pct}% Weightage
                          </span>
                        )}
                      </div>
                      {node.node_type === "part_a" ? (
                        <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200">
                          Offline Drawing Study Guide
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedTopicId(node.id);
                            setCurrentIdx(0);
                            resetQuestionState();
                            setActiveTab("practice");
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
                        >
                          Practice This Portion <ArrowRight size={13} />
                        </button>
                      )}
                    </div>

                    {node.study_notes && (
                      <div className="mt-4 pt-3 border-t border-gray-100">
                        <SimpleMarkdown text={node.study_notes} />
                      </div>
                    )}

                    {Array.isArray(node.key_concepts) && node.key_concepts.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-4">
                        {node.key_concepts.map((concept) => (
                          <span
                            key={concept}
                            className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 text-gray-800"
                          >
                            {concept}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeTab === "pyqs" && (
              <div className="space-y-8">
                <div className="bg-white rounded-2xl border border-gray-200 p-6">
                  <h2 className="text-lg font-black mb-4">Official Question Papers &amp; Archives</h2>
                  <div className="divide-y divide-gray-100">
                    {pyqs.map((p) => (
                      <div key={p.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="font-bold text-sm text-gray-900">
                            {p.year} — {p.title}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {p.shift_label} • {p.notes}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {p.paper_url && (
                            <a
                              href={p.paper_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800"
                            >
                              Official Portal <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
                  <h2 className="text-lg font-black">Sample Solved Questions (Learn Mode)</h2>
                  <p className="text-xs text-gray-500">
                    Inspect real exam-style questions with step-by-step solutions before starting timed practice.
                  </p>
                  <div className="space-y-4">
                    {freeSampleQuestions.map((q, i) => (
                      <div key={q.id} className="p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
                        <div className="text-xs font-bold uppercase text-gray-500">
                          Example {i + 1} • {q.question_type.toUpperCase()}
                        </div>
                        <p className="text-sm font-bold text-gray-900">{q.stem}</p>
                        {q.svg_spec && (
                          <div
                            className="max-w-xs bg-white p-2 rounded-lg border border-gray-200"
                            dangerouslySetInnerHTML={{ __html: q.svg_spec }}
                          />
                        )}
                        <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 p-3 rounded-lg">
                          <strong>Solution:</strong> <SimpleMarkdown text={q.explanation_md} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "practice" && (
              <div className="space-y-5">
                <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-500">Filter Topic:</span>
                    <select
                      value={selectedTopicId}
                      onChange={(e) => {
                        setSelectedTopicId(e.target.value);
                        setCurrentIdx(0);
                        resetQuestionState();
                      }}
                      className="px-3 py-1.5 text-xs font-bold border border-gray-300 rounded-xl bg-white"
                    >
                      <option value="all">All Topics ({questions.length})</option>
                      {syllabus.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800">
                      Score: {score.correct} / {score.attempted}
                    </span>
                    <button
                      onClick={() => {
                        setCurrentIdx(0);
                        setScore({ correct: 0, attempted: 0 });
                        resetQuestionState();
                      }}
                      className="inline-flex items-center gap-1 text-gray-500 hover:text-black cursor-pointer"
                    >
                      <RotateCcw size={13} /> Reset
                    </button>
                  </div>
                </div>

                {!currentQuestion ? (
                  <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-sm text-gray-500">
                    No verified questions found for this filter yet.
                  </div>
                ) : currentQuestion.access_tier === "paid" ? (
                  <div className="bg-white rounded-2xl border border-amber-200 p-10 text-center space-y-3">
                    <Lock className="mx-auto text-amber-600" size={32} />
                    <h3 className="text-lg font-black text-gray-900">Pro Practice Question</h3>
                    <p className="text-sm text-gray-600 max-w-md mx-auto">
                      You&apos;ve reached a paid practice question ({currentQuestion.question_type.toUpperCase()}). Unlock the full {exam.short_name} practice bank with our upcoming Exam Pass.
                    </p>
                    <div className="pt-2 flex justify-center gap-2">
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
                      {currentIdx < filteredQuestions.length - 1 && (
                        <button
                          onClick={() => {
                            setCurrentIdx((i) => i + 1);
                            resetQuestionState();
                          }}
                          className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                        >
                          Next Question
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-500">
                        Question {currentIdx + 1} of {filteredQuestions.length} •{" "}
                        <span className="uppercase">{currentQuestion.question_type}</span> ({currentQuestion.marks} mark)
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase text-[10px]">
                        Free Practice
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug">
                      {currentQuestion.stem}
                    </h3>

                    {currentQuestion.svg_spec && (
                      <div
                        className="max-w-xs border border-gray-200 rounded-xl p-3 bg-gray-50"
                        dangerouslySetInnerHTML={{ __html: currentQuestion.svg_spec }}
                      />
                    )}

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
                          Enter Numerical Answer {currentQuestion.answer_json?.unit ? `(${currentQuestion.answer_json.unit})` : ""}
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
                          checkIsCorrect(currentQuestion)
                            ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                            : "bg-red-50 border-red-200 text-red-950"
                        }`}
                      >
                        <div className="font-black flex items-center gap-1.5">
                          {checkIsCorrect(currentQuestion) ? (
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
                        <SimpleMarkdown text={currentQuestion.explanation_md} />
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
                            onClick={handleSubmitAnswer}
                            className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 cursor-pointer"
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
