"use client";

import React, { useState, useEffect } from "react";
import { X, Star, Calendar, Home, Filter, Trash2, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { isActiveFeatured } from "@/utils/featured";

interface FeaturedPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: "job" | "company";
  item: any | null;
  onSaved: (updatedFields: {
    id: string;
    is_featured: boolean;
    featured_until: string | null;
    featured_home_locked: boolean;
    featured_ignore_filters: boolean;
  }) => void;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function FeaturedPostModal({
  isOpen,
  onClose,
  entityType,
  item,
  onSaved,
}: FeaturedPostModalProps) {
  const [days, setDays] = useState<string>("7");
  const [untilLocal, setUntilLocal] = useState<string>("");
  const [homeLocked, setHomeLocked] = useState<boolean>(true);
  const [ignoreFilters, setIgnoreFilters] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !item) return;
    setErrorMsg(null);

    const active = isActiveFeatured(item);
    if (active && item.featured_until) {
      const exp = new Date(item.featured_until);
      setUntilLocal(toLocalDateTimeInput(exp));
      const diffDays = Math.max(1, Math.ceil((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
      setDays(String(diffDays));
    } else {
      const def = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      setDays("7");
      setUntilLocal(toLocalDateTimeInput(def));
    }

    setHomeLocked(item.featured_home_locked !== undefined ? Boolean(item.featured_home_locked) : true);
    setIgnoreFilters(Boolean(item.featured_ignore_filters));
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const titleLabel =
    entityType === "job"
      ? `${item.position || "Job"} @ ${item.firm_name || "Studio"}`
      : item.firm_name || "Company";

  const applyDays = (numDays: number) => {
    const safeDays = Math.max(1, numDays);
    setDays(String(safeDays));
    const target = new Date(Date.now() + safeDays * 24 * 60 * 60 * 1000);
    setUntilLocal(toLocalDateTimeInput(target));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!untilLocal) {
      setErrorMsg("Please select an expiry date and time.");
      return;
    }

    const parsedUntil = new Date(untilLocal);
    if (Number.isNaN(parsedUntil.getTime()) || parsedUntil.getTime() <= Date.now()) {
      setErrorMsg("Expiry time must be in the future.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const table = entityType === "job" ? "jobs" : "companies";
    const payload = {
      is_featured: true,
      featured_until: parsedUntil.toISOString(),
      featured_home_locked: homeLocked,
      featured_ignore_filters: ignoreFilters,
    };

    try {
      const { error } = await supabase.from(table).update(payload).eq("id", item.id);
      if (error) {
        if (error.message?.includes("is_featured") || error.message?.includes("schema cache")) {
          throw new Error(
            "Featured columns are not in Supabase yet. Please run supabase/migrations/20261210_add_featured_columns.sql in your Supabase SQL Editor."
          );
        }
        throw error;
      }

      onSaved({ id: item.id, ...payload });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save featured settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveFeatured = async () => {
    setSaving(true);
    setErrorMsg(null);
    const table = entityType === "job" ? "jobs" : "companies";
    const payload = {
      is_featured: false,
      featured_until: null,
      featured_home_locked: false,
      featured_ignore_filters: false,
    };

    try {
      const { error } = await supabase.from(table).update(payload).eq("id", item.id);
      if (error) throw error;
      onSaved({ id: item.id, ...payload });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to remove featured status.");
    } finally {
      setSaving(false);
    }
  };

  const currentlyFeatured = isActiveFeatured(item);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white text-gray-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-100 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
              <Star size={22} className="fill-amber-500 text-amber-600" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-gray-900">
                Make Featured {entityType === "job" ? "Post" : "Company"}
              </h3>
              <p className="text-xs text-gray-500 line-clamp-1">{titleLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-black hover:bg-gray-100 rounded-xl transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          {/* Quick Presets */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Quick Duration
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[3, 7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => applyDays(d)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    days === String(d)
                      ? "bg-black text-white border-black"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {d} Days
                </button>
              ))}
            </div>
          </div>

          {/* Days + Exact Until Datetime */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Days
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) => {
                  const val = e.target.value;
                  setDays(val);
                  const n = parseInt(val, 10);
                  if (!Number.isNaN(n) && n > 0) {
                    const target = new Date(Date.now() + n * 24 * 60 * 60 * 1000);
                    setUntilLocal(toLocalDateTimeInput(target));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                <Calendar size={13} />
                <span>Featured Until (Date &amp; Time)</span>
              </label>
              <input
                type="datetime-local"
                required
                value={untilLocal}
                onChange={(e) => {
                  setUntilLocal(e.target.value);
                  const dt = new Date(e.target.value);
                  if (!Number.isNaN(dt.getTime())) {
                    const diff = Math.max(1, Math.ceil((dt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
                    setDays(String(diff));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          </div>

          {/* Options */}
          <div className="space-y-3 bg-gray-50 border border-gray-200 rounded-2xl p-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={homeLocked}
                onChange={(e) => setHomeLocked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-black rounded cursor-pointer"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                  <Home size={14} className="text-amber-600" />
                  <span>Lock on Home Page (max 4 cards including featured)</span>
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Keeps this featured {entityType} pinned on the Home Page even when newer posts are published.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer pt-2 border-t border-gray-200/80">
              <input
                type="checkbox"
                checked={ignoreFilters}
                onChange={(e) => setIgnoreFilters(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-black rounded cursor-pointer"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                  <Filter size={14} className="text-blue-600" />
                  <span>Keep pinned even when user selects filters</span>
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  If checked, this featured post stays at the top even when filters (city, state, etc.) don&apos;t match. If unchecked, it stays at the top of matching results.
                </p>
              </div>
            </label>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            {currentlyFeatured ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleRemoveFeatured}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={14} />
                <span>Remove Featured</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 size={14} />
                <span>{saving ? "Saving..." : "Featured Post"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
