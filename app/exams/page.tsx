"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ExplorePlatformSidebar from "@/components/exams/ExplorePlatformSidebar";
import { supabase } from "@/lib/supabase";
import { trackSiteEvent } from "@/utils/analytics";
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Compass,
  GraduationCap,
  Layers,
  Leaf,
  Loader2,
  Palette,
  Sparkles,
} from "lucide-react";

type LiveExamRow = {
  id: string;
  slug: string;
  title: string;
  short_name: string;
  category: string;
  status: string;
  version_label: string;
  conducting_body: string | null;
  what_is_it: string;
};

type ExamStats = {
  modules: number;
  hasDrawingLab: boolean;
  testsCount: number;
};

type CatalogItem = {
  slug: string;
  shortName: string;
  title: string;
  group: "entrance" | "green";
  subtitle: string;
  summary: string;
  accentBorder: string;
  accentBg: string;
  accentText: string;
  badgeBg: string;
};

const CATALOG_ITEMS: CatalogItem[] = [
  // Architecture Entrance Exams
  {
    slug: "nata",
    shortName: "NATA",
    title: "NATA (National Aptitude Test in Architecture)",
    group: "entrance",
    subtitle: "Council of Architecture (COA) • B.Arch Entrance",
    summary: "Complete Part A Drawing Lab, Part B 6-topic syllabus, official PYQs & 90-minute timed mock test.",
    accentBorder: "border-t-indigo-600",
    accentBg: "bg-indigo-100",
    accentText: "text-indigo-900",
    badgeBg: "bg-indigo-700 text-white",
  },
  {
    slug: "jee-paper-2",
    shortName: "JEE Paper 2",
    title: "JEE Main Paper 2 (B.Arch / B.Plan)",
    group: "entrance",
    subtitle: "National Testing Agency (NTA) • UG Entrance",
    summary: "Mathematics, General Aptitude & Drawing preparation for NITs, SPAs, and central institutions.",
    accentBorder: "border-t-sky-600",
    accentBg: "bg-sky-100",
    accentText: "text-sky-900",
    badgeBg: "bg-sky-700 text-white",
  },
  {
    slug: "gate",
    shortName: "GATE (AR)",
    title: "GATE Architecture & Planning (AR)",
    group: "entrance",
    subtitle: "IITs / IISc • PG Entrance (M.Arch / M.Plan)",
    summary: "General Aptitude, Part A Common & Part B1/B2 specialization with IIT PYQs, NAT & MSQ practice.",
    accentBorder: "border-t-violet-600",
    accentBg: "bg-violet-100",
    accentText: "text-violet-900",
    badgeBg: "bg-violet-700 text-white",
  },
  {
    slug: "pg-nata",
    shortName: "PG NATA",
    title: "PG NATA & State PG Architecture",
    group: "entrance",
    subtitle: "Postgraduate Architecture Admissions",
    summary: "Postgraduate architecture entrance syllabus, design theory, and practice assessments.",
    accentBorder: "border-t-amber-600",
    accentBg: "bg-amber-100",
    accentText: "text-amber-900",
    badgeBg: "bg-amber-700 text-white",
  },
  // Green Building Certifications
  {
    slug: "igbc",
    shortName: "IGBC AP",
    title: "IGBC Certifications (IGBC AP & AP-Associate)",
    group: "green",
    subtitle: "Indian Green Building Council (CII)",
    summary: "Complete guide comparing IGBC AP-Associate vs IGBC AP, syllabus modules, section drills, and timed mock tests.",
    accentBorder: "border-t-emerald-600",
    accentBg: "bg-emerald-100",
    accentText: "text-emerald-900",
    badgeBg: "bg-emerald-700 text-white",
  },
  {
    slug: "leed",
    shortName: "LEED GA & AP",
    title: "LEED Certifications (GA & AP Specialties)",
    group: "green",
    subtitle: "U.S. Green Building Council (USGBC / GBCI)",
    summary: "LEED Green Associate & all 5 AP specialties (BD+C, ID+C, O+M, ND, Homes) with study guides and timed mocks.",
    accentBorder: "border-t-teal-600",
    accentBg: "bg-teal-100",
    accentText: "text-teal-900",
    badgeBg: "bg-teal-700 text-white",
  },
  {
    slug: "well-ap",
    shortName: "WELL AP",
    title: "WELL Accredited Professional (AP)",
    group: "green",
    subtitle: "International WELL Building Institute (IWBI)",
    summary: "Health-focused building concepts across Air, Water, Light, Thermal Comfort & Mind.",
    accentBorder: "border-t-cyan-600",
    accentBg: "bg-cyan-100",
    accentText: "text-cyan-900",
    badgeBg: "bg-cyan-700 text-white",
  },
];

