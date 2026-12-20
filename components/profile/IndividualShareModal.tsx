"use client";

import { useEffect, useRef, useState } from "react";
import { toBlob, toPng } from "html-to-image";
import {
  X,
  Link2,
  Copy,
  Image as ImageIcon,
  Download,
  Check,
  MessageCircle,
  Share2,
} from "lucide-react";
import { BadgeTier } from "@/utils/profileCompletion";

interface IndividualShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  isOwner: boolean;
  badgeTier: BadgeTier;
}

const GOLD_OR_HIGHER: BadgeTier[] = ["gold", "platinum", "diamond"];

export default function IndividualShareModal({
  isOpen,
  onClose,
  user,
  isOwner,
  badgeTier,
}: IndividualShareModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canShareImage, setCanShareImage] = useState(false);

  const isGoldPlus = GOLD_OR_HIGHER.includes(badgeTier);

  useEffect(() => {
    if (!isOpen || !isGoldPlus) {
      setCanShareImage(false);
      return;
    }
    if (isOwner) {
      setCanShareImage(true);
      return;
    }
    try {
      const userStr = localStorage.getItem("currentUser");
      if (!userStr) {
        setCanShareImage(false);
        return;
      }
      const current = JSON.parse(userStr);
      const role = String(current?.role || "").toLowerCase();
      setCanShareImage(role === "ceo" || role === "super_admin");
    } catch {
      setCanShareImage(false);
    }
  }, [isOpen, isGoldPlus, isOwner]);

  if (!isOpen) return null;

  const displayName = user.fullName || user.full_name || user.name || user.username;
  const position = user.headline || user.designation || user.role_title || user.profession || "";
  const location = [user.city, user.state].filter(Boolean).join(", ") || user.location || "";
  const avatarUrl = user.avatarUrl || user.avatar_url || user.profile_image || null;

  const tierLabel =
    badgeTier === "diamond"
      ? "★ Diamond Tier Member"
      : badgeTier === "platinum"
        ? "★ Platinum Tier Member"
        : "★ Gold Tier Member";

  const profileUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/profile/${user.username}`
      : `https://www.trappedintoarchitecture.com/profile/${user.username}`;

  const shareText = `I have officially joined Trapped Into Architecture! Check out my profile: ${profileUrl}`;

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleShareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${displayName} — Trapped Into Architecture`,
          text: `Check out ${displayName}'s profile on Trapped Into Architecture`,
          url: profileUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(profileUrl);
    flash("Profile link copied!");
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(shareText);
    flash("Welcome text copied!");
  };

  const handleCopyImage = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true);
    try {
      const blob = await toBlob(cardRef.current, { pixelRatio: 2, cacheBust: true });
      if (!blob) throw new Error("Failed to render image");
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      flash("Card image copied to clipboard!");
    } catch {
      flash("Copy image not supported in this browser — use Share as Image.");
    } finally {
      setBusy(false);
    }
  };

  const handleShareAsImage = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `${user.username}-ti2a-welcome.png`, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${displayName} — Trapped Into Architecture`,
          text: shareText,
        });
        return;
      }

      const link = document.createElement("a");
      link.download = `${user.username}-ti2a-welcome.png`;
      link.href = dataUrl;
      link.click();
      flash("Image downloaded!");
    } catch {
      flash("Could not generate image.");
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsApp = () => {
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareText)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleFacebook = () => {
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(profileUrl)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleInstagram = async () => {
    await navigator.clipboard.writeText(shareText);
    await handleShareAsImage();
    flash("Caption copied & image saved for Instagram!");
  };

  const initials = String(displayName)
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-3xl ${canShareImage ? "max-w-3xl" : "max-w-md"} w-full p-5 sm:p-6 shadow-2xl border border-stone-200 my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Share Profile</h2>
            <p className="text-xs text-stone-500">
              {canShareImage
                ? "Share link, copy text, or export your 4:5 welcome card"
                : "Share profile link or copy caption"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-stone-100 text-stone-500 hover:text-slate-900 transition cursor-pointer"
            aria-label="Close share modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={`grid grid-cols-1 ${canShareImage ? "md:grid-cols-2" : ""} gap-6 items-center`}>
          {/* OPTION 3: COMPACT EDITORIAL (FOREST + SLATE) */}
          {canShareImage && (
            <div className="flex justify-center">
              <div
                ref={cardRef}
                className="w-full max-w-[320px] aspect-[4/5] rounded-3xl bg-slate-900 text-white flex flex-col overflow-hidden shadow-lg border border-emerald-800"
              >
                <div className="flex-[7] p-5 flex flex-col items-center justify-center text-center bg-emerald-950 border-b border-emerald-800">
                  <span className="px-3 py-0.5 rounded-full bg-amber-400 text-emerald-950 text-[9px] font-extrabold uppercase tracking-wider mb-3">
                    {tierLabel}
                  </span>

                  <div className="w-[76px] h-[76px] rounded-full bg-emerald-900 border-2 border-amber-400 flex items-center justify-center text-xl font-black text-amber-300 mb-3 overflow-hidden shadow-md">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        crossOrigin="anonymous"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>

                  <h3 className="text-lg font-black text-white tracking-tight leading-snug line-clamp-1">
                    {displayName}
                  </h3>
                  {position && (
                    <p className="text-[11px] font-semibold text-emerald-200 mt-1 line-clamp-1">
                      {position}
                    </p>
                  )}
                  {location && (
                    <p className="text-[11px] font-semibold text-emerald-300/90 mt-0.5 line-clamp-1">
                      📍 {location}
                    </p>
                  )}

                  <div className="mt-3.5 flex items-center justify-center gap-2 px-3 py-1.5 rounded-full bg-emerald-900/80 border border-emerald-800">
                    <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                      <img
                        src="/logo.png"
                        alt="Ti2A"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-[10px] text-emerald-100">
                      Joined <strong className="text-white">Trapped Into Architecture</strong>
                    </span>
                  </div>
                </div>

                <div className="flex-[3] p-3.5 bg-slate-900 text-white flex flex-col justify-between">
                  <div className="grid grid-cols-4 gap-1 text-center">
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-emerald-400">469+</div><div className="text-[7px] text-slate-300">Jobs</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-emerald-400">84+</div><div className="text-[7px] text-slate-300">Internships</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black">209+</div><div className="text-[7px] text-slate-300">Studios Listed</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-red-400">Quizzes</div><div className="text-[7px] text-slate-300">Arena</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black">Courses</div><div className="text-[7px] text-slate-300">Learning</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black">Colleges</div><div className="text-[7px] text-slate-300">COA List</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black">Seminars</div><div className="text-[7px] text-slate-300">Events</div></div>
                    <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black">Resources</div><div className="text-[7px] text-slate-300">Exam Prep</div></div>
                  </div>
                  <div className="bg-red-600 text-white rounded-lg px-3 py-1.5 flex items-center justify-between text-[9px] font-extrabold">
                    <span>Create your architect profile</span>
                    <span>trappedintoarchitecture.com →</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SHARE ACTIONS */}
          <div className="flex flex-col gap-2.5">
            {statusMsg && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <Check size={14} /> {statusMsg}
              </div>
            )}

            <button
              onClick={handleShareLink}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition cursor-pointer"
            >
              <span className="flex items-center gap-2.5"><Link2 size={16} /> Share Link</span>
              <span className="text-xs text-slate-300">Copy / Native</span>
            </button>

            <button
              onClick={handleCopyText}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-900 text-sm font-bold transition cursor-pointer"
            >
              <span className="flex items-center gap-2.5"><Copy size={16} /> Copy Text</span>
              <span className="text-xs text-stone-500">Caption + URL</span>
            </button>

            {canShareImage && (
              <>
                <button
                  onClick={handleCopyImage}
                  disabled={busy}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-900 text-sm font-bold transition cursor-pointer disabled:opacity-50"
                >
                  <span className="flex items-center gap-2.5"><ImageIcon size={16} /> Copy Image</span>
                  <span className="text-xs text-stone-500">PNG Clipboard</span>
                </button>

                <button
                  onClick={handleShareAsImage}
                  disabled={busy}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition cursor-pointer disabled:opacity-50"
                >
                  <span className="flex items-center gap-2.5"><Download size={16} /> Share as Image</span>
                  <span className="text-xs text-emerald-100">PNG / Story</span>
                </button>
              </>
            )}

            <div className="pt-2 border-t border-stone-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                Share directly to
              </div>
              <div className={`grid ${canShareImage ? "grid-cols-3" : "grid-cols-2"} gap-2`}>
                <button
                  onClick={handleWhatsApp}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition cursor-pointer"
                >
                  <MessageCircle size={16} />
                  WhatsApp
                </button>
                <button
                  onClick={handleFacebook}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold transition cursor-pointer"
                >
                  <Share2 size={16} />
                  Facebook
                </button>
                {canShareImage && (
                  <button
                    onClick={handleInstagram}
                    disabled={busy}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    <ImageIcon size={16} />
                    Instagram
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
