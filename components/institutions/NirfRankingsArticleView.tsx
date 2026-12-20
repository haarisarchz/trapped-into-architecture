"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingCompareBar from "@/components/institutions/FloatingCompareBar";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import { useInstitutionCompare } from "@/lib/hooks/useInstitutionCompare";
import { NIRF_YEARS, NirfRankedInstitution } from "@/lib/nirfRankings";
import {
  Award,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  MapPin,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";

interface NirfRankingsArticleViewProps {
  year: number;
  entries: NirfRankedInstitution[];
  stateCounts: Array<{ state: string; count: number }>;
  top4CompareUrl: string;
}

export default function NirfRankingsArticleView({
  year,
  entries,
  stateCounts,
  top4CompareUrl,
}: NirfRankingsArticleViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedState, setSelectedState] = useState("All");
  const { isSelected, toggleCollege, isFull } = useInstitutionCompare();

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (selectedState !== "All" && item.state !== selectedState) return false;
      if (!q) return true;
      return (
        item.institution_name.toLowerCase().includes(q) ||
        (item.city || "").toLowerCase().includes(q) ||
        (item.state || "").toLowerCase().includes(q) ||
        (item.coa_code || "").toLowerCase().includes(q) ||
        (item.affiliated_university || "").toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, selectedState]);

  const top3 = entries.slice(0, 3);
  const topStates = stateCounts.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Navbar />

      <main className="flex-1 pt-24 pb-28">
        {/* Hero / Article Header */}
        <section className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 mb-5 flex-wrap">
              <Link href="/" className="hover:text-black transition">
                Home
              </Link>
              <ChevronRight size={13} />
              <Link href="/institutions" className="hover:text-black transition">
                Institutions
              </Link>
              <ChevronRight size={13} />
              <span className="text-black">NIRF Architecture Rankings {year}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                <Award size={13} className="text-amber-600" />
                Official NIRF {year} India Rankings
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                <ShieldCheck size={13} className="text-emerald-600" />
                Cross-Verified with COA Statutory Intake
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-gray-950 leading-tight mb-4">
              Top {entries.length} Architecture Institutions in India (NIRF {year})
            </h1>

            <p className="text-base sm:text-lg text-gray-600 max-w-3xl leading-relaxed mb-6">
              Explore the complete official NIRF {year} Architecture &amp; Planning rankings across{" "}
              <strong className="text-gray-900">{stateCounts.length} states</strong>, paired with verified Council of Architecture (COA) codes, approved intake seats, and one-click side-by-side comparison.
            </p>

            {/* Year Switcher Pills */}
            <div className="mb-6">
              <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                Browse NIRF Archive by Year
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {NIRF_YEARS.map((y) => {
                  const active = y === year;
                  return (
                    <Link
                      key={y}
                      href={y === 2025 ? "/institutions/nirf-rankings" : `/institutions/nirf-rankings/${y}`}
                      className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition border ${
                        active
                          ? "bg-black text-white border-black shadow-xs"
                          : "bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-white"
                      }`}
                    >
                      NIRF {y}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Action CTAs */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={top4CompareUrl}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-black text-white text-sm font-bold hover:bg-gray-800 transition shadow-sm"
              >
                <Scale size={16} className="text-amber-400" />
                <span>Compare Top 4 NIRF {year} Colleges</span>
                <ArrowRight size={15} />
              </Link>

              <Link
                href="/institutions"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-gray-300 text-gray-900 text-sm font-bold hover:border-black transition"
              >
                <Building2 size={16} />
                <span>Explore All 583+ COA Colleges</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Main 2-Column Content + Sticky Right Sidebar */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 min-w-0">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
                <Trophy size={14} /> Top 3 in NIRF {year}
              </div>
              <ol className="space-y-1.5 text-sm">
                {top3.map((item) => (
                  <li key={item.institution_id} className="flex items-baseline gap-2">
                    <span className="font-mono text-xs font-black text-amber-600 shrink-0">
                      #{item.rank_number}
                    </span>
                    <Link
                      href={`/institutions/${item.slug}`}
                      className="font-bold text-gray-900 hover:underline line-clamp-1"
                    >
                      {item.institution_name}
                    </Link>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                <MapPin size={14} /> Filter by Top States
              </div>
              <div className="flex flex-wrap gap-2">
                {topStates.map((st) => (
                  <button
                    key={st.state}
                    type="button"
                    onClick={() => setSelectedState(selectedState === st.state ? "All" : st.state)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      selectedState === st.state
                        ? "bg-black text-white border-black"
                        : "bg-gray-50 text-gray-800 border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    {st.state} ({st.count})
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 mb-2">
                <Sparkles size={14} /> How to Use This List
              </div>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Click <strong className="text-gray-900">Compare</strong> on up to 4 colleges below to check{" "}
                <strong className="text-gray-900">distance from your home</strong>, view them on a{" "}
                <strong className="text-gray-900">live map</strong>, and inspect year-wise COA intake history.
              </p>
            </div>
          </div>

          {/* Search & State Filter Bar */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search NIRF ${year} colleges by name, city, state, or COA code...`}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-black"
              />
            </div>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-800 focus:outline-none focus:border-black"
            >
              <option value="All">All States ({entries.length})</option>
              {stateCounts.map((st) => (
                <option key={st.state} value={st.state}>
                  {st.state} ({st.count})
                </option>
              ))}
            </select>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-black uppercase tracking-wider text-gray-500">
                  <th className="py-3.5 px-4 w-20">Rank</th>
                  <th className="py-3.5 px-4">Institution</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">COA Intake</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredEntries.map((item) => {
                  const compared = isSelected(item.institution_id);
                  return (
                    <tr key={item.institution_id} className="hover:bg-amber-50/30 transition">
                      <td className="py-4 px-4 align-top">
                        <span
                          className={`inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-xl font-black text-xs ${
                            item.rank_number <= 3
                              ? "bg-amber-500 text-white shadow-2xs"
                              : item.rank_number <= 10
                              ? "bg-black text-white"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          #{item.rank_number}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          {item.coa_code && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-gray-900 text-white rounded">
                              {item.coa_code}
                            </span>
                          )}
                          {item.establishment_year && (
                            <span className="text-[11px] text-gray-500 font-medium">
                              Est. {item.establishment_year}
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/institutions/${item.slug}`}
                          className="font-bold text-gray-950 hover:underline leading-snug block"
                        >
                          {item.institution_name}
                        </Link>
                        {item.affiliated_university && (
                          <div className="text-xs text-gray-500 mt-1 line-clamp-1">
                            {item.affiliated_university}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-xs text-gray-700">
                        <div className="font-semibold text-gray-900">
                          {item.city || item.district || "—"}
                        </div>
                        <div className="text-gray-500">{item.state || "—"}</div>
                      </td>
                      <td className="py-4 px-4 align-top text-xs">
                        {item.latest_intake !== null ? (
                          <div>
                            <span className="font-bold text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg inline-block">
                              {item.latest_intake} seats
                            </span>
                            {item.latest_academic_year && (
                              <div className="text-[10px] text-gray-400 mt-1">
                                COA {item.latest_academic_year}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">See profile</span>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!compared && isFull) return;
                              toggleCollege({
                                id: item.institution_id,
                                name: item.institution_name,
                                slug: item.slug,
                                coa_code: item.coa_code || undefined,
                                city: item.city || undefined,
                                state: item.state || undefined,
                              });
                            }}
                            disabled={!compared && isFull}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              compared
                                ? "bg-black text-white"
                                : isFull
                                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                                : "bg-gray-100 text-gray-800 hover:bg-black hover:text-white"
                            }`}
                          >
                            {compared ? <Check size={12} /> : <Scale size={12} />}
                            <span>{compared ? "Compared" : "Compare"}</span>
                          </button>
                          <Link
                            href={`/institutions/${item.slug}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 hover:border-black transition"
                          >
                            <span>Profile</span>
                            <ExternalLink size={11} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredEntries.map((item) => {
              const compared = isSelected(item.institution_id);
              return (
                <div
                  key={item.institution_id}
                  className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-lg font-black text-xs ${
                          item.rank_number <= 3
                            ? "bg-amber-500 text-white"
                            : "bg-black text-white"
                        }`}
                      >
                        #{item.rank_number}
                      </span>
                      {item.coa_code && (
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-gray-100 text-gray-800 rounded">
                          {item.coa_code}
                        </span>
                      )}
                    </div>
                    {item.latest_intake !== null && (
                      <span className="text-[11px] font-bold bg-gray-100 text-gray-800 px-2 py-0.5 rounded">
                        {item.latest_intake} seats
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/institutions/${item.slug}`}
                    className="font-bold text-sm text-gray-950 hover:underline block mb-1"
                  >
                    {item.institution_name}
                  </Link>
                  <div className="text-xs text-gray-500 mb-3 flex items-center gap-1">
                    <MapPin size={12} className="shrink-0" />
                    <span>
                      {item.city || item.district || ""}
                      {item.state ? `, ${item.state}` : ""}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        if (!compared && isFull) return;
                        toggleCollege({
                          id: item.institution_id,
                          name: item.institution_name,
                          slug: item.slug,
                          coa_code: item.coa_code || undefined,
                          city: item.city || undefined,
                          state: item.state || undefined,
                        });
                      }}
                      disabled={!compared && isFull}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        compared
                          ? "bg-black text-white"
                          : isFull
                          ? "bg-gray-100 text-gray-400"
                          : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {compared ? <Check size={12} /> : <Scale size={12} />}
                      <span>{compared ? "Compared" : "Compare"}</span>
                    </button>
                    <Link
                      href={`/institutions/${item.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-black"
                    >
                      View Profile <ChevronRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredEntries.length === 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-500 mt-4">
              No ranked institutions matched your search filter.
            </div>
          )}

          {/* Editorial FAQ & Platform Funnel */}
          <article className="mt-10 bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-950 mb-2">
                About the NIRF {year} Architecture Rankings &amp; COA Approval
              </h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                The National Institutional Ranking Framework (NIRF), published annually by the Ministry of Education, Government of India, evaluates architecture institutions across Teaching, Learning &amp; Resources, Research &amp; Professional Practice, Graduation Outcomes, Outreach &amp; Inclusivity, and Perception. On Trapped Into Architecture, each NIRF-ranked college is also cross-linked with its statutory <strong className="text-gray-900">Council of Architecture (COA)</strong> approved intake so students can distinguish national ranking from official seat capacity.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-gray-100">
              <Link
                href="/institutions"
                className="p-4 rounded-2xl bg-gray-50 border border-gray-200 hover:border-black transition group"
              >
                <div className="font-bold text-sm text-gray-950 flex items-center justify-between mb-1">
                  <span>All 583+ COA Colleges</span>
                  <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" />
                </div>
                <p className="text-xs text-gray-600">
                  Search every B.Arch, M.Arch &amp; Diploma college by state, city, and intake.
                </p>
              </Link>

              <Link
                href="/quizzes"
                className="p-4 rounded-2xl bg-gray-50 border border-gray-200 hover:border-black transition group"
              >
                <div className="font-bold text-sm text-gray-950 flex items-center justify-between mb-1">
                  <span>Architecture Quizzes</span>
                  <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" />
                </div>
                <p className="text-xs text-gray-600">
                  Test your architectural visual recall &amp; join the Weekly Challenge leaderboard.
                </p>
              </Link>

              <Link
                href="/jobs"
                className="p-4 rounded-2xl bg-gray-50 border border-gray-200 hover:border-black transition group"
              >
                <div className="font-bold text-sm text-gray-950 flex items-center justify-between mb-1">
                  <span>Jobs &amp; Internships</span>
                  <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" />
                </div>
                <p className="text-xs text-gray-600">
                  Explore architecture vacancies and studio internships across India.
                </p>
              </Link>
            </div>
          </article>
            </div>

            {/* Right Sticky Sidebar */}
            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar />
            </div>
          </div>
        </section>
      </main>

      <FloatingCompareBar />
      <Footer />
    </div>
  );
}
