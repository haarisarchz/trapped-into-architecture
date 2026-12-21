"use client";

import { useRef, useState } from "react";
import { toBlob, toPng } from "html-to-image";
import {
  X,
  Download,
  Share2,
  Copy,
  Check,
  Globe,
} from "lucide-react";
import type { FeedItem } from "./NewsFeedCard";

interface NewsFeedShareImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: FeedItem;
  shareUrl: string;
  captionText: string;
}

function getSectionLabel(item: FeedItem): string {
  const url = (item.link_url || "").toLowerCase();
  if (url.includes("nirf-rankings")) return "🏛️ INSTITUTIONS • NIRF RANKINGS";
  if (url.includes("compare-institutions")) return "⚖️ INSTITUTIONS • COMPARE";
  if (url.includes("institutions")) return "🏛️ INSTITUTIONS DIRECTORY";
  if (url.includes("quizzes")) return "🏆 ARCHITECTURE QUIZZES";
  if (url.includes("companies")) return "🏢 STUDIOS & COMPANIES";
  if (url.includes("post-a-job") || url.includes("jobs")) return "💼 JOBS & CAREERS";
  if (url.includes("landmarks") || url.includes("exams")) return "📚 NATA & GATE GUIDES";
  if (url.includes("subscriptions")) return "🔔 JOB ALERTS";
  return `✨ ${(item.category || "PLATFORM UPDATE").toUpperCase()}`;
}

const POINT_EMOJIS = ["📌", "🗺️", "⚖️", "✅"];

const PLATFORM_SECTIONS = [
  "💼 Jobs",
  "🎓 Internships",
  "🏢 Studios",
  "🏛️ Colleges",
  "🏆 Quizzes",
  "📚 Exams",
];

interface QuizTeaserPreset {
  id: string;
  label: string;
  question: string;
  options: { key: string; text: string }[];
}

const QUIZ_TEASER_PRESETS: QuizTeaserPreset[] = [
  {
    id: "chandigarh",
    label: "Le Corbusier",
    question: "Which Indian city's Capitol Complex was designed by Le Corbusier?",
    options: [
      { key: "A", text: "Gandhinagar" },
      { key: "B", text: "Chandigarh" },
      { key: "C", text: "Navi Mumbai" },
      { key: "D", text: "Bhubaneswar" },
    ],
  },
  {
    id: "fallingwater",
    label: "Fallingwater",
    question: "Who designed the iconic Fallingwater residence in Pennsylvania?",
    options: [
      { key: "A", text: "Mies van der Rohe" },
      { key: "B", text: "Frank Lloyd Wright" },
      { key: "C", text: "Louis Kahn" },
      { key: "D", text: "Alvar Aalto" },
    ],
  },
  {
    id: "lotus",
    label: "Lotus Temple",
    question: "Which architectural style is the Lotus Temple in New Delhi known for?",
    options: [
      { key: "A", text: "Brutalist" },
      { key: "B", text: "Expressionist" },
      { key: "C", text: "Art Deco" },
      { key: "D", text: "Minimalist" },
    ],
  },
];

