"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import {
  BadgesAndPerksConfig,
  DEFAULT_BADGES_AND_PERKS_CONFIG,
  TierConfigItem,
} from "@/lib/badgesAndPerksConfig";
import {
  Award,
  BadgeCheck,
  Building2,
  Check,
  ExternalLink,
  RotateCcw,
  Save,
  ShieldCheck,
  Users,
} from "lucide-react";

type EditorTab = "members" | "studios" | "badges";
const EDITOR_TABS: EditorTab[] = ["members", "studios", "badges"];

export default function AdminBadgesAndPerksPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [config, setConfig] = useState<BadgesAndPerksConfig>(DEFAULT_BADGES_AND_PERKS_CONFIG);
  const [activeTab, setActiveTab] = useState<EditorTab>("members");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const swipeHandlers = useSwipeTabs({
    tabs: EDITOR_TABS,
    activeTab,
    onChangeTab: setActiveTab,
  });

  useEffect(() => {
    async function init() {
      try {
        const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
        let role = (stored?.role || "").toLowerCase().replace(/[\s_]+/g, "");
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!role && session?.user?.id) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .single();
          role = (prof?.role || "").toLowerCase().replace(/[\s_]+/g, "");
        }

        if (!["ceo", "superadmin"].includes(role)) {
          router.push("/admin");
          return;
        }
        setAuthorized(true);

        const token = session?.access_token;
        const res = await fetch("/api/admin/badges-config", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const data = await res.json();
        if (data?.success && data.config) {
          setConfig(data.config);
          setNeedsMigration(Boolean(data.needsMigration));
        }
      } catch {
        router.push("/admin");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router]);

  const handleSave = async () => {
    setSaving(true);
    setMsg("");
    setErrMsg("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch("/api/admin/badges-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrMsg(data?.error || "Failed to save Badges & Perks.");
      } else {
        setConfig(data.config);
        setMsg("Saved! Public /badges-and-perks page updated live.");
      }
    } catch {
      setErrMsg("Network error while saving.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm("Reset all Badges & Perks text and percentages back to defaults?")) return;
    setSaving(true);
    setMsg("");
    setErrMsg("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch("/api/admin/badges-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: "reset" }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setConfig(data.config);
        setMsg("Reset to defaults.");
      } else {
        setErrMsg(data?.error || "Reset failed.");
      }
    } catch {
      setErrMsg("Network error.");
    } finally {
      setSaving(false);
    }
  };

  const updateTier = (
    listKey: "memberTiers" | "studioTiers",
    idx: number,
    patch: Partial<TierConfigItem>
  ) => {
    setConfig((prev) => {
      const nextList = [...prev[listKey]];
      nextList[idx] = { ...nextList[idx], ...patch };
      return { ...prev, [listKey]: nextList };
    });
  };

  const updateBadge = (idx: number, patch: Record<string, string>) => {
    setConfig((prev) => {
      const nextList = [...prev.specialBadges];
      nextList[idx] = { ...nextList[idx], ...patch };
      return { ...prev, specialBadges: nextList };
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eef2f6] text-slate-500 text-sm font-medium">
        Loading Badges &amp; Perks Editor...
      </div>
    );
  }
  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-[#eef2f6] text-[#0f172a] p-4 sm:p-6 md:p-8" {...swipeHandlers}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f172a] flex items-center gap-2">
                <Award size={24} className="text-amber-600" />
                <span>Badges &amp; Perks</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                Edit Member Tiers (0–100%), Studio Levels, and Special Badges shown on /badges-and-perks.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/badges-and-perks"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-400 text-slate-800 text-xs font-bold transition"
            >
              <span>Public Page</span>
              <ExternalLink size={13} />
            </Link>
            <button
              type="button"
              onClick={handleReset}
              disabled={saving || needsMigration}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || needsMigration}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-40 shadow-xs"
            >
              <Save size={14} />
              <span>{saving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </div>

        {needsMigration && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
            <p className="font-extrabold">One-Time Setup Needed in Supabase SQL Editor:</p>
            <p>
              Run <code>supabase/migrations/20270103_create_site_settings.sql</code> in Supabase to enable live saving for Badges &amp; Perks.
            </p>
          </div>
        )}

        {msg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
            <Check size={15} />
            <span>{msg}</span>
          </div>
        )}
        {errMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl text-xs font-bold">
            {errMsg}
          </div>
        )}

        {/* Quick Links to Live User & Studio Assignment */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/admin/users?tab=levels"
            className="bg-white rounded-2xl border border-slate-200 hover:border-purple-400 p-4 flex items-center justify-between gap-3 transition shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900">User Levels &amp; VIP Manager</div>
                <div className="text-xs text-slate-500">Edit individual user verification &amp; VIP status</div>
              </div>
            </div>
            <ExternalLink size={14} className="text-slate-400" />
          </Link>

          <Link
            href="/admin/companies?tab=badges"
            className="bg-white rounded-2xl border border-slate-200 hover:border-amber-400 p-4 flex items-center justify-between gap-3 transition shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Building2 size={18} />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900">Studio Levels &amp; Badges</div>
                <div className="text-xs text-slate-500">Assign levels &amp; badges to specific firms</div>
              </div>
            </div>
            <ExternalLink size={14} className="text-slate-400" />
          </Link>
        </div>

        {/* 3 Editor Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === "members"
                ? "bg-black text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:text-black"
            }`}
          >
            <Users size={14} />
            <span>Member Tiers (5)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("studios")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === "studios"
                ? "bg-black text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:text-black"
            }`}
          >
            <Building2 size={14} />
            <span>Studio Levels (5)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("badges")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === "badges"
                ? "bg-black text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:text-black"
            }`}
          >
            <BadgeCheck size={14} />
            <span>Special Badges (4)</span>
          </button>
        </div>

        {/* TAB 1: MEMBER TIERS EDITOR */}
        {activeTab === "members" && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Section Title
                  </label>
                  <input
                    type="text"
                    value={config.membersIntroTitle}
                    onChange={(e) => setConfig({ ...config, membersIntroTitle: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Section Subtitle
                  </label>
                  <input
                    type="text"
                    value={config.membersIntroBody}
                    onChange={(e) => setConfig({ ...config, membersIntroBody: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {config.memberTiers.map((tier, idx) => (
                <div key={tier.key} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{tier.icon}</span>
                    <span className="text-sm font-extrabold text-slate-900 uppercase">{tier.key}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Title</label>
                      <input
                        type="text"
                        value={tier.title}
                        onChange={(e) => updateTier("memberTiers", idx, { title: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Percentage Range</label>
                      <input
                        type="text"
                        value={tier.range}
                        onChange={(e) => updateTier("memberTiers", idx, { range: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={tier.description}
                      onChange={(e) => updateTier("memberTiers", idx, { description: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">
                      Perks (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={(tier.perks || []).join("\n")}
                      onChange={(e) =>
                        updateTier("memberTiers", idx, {
                          perks: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: STUDIO LEVELS EDITOR */}
        {activeTab === "studios" && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Section Title
                  </label>
                  <input
                    type="text"
                    value={config.studiosIntroTitle}
                    onChange={(e) => setConfig({ ...config, studiosIntroTitle: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Section Subtitle
                  </label>
                  <input
                    type="text"
                    value={config.studiosIntroBody}
                    onChange={(e) => setConfig({ ...config, studiosIntroBody: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {config.studioTiers.map((tier, idx) => (
                <div key={tier.key} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{tier.icon}</span>
                    <span className="text-sm font-extrabold text-slate-900 uppercase">{tier.key} Studio</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Title</label>
                      <input
                        type="text"
                        value={tier.title}
                        onChange={(e) => updateTier("studioTiers", idx, { title: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Percentage Range</label>
                      <input
                        type="text"
                        value={tier.range}
                        onChange={(e) => updateTier("studioTiers", idx, { range: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={tier.description}
                      onChange={(e) => updateTier("studioTiers", idx, { description: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">
                      Perks (one per line)
                    </label>
                    <textarea
                      rows={2}
                      value={(tier.perks || []).join("\n")}
                      onChange={(e) =>
                        updateTier("studioTiers", idx, {
                          perks: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: SPECIAL BADGES EDITOR */}
        {activeTab === "badges" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {config.specialBadges.map((b, idx) => (
                <div key={b.key} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Badge Pill</label>
                      <input
                        type="text"
                        value={b.pillText}
                        onChange={(e) => updateBadge(idx, { pillText: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Tag Label</label>
                      <input
                        type="text"
                        value={b.tag}
                        onChange={(e) => updateBadge(idx, { tag: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Title</label>
                    <input
                      type="text"
                      value={b.title}
                      onChange={(e) => updateBadge(idx, { title: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={b.description}
                      onChange={(e) => updateBadge(idx, { description: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">How to Unlock</label>
                    <input
                      type="text"
                      value={b.unlockNote}
                      onChange={(e) => updateBadge(idx, { unlockNote: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