export default function ExamsPage() {
  const [liveMap, setLiveMap] = useState<Record<string, LiveExamRow>>({});
  const [statsMap, setStatsMap] = useState<Record<string, ExamStats>>({});
  const [loading, setLoading] = useState(true);
  const [isPreview, setIsPreview] = useState(false);
  const [filter, setFilter] = useState<"all" | "entrance" | "green">("all");

  useEffect(() => {
    trackSiteEvent("exam_ui", "view", "exams_hub_view", { source: "exams_hub" });
    const load = async () => {
      const params = new URLSearchParams(window.location.search);
      const preview = params.get("preview") === "1";
      setIsPreview(preview);

      let query = supabase
        .from("exam_resources")
        .select("id, slug, title, short_name, category, status, version_label, conducting_body, what_is_it");

      if (!preview) {
        query = query.eq("status", "published");
      }

      const { data } = await query;
      const rows = (data || []) as LiveExamRow[];
      const map: Record<string, LiveExamRow> = {};
      const stats: Record<string, ExamStats> = {};

      await Promise.all(
        rows.map(async (row) => {
          map[row.slug] = row;
          const [modRes, pRes, papersRes] = await Promise.all([
            supabase.from("exam_syllabus_nodes").select("*", { count: "exact", head: true }).eq("exam_id", row.id),
            supabase
              .from("exam_questions")
              .select("*", { count: "exact", head: true })
              .eq("exam_id", row.id)
              .eq("question_type", "drawing_prompt"),
            fetch(`/api/exams/papers?slug=${encodeURIComponent(row.slug)}`)
              .then((r) => (r.ok ? r.json() : { papers: [] }))
              .catch(() => ({ papers: [] })),
          ]);
          stats[row.slug] = {
            modules: modRes.count || 0,
            hasDrawingLab: (pRes.count || 0) > 0,
            testsCount: Array.isArray(papersRes?.papers) ? papersRes.papers.length : 0,
          };
        })
      );

      setLiveMap(map);
      setStatsMap(stats);
      setLoading(false);
    };
    load();
  }, []);

  const entranceItems = CATALOG_ITEMS.filter((i) => i.group === "entrance");
  const greenItems = CATALOG_ITEMS.filter((i) => i.group === "green");

  const renderCard = (item: CatalogItem) => {
    const live = liveMap[item.slug];
    const stats = statsMap[item.slug];
    const isLive = Boolean(live);
    const href = `/exams/${item.slug}${isPreview ? "?preview=1" : ""}`;

    return (
      <Link
        key={item.slug}
        href={href}
        className={`group rounded-2xl border border-gray-200 border-t-4 ${item.accentBorder} bg-white overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition`}
      >
        <div>
          {/* Soft Tinted Header */}
          <div className={`px-5 py-4 ${item.accentBg} border-b border-gray-100 flex items-center justify-between gap-2`}>
            <span className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${item.badgeBg}`}>
              {item.shortName}
            </span>
            {isLive ? (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                {live.status === "published" ? "Live Now" : "Draft Preview"}
              </span>
            ) : (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-amber-800 border border-amber-200">
                Under Development
              </span>
            )}
          </div>

          <div className="p-5">
            <h3 className="text-lg font-black text-gray-900 group-hover:underline leading-snug">
              {item.title}
            </h3>
            <p className={`text-xs font-semibold mt-1 ${item.accentText}`}>{item.subtitle}</p>
            <p className="text-sm text-gray-600 mt-3 leading-relaxed">{item.summary}</p>

            {isLive && stats && (
              <div className="grid grid-cols-2 gap-2 mt-4">
                <div className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center gap-1.5">
                  <Layers size={13} className="text-gray-500 shrink-0" />
                  <span>
                    <strong>{stats.modules}</strong> Modules
                  </span>
                </div>
                <div className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center gap-1.5">
                  <Clock size={13} className="text-gray-500 shrink-0" />
                  <span>
                    <strong>{stats.testsCount > 0 ? stats.testsCount : "Timed"}</strong> {stats.testsCount > 0 ? "Tests" : "Mocks"}
                  </span>
                </div>
                {stats.hasDrawingLab && (
                  <div className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center gap-1.5">
                    <Palette size={13} className="text-gray-500 shrink-0" />
                    <span>Drawing &amp; 3D Lab</span>
                  </div>
                )}
                <div className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center gap-1.5">
                  <BookOpen size={13} className="text-gray-500 shrink-0" />
                  <span>PYQs &amp; Guide</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs font-bold">
          <span className={isLive ? "text-gray-900" : "text-gray-600"}>
            {isLive ? "Syllabus, PYQs & Mock" : "View Status & Roadmap"}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black text-white group-hover:bg-gray-800 transition">
            Explore <ArrowRight size={13} />
          </span>
        </div>
      </Link>
    );
  };

  return (
    <main className="min-h-screen text-gray-900 flex flex-col" style={{ backgroundColor: "#F4F3EF" }}>
      <Navbar />

      {/* Compact Architectural Blueprint Hero */}
      <section
        className="pt-6 pb-6 px-4 sm:px-6 lg:px-8 bg-white border-b border-gray-200"
        style={{
          backgroundImage: "radial-gradient(#e5e7eb 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        <div className="max-w-7xl mx-auto space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold uppercase tracking-wider">
                <GraduationCap size={14} />
                Architecture Prep Hub
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-gray-950">
                Exams &amp; Certifications
              </h1>
              <p className="text-gray-600 text-sm leading-relaxed">
                Structured preparation for <strong className="text-gray-900">Architecture Entrance Exams</strong> and{" "}
                <strong className="text-gray-900">Green Building Certifications</strong>—official syllabi, eligibility rules,
                past papers, and timed mocks.
              </p>
            </div>

            {/* Category Switcher aligned with bottom of header */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: "all", label: "All Categories" },
                { id: "entrance", label: "Entrance Exams" },
                { id: "green", label: "Green Certifications" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id as typeof filter)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    filter === tab.id
                      ? "bg-black text-white shadow-sm"
                      : "bg-white text-gray-700 border border-gray-300 hover:border-gray-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {isPreview && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
              <Sparkles size={14} />
              Admin Preview Mode — draft exams are also marked active
            </div>
          )}
        </div>
      </section>

      {/* Main Content + Right Ecosystem Sidebar */}
      <section className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-gray-500" size={28} />
            <p className="text-sm text-gray-500 font-medium">Loading Exams &amp; Certifications...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 8 Columns: Equal-Sized Exam & Certification Cards */}
            <div className="lg:col-span-8 space-y-10">
              {(filter === "all" || filter === "entrance") && (
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                      <Compass size={22} className="text-indigo-600" />
                      Architecture Entrance Exams
                    </h2>
                    <span className="text-xs font-bold text-gray-500 uppercase whitespace-nowrap shrink-0">
                      {entranceItems.length} Exams
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {entranceItems.map(renderCard)}
                  </div>
                </div>
              )}

              {(filter === "all" || filter === "green") && (
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                      <Leaf size={22} className="text-emerald-600" />
                      Green Building Certifications
                    </h2>
                    <span className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1 whitespace-nowrap shrink-0">
                      <Award size={14} /> {greenItems.length} Credentials
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {greenItems.map(renderCard)}
                  </div>
                </div>
              )}
            </div>

            {/* Right 4 Columns: Shared Sticky Platform Sidebar */}
            <div className="lg:col-span-4">
              <ExplorePlatformSidebar stickyClass="lg:sticky lg:top-6" />
            </div>
          </div>
        )}
      </section>

      <Footer />
    </main>
  );
}