export default function NewsFeedShareImageModal({
  isOpen,
  onClose,
  item,
  shareUrl,
  captionText,
}: NewsFeedShareImageModalProps) {
  const exportCardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(QUIZ_TEASER_PRESETS[0].id);

  if (!isOpen) return null;

  const isQuizPost =
    (item.link_url || "").toLowerCase().includes("quizzes") ||
    (item.category || "").toLowerCase().includes("quiz");
  const activeQuizPreset =
    QUIZ_TEASER_PRESETS.find((p) => p.id === selectedPresetId) || QUIZ_TEASER_PRESETS[0];

  const sectionLabel = getSectionLabel(item);
  const highlights = (item.feature_highlights || []).slice(0, 3);

  const showTempStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleDownloadPng = async () => {
    if (!exportCardRef.current || busy) return;
    try {
      setBusy(true);
      const dataUrl = await toPng(exportCardRef.current, {
        width: 1080,
        height: 1080,
        pixelRatio: 1,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `ti2a-${(item.id || "update").slice(0, 24)}.png`;
      link.href = dataUrl;
      link.click();
      showTempStatus("1080×1080 PNG downloaded!");
    } catch (err) {
      console.error("Failed to generate image:", err);
      showTempStatus("Could not generate image. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleNativeShareImage = async () => {
    if (!exportCardRef.current || busy) return;
    try {
      setBusy(true);
      const blob = await toBlob(exportCardRef.current, {
        width: 1080,
        height: 1080,
        pixelRatio: 1,
        cacheBust: true,
      });
      if (!blob) throw new Error("Blob generation failed");

      const file = new File([blob], `ti2a-update.png`, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: item.title,
          text: captionText,
        });
        showTempStatus("Shared!");
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = `ti2a-${(item.id || "update").slice(0, 24)}.png`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        try {
          await navigator.clipboard.writeText(`${captionText}\n${shareUrl}`);
        } catch {}
        showTempStatus("PNG downloaded & caption copied!");
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Share image error:", err);
        showTempStatus("Downloaded/fallback ready.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(`${captionText}\n${shareUrl}`);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-gray-200 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-gray-950">
              Share as Universal Image (1080×1080)
            </h3>
            <p className="text-xs text-gray-500">
              Crop-safe for WhatsApp, Instagram, LinkedIn &amp; X.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Quiz Teaser Preset Selector */}
        {isQuizPost && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-gray-500 mr-1">
              Teaser Question:
            </span>
            {QUIZ_TEASER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedPresetId(preset.id)}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition cursor-pointer ${
                  selectedPresetId === preset.id
                    ? "bg-amber-400 text-black border-amber-500"
                    : "bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* Visual Preview Container */}
        <div className="w-full aspect-square rounded-2xl overflow-hidden border border-gray-200 shadow-inner bg-[#0b0f17] relative mb-4">
          <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-6 bg-gradient-to-br from-[#0b0f17] via-[#111827] to-[#000000] text-white">
            <div className="w-full h-full flex flex-col justify-between p-4 sm:p-6 rounded-2xl border border-white/15 bg-white/[0.03]">
              {/* Top Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/logo.png"
                    alt="TI2A"
                    className="w-9 h-9 rounded-lg bg-white p-1 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] sm:text-xs font-black tracking-wide text-white truncate">
                      TRAPPED INTO ARCHITECTURE
                    </div>
                    <div className="text-[9px] sm:text-[10px] text-amber-400 font-bold tracking-wider uppercase truncate">
                      {sectionLabel}
                    </div>
                  </div>
                </div>
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-400 text-black shrink-0">
                  {isQuizPost ? "⚡ Live Now" : "✨ New"}
                </span>
              </div>

              {/* Center Safe Zone */}
              {isQuizPost ? (
                <div className="my-auto py-1.5 space-y-2.5">
                  <h4 className="text-base sm:text-xl font-black leading-tight text-white">
                    {item.title}
                  </h4>

                  {/* Sample Interactive Quiz Question Card */}
                  <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/10 via-white/[0.05] to-white/[0.02] p-3 sm:p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-300">
                        🎯 Sample Question
                      </span>
                      <span className="text-[9px] sm:text-[10px] font-bold text-gray-300 bg-white/10 px-2 py-0.5 rounded-full">
                        15 Qs • Free
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-bold text-white leading-snug">
                      {activeQuizPreset.question}
                    </p>

                    <div className="grid grid-cols-2 gap-1.5">
                      {activeQuizPreset.options.map((opt) => (
                        <div
                          key={opt.key}
                          className="flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1.5 text-[10px] sm:text-xs font-semibold text-gray-100"
                        >
                          <span className="w-4 h-4 rounded-md bg-amber-400 text-black font-black text-[9px] flex items-center justify-center shrink-0">
                            {opt.key}
                          </span>
                          <span className="truncate">{opt.text}</span>
                        </div>
                      ))}
                    </div>

                    <div className="text-[9px] sm:text-[10px] font-bold text-amber-200 text-center pt-0.5">
                      ❓ Think you know? Play this week&apos;s quiz &amp; claim #1!
                    </div>
                  </div>

                  {/* Competitive FOMO Strip */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-[9px] sm:text-[10px] font-bold text-gray-200">
                    <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/10">🥇 Live Leaderboard</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/10">⏱️ Beat the Clock</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/10">🎖️ Shareable Scorecard</span>
                  </div>
                </div>
              ) : (
                <div className="my-auto py-2 space-y-3">
                  <h4 className="text-lg sm:text-2xl font-black leading-tight text-white">
                    {item.title}
                  </h4>

                  {highlights.length > 0 && (
                    <div className="space-y-2">
                      {highlights.map((h, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 text-xs sm:text-sm text-gray-200 bg-white/5 border border-white/10 rounded-xl px-3 py-2"
                        >
                          <span className="shrink-0">{POINT_EMOJIS[i % POINT_EMOJIS.length]}</span>
                          <span className="leading-snug">
                            <strong className="text-white">{h.feature}</strong>
                            <span className="text-gray-300"> — {h.desc}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom: Website Name + CTA / Section Icons */}
              <div className="pt-2.5 border-t border-white/15 space-y-1.5">
                {isQuizPost ? (
                  <>
                    <div className="text-center text-[10px] sm:text-xs font-black uppercase tracking-wider text-black bg-amber-400 rounded-lg py-1 px-2">
                      Play This Week&apos;s Quiz — Link in Next Status 👇
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-[10px] sm:text-xs font-black text-amber-300">
                      <Globe size={12} className="shrink-0" />
                      <span>www.trappedintoarchitecture.com/quizzes</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black text-amber-300">
                      <Globe size={14} className="shrink-0" />
                      <span>www.trappedintoarchitecture.com</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-[9px] sm:text-[10px] font-bold text-gray-300">
                      {PLATFORM_SECTIONS.map((sec) => (
                        <span
                          key={sec}
                          className="px-2 py-0.5 rounded-full bg-white/10 border border-white/10 whitespace-nowrap"
                        >
                          {sec}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Hidden Full-Resolution 1080x1080 Export Canvas Node */}
        <div
          style={{
            position: "fixed",
            left: "-9999px",
            top: "-9999px",
            width: "1080px",
            height: "1080px",
            pointerEvents: "none",
          }}
        >
          <div
            ref={exportCardRef}
            style={{
              width: "1080px",
              height: "1080px",
              background: "linear-gradient(145deg, #0b0f17 0%, #111827 55%, #000000 100%)",
              color: "#ffffff",
              padding: "72px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
              boxSizing: "border-box",
            }}
          >
            {/* Inner Framed Card */}
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "40px",
                border: "2px solid rgba(255,255,255,0.16)",
                background: "rgba(255,255,255,0.03)",
                padding: "56px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxSizing: "border-box",
              }}
            >
              {/* Top Brand + Section */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                  <img
                    src="/logo.png"
                    alt="TI2A"
                    style={{
                      width: "84px",
                      height: "84px",
                      borderRadius: "18px",
                      background: "#ffffff",
                      padding: "8px",
                      objectFit: "contain",
                    }}
                  />
                  <div>
                    <div style={{ fontSize: "24px", fontWeight: 900, letterSpacing: "0.04em", color: "#ffffff" }}>
                      TRAPPED INTO ARCHITECTURE
                    </div>
                    <div style={{ fontSize: "19px", fontWeight: 800, color: "#fbbf24", letterSpacing: "0.06em", marginTop: "4px" }}>
                      {sectionLabel}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    background: "#fbbf24",
                    color: "#000000",
                    fontSize: "18px",
                    fontWeight: 900,
                    padding: "12px 24px",
                    borderRadius: "9999px",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                  }}
                >
                  {isQuizPost ? "⚡ Live Now" : "✨ New"}
                </div>
              </div>

              {/* Center Safe Content */}
              {isQuizPost ? (
                <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: "22px" }}>
                  <div style={{ fontSize: "42px", fontWeight: 900, lineHeight: 1.15, color: "#ffffff" }}>
                    {item.title}
                  </div>

                  {/* Sample Quiz Question Box */}
                  <div
                    style={{
                      borderRadius: "24px",
                      border: "2px solid rgba(251, 191, 36, 0.35)",
                      background: "linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(255, 255, 255, 0.04) 100%)",
                      padding: "28px 32px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "20px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "18px", fontWeight: 900, color: "#fcd34d", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                        🎯 Sample Question
                      </span>
                      <span style={{ fontSize: "17px", fontWeight: 700, color: "#e5e7eb", background: "rgba(255,255,255,0.1)", padding: "6px 16px", borderRadius: "9999px" }}>
                        15 Qs • Free
                      </span>
                    </div>

                    <div style={{ fontSize: "28px", fontWeight: 800, lineHeight: 1.3, color: "#ffffff" }}>
                      {activeQuizPreset.question}
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                      {activeQuizPreset.options.map((opt) => (
                        <div
                          key={opt.key}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            background: "rgba(255,255,255,0.09)",
                            border: "1px solid rgba(255,255,255,0.16)",
                            borderRadius: "16px",
                            padding: "14px 18px",
                            fontSize: "21px",
                            fontWeight: 700,
                            color: "#f3f4f6",
                          }}
                        >
                          <span
                            style={{
                              width: "34px",
                              height: "34px",
                              borderRadius: "10px",
                              background: "#fbbf24",
                              color: "#000000",
                              fontSize: "18px",
                              fontWeight: 900,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            {opt.key}
                          </span>
                          <span>{opt.text}</span>
                        </div>
                      ))}
                    </div>

                    <div style={{ fontSize: "19px", fontWeight: 800, color: "#fde68a", textAlign: "center", paddingTop: "4px" }}>
                      ❓ Think you know? Play this week&apos;s quiz &amp; claim #1!
                    </div>
                  </div>

                  {/* FOMO Strip */}
                  <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
                    {["🥇 Live Leaderboard", "⏱️ Beat the Clock", "🎖️ Shareable Scorecard"].map((tag) => (
                      <span
                        key={tag}
                        style={{
                          fontSize: "18px",
                          fontWeight: 700,
                          color: "#e5e7eb",
                          background: "rgba(255,255,255,0.09)",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: "9999px",
                          padding: "8px 18px",
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: "28px" }}>
                  <div style={{ fontSize: "48px", fontWeight: 900, lineHeight: 1.15, color: "#ffffff" }}>
                    {item.title}
                  </div>

                  {highlights.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {highlights.map((h, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "16px",
                            background: "rgba(255,255,255,0.06)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            borderRadius: "20px",
                            padding: "20px 24px",
                            fontSize: "23px",
                            lineHeight: 1.4,
                            color: "#e5e7eb",
                          }}
                        >
                          <span style={{ fontSize: "24px" }}>{POINT_EMOJIS[i % POINT_EMOJIS.length]}</span>
                          <span>
                            <strong style={{ color: "#ffffff" }}>{h.feature}</strong>
                            <span style={{ color: "#d1d5db" }}> — {h.desc}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Website Name + CTA / Section Icons */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "14px",
                  paddingTop: "24px",
                  borderTop: "2px solid rgba(255,255,255,0.15)",
                }}
              >
                {isQuizPost ? (
                  <>
                    <div
                      style={{
                        width: "100%",
                        textAlign: "center",
                        background: "#fbbf24",
                        color: "#000000",
                        fontSize: "21px",
                        fontWeight: 900,
                        letterSpacing: "0.04em",
                        textTransform: "uppercase",
                        padding: "12px 20px",
                        borderRadius: "14px",
                      }}
                    >
                      Play This Week&apos;s Quiz — Link in Next Status 👇
                    </div>
                    <div style={{ fontSize: "24px", fontWeight: 900, color: "#fcd34d", letterSpacing: "0.02em" }}>
                      🌐 www.trappedintoarchitecture.com/quizzes
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: "26px", fontWeight: 900, color: "#fcd34d", letterSpacing: "0.02em" }}>
                      🌐 www.trappedintoarchitecture.com
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px" }}>
                      {PLATFORM_SECTIONS.map((sec) => (
                        <span
                          key={sec}
                          style={{
                            fontSize: "17px",
                            fontWeight: 700,
                            color: "#e5e7eb",
                            background: "rgba(255,255,255,0.1)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            borderRadius: "9999px",
                            padding: "6px 14px",
                          }}
                        >
                          {sec}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div className="mb-3 text-center text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3">
            {statusMsg}
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleNativeShareImage}
            disabled={busy}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition cursor-pointer disabled:opacity-50"
          >
            <Share2 size={14} />
            <span>{busy ? "Generating..." : "Share Image"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={busy}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-400 text-black text-xs font-black hover:bg-amber-300 transition cursor-pointer disabled:opacity-50"
          >
            <Download size={14} />
            <span>Download PNG</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCaption}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gray-100 text-gray-900 text-xs font-bold hover:bg-gray-200 transition cursor-pointer"
          >
            {copiedCaption ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            <span>{copiedCaption ? "Copied!" : "Copy Caption"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
