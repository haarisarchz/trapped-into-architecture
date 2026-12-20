"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { Search, ShieldCheck, Heart, LayoutGrid, List, ArrowRight } from "lucide-react";

const TIER_RANK: Record<string, number> = {
  diamond: 5,
  platinum: 4,
  gold: 3,
  silver: 2,
  bronze: 1,
};

const TIER_LABELS: Record<string, string> = {
  diamond: "💎 Diamond",
  platinum: "💎 Platinum",
  gold: "🥇 Gold",
  silver: "🥈 Silver",
  bronze: "🥉 Bronze",
};

export default function IndividualsPage() {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Search, Filters, Sort, View
  const [searchQuery, setSearchQuery] = useState("");
  const [professionFilter, setProfessionFilter] = useState("");
  const [trackFilter, setTrackFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [qualFilter, setQualFilter] = useState("");
  const [coaOnly, setCoaOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"newest" | "most_liked" | "tier" | "name_az" | "name_za">("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(12);

  useEffect(() => {
    const fetchProfiles = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && data) {
          setProfiles(data.filter((p: any) => p.display_profile_publicly !== false));
        }
      } catch (e) {
        console.error("Failed to load individuals:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchProfiles();
  }, []);

  // Dynamic unique options for Profession & Track
  const professionOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.profession) {
        p.profession.split(",").forEach((item: string) => {
          const t = item.trim();
          if (t) set.add(t);
        });
      }
    });
    return Array.from(set).sort();
  }, [profiles]);

  const trackOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.user_track) {
        p.user_track.split(",").forEach((item: string) => {
          const t = item.trim();
          if (t) set.add(t);
        });
      }
    });
    return Array.from(set).sort();
  }, [profiles]);

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.city && p.city.trim()) set.add(p.city.trim());
    });
    return Array.from(set).sort();
  }, [profiles]);

  const qualOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.highest_qualification && p.highest_qualification.trim()) {
        set.add(p.highest_qualification.trim());
      }
    });
    return Array.from(set).sort();
  }, [profiles]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = profiles.filter((p) => {
      const name = (p.full_name || p.display_name || p.username || "").toLowerCase();
      const uname = (p.username || "").toLowerCase();
      const prof = (p.profession || "").toLowerCase();
      const track = (p.user_track || "").toLowerCase();
      const tagline = (p.tagline || "").toLowerCase();
      const city = (p.city || "").toLowerCase();
      const qual = (p.highest_qualification || "").toLowerCase();

      const matchesSearch =
        !q ||
        name.includes(q) ||
        uname.includes(q) ||
        prof.includes(q) ||
        tagline.includes(q) ||
        city.includes(q);

      const matchesProf =
        !professionFilter ||
        prof.includes(professionFilter.toLowerCase());

      const matchesTrack =
        !trackFilter ||
        track.includes(trackFilter.toLowerCase());

      const matchesCity =
        !cityFilter ||
        city === cityFilter.toLowerCase();

      const matchesQual =
        !qualFilter ||
        qual === qualFilter.toLowerCase();

      const isCoaMentioned = Boolean(p.coa_number && p.coa_is_active && !p.hide_coa);
      const matchesCoa = !coaOnly || isCoaMentioned;

      return matchesSearch && matchesProf && matchesTrack && matchesCity && matchesQual && matchesCoa;
    });

    return filtered.sort((a, b) => {
      const nameA = (a.full_name || a.display_name || a.username || "").toLowerCase();
      const nameB = (b.full_name || b.display_name || b.username || "").toLowerCase();

      switch (sortBy) {
        case "most_liked":
          return (b.likes_count || 0) - (a.likes_count || 0);
        case "tier":
          return (
            (TIER_RANK[b.badge_tier || "bronze"] || 1) -
            (TIER_RANK[a.badge_tier || "bronze"] || 1)
          );
        case "name_az":
          return nameA.localeCompare(nameB);
        case "name_za":
          return nameB.localeCompare(nameA);
        case "newest":
        default:
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      }
    });
  }, [profiles, searchQuery, professionFilter, trackFilter, coaOnly, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, professionFilter, trackFilter, cityFilter, qualFilter, coaOnly, sortBy, pageSize]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const paginatedProfiles = useMemo(() => {
    if (pageSize === 0) return filteredAndSorted;
    const start = (currentPage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, currentPage, pageSize]);

  const resetFilters = () => {
    setSearchQuery("");
    setProfessionFilter("");
    setTrackFilter("");
    setCityFilter("");
    setQualFilter("");
    setCoaOnly(false);
    setSortBy("newest");
  };

  return (
    <main className="min-h-screen bg-gray-200/70 text-black flex flex-col">
      <Navbar />

      <section className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 space-y-6">
        {/* PAGE HEADER */}
        <div className="bg-white rounded-3xl border border-gray-300 overflow-hidden shadow-xs">
          <div className="h-2.5 bg-black w-full" />
          <div className="p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-black">
                Architects &amp; Design Professionals
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Discover architects, academicians, students, vendors, and design professionals on TI2A.
              </p>
            </div>
            <span className="px-4 py-2 rounded-xl bg-gray-100 border border-gray-300 text-xs font-bold text-black self-start md:self-auto">
              {profiles.length} Public Profiles
            </span>
          </div>
        </div>

        {/* 2-COLUMN LAYOUT: LEFT FILTERS + RIGHT RESULTS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT SIDEBAR FILTERS (3 cols) */}
          <aside className="lg:col-span-3 bg-white rounded-2xl border border-gray-300 p-5 shadow-xs space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h2 className="text-sm font-black uppercase tracking-wider text-black">Filters</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-bold text-gray-500 hover:text-black cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Profession */}
            <div>
              <label className="text-xs font-bold uppercase text-gray-500 mb-1.5 block">
                Profession
              </label>
              <select
                value={professionFilter}
                onChange={(e) => setProfessionFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-medium"
              >
                <option value="">All Professions</option>
                {professionOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Profile Track */}
            <div>
              <label className="text-xs font-bold uppercase text-gray-500 mb-1.5 block">
                Profile Track
              </label>
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-medium"
              >
                <option value="">All Tracks</option>
                {trackOptions.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>

            {/* City */}
            <div>
              <label className="text-xs font-bold uppercase text-gray-500 mb-1.5 block">
                City / Location
              </label>
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-medium"
              >
                <option value="">All Cities</option>
                {cityOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Highest Qualification */}
            <div>
              <label className="text-xs font-bold uppercase text-gray-500 mb-1.5 block">
                Highest Qualification
              </label>
              <select
                value={qualFilter}
                onChange={(e) => setQualFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-medium"
              >
                <option value="">All Qualifications</option>
                {qualOptions.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            {/* COA Number Mentioned */}
            <div className="pt-2 border-t border-gray-100">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-gray-800">
                <input
                  type="checkbox"
                  checked={coaOnly}
                  onChange={(e) => setCoaOnly(e.target.checked)}
                  className="w-4 h-4 rounded text-black"
                />
                <span>🛡️ COA Number Mentioned</span>
              </label>
            </div>
          </aside>

          {/* RIGHT RESULTS COLUMN (9 cols) */}
          <div className="lg:col-span-9 space-y-4">
            {/* Search, Sort By & View By */}
            <div className="bg-white rounded-2xl border border-gray-300 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, @username, or profession..."
                  className="w-full border border-gray-300 rounded-xl pl-9 pr-4 py-2 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-bold cursor-pointer"
                  title="Profiles per page"
                >
                  <option value={12}>Show: 12</option>
                  <option value={24}>Show: 24</option>
                  <option value={48}>Show: 48</option>
                  <option value={0}>Show: All</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-bold cursor-pointer"
                >
                  <option value="newest">Sort: Newest Profiles</option>
                  <option value="most_liked">Sort: Most Liked</option>
                  <option value="tier">Sort: Highest Tier</option>
                  <option value="name_az">Sort: Name (A–Z)</option>
                  <option value="name_za">Sort: Name (Z–A)</option>
                </select>

                <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl border border-gray-300">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`p-1.5 rounded-lg transition cursor-pointer ${
                      viewMode === "grid" ? "bg-black text-white" : "text-gray-600 hover:text-black"
                    }`}
                    title="Grid View"
                  >
                    <LayoutGrid size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`p-1.5 rounded-lg transition cursor-pointer ${
                      viewMode === "list" ? "bg-black text-white" : "text-gray-600 hover:text-black"
                    }`}
                    title="Compact List View"
                  >
                    <List size={15} />
                  </button>
                </div>
              </div>
            </div>

            <p className="text-xs font-bold text-gray-600 px-1">
              {loading ? "Loading professionals..." : `Showing ${filteredAndSorted.length} professionals`}
            </p>

            {/* RESULTS */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-gray-300 p-12 text-center text-sm text-gray-500">
                Loading directory...
              </div>
            ) : filteredAndSorted.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-300 p-12 text-center text-sm text-gray-500">
                No professionals matched your filters.
              </div>
            ) : viewMode === "list" ? (
              /* COMPACT 3-COLUMN NAME-ONLY LIST VIEW */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {paginatedProfiles.map((p) => {
                  const displayName = p.full_name || p.display_name || p.username;
                  return (
                    <Link
                      key={p.id}
                      href={`/profile/${p.username}`}
                      className="bg-white rounded-xl border border-gray-300 px-4 py-3 hover:border-black hover:shadow-xs transition flex items-center justify-between gap-2 group"
                    >
                      <span className="text-sm font-bold text-black truncate group-hover:underline">
                        {displayName}
                      </span>
                      <ArrowRight size={14} className="text-gray-400 group-hover:text-black shrink-0" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              /* 3-COLUMN GRID VIEW */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedProfiles.map((p) => {
                  const displayName = p.full_name || p.display_name || p.username;
                  const tier = p.badge_tier || "bronze";
                  const isCoa = Boolean(p.coa_number && p.coa_is_active && !p.hide_coa);
                  const profs = p.profession
                    ? p.profession.split(",").map((s: string) => s.trim()).filter(Boolean)
                    : [];

                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-gray-300 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                              {p.avatar_url ? (
                                <img
                                  src={p.avatar_url}
                                  alt={displayName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-sm font-black text-gray-600">
                                  {(displayName || "U").slice(0, 2).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-black text-sm text-black truncate">{displayName}</h3>
                              <p className="text-xs text-gray-500 font-medium truncate">@{p.username}</p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 border border-gray-300 text-black shrink-0">
                            {TIER_LABELS[tier] || "🥉 Bronze"}
                          </span>
                        </div>

                        {profs.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {profs.slice(0, 2).map((pr: string, idx: number) => (
                              <span
                                key={idx}
                                className="px-2.5 py-0.5 rounded-lg bg-gray-100 text-[11px] font-bold text-black"
                              >
                                {pr}
                              </span>
                            ))}
                          </div>
                        )}

                        {isCoa && (
                          <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1 mb-3">
                            <ShieldCheck size={13} />
                            <span>COA Verified</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs">
                        <span className="font-semibold text-gray-600 flex items-center gap-1">
                          <Heart size={13} className="text-gray-400" />
                          {p.likes_count || 0}
                        </span>
                        <Link
                          href={`/profile/${p.username}`}
                          className="font-bold text-black hover:underline"
                        >
                          View Profile &rarr;
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* PAGINATION BAR */}
            {!loading && totalPages > 1 && (
              <div className="bg-white rounded-2xl border border-gray-300 px-4 py-3 flex items-center justify-between gap-4 shadow-xs">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-black hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  &larr; Previous
                </button>
                <span className="text-xs font-bold text-gray-700">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-black hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
