"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { isCoreMetro, isCoreState } from "@/lib/channels";
import {
  Search,
  Sparkles,
  Briefcase,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
} from "lucide-react";

const INDIAN_CITIES = [
  { name: "Delhi", slug: "delhi", state: "Delhi", tier: "Metro Hub" },
  { name: "Mumbai", slug: "mumbai", state: "Maharashtra", tier: "Metro Hub" },
  { name: "Bengaluru", slug: "bengaluru", state: "Karnataka", tier: "Metro Hub" },
  { name: "Chennai", slug: "chennai", state: "Tamil Nadu", tier: "Metro Hub" },
  { name: "Pune", slug: "pune", state: "Maharashtra", tier: "Key Hub" },
  { name: "Hyderabad", slug: "hyderabad", state: "Telangana", tier: "Metro Hub" },
  { name: "Kolkata", slug: "kolkata", state: "West Bengal", tier: "Metro Hub" },
  { name: "Ahmedabad", slug: "ahmedabad", state: "Gujarat", tier: "Key Hub" },
  { name: "Jaipur", slug: "jaipur", state: "Rajasthan", tier: "Key Hub" },
  { name: "Chandigarh", slug: "chandigarh", state: "Punjab / Haryana", tier: "Key Hub" },
  { name: "Kochi", slug: "kochi", state: "Kerala", tier: "Regional Hub" },
  { name: "Goa", slug: "goa", state: "Goa", tier: "Design Hub" },
  { name: "Surat", slug: "surat", state: "Gujarat", tier: "Regional Hub" },
  { name: "Lucknow", slug: "lucknow", state: "Uttar Pradesh", tier: "Regional Hub" },
  { name: "Indore", slug: "indore", state: "Madhya Pradesh", tier: "Regional Hub" },
  { name: "Coimbatore", slug: "coimbatore", state: "Tamil Nadu", tier: "Regional Hub" },
  { name: "Bhopal", slug: "bhopal", state: "Madhya Pradesh", tier: "Regional Hub" },
  { name: "Nagpur", slug: "nagpur", state: "Maharashtra", tier: "Regional Hub" },
  { name: "Vadodara", slug: "vadodara", state: "Gujarat", tier: "Regional Hub" },
  { name: "Visakhapatnam", slug: "visakhapatnam", state: "Andhra Pradesh", tier: "Regional Hub" },
];

const INDIAN_STATES = [
  { name: "Maharashtra", slug: "maharashtra", capital: "Mumbai", region: "West India" },
  { name: "Karnataka", slug: "karnataka", capital: "Bengaluru", region: "South India" },
  { name: "Tamil Nadu", slug: "tamil-nadu", capital: "Chennai", region: "South India" },
  { name: "Delhi-NCR", slug: "delhi", capital: "New Delhi", region: "North India" },
  { name: "Gujarat", slug: "gujarat", capital: "Gandhinagar", region: "West India" },
  { name: "Telangana", slug: "telangana", capital: "Hyderabad", region: "South India" },
  { name: "Kerala", slug: "kerala", capital: "Thiruvananthapuram", region: "South India" },
  { name: "West Bengal", slug: "west-bengal", capital: "Kolkata", region: "East India" },
  { name: "Rajasthan", slug: "rajasthan", capital: "Jaipur", region: "North India" },
  { name: "Uttar Pradesh", slug: "uttar-pradesh", capital: "Lucknow", region: "North India" },
  { name: "Punjab", slug: "punjab", capital: "Chandigarh", region: "North India" },
  { name: "Haryana", slug: "haryana", capital: "Chandigarh", region: "North India" },
  { name: "Madhya Pradesh", slug: "madhya-pradesh", capital: "Bhopal", region: "Central India" },
  { name: "Andhra Pradesh", slug: "andhra-pradesh", capital: "Amaravati", region: "South India" },
  { name: "Goa", slug: "goa", capital: "Panaji", region: "West India" },
  { name: "Uttarakhand", slug: "uttarakhand", capital: "Dehradun", region: "North India" },
];

