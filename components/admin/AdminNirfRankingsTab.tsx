"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { NIRF_YEARS } from "@/lib/nirfRankings";
import { Award, ExternalLink, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

interface AdminNirfRankingsTabProps {
  institutions: any[];
  onReload: () => Promise<void> | void;
  showToast: (type: "success" | "error" | "info", msg: string) => void;
}

export default function AdminNirfRankingsTab({
  institutions,
  onReload,
  showToast,
}: AdminNirfRankingsTabProps) {
  const [selectedYear, setSelectedYear] = useState<number>(2025);
  const [rankings, setRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Add / Edit form
  const [instSearch, setInstSearch] = useState("");
  const [selectedInstId, setSelectedInstId] = useState("");
  const [rankNumber, setRankNumber] = useState("");
  const [category, setCategory] = useState("Architecture and Planning");

  const loadRankings = async (yr: number) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("institution_rankings")
        .select(
          "id, institution_id, ranking_year, rank_number, ranking_body, category, institutions(id, institution_name, coa_code, city, state)"
        )
        .eq("ranking_body", "NIRF")
        .eq("ranking_year", yr)
        .order("rank_number", { ascending: true });

      if (error) {
        showToast("error", error.message);
      } else {
        setRankings(data || []);
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load NIRF rankings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRankings(selectedYear);
  }, [selectedYear]);

  const filteredInstOptions = useMemo(() => {
    const q = instSearch.trim().toLowerCase();
    const list = q
      ? institutions.filter(
          (i) =>
            (i.institution_name || "").toLowerCase().includes(q) ||
            (i.coa_code || "").toLowerCase().includes(q) ||
            (i.city || "").toLowerCase().includes(q)
        )
      : institutions;
    return list.slice(0, 80);
  }, [institutions, instSearch]);

  const handleSaveRank = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(rankNumber);
    if (!selectedInstId || !Number.isFinite(num) || num <= 0) {
      showToast("error", "Please select an institution and enter a valid rank number.");
      return;
    }

    setSaving(true);
    try {
      // Check if this institution already has a NIRF rank for selectedYear
      const existing = rankings.find((r) => r.institution_id === selectedInstId);
      if (existing) {
        const { error } = await supabase
          .from("institution_rankings")
          .update({
            rank_number: num,
            category: category.trim() || "Architecture and Planning",
          })
          .eq("id", existing.id);
        if (error) throw error;
        showToast("success", `Updated NIRF ${selectedYear} rank to #${num}.`);
      } else {
        const { error } = await supabase.from("institution_rankings").insert([
          {
            institution_id: selectedInstId,
            ranking_body: "NIRF",
            ranking_year: selectedYear,
            rank_number: num,
            category: category.trim() || "Architecture and Planning",
          },
        ]);
        if (error) throw error;
        showToast("success", `Added NIRF ${selectedYear} rank #${num}.`);
      }

      setRankNumber("");
      await loadRankings(selectedYear);
      await onReload();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to save NIRF rank.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRank = async (id: string, instName: string) => {
    try {
      const { error } = await supabase.from("institution_rankings").delete().eq("id", id);
      if (error) throw error;
      showToast("info", `Removed ${instName} from NIRF ${selectedYear}.`);
      await loadRankings(selectedYear);
      await onReload();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to delete NIRF rank.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Year Selector & Live Page Link */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
            <Award size={18} className="text-amber-600" />
            <span>NIRF Architecture Rankings ({selectedYear})</span>
          </h2>
          <p className="text-xs text-gray-500">
            Manage official NIRF ranks per year. Updates appear live on the public NIRF Rankings &amp; Institution pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 bg-gray-100 p-1 rounded-xl">
            {NIRF_YEARS.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  selectedYear === yr
                    ? "bg-black text-white shadow-xs"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <Link
            href={`/institutions/nirf-rankings/${selectedYear}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition"
          >
            <span>Public NIRF {selectedYear}</span>
            <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      {/* Add / Update NIRF Rank Form */}
      <form
        onSubmit={handleSaveRank}
        className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4 shadow-xs"
      >
        <div className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
          Add or Update Rank for NIRF {selectedYear}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="text-[11px] font-bold text-gray-600 block mb-1">
              Filter Institution
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={instSearch}
                onChange={(e) => setInstSearch(e.target.value)}
                placeholder="Type name or COA code..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="text-[11px] font-bold text-gray-600 block mb-1">
              Select Institution *
            </label>
            <select
              required
              value={selectedInstId}
              onChange={(e) => setSelectedInstId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl"
            >
              <option value="">Choose institution...</option>
              {filteredInstOptions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.institution_name} {inst.coa_code ? `(${inst.coa_code})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="text-[11px] font-bold text-gray-600 block mb-1">
              Rank # *
            </label>
            <input
              type="number"
              min={1}
              required
              value={rankNumber}
              onChange={(e) => setRankNumber(e.target.value)}
              placeholder="e.g. 1"
              className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl"
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} />
              <span>{saving ? "Saving..." : "Save NIRF Rank"}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Live Rankings Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-gray-900">
            Ranked Institutions in {selectedYear} ({rankings.length})
          </h3>
          <button
            type="button"
            onClick={() => loadRankings(selectedYear)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-black cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase text-gray-500">
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Institution</th>
                <th className="py-3 px-4">COA Code</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500">
                    Loading NIRF {selectedYear} rankings...
                  </td>
                </tr>
              ) : rankings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500">
                    No NIRF rankings recorded for {selectedYear} yet. Add one above.
                  </td>
                </tr>
              ) : (
                rankings.map((row) => {
                  const inst = row.institutions || {};
                  return (
                    <tr key={row.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-black">
                          #{row.rank_number}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-gray-900">
                        {inst.institution_name || "Unknown Institution"}
                      </td>
                      <td className="py-3 px-4 text-gray-600 font-mono">
                        {inst.coa_code || "—"}
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {[inst.city, inst.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {row.category || "Architecture and Planning"}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInstId(row.institution_id);
                            setRankNumber(String(row.rank_number));
                            setCategory(row.category || "Architecture and Planning");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRank(row.id, inst.institution_name || "Institution")}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer inline-flex items-center"
                          title="Remove rank"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
