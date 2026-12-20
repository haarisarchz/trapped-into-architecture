"use client";

import { useRef, useState } from "react";
import { toBlob, toPng } from "html-to-image";
import {
  X,
  Download,
  Share2,
  Copy,
  Check,
  Sparkles,
  CheckCircle2,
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
  if (url.includes("nirf-rankings")) return "INSTITUTIONS • NIRF RANKINGS";
  if (url.includes("compare-institutions")) return "INSTITUTIONS • COMPARE";
  if (url.includes("institutions")) return "INSTITUTIONS DIRECTORY";
  if (url.includes("quizzes")) return "ARCHITECTURE QUIZZES";
  if (url.includes("companies")) return "STUDIOS & COMPANIES";
  if (url.includes("post-a-job") || url.includes("jobs")) return "JOBS & CAREERS";
  if (url.includes("landmarks") || url.includes("exams")) return "NATA & GATE GUIDES";
  if (url.includes("subscriptions")) return "JOB ALERTS";
  return (item.category || "PLATFORM UPDATE").toUpperCase();
}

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

  if (!isOpen) return null;

  const sectionLabel = getSectionLabel(item);
  const shortPath = item.link_url
    ? `trappedintoarchitecture.com${item.link_url}`
    : "trappedintoarchitecture.com/news-feed";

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
        // Fallback to download + copy caption
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = `ti2a-${(item.id || "update").slice(0, 24)}.png`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        try {
          await navigator.clipboard.writeText(captionText);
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

        {/* Visual Preview Container (scaled cleanly for screen) */}
        <div className="w-full aspect-square rounded-2xl overflow-hidden border border-gray-200 shadow-inner bg-[#0b0f17] relative mb-4">
          <div
            className="origin-top-left"
            style={{
              width: "1080px",
              height: "1080px",
              transform: "scale(var(--preview-scale, 0.45))",
            }}
          >
            {/* Note: CSS container below handles responsive scaling via wrapper */}
          </div>

          {/* Responsive Scaled Preview */}
          <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-6 bg-gradient-to-br from-[#0b0f17] via-[#111827] to-[#000000] text-white">
            <div className="w-full h-full flex flex-col justify-between p-4 sm:p-6 rounded-2xl border border-white/15 bg-white/[0.03]">
              {/* Top Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src="/logo.png"
                    alt="TI2A"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white p-1 object-contain"
                  />
                  <div>
                    <div className="text-[11px] sm:text-xs font-black tracking-wide text-white">
                      TRAPPED INTO ARCHITECTURE
                    </div>
                    <div className="text-[9px] text-amber-400 font-bold tracking-wider uppercase">
                      {sectionLabel}
                    </div>
                  </div>
                </div>
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-400 text-black shrink-0">
                  New Update
                </span>
              </div>

              {/* Center Safe Zone */}
              <div className="my-auto py-3 space-y-2.5">
                <h4 className="text-lg sm:text-2xl font-black leading-tight text-white">
                  {item.title}
                </h4>
                <p className="text-xs sm:text-sm text-gray-300 leading-relaxed line-clamp-3">
                  {item.summary}
                </p>
                {item.feature_highlights && item.feature_highlights.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {item.feature_highlights.slice(0, 3).map((h, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 text-[11px] sm:text-xs text-gray-200 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5"
                      >
                        <CheckCircle2 size={13} className="text-amber-400 shrink-0" />
                        <span className="truncate">
                          <strong className="text-white">{h.feature}:</strong> {h.desc}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Footer */}
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/15 text-[10px] sm:text-xs">
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-bold truncate">
                  <Globe size={12} className="shrink-0" />
                  <span className="truncate">{shortPath}</span>
                </span>
                <span className="font-black text-black bg-white px-2.5 py-1 rounded-lg shrink-0">
                  Explore Now →
                </span>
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
            {/* Inner Framed Card (generous safe margin for 16:9 / 4:5 / 1:1 crops) */}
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
                    <div style={{ fontSize: "18px", fontWeight: 800, color: "#fbbf24", letterSpacing: "0.08em", marginTop: "4px" }}>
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
                  New Update
                </div>
              </div>

              {/* Center Safe Content */}
              <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: "24px" }}>
                <div style={{ fontSize: "46px", fontWeight: 900, lineHeight: 1.15, color: "#ffffff" }}>
                  {item.title}
                </div>
                <div style={{ fontSize: "24px", lineHeight: 1.5, color: "#d1d5db" }}>
                  {item.summary}
                </div>
                {item.feature_highlights && item.feature_highlights.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "8px" }}>
                    {item.feature_highlights.slice(0, 3).map((h, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "14px",
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid rgba(255,255,255,0.12)",
                          borderRadius: "18px",
                          padding: "16px 22px",
                          fontSize: "21px",
                          color: "#e5e7eb",
                        }}
                      >
                        <span style={{ color: "#fbbf24", fontWeight: 900 }}>✓</span>
                        <span>
                          <strong style={{ color: "#ffffff" }}>{h.feature}:</strong> {h.desc}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom URL Footer */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: "28px",
                  borderTop: "2px solid rgba(255,255,255,0.15)",
                }}
              >
                <div style={{ fontSize: "22px", fontWeight: 800, color: "#fcd34d" }}>
                  🌐 {shortPath}
                </div>
                <div
                  style={{
                    background: "#ffffff",
                    color: "#000000",
                    fontSize: "20px",
                    fontWeight: 900,
                    padding: "14px 28px",
                    borderRadius: "14px",
                  }}
                >
                  Explore Now →
                </div>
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
