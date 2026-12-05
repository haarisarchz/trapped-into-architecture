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
  Compass,
  FileText,
  GraduationCap,
  Leaf,
  Loader2,
  Sparkles,
} from "lucide-react";

type ExamCard = {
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

const UPCOMING_CERTS = [
  {
    title: "IGBC Accredited Professional (AP)",
    category: "Green Building Rating",
    description: "Syllabus, credit weightages, and practice mock sets for IGBC green building certification.",
  },
  {
    title: "LEED Green Associate (GA)",
    category: "Green Building Rating",
    description: "USGBC LEED v4.1/v5 core concepts, credit categories, and exam-style practice questions.",
  },
];

export default function ResourcesPage() {
  const [exams, setExams] = useState<ExamCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPreview, setIsPreview] = useState(false);

  useEffect(() => {
    const load = async () => {
      const params = new URLSearchParams(window.location.search);
      const preview = params.get("preview") === "1";
      setIsPreview(preview);

      let query = supabase
        .from("exam_resources")
        .select("id, slug, title, short_name, category, status, version_label, conducting_body, what_is_it")
        .order("sort_order", { ascending: true });

      if (!preview) {
        query = query.eq("status", "published");
      }

      const { data } = await query;
      setExams((data || []) as ExamCard[]);
      setLoading(false);
    };
    load();
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      <Navbar />

      <section className="pt-28 pb-12 px-4 sm:px-6 lg:px-8 bg-black text-white">
        <div className="max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold uppercase tracking-wider mb-4">
            <GraduationCap size={14} />
            Architecture Learn &amp; Practice Hub
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Architecture Exams &amp; Certifications
          </h1>
          <p className="text-gray-300 mt-3 max-w-2xl text-sm sm:text-base leading-relaxed">
            Official syllabus breakdowns, eligibility rules, previous year question papers, and verified practice sessions for{" "}
            <strong className="text-white">NATA</strong>, <strong className="text-white">GATE (AR)</strong>, and upcoming green building ratings.
          </p>
          {isPreview && (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
              <Sparkles size={14} />
              Admin Preview Mode — showing draft &amp; published exams
            </div>
          )}
        </div>
      </section>

      <section className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-gray-500" size={28} />
            <p className="text-sm text-gray-500 font-medium">Loading architecture exam resources...</p>
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-black tracking-tight flex items-center gap-2">
                  <Compass size={20} />
                  Entrance Examinations
                </h2>
                <span className="text-xs font-bold text-gray-500 uppercase">{exams.length} Available</span>
              </div>

              {exams.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                  <BookOpen className="mx-auto text-gray-300 mb-3" size={32} />
                  <h3 className="font-bold text-lg text-gray-900">Resources Launching Soon</h3>
                  <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                    NATA and GATE (AR) syllabi, official PYQs, and verified practice sets are currently being finalized.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {exams.map((exam) => (
                    <Link
                      key={exam.id}
                      href={`/resources/${exam.slug}${isPreview ? "?preview=1" : ""}`}
                      className="group bg-white rounded-2xl border border-gray-200 p-6 hover:border-black hover:shadow-lg transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-100 text-gray-800">
                            {exam.category === "ug_entrance" ? "UG Entrance (B.Arch)" : "PG Entrance (M.Arch / M.Plan)"}
                          </span>
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                            {exam.version_label}
                          </span>
                        </div>
                        <h3 className="text-xl font-black text-gray-900 group-hover:underline">{exam.title}</h3>
                        {exam.conducting_body && (
                          <p className="text-xs text-gray-500 font-semibold mt-1">{exam.conducting_body}</p>
                        )}
                        <p className="text-sm text-gray-600 mt-3 line-clamp-3">
                          {exam.what_is_it.replace(/\*\*/g, "")}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-gray-900">
                        <span className="inline-flex items-center gap-4 text-gray-500">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen size={14} /> Syllabus &amp; Rules
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <FileText size={14} /> PYQs &amp; Practice
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-black group-hover:translate-x-0.5 transition">
                          Open <ArrowRight size={14} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xl font-black tracking-tight flex items-center gap-2 mb-5">
                <Leaf size={20} className="text-emerald-700" />
                Green Building Certifications (Upcoming)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {UPCOMING_CERTS.map((cert) => (
                  <div
                    key={cert.title}
                    className="bg-white/70 rounded-2xl border border-dashed border-gray-300 p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          {cert.category}
                        </span>
                        <span className="text-[11px] font-bold uppercase text-gray-400">Coming Soon</span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Award size={18} className="text-gray-400" />
                        {cert.title}
                      </h3>
                      <p className="text-sm text-gray-500 mt-2">{cert.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      <Footer />
    </main>
  );
}
