"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, MapPin, Building2, ArrowRight, BookOpen } from "lucide-react";
import type { LandmarkItem } from "@/lib/landmarks";

export default function LandmarksCatalogClient({ landmarks }: { landmarks: LandmarkItem[] }) {
  const [query, setQuery] = useState("");
  const [regionFilter, setRegionFilter] = useState<"all" | "india" | "global">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return landmarks.filter((item) => {
      const isIndia = item.country.toLowerCase() === "india";
      if (regionFilter === "india" && !isIndia) return false;
      if (regionFilter === "global" && isIndia) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.architect.toLowerCase().includes(q) ||
        item.style.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q)
      );
    });
  }, [landmarks, query, regionFilter]);

  return (
    <div>
      {/* Search + Region Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-xs mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search buildings, architects, styles, cities..."
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm font-medium border border-slate-300 rounded-xl focus:outline-none focus:border-black bg-white text-slate-900"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
          {(
            [
              { id: "all", label: `All (${landmarks.length})` },
              { id: "india", label: "India Masterworks" },
              { id: "global", label: "Global Icons" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRegionFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                regionFilter === tab.id
                  ? "bg-black text-white shadow-2xs"
                  : "text-slate-700 hover:text-black"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Landmark Study Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-300 p-10 text-center text-sm text-slate-600">
          No architecture landmarks matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <Link
              key={item.id}
              href={`/resources/landmarks/${item.slug}`}
              className="bg-white rounded-2xl border border-slate-300 hover:border-black overflow-hidden shadow-xs hover:shadow-md transition group flex flex-col justify-between"
            >
              <div>
                <div className="relative h-44 bg-slate-900 overflow-hidden">
                  {item.buildingPhoto ? (
                    <img
                      src={item.buildingPhoto}
                      alt={`${item.name} by ${item.architect}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500">
                      <Building2 size={32} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex items-end justify-between p-3">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-black px-2 py-0.5 rounded-full">
                      {item.style}
                    </span>
                    {item.openedYear ? (
                      <span className="text-[10px] font-mono font-bold bg-black/75 text-white px-2 py-0.5 rounded-full">
                        {item.openedYear}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="p-4">
                  <h2 className="text-base font-black text-slate-950 group-hover:text-black leading-snug mb-1">
                    {item.name}
                  </h2>
                  <p className="text-xs font-bold text-slate-800 mb-1.5">
                    Architect: {item.architect}
                  </p>
                  <p className="text-xs text-slate-600 flex items-center gap-1 mb-2.5">
                    <MapPin size={12} className="shrink-0 text-slate-500" />
                    <span>{[item.city, item.country].filter(Boolean).join(", ")}</span>
                  </p>
                  {item.facts[0] && (
                    <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed">
                      {item.facts[0]}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-slate-900">
                <span className="inline-flex items-center gap-1 text-blue-700">
                  <BookOpen size={13} /> Read Study Guide
                </span>
                <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
