"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { Heart, Lock, Search, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";

const TIER_META: Record<string, { label: string; icon: string; style: string; rank: number }> = {
  diamond: {
    label: "Diamond Member",
    icon: "💎",
    style: "bg-gradient-to-r from-indigo-950 via-blue-900 to-indigo-900 text-sky-100 border-sky-400/80",
    rank: 5,
  },
  platinum: {
    label: "Platinum Member",
    icon: "✦",
    style: "bg-gradient-to-r from-zinc-900 via-neutral-800 to-black text-amber-300 border-amber-400/70",
    rank: 4,
  },
  gold: {
    label: "Gold Member",
    icon: "🥇",
    style: "bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-amber-950 border-amber-500/80",
    rank: 3,
  },
  silver: {
    label: "Silver Member",
    icon: "🥈",
    style: "bg-gradient-to-r from-slate-200 via-white to-slate-300 text-slate-900 border-slate-400/80",
    rank: 2,
  },
  bronze: {
    label: "Bronze Member",
    icon: "🥉",
    style: "bg-gradient-to-r from-amber-200 via-orange-200 to-amber-300 text-amber-950 border-amber-400/80",
    rank: 1,
  },
};

export default function ProfessionalsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [viewerRank, setViewerRank] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  // Controls
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [sortBy, setSortBy] = useState<"tier" | "name" | "newest" | "oldest">("tier");
  const [perPage, setPerPage] = useState<number>(12);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Filters (auto-apply)
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedProfessions, setSelectedProfessions] = useState<string[]>([]);
  const [selectedQualifications, setSelectedQualifications] = useState<string[]>([]);
  const [selectedSpecializations, setSelectedSpecializations] = useState<string[]>([]);
  const [selectedTiers, setSelectedTiers] = useState<string[]>([]);
  const [coaOnly, setCoaOnly] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qVal = params.get("search") || params.get("q") || "";
      const cityVal = params.get("city") || "";
      if (qVal) setSearchQuery(qVal);
      if (cityVal) setSelectedCities([cityVal]);
    } catch {}

    let uid = "";
    try {
      const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (stored?.id) {
        uid = stored.id;
        setCurrentUserId(uid);
      }
    } catch {}

    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/professionals?viewerId=${encodeURIComponent(uid)}`);
        const data = await res.json();
        if (data?.success) {
          setProfessionals(data.professionals || []);
          setViewerRank(data.viewerRank || 0);
        }
        if (uid) {
          const { data: likes } = await supabase
            .from("profile_likes")
            .select("profile_id")
            .eq("user_id", uid);
          if (Array.isArray(likes)) {
            setLikedIds(new Set(likes.map((l: any) => l.profile_id)));
          }
        }
      } catch (e) {
        console.error("Failed loading professionals:", e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Dynamic filter options from live profiles (case-insensitive deduplication)
  const filterOptions = useMemo(() => {
    const states = new Map<string, string>();
    const cities = new Map<string, string>();
    const professions = new Map<string, string>();
    const qualifications = new Map<string, string>();
    const specializations = new Map<string, string>();
    const skills = new Map<string, string>();

    const addUnique = (map: Map<string, string>, raw?: string | null) => {
      const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, cleaned);
      } else if (
        (existing === existing.toUpperCase() || existing === existing.toLowerCase()) &&
        cleaned !== cleaned.toUpperCase() &&
        cleaned !== cleaned.toLowerCase()
      ) {
        // Prefer Title/Mixed Case (e.g. "Chennai") over ALL CAPS ("CHENNAI") or all lowercase
        map.set(key, cleaned);
      }
    };

    const sortCI = (map: Map<string, string>) =>
      Array.from(map.values()).sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" })
      );

    professionals.forEach((p) => {
      (p.states || []).forEach((s: string) => addUnique(states, s));
      (p.cities || []).forEach((c: string) => addUnique(cities, c));
      if (p.profession) {
        String(p.profession)
          .split(",")
          .forEach((x) => addUnique(professions, x));
      }
      if (p.highest_qualification) addUnique(qualifications, p.highest_qualification);
      (p.specializations || []).forEach((sp: string) => addUnique(specializations, sp));
      (p.software_skills || []).forEach((sk: string) => addUnique(skills, sk));
    });

    return {
      states: sortCI(states),
      cities: sortCI(cities),
      professions: sortCI(professions),
      qualifications: sortCI(qualifications),
      specializations: sortCI(specializations),
      skills: sortCI(skills),
    };
  }, [professionals]);

  const toggleItem = (list: string[], setList: (v: string[]) => void, val: string) => {
    setCurrentPage(1);
    const key = val.trim().replace(/\s+/g, " ").toLowerCase();
    const exists = list.some((x) => x.trim().replace(/\s+/g, " ").toLowerCase() === key);
    setList(
      exists
        ? list.filter((x) => x.trim().replace(/\s+/g, " ").toLowerCase() !== key)
        : [...list, val]
    );
  };

  const hasSelected = (list: string[], val: string) => {
    const key = val.trim().replace(/\s+/g, " ").toLowerCase();
    return list.some((x) => x.trim().replace(/\s+/g, " ").toLowerCase() === key);
  };

  const clearFilters = () => {
    setSelectedStates([]);
    setSelectedCities([]);
    setSelectedProfessions([]);
    setSelectedQualifications([]);
    setSelectedSpecializations([]);
    setSelectedTiers([]);
    setCoaOnly(false);
    setSelectedSkills([]);
    setSearchQuery("");
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const norm = (v?: string | null) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
    const selStates = new Set(selectedStates.map(norm));
    const selCities = new Set(selectedCities.map(norm));
    const selProfs = new Set(selectedProfessions.map(norm));
    const selQuals = new Set(selectedQualifications.map(norm));
    const selSpecs = new Set(selectedSpecializations.map(norm));
    const selSkills = new Set(selectedSkills.map(norm));

    const q = searchQuery.trim().toLowerCase();
    const list = professionals.filter((p) => {
      if (q) {
        const tokens = q.split(/\s+/).filter(Boolean);
        const hay = [
          p.display_name,
          p.full_name,
          p.username,
          p.profession,
          ...(p.cities || []),
          ...(p.states || []),
          ...(p.software_skills || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      if (selStates.size > 0 && !(p.states || []).some((s: string) => selStates.has(norm(s)))) {
        return false;
      }
      if (selCities.size > 0 && !(p.cities || []).some((c: string) => selCities.has(norm(c)))) {
        return false;
      }
      if (selProfs.size > 0) {
        const profs = String(p.profession || "")
          .split(",")
          .map(norm)
          .filter(Boolean);
        if (!profs.some((pr) => selProfs.has(pr))) return false;
      }
      if (selQuals.size > 0 && !selQuals.has(norm(p.highest_qualification))) {
        return false;
      }
      if (
        selSpecs.size > 0 &&
        !(p.specializations || []).some((sp: string) => selSpecs.has(norm(sp)))
      ) {
        return false;
      }
      if (selectedTiers.length > 0 && !selectedTiers.includes(p.badge_tier || "bronze")) {
        return false;
      }
      if (coaOnly && !p.coa_registered) return false;
      if (
        selSkills.size > 0 &&
        !(p.software_skills || []).some((sk: string) => selSkills.has(norm(sk)))
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "name") return (a.display_name || "").localeCompare(b.display_name || "");
      if (sortBy === "newest") {
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      }
      if (sortBy === "oldest") {
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      }
      const ra = TIER_META[a.badge_tier || "bronze"]?.rank || 1;
      const rb = TIER_META[b.badge_tier || "bronze"]?.rank || 1;
      if (rb !== ra) return rb - ra;
      return (b.completion_percentage || 0) - (a.completion_percentage || 0);
    });

    return list;
  }, [
    professionals,
    searchQuery,
    selectedStates,
    selectedCities,
    selectedProfessions,
    selectedQualifications,
    selectedSpecializations,
    selectedTiers,
    coaOnly,
    selectedSkills,
    sortBy,
  ]);

  const totalPages = perPage === 0 ? 1 : Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated = useMemo(() => {
    if (perPage === 0) return filtered;
    const start = (currentPage - 1) * perPage;
    return filtered.slice(start, start + perPage);
  }, [filtered, currentPage, perPage]);

  const handleToggleLike = async (e: React.MouseEvent, profileId: string) => {
    e.stopPropagation();
    if (!currentUserId) {
      alert("Please sign in to like profiles.");
      return;
    }
    const already = likedIds.has(profileId);
    const next = new Set(likedIds);
    if (already) next.delete(profileId);
    else next.add(profileId);
    setLikedIds(next);

    try {
      if (already) {
        await supabase
          .from("profile_likes")
          .delete()
          .eq("profile_id", profileId)
          .eq("user_id", currentUserId);
      } else {
        await supabase
          .from("profile_likes")
          .insert({ profile_id: profileId, user_id: currentUserId });
      }
    } catch {}
  };

  const handleOpenProfile = (username: string) => {
    if (viewerRank === 0) {
      alert("Please sign in to view professional profiles.");
      return;
    }
    if (viewerRank < 2) {
      alert("Reach Silver Tier (35%+ profile completion) to view full professional profiles.");
      return;
    }
    router.push(`/professionals/${username}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-hidden">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-black">
            Professionals
          </h1>
          <div className="flex items-center gap-2">
            <Link
              href="/subscriptions?section=career"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold transition"
            >
              <span>★ Career Pro / VIP</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-gray-800 cursor-pointer"
            >
              <SlidersHorizontal size={14} />
              <span>{showMobileFilters ? "Hide Filters" : "Filters"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
          {/* Left Sidebar Filters (hidden on mobile unless toggled) */}
          <aside className={`${showMobileFilters ? "block" : "hidden"} lg:block bg-white border border-gray-200 rounded-2xl p-4 space-y-5 text-xs`}>
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <span className="font-extrabold text-sm text-gray-900">Filters</span>
              <button
                type="button"
                onClick={clearFilters}
                className="text-amber-600 hover:text-amber-700 font-semibold cursor-pointer"
              >
                Clear Filters
              </button>
            </div>

            {/* State */}
            {filterOptions.states.length > 0 && (
              <div>
                <p className="font-bold text-gray-900 mb-2">State / Province</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {filterOptions.states.map((st) => (
                    <label key={st} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSelected(selectedStates, st)}
                        onChange={() => toggleItem(selectedStates, setSelectedStates, st)}
                        className="rounded border-gray-300"
                      />
                      <span className="truncate">{st}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* City */}
            {filterOptions.cities.length > 0 && (
              <div>
                <p className="font-bold text-gray-900 mb-2">City</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {filterOptions.cities.map((c) => (
                    <label key={c} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSelected(selectedCities, c)}
                        onChange={() => toggleItem(selectedCities, setSelectedCities, c)}
                        className="rounded border-gray-300"
                      />
                      <span className="truncate">{c}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Profession */}
            {filterOptions.professions.length > 0 && (
              <div>
                <p className="font-bold text-gray-900 mb-2">Profession</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {filterOptions.professions.map((pr) => (
                    <label key={pr} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSelected(selectedProfessions, pr)}
                        onChange={() => toggleItem(selectedProfessions, setSelectedProfessions, pr)}
                        className="rounded border-gray-300"
                      />
                      <span className="truncate">{pr}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Highest Qualification */}
            {filterOptions.qualifications.length > 0 && (
              <div>
                <p className="font-bold text-gray-900 mb-2">Highest Qualification</p>
                <div className="space-y-1.5">
                  {filterOptions.qualifications.map((q) => (
                    <label key={q} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSelected(selectedQualifications, q)}
                        onChange={() =>
                          toggleItem(selectedQualifications, setSelectedQualifications, q)
                        }
                        className="rounded border-gray-300"
                      />
                      <span className="truncate">{q}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Specialization */}
            {filterOptions.specializations.length > 0 && (
              <div>
                <p className="font-bold text-gray-900 mb-2">Specialization</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {filterOptions.specializations.map((sp) => (
                    <label key={sp} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSelected(selectedSpecializations, sp)}
                        onChange={() =>
                          toggleItem(selectedSpecializations, setSelectedSpecializations, sp)
                        }
                        className="rounded border-gray-300"
                      />
                      <span className="truncate">{sp}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Trust Worth (Tier) */}
            <div>
              <p className="font-bold text-gray-900 mb-2">Trust Worth (Tier)</p>
              <div className="space-y-1.5">
                {(["diamond", "platinum", "gold", "silver", "bronze"] as const).map((t) => (
                  <label key={t} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedTiers.includes(t)}
                      onChange={() => toggleItem(selectedTiers, setSelectedTiers, t)}
                      className="rounded border-gray-300"
                    />
                    <span>
                      {TIER_META[t].icon} {TIER_META[t].label.replace(" Member", "")}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* COA Registered */}
            <div>
              <p className="font-bold text-gray-900 mb-2">Council Registration</p>
              <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={coaOnly}
                  onChange={() => {
                    setCurrentPage(1);
                    setCoaOnly(!coaOnly);
                  }}
                  className="rounded border-gray-300"
                />
                <span>COA Registered</span>
              </label>
            </div>

            {/* Technical Skills */}
            {filterOptions.skills.length > 0 && (
              <div>
                <p className="font-bold text-gray-900 mb-2">Technical Skills</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {filterOptions.skills.map((sk) => (
                    <label key={sk} className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSelected(selectedSkills, sk)}
                        onChange={() => toggleItem(selectedSkills, setSelectedSkills, sk)}
                        className="rounded border-gray-300"
                      />
                      <span className="truncate">{sk}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Right Column */}
          <div className="min-w-0">
            {/* Top Bar: View By | Search | Sort By */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 mb-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-gray-600">View By :</span>
                <div className="inline-flex border border-gray-300 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    title="Large Card View"
                    className={`px-3 py-2 cursor-pointer ${
                      viewMode === "grid" ? "bg-black text-white" : "bg-white text-gray-700"
                    }`}
                  >
                    <LayoutGrid size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    title="Compact 2-Column List View"
                    className={`px-3 py-2 cursor-pointer ${
                      viewMode === "list" ? "bg-black text-white" : "bg-white text-gray-700"
                    }`}
                  >
                    <List size={15} />
                  </button>
                </div>
              </div>

              <div className="relative flex-1 min-w-[200px]">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setSearchQuery(e.target.value);
                  }}
                  placeholder="Search professionals by name, profession, city, or skill..."
                  className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-xs bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-gray-600">Sort By :</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 font-semibold text-gray-800 cursor-pointer"
                >
                  <option value="tier">Highest Tier (Trustable)</option>
                  <option value="name">Name (A–Z)</option>
                  <option value="newest">Registered Date (Newest)</option>
                  <option value="oldest">Registered Date (Oldest)</option>
                </select>
              </div>
            </div>

            <p className="text-xs font-semibold text-gray-600 mb-4">
              Showing {filtered.length} {filtered.length === 1 ? "professional" : "professionals"}
            </p>

            {loading ? (
              <div className="py-16 text-center text-sm text-gray-500">Loading professionals...</div>
            ) : paginated.length === 0 ? (
              <div className="py-16 text-center text-sm text-gray-500 border border-gray-200 rounded-2xl">
                No professionals match your selected filters.
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
                {paginated.map((p) => {
                  const tier = TIER_META[p.badge_tier || "bronze"] || TIER_META.bronze;
                  const liked = likedIds.has(p.id);
                  const initials = (p.display_name || "A")
                    .split(" ")
                    .map((w: string) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <div
                      key={p.id}
                      onClick={() => handleOpenProfile(p.username)}
                      className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md transition cursor-pointer flex flex-col"
                    >
                      {/* Profile Photo — square with object-top so faces/heads aren't cropped */}
                      <div
                        className="aspect-square bg-gray-100 relative flex items-center justify-center overflow-hidden select-none"
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        {p.avatar_url ? (
                          <img
                            src={p.avatar_url}
                            alt={p.display_name}
                            draggable={false}
                            className={`w-full h-full object-cover object-top pointer-events-none ${
                              viewerRank === 0 ? "blur-md scale-110" : ""
                            }`}
                          />
                        ) : (
                          <div
                            className={`w-full h-full bg-zinc-900 text-amber-300 flex items-center justify-center text-3xl font-extrabold ${
                              viewerRank === 0 ? "blur-md" : ""
                            }`}
                          >
                            {initials}
                          </div>
                        )}
                        {viewerRank === 0 && (
                          <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center gap-1 text-white">
                            <Lock size={22} />
                            <span className="text-[11px] font-bold">Sign in to view</span>
                          </div>
                        )}

                        {viewerRank > 0 && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleLike(e, p.id)}
                            aria-label="Like profile"
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <Heart
                              size={15}
                              className={liked ? "fill-red-500 text-red-500" : "text-gray-700"}
                            />
                          </button>
                        )}
                      </div>

                      {/* Details */}
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="text-base font-extrabold text-gray-900 truncate">
                            {p.display_name}
                          </h3>
                          {viewerRank === 0 ? (
                            <p className="text-xs text-gray-400 mt-1">Sign in to view details</p>
                          ) : (
                            <p className="text-xs text-gray-500 mt-1 truncate">
                              {p.profession || "Architect"}
                              {p.cities?.length ? ` · ${p.cities[0]}` : ""}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                          <span
                            title={`Filled ${p.completion_percentage || 0}% of profile — ${tier.label}`}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${tier.style}`}
                          >
                            {tier.icon} {tier.label.replace(" Member", "")}
                          </span>
                          {viewerRank < 2 ? (
                            <span className="text-[10px] font-semibold text-amber-700 flex items-center gap-1">
                              <Lock size={11} />
                              {viewerRank === 0 ? "Sign in" : "Silver+"}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-black">View →</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Compact 2-Column List View */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                {paginated.map((p) => {
                  const tier = TIER_META[p.badge_tier || "bronze"] || TIER_META.bronze;
                  const liked = likedIds.has(p.id);
                  const initials = (p.display_name || "A")
                    .split(" ")
                    .map((w: string) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <div
                      key={p.id}
                      onClick={() => handleOpenProfile(p.username)}
                      className="bg-white border border-gray-200 rounded-2xl p-3.5 hover:shadow-sm transition cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-full bg-gray-100 shrink-0 overflow-hidden flex items-center justify-center">
                          {viewerRank === 0 ? (
                            <Lock size={16} className="text-gray-400" />
                          ) : p.avatar_url ? (
                            <img
                              src={p.avatar_url}
                              alt={p.display_name}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <span className="text-sm font-extrabold text-gray-800">{initials}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-extrabold text-gray-900 truncate">
                              {p.display_name}
                            </h3>
                            <span
                              title={`Filled ${p.completion_percentage || 0}% of profile — ${tier.label}`}
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${tier.style}`}
                            >
                              {tier.icon} {tier.label.replace(" Member", "")}
                            </span>
                          </div>
                          {viewerRank === 0 ? (
                            <p className="text-[11px] text-gray-400">Sign in to view details</p>
                          ) : (
                            <p className="text-[11px] text-gray-500 truncate">
                              {p.profession || "Architect"}
                              {p.cities?.length ? ` · ${p.cities[0]}` : ""}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {viewerRank > 0 && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleLike(e, p.id)}
                            aria-label="Like profile"
                            className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
                          >
                            <Heart
                              size={14}
                              className={liked ? "fill-red-500 text-red-500" : "text-gray-500"}
                            />
                          </button>
                        )}
                        {viewerRank < 2 ? (
                          <Lock size={14} className="text-amber-700" />
                        ) : (
                          <span className="text-xs font-bold text-black">→</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Bar: Show Count + Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-gray-200 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 font-medium">Show:</span>
                <select
                  value={perPage}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setPerPage(Number(e.target.value));
                  }}
                  className="border border-gray-300 rounded-lg px-2.5 py-1.5 font-semibold bg-white cursor-pointer"
                >
                  <option value={12}>12</option>
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                  <option value={0}>All</option>
                </select>
              </div>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    ← Prev
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === totalPages ||
                        Math.abs(page - currentPage) <= 1
                    )
                    .map((page, idx, arr) => (
                      <React.Fragment key={page}>
                        {idx > 0 && page - arr[idx - 1] > 1 && (
                          <span className="px-1.5 text-gray-400">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                            currentPage === page
                              ? "bg-black text-white"
                              : "border border-gray-200 text-gray-700 hover:bg-gray-50"
                          }`}
                        >
                          {page}
                        </button>
                      </React.Fragment>
                    ))}
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
