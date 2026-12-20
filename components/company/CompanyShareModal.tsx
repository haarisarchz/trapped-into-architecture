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

interface CompanyShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  slug: string;
  companyName: string;
  location?: string;
  logoUrl?: string | null;
  isClaimed?: boolean;
  claimedBy?: string | null;
}

export default function CompanyShareModal({
  isOpen,
  onClose,
  slug,
  companyName,
  location,
  logoUrl,
  isClaimed,
  claimedBy,
}: CompanyShareModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canShareImage, setCanShareImage] = useState(false);

  useEffect(() => {
    if (!isOpen || !isClaimed) {
      setCanShareImage(false);
      return;
    }
    try {
      const userStr = localStorage.getItem("currentUser");
      if (!userStr) {
        setCanShareImage(false);
        return;
      }
      const user = JSON.parse(userStr);
      const role = String(user?.role || "").toLowerCase();
      const isCeoOrSuperAdmin = role === "ceo" || role === "super_admin";
      const isOwner = Boolean(claimedBy && user?.id && user.id === claimedBy);
      setCanShareImage(isCeoOrSuperAdmin || isOwner);
    } catch {
      setCanShareImage(false);
    }
  }, [isOpen, isClaimed, claimedBy]);

  if (!isOpen) return null;

  const profileUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/companies/${slug}`
      : `https://www.trappedintoarchitecture.com/companies/${slug}`;

  const shareText = `${companyName}${location ? ` (${location})` : ""} has officially joined the Trapped Into Architecture community! Check out their studio profile: ${profileUrl}`;

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleShareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: companyName,
          text: `Check out ${companyName} on Trapped Into Architecture`,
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
      flash("Copy image not supported in this browser — use Download PNG.");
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
      const file = new File([blob], `${slug}-ti2a-welcome.png`, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${companyName} — Trapped Into Architecture`,
          text: shareText,
        });
        return;
      }

      const link = document.createElement("a");
      link.download = `${slug}-ti2a-welcome.png`;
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

  const initials = companyName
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
            <h2 className="text-lg font-extrabold text-slate-900">Share Studio Profile</h2>
            <p className="text-xs text-stone-500">
              {canShareImage
                ? "Share link, copy text, or export the 4:5 welcome card"
                : "Share studio link or copy caption"}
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
          {/* LIVE 4:5 WELCOME CARD PREVIEW (ONLY FOR CLAIMED OWNER / CEO / SUPER ADMIN) */}
          {canShareImage && (
          <div className="flex justify-center">
            <div
              ref={cardRef}
              className="w-full max-w-[320px] aspect-[4/5] rounded-3xl bg-[#F6F5F1] text-gray-900 flex flex-col overflow-hidden shadow-lg border border-stone-300"
            >
              <div className="flex-[7] p-5 flex flex-col items-center justify-center text-center bg-white border-b border-stone-200">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="w-[72px] h-[72px] rounded-full bg-[#F6F5F1] border border-stone-200 flex items-center justify-center p-2.5 overflow-hidden">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={companyName}
                        crossOrigin="anonymous"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-base font-black text-slate-900">{initials}</span>
                    )}
                  </div>
                  <span className="w-6 h-6 rounded-full bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center text-xs font-black">
                    +
                  </span>
                  <div className="w-[72px] h-[72px] rounded-full bg-white border border-stone-200 flex items-center justify-center p-3 overflow-hidden">
                    <img
                      src="/logo.png"
                      alt="Trapped Into Architecture"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                <span className="px-3 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold uppercase tracking-wider mb-2.5">
                  {isClaimed ? "Officially Claimed Studio" : "Featured Studio on Ti2A"}
                </span>
                <h3 className="text-lg font-black text-slate-900 tracking-tight leading-snug line-clamp-2">
                  {companyName}
                </h3>
                {location && (
                  <p className="text-[11px] font-semibold text-stone-600 mt-1">📍 {location}</p>
                )}
                <p className="text-[11px] text-stone-600 mt-2.5 max-w-[230px] leading-relaxed">
                  Has officially joined the <strong className="text-slate-900">Trapped Into Architecture</strong> community.
                </p>
              </div>

              <div className="flex-[3] p-3.5 bg-slate-900 text-white flex flex-col justify-between">
                <div className="grid grid-cols-4 gap-1 text-center">
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-emerald-400">469+</div><div className="text-[7px] text-slate-300">Jobs</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-emerald-400">84+</div><div className="text-[7px] text-slate-300">Internships</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-white">209+</div><div className="text-[7px] text-slate-300">Studios Listed</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-red-400">Quizzes</div><div className="text-[7px] text-slate-300">Arena</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-white">Courses</div><div className="text-[7px] text-slate-300">Learning</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-white">Colleges</div><div className="text-[7px] text-slate-300">COA List</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-white">Seminars</div><div className="text-[7px] text-slate-300">Events</div></div>
                  <div className="bg-slate-800 rounded-md py-1 px-0.5"><div className="text-[10px] font-black text-white">Resources</div><div className="text-[7px] text-slate-300">Exam Prep</div></div>
                </div>
                <div className="bg-red-600 text-white rounded-lg px-3 py-1.5 flex items-center justify-between text-[9px] font-extrabold">
                  <span>Register your studio / profile</span>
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
