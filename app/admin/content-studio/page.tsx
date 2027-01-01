"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";

const FORMAT_LABELS: Record<string, string> = {
  sliding_puzzle: "3×3 Sliding Puzzle",
  guess_building: "Guess the Building",
  guess_architect: "Guess the Architect",
  style_match: "Architectural Style",
  plan_recognition: "Plan / Section Recognition",
};

export default function AdminContentStudioPage() {
  const [loading, setLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [challenges, setChallenges] = useState<any[]>([]);
  const [buildings, setBuildings] = useState<any[]>([]);
  const [readiness, setReadiness] = useState<any>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  // Manual generator controls
  const [manualBuildingId, setManualBuildingId] = useState("");
  const [manualFormat, setManualFormat] = useState("sliding_puzzle");
  const [manualDifficulty, setManualDifficulty] = useState("medium");

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/micro-challenges");
      const data = await res.json();
      if (data?.success) {
        setNeedsMigration(Boolean(data.needsMigration));
        setChallenges(data.challenges || []);
        setBuildings(data.buildings || []);
        setReadiness(data.readiness || null);
        if (!selectedId && data.challenges?.length > 0) {
          setSelectedId(data.challenges[0].id);
        }
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return challenges;
    return challenges.filter((c) => c.status === statusFilter);
  }, [challenges, statusFilter]);

  const active = useMemo(
    () => challenges.find((c) => c.id === selectedId) || filtered[0] || null,
    [challenges, filtered, selectedId]
  );

  const runAction = async (payload: Record<string, any>, successNote?: string) => {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/micro-challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data?.error || "Action failed.");
      } else {
        setMsg(successNote || "Updated.");
        await loadData();
        if (data?.challenge?.id) setSelectedId(data.challenge.id);
        else if (data?.challenges?.[0]?.id) setSelectedId(data.challenges[0].id);
      }
    } catch {
      setMsg("Request failed.");
    }
    setBusy(false);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-black mb-1.5"
            >
              <ArrowLeft size={14} /> Back to Admin Dashboard
            </Link>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-3">
              <AdminQuickMenu />
              <Sparkles size={22} className="text-amber-500" />
              Micro-Challenge Engine &amp; Social Content Studio
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Auto-generates daily/weekly architecture challenges &amp; social content from your 60-building catalog without touching your 7 main quizzes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || needsMigration}
              onClick={() =>
                runAction(
                  { action: "generate_batch", count: 3, difficulty: manualDifficulty },
                  "Generated 3 weekly challenge drafts!"
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} />
              Generate 3 Weekly Drafts
            </button>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        {/* Migration Notice if SQL not yet run */}
        {needsMigration && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
            <p className="font-extrabold">One-Time Setup Needed in Supabase SQL Editor:</p>
            <p>
              Run <code>supabase/migrations/20270102_create_micro_challenges.sql</code> in Supabase to create the{" "}
              <code>micro_challenges</code> and <code>micro_challenge_attempts</code> tables, then click Refresh.
            </p>
          </div>
        )}

        {/* Database Audit Readiness Bar */}
        {readiness && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Buildings Ready</p>
              <p className="text-2xl font-black text-slate-900 mt-1">{readiness.totalBuildings}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">With Building Photo</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">{readiness.withPhotos}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">With Plans / Sections</p>
              <p className="text-2xl font-black text-indigo-700 mt-1">{readiness.withDrawings}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">With Verified Facts</p>
              <p className="text-2xl font-black text-amber-600 mt-1">{readiness.withFacts}</p>
            </div>
          </div>
        )}

        {/* Manual Single Generator */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Building (Optional)
            </label>
            <select
              value={manualBuildingId}
              onChange={(e) => setManualBuildingId(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50"
            >
              <option value="">Auto-Pick Building</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b.hasPlan ? "(Has Plan)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[170px]">
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Activity Format
            </label>
            <select
              value={manualFormat}
              onChange={(e) => setManualFormat(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50"
            >
              {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
              Difficulty
            </label>
            <select
              value={manualDifficulty}
              onChange={(e) => setManualDifficulty(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50"
            >
              <option value="easy">Easy (30 moves)</option>
              <option value="medium">Medium (20 moves)</option>
              <option value="hard">Hard (10 moves)</option>
            </select>
          </div>
          <button
            type="button"
            disabled={busy || needsMigration}
            onClick={() =>
              runAction(
                {
                  action: "generate_one",
                  buildingId: manualBuildingId || undefined,
                  activityType: manualFormat,
                  difficulty: manualDifficulty,
                },
                "Created custom challenge draft!"
              )
            }
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            + Create Draft
          </button>
          {msg && <span className="text-xs font-bold text-emerald-700 ml-auto">{msg}</span>}
        </div>

        {/* Main Workspace: Left Queue + Right Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
          {/* Activity Library Queue */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {["all", "draft", "approved", "published", "archived"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                    statusFilter === st
                      ? "bg-black text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  No activities yet. Click <strong>Generate 3 Weekly Drafts</strong> above!
                </p>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      active?.id === item.id
                        ? "border-black bg-amber-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {item.status}
                      </span>
                      <span className="text-[10px] text-slate-500">{item.scheduled_for}</span>
                    </div>
                    <p className="text-xs font-extrabold text-slate-900 mt-1.5 truncate">
                      {item.building_name}
                    </p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {FORMAT_LABELS[item.activity_type] || item.activity_type}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Selected Activity Studio */}
          {active ? (
            <div className="space-y-5">
              {/* Preview & Approval Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase text-amber-600">
                      {FORMAT_LABELS[active.activity_type] || active.activity_type} • {active.difficulty}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">{active.building_name}</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {active.status !== "published" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            { action: "update_status", id: active.id, status: "published" },
                            "Challenge approved & published live!"
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        <CheckCircle2 size={14} /> Approve &amp; Publish
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction({ action: "regenerate", id: active.id }, "Regenerated options & shuffle!")
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      <RefreshCw size={13} /> Regenerate
                    </button>
                    <Link
                      href={`/c/${active.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black text-white text-xs font-bold"
                    >
                      Open Activity <ExternalLink size={12} />
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction({ action: "delete", id: active.id }, "Deleted.")}
                      className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                      aria-label="Delete draft"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Stage 1 & Stage 2 Preview */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-2">
                    <p className="text-[11px] font-extrabold uppercase text-slate-500">
                      Stage 1: Challenge Preview
                    </p>
                    {active.stage1_payload?.image_url && (
                      <img
                        src={active.stage1_payload.image_url}
                        alt={active.building_name}
                        className="w-full h-40 object-cover rounded-lg border border-slate-200"
                      />
                    )}
                    <p className="text-xs font-bold text-slate-900">
                      {active.stage1_payload?.question}
                    </p>
                    {Array.isArray(active.stage1_payload?.options) &&
                      active.stage1_payload.options.length > 0 && (
                        <ul className="text-[11px] text-slate-700 space-y-0.5">
                          {active.stage1_payload.options.map((o: string, i: number) => (
                            <li key={i}>
                              {["A.", "B.", "C.", "D."][i]} {o}
                            </li>
                          ))}
                        </ul>
                      )}
                  </div>

                  <div className="border border-slate-200 rounded-xl p-4 bg-zinc-900 text-white space-y-2">
                    <p className="text-[11px] font-extrabold uppercase text-amber-400">
                      Stage 2: Answer Reveal
                    </p>
                    <p className="text-sm font-black">
                      Answer: {active.stage2_payload?.answer}
                    </p>
                    <p className="text-xs text-zinc-300">
                      Architect: {active.stage2_payload?.architect} • {active.stage2_payload?.location}
                    </p>
                    {Array.isArray(active.stage2_payload?.facts) && (
                      <ul className="text-[11px] text-zinc-200 list-disc pl-4 space-y-1">
                        {active.stage2_payload.facts.slice(0, 3).map((f: string, i: number) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    )}
                    {active.stats && (
                      <p className="text-[11px] text-amber-300 pt-1 font-bold">
                        Analytics: {active.stats.total} plays • {active.stats.completed} completed
                      </p>
                    )}
                  </div>
                </div>

                {/* Artwork Download Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={`/api/challenges/${active.slug}/artwork?format=story`}
                    download={`${active.slug}-story-9x16.png`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold"
                  >
                    <Download size={13} /> Download 9:16 Instagram Story PNG
                  </a>
                  <a
                    href={`/api/challenges/${active.slug}/artwork?format=feed`}
                    download={`${active.slug}-feed-1x1.png`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    <ImageIcon size={13} /> Download 1:1 Feed PNG
                  </a>
                </div>
              </div>

              {/* Social Copy Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { key: "whatsapp_group", title: "WhatsApp Group Copy", wa: true },
                  { key: "whatsapp_channel", title: "WhatsApp Channel Copy", wa: true },
                  { key: "instagram_caption", title: "Instagram Caption + Poll Suggestion" },
                  { key: "facebook_post", title: "Facebook Post Copy" },
                  { key: "reveal_post", title: "Stage 2: Answer Reveal Post", wa: true },
                ].map((box) => {
                  const text =
                    box.key === "instagram_caption"
                      ? `${active.social_copy?.instagram_caption || ""}\n\n${active.social_copy?.instagram_poll || ""}`
                      : active.social_copy?.[box.key] || "";
                  return (
                    <div
                      key={box.key}
                      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-extrabold text-slate-900">{box.title}</h3>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(box.key, text)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black text-white text-[11px] font-bold cursor-pointer"
                          >
                            {copiedKey === box.key ? <Check size={12} /> : <Copy size={12} />}
                            {copiedKey === box.key ? "Copied" : "Copy"}
                          </button>
                          {box.wa && (
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                            >
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 font-sans max-h-40 overflow-y-auto">
                        {text}
                      </pre>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
              Select or generate a micro-challenge draft to preview and share.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
