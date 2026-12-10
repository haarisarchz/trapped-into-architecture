"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, MapPin, Building2, ArrowRight, BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import type { LandmarkItem } from "@/lib/landmarks";

export default function LandmarksCatalogClient({ landmarks }: { landmarks: LandmarkItem[] }) {
  const [query, setQuery] = useState("");
  const [regionFilter, setRegionFilter] = useState<"all" | "india" | "global">("all");
  const [perPage, setPerPage] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);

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

  useEffect(() => {
    setCurrentPage(1);
  }, [query, regionFilter, perPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * perPage;
  const paginated = filtered.slice(startIdx, startIdx + perPage);

  return (
    <div>
      {/* Search + Region Filter + Per-Page Bar */}
      <div className="bg-white rounded-2xl border border-slate-300 p-4 shadow-xs mb-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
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
                { id: "india", label: "India" },
                { id: "global", label: "Global" },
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

        {/* Count + Per Page Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
          <span className="font-bold text-slate-700">
            Showing {filtered.length === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + perPage, filtered.length)} of{" "}
            {filtered.length} landmarks
          </span>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
              Per page:
            </span>
            <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              {[10, 20, 50].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPerPage(num)}
                  className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                    perPage === num
                      ? "bg-black text-white shadow-2xs"
                      : "text-slate-700 hover:text-black"
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Landmark Study Grid (2 cols inside 8-col main area) */}
      {paginated.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-300 p-10 text-center text-sm text-slate-600">
          No architecture landmarks matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {paginated.map((item) => (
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
                  <p className="text-xs text-slate-700 flex items-center gap-1 mb-2.5">
                    <MapPin size={12} className="shrink-0 text-slate-600" />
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

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-300 px-4 py-3 shadow-xs">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setCurrentPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft size={14} /> Previous
          </button>

          <div className="flex items-center gap-1.5 flex-wrap">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => {
                  setCurrentPage(pg);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`w-8 h-8 rounded-lg text-xs font-black transition cursor-pointer ${
                  pg === safePage
                    ? "bg-black text-white shadow-xs"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                }`}
              >
                {pg}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setCurrentPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
