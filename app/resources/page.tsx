"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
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
  questions: number;
  prompts: number;
};

type CatalogItem = {
  slug: string;
  shortName: string;
  title: string;
  group: "entrance" | "green";
  subtitle: string;
  summary: string;
};

const CATALOG_ITEMS: CatalogItem[] = [
  // Entrance Exams
  {
    slug: "nata",
    shortName: "NATA",
    title: "NATA (National Aptitude Test in Architecture)",
    group: "entrance",
    subtitle: "Council of Architecture (COA) • B.Arch Entrance",
    summary: "Complete Part A Drawing Lab, Part B 6-topic syllabus, official PYQs & 90-minute timed mock test.",
  },
  {
    slug: "jee-paper-2",
    shortName: "JEE Paper 2",
    title: "JEE Main Paper 2 (B.Arch / B.Plan)",
    group: "entrance",
    subtitle: "National Testing Agency (NTA) • UG Entrance",
    summary: "Mathematics, General Aptitude & Drawing preparation for NITs, SPAs, and central institutions.",
  },
  {
    slug: "gate-ar",
    shortName: "GATE AR",
    title: "GATE Architecture & Planning (AR)",
    group: "entrance",
    subtitle: "IITs / IISc • PG Entrance (M.Arch / M.Plan)",
    summary: "General Aptitude, Part A Common & Part B1/B2 specialization with IIT PYQs, NAT & MSQ practice.",
  },
  {
    slug: "pg-nata",
    shortName: "PG NATA",
    title: "PG NATA & State PG Architecture",
    group: "entrance",
    subtitle: "Postgraduate Architecture Admissions",
    summary: "Postgraduate architecture entrance syllabus, design theory, and practice assessments.",
  },
  // Green Building Certifications
  {
    slug: "igbc-ap",
    shortName: "IGBC AP",
    title: "IGBC Accredited Professional (AP)",
    group: "green",
    subtitle: "Indian Green Building Council",
    summary: "IGBC Green Homes, New Buildings & rating credit criteria for sustainable building professionals.",
  },
  {
    slug: "leed-ga-ap",
    shortName: "LEED GA & AP",
    title: "LEED Green Associate & LEED AP",
    group: "green",
    subtitle: "U.S. Green Building Council (USGBC)",
    summary: "LEED v4.1 / v5 credit categories, prerequisites, and certification exam preparation.",
  },
  {
    slug: "well-ap",
    shortName: "WELL AP",
    title: "WELL Accredited Professional (AP)",
    group: "green",
    subtitle: "International WELL Building Institute (IWBI)",
    summary: "Health-focused building concepts across Air, Water, Light, Thermal Comfort & Mind.",
  },
];

export default function ResourcesPage() {
  const [liveMap, setLiveMap] = useState<Record<string, LiveExamRow>>({});
  const [statsMap, setStatsMap] = useState<Record<string, ExamStats>>({});
  const [loading, setLoading] = useState(true);
  const [isPreview, setIsPreview] = useState(false);
  const [filter, setFilter] = useState<"all" | "entrance" | "green">("all");

  useEffect(() => {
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
          const [modRes, qRes, pRes] = await Promise.all([
            supabase.from("exam_syllabus_nodes").select("*", { count: "exact", head: true }).eq("exam_id", row.id),
            supabase
              .from("exam_questions")
              .select("*", { count: "exact", head: true })
              .eq("exam_id", row.id)
              .eq("verification_status", "verified")
              .neq("question_type", "drawing_prompt"),
            supabase
              .from("exam_questions")
              .select("*", { count: "exact", head: true })
              .eq("exam_id", row.id)
              .eq("question_type", "drawing_prompt"),
          ]);
          stats[row.slug] = {
            modules: modRes.count || 0,
            questions: qRes.count || 0,
            prompts: pRes.count || 0,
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
    const href = `/resources/${item.slug}${isPreview ? "?preview=1" : ""}`;

    return (
      <Link
        key={item.slug}
        href={href}
        className={`group rounded-2xl border p-5 sm:p-6 flex flex-col justify-between transition ${
          isLive
            ? "bg-white border-gray-900 shadow-sm hover:shadow-xl"
            : "bg-white/80 border-gray-200 hover:border-gray-400 hover:bg-white"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              {item.shortName}
            </span>
            {isLive ? (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {live.status === "published" ? "Live Now" : "Draft Preview"}
              </span>
            ) : (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                Under Development
              </span>
            )}
          </div>

          <h3 className="text-lg sm:text-xl font-black text-gray-900 group-hover:underline leading-snug">
            {item.title}
          </h3>
          <p className="text-xs font-semibold text-gray-500 mt-1">{item.subtitle}</p>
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
                <BookOpen size={13} className="text-gray-500 shrink-0" />
                <span>
                  <strong>{stats.questions}</strong> Questions
                </span>
              </div>
              {stats.prompts > 0 && (
                <div className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center gap-1.5">
                  <Palette size={13} className="text-gray-500 shrink-0" />
                  <span>
                    <strong>{stats.prompts}</strong> Drawing Lab
                  </span>
                </div>
              )}
              <div className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center gap-1.5">
                <Clock size={13} className="text-gray-500 shrink-0" />
                <span>Timed Mock</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between text-xs font-bold">
          <span className={isLive ? "text-gray-900" : "text-gray-500"}>
            {isLive ? "Syllabus, PYQs & Practice" : "View Status & Details"}
          </span>
          <span className="inline-flex items-center gap-1 text-black group-hover:translate-x-0.5 transition">
            Open <ArrowRight size={14} />
          </span>
        </div>
      </Link>
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      <Navbar />

      {/* Hero */}
      <section className="pt-28 pb-10 px-4 sm:px-6 lg:px-8 bg-black text-white">
        <div className="max-w-6xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold uppercase tracking-wider">
                <GraduationCap size={14} />
                Architecture Prep Hub
              </div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
                Exams &amp; Certifications
              </h1>
              <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
                Structured preparation for <strong className="text-white">Architecture Entrance Exams</strong> and{" "}
                <strong className="text-white">Green Building Certifications</strong>—official syllabi, eligibility rules,
                past papers, and practice mocks.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15">1. Official Syllabus</span>
              <span className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15">2. Visual Practice</span>
              <span className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15">3. Timed Mocks</span>
            </div>
          </div>

          {isPreview && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
              <Sparkles size={14} />
              Admin Preview Mode — draft exams are also marked active
            </div>
          )}

          {/* Category Switcher */}
          <div className="flex flex-wrap gap-2 pt-2">
            {[
              { id: "all", label: "All Categories" },
              { id: "entrance", label: "Entrance Exams" },
              { id: "green", label: "Green Building Certifications" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  filter === tab.id
                    ? "bg-white text-black"
                    : "bg-white/10 text-gray-200 hover:bg-white/20"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-gray-500" size={28} />
            <p className="text-sm text-gray-500 font-medium">Loading Exams &amp; Certifications...</p>
          </div>
        ) : (
          <>
            {(filter === "all" || filter === "entrance") && (
              <div>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                    <Compass size={22} />
                    Architecture Entrance Exams
                  </h2>
                  <span className="text-xs font-bold text-gray-500 uppercase">
                    {entranceItems.length} Exams
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
                  {entranceItems.map(renderCard)}
                </div>
              </div>
            )}

            {(filter === "all" || filter === "green") && (
              <div>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                    <Leaf size={22} className="text-emerald-700" />
                    Green Building Certifications
                  </h2>
                  <span className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                    <Award size={14} /> {greenItems.length} Credentials
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {greenItems.map(renderCard)}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <Footer />
    </main>
  );
}