export default function SeoPagesDirectory() {
  const [jobCountsByCity, setJobCountsByCity] = useState<Record<string, number>>({});
  const [jobCountsByState, setJobCountsByState] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [pageSearch, setPageSearch] = useState("");
  const [pageTypeFilter, setPageTypeFilter] = useState<"all" | "city" | "state">("all");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const loadJobCounts = async () => {
    setLoading(true);
    try {
      const { data: jobs } = await supabase
        .from("jobs")
        .select("id, city, state, status")
        .eq("status", "published");

      if (jobs) {
        const cityMap: Record<string, number> = {};
        const stateMap: Record<string, number> = {};

        jobs.forEach((j: any) => {
          if (j.city) {
            const c = j.city.trim().toLowerCase();
            cityMap[c] = (cityMap[c] || 0) + 1;
          }
          if (j.state) {
            const s = j.state.trim().toLowerCase();
            stateMap[s] = (stateMap[s] || 0) + 1;
          }
        });

        setJobCountsByCity(cityMap);
        setJobCountsByState(stateMap);
      }
    } catch (err) {
      console.error("Error loading SEO job counts:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobCounts();
  }, []);

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  const allSeoPages = useMemo(() => {
    const list: any[] = [];
    const seenCities = new Set<string>();

    INDIAN_CITIES.forEach((c) => {
      const slug = c.slug.toLowerCase();
      seenCities.add(slug);
      seenCities.add(c.name.toLowerCase());
      const count = jobCountsByCity[c.name.toLowerCase()] || jobCountsByCity[slug] || 0;
      const isMetro = isCoreMetro(c.name) || isCoreMetro(c.slug);
      const isActiveRule = count >= 5;

      let statusBadge = "Incubating (< 5 jobs)";
      let badgeColor = "bg-amber-50 text-amber-700 border-amber-200";
      if (isMetro) {
        statusBadge = "Core Metro (Always Active)";
        badgeColor = "bg-indigo-50 text-indigo-700 border-indigo-200";
      } else if (isActiveRule) {
        statusBadge = "Active Hub (≥ 5 jobs)";
        badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
      }

      list.push({
        type: "city",
        name: c.name,
        slug: c.slug,
        subLabel: `${c.tier} · ${c.state}`,
        urlPath: `/jobs/city/${c.slug}`,
        fullUrl: `https://trappedintoarchitecture.com/jobs/city/${c.slug}`,
        activeJobs: count,
        isMetro,
        isActiveRule,
        statusBadge,
        badgeColor,
      });
    });

    Object.entries(jobCountsByCity).forEach(([cityName, count]) => {
      const slug = cityName.toLowerCase().replace(/\s+/g, "-");
      if (!seenCities.has(slug) && !seenCities.has(cityName.toLowerCase())) {
        seenCities.add(slug);
        seenCities.add(cityName.toLowerCase());
        const formattedName = cityName.replace(/\b\w/g, (l) => l.toUpperCase());
        const isMetro = isCoreMetro(cityName) || isCoreMetro(slug);
        const isActiveRule = count >= 5;

        let statusBadge = "Incubating (< 5 jobs)";
        let badgeColor = "bg-amber-50 text-amber-700 border-amber-200";
        if (isMetro) {
          statusBadge = "Core Metro (Always Active)";
          badgeColor = "bg-indigo-50 text-indigo-700 border-indigo-200";
        } else if (isActiveRule) {
          statusBadge = "Active Hub (≥ 5 jobs)";
          badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
        }

        list.push({
          type: "city",
          name: formattedName,
          slug,
          subLabel: "Auto-Discovered · Live Listings",
          urlPath: `/jobs/city/${slug}`,
          fullUrl: `https://trappedintoarchitecture.com/jobs/city/${slug}`,
          activeJobs: count,
          isMetro,
          isActiveRule,
          statusBadge,
          badgeColor,
        });
      }
    });

    const seenStates = new Set<string>();
    INDIAN_STATES.forEach((s) => {
      const slug = s.slug.toLowerCase();
      seenStates.add(slug);
      seenStates.add(s.name.toLowerCase());
      const count = jobCountsByState[s.name.toLowerCase()] || jobCountsByState[slug] || 0;
      const isCore = isCoreState(s.name) || isCoreState(s.slug);
      const isActiveRule = count >= 5;

      let statusBadge = "Incubating (< 5 jobs)";
      let badgeColor = "bg-amber-50 text-amber-700 border-amber-200";
      if (isActiveRule || isCore) {
        statusBadge = "Active State (≥ 5 jobs)";
        badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
      }

      list.push({
        type: "state",
        name: s.name,
        slug: s.slug,
        subLabel: `${s.region} · Capital: ${s.capital}`,
        urlPath: `/jobs/state/${s.slug}`,
        fullUrl: `https://trappedintoarchitecture.com/jobs/state/${s.slug}`,
        activeJobs: count,
        isMetro: isCore,
        isActiveRule,
        statusBadge,
        badgeColor,
      });
    });

    Object.entries(jobCountsByState).forEach(([stName, count]) => {
      const slug = stName.toLowerCase().replace(/\s+/g, "-");
      if (!seenStates.has(slug) && !seenStates.has(stName.toLowerCase())) {
        seenStates.add(slug);
        seenStates.add(stName.toLowerCase());
        const formattedName = stName.replace(/\b\w/g, (l) => l.toUpperCase());
        const isCore = isCoreState(stName) || isCoreState(slug);
        const isActiveRule = count >= 5;

        let statusBadge = "Incubating (< 5 jobs)";
        let badgeColor = "bg-amber-50 text-amber-700 border-amber-200";
        if (isActiveRule || isCore) {
          statusBadge = "Active State (≥ 5 jobs)";
          badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
        }

        list.push({
          type: "state",
          name: formattedName,
          slug,
          subLabel: "Auto-Discovered State",
          urlPath: `/jobs/state/${slug}`,
          fullUrl: `https://trappedintoarchitecture.com/jobs/state/${slug}`,
          activeJobs: count,
          isMetro: isCore,
          isActiveRule,
          statusBadge,
          badgeColor,
        });
      }
    });

    return list;
  }, [jobCountsByCity, jobCountsByState]);

  const totalSeoPages = allSeoPages.length;
  const activeLandingPagesCount = allSeoPages.filter((p) => p.activeJobs >= 5 || p.isMetro).length;

  const filteredPages = useMemo(() => {
    let result = allSeoPages;
    if (pageTypeFilter === "city") {
      result = result.filter((p) => p.type === "city");
    } else if (pageTypeFilter === "state") {
      result = result.filter((p) => p.type === "state");
    }

    if (pageSearch.trim()) {
      const q = pageSearch.toLowerCase();
      result = result.filter(
        (p) => p.name.toLowerCase().includes(q) || p.subLabel.toLowerCase().includes(q)
      );
    }

    return [...result].sort((a, b) => {
      if (a.isMetro !== b.isMetro) return a.isMetro ? -1 : 1;
      return b.activeJobs - a.activeJobs;
    });
  }, [allSeoPages, pageTypeFilter, pageSearch]);

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-4 sm:p-5 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-800 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl mt-0.5">
            <Sparkles size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Automated City &amp; State Landing Page Engine</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Rule: ≥ 5 Jobs
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Every city and state with <strong className="text-white">5 or more jobs</strong> automatically gets a public landing page and sitemap indexation. <strong className="text-white">Core Metros</strong> stay permanently active.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0 bg-white/5 border border-white/10 px-4 py-2.5 rounded-xl">
          <div className="text-right">
            <div className="text-xl font-black text-emerald-400">{activeLandingPagesCount}</div>
            <div className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">Active Hubs</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-right">
            <div className="text-xl font-black text-white">{totalSeoPages}</div>
            <div className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">Total Monitored</div>
          </div>
          <button
            type="button"
            onClick={loadJobCounts}
            disabled={loading}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Refresh SEO counts"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search city or state..."
            value={pageSearch}
            onChange={(e) => setPageSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-black"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setPageTypeFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              pageTypeFilter === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Hubs ({totalSeoPages})
          </button>
          <button
            type="button"
            onClick={() => setPageTypeFilter("city")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              pageTypeFilter === "city" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Cities ({allSeoPages.filter((p) => p.type === "city").length})
          </button>
          <button
            type="button"
            onClick={() => setPageTypeFilter("state")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              pageTypeFilter === "state" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            States ({allSeoPages.filter((p) => p.type === "state").length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPages.map((page) => {
          const isCity = page.type === "city";
          const isCopied = copiedUrl === page.fullUrl;

          return (
            <div
              key={`${page.type}-${page.slug}`}
              className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:border-black transition flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-3 gap-2">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      isCity
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {isCity ? "City Directory" : "State Directory"}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${page.badgeColor}`}>
                    {page.statusBadge}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-black text-slate-900 group-hover:text-black">{page.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{page.subLabel}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2 py-1 rounded-md shrink-0">
                    <Briefcase size={12} className="text-slate-500" />
                    <span>{page.activeJobs} Jobs</span>
                  </span>
                </div>

                <div className="mt-3 p-2 bg-slate-50 rounded-xl border border-slate-150 font-mono text-[11px] text-slate-600 break-all select-all">
                  {page.urlPath}
                </div>
              </div>

              <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(page.fullUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition cursor-pointer"
                    title="Copy Full URL"
                  >
                    {isCopied ? (
                      <>
                        <Check size={13} className="text-emerald-600" />
                        <span className="text-emerald-600 font-bold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`https://www.google.com/search?q=site:trappedintoarchitecture.com${page.urlPath}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-lg transition"
                    title="Check Google SEO Index"
                  >
                    <Search size={12} />
                    <span>Google</span>
                  </a>
                </div>

                <Link
                  href={page.urlPath}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition cursor-pointer shadow-xs"
                >
                  <span>Open Page</span>
                  <ExternalLink size={12} />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
