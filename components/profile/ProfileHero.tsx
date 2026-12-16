"use client";

import React, { useState, useEffect } from "react";
import {
  Heart,
  Sparkles,
  ShieldCheck,
  Briefcase,
  Camera,
  Building2,
  Share2,
  Copy,
  Check,
  Trophy,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getBadgeDetails, BadgeTier } from "@/utils/profileCompletion";

interface ProfileHeroProps {
  user: any;
  isOwner: boolean;
  totalExpFormatted: string;
  badgeTier: BadgeTier;
  isVip: boolean;
  quizStats?: any;
  onTabChange?: (tab: string) => void;
  onAvatarUpdate: (newUrl: string) => void;
}

export default function ProfileHero({
  user,
  isOwner,
  totalExpFormatted,
  badgeTier,
  isVip,
  quizStats,
  onTabChange,
  onAvatarUpdate,
}: ProfileHeroProps) {
  const [likesCount, setLikesCount] = useState<number>(user.likes_count || 0);
  const [hasLiked, setHasLiked] = useState<boolean>(false);
  const [likeLoading, setLikeLoading] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const handleCopyLink = () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/profile/${user.username}` : "";
    if (url) {
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/profile/${user.username}` : "";
    const title = `${user.fullName || user.username}'s Architecture Profile`;
    const text = `Explore ${user.fullName || user.username}'s architectural profile, portfolio, and experience on Trapped Into Architecture!`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch (e) {
        // User cancelled or unsupported
      }
    } else {
      handleCopyLink();
    }
  };

  // Helper to safely get the current logged in user's profile ID
  const getLoggedInUserId = async (): Promise<string | null> => {
    try {
      const stored = typeof window !== "undefined" ? localStorage.getItem("currentUser") : null;
      if (stored) {
        const u = JSON.parse(stored);
        if (u?.id) return u.id;
        if (u?.username || u?.email) {
          const { data } = await supabase
            .from("profiles")
            .select("id")
            .eq(u.username ? "username" : "email", u.username || u.email)
            .maybeSingle();
          if (data?.id) {
            localStorage.setItem("currentUser", JSON.stringify({ ...u, id: data.id }));
            return data.id;
          }
        }
      }
      const { data: authData } = await supabase.auth.getUser();
      return authData?.user?.id || null;
    } catch (e) {
      console.error("Error resolving logged in user ID:", e);
      return null;
    }
  };

  // Sync likesCount when user changes
  useEffect(() => {
    setLikesCount(user.likes_count || 0);
  }, [user.likes_count]);

  // Check if current visitor has liked this profile (localStorage cache + Supabase DB)
  useEffect(() => {
    const checkUserLike = async () => {
      if (!user?.id) return;

      const loggedInUserId = await getLoggedInUserId();

      // If user is on their own profile: Self-likes are strictly forbidden
      if (isOwner || (loggedInUserId && loggedInUserId === user.id)) {
        setHasLiked(false);

        // Clean up any historical self-like in database and local cache
        try {
          const localLiked = JSON.parse(localStorage.getItem("liked_profiles") || "[]");
          if (localLiked.includes(user.id)) {
            localStorage.setItem(
              "liked_profiles",
              JSON.stringify(localLiked.filter((id: string) => id !== user.id))
            );
          }

          await supabase
            .from("profile_likes")
            .delete()
            .eq("profile_id", user.id)
            .eq("user_id", user.id);

          // Get accurate non-self count
          const { count } = await supabase
            .from("profile_likes")
            .select("id", { count: "exact", head: true })
            .eq("profile_id", user.id);

          if (typeof count === "number" && count !== likesCount) {
            setLikesCount(count);
          }
        } catch (e) {}

        return;
      }

      // Check local cache for instant feedback
      try {
        const localLiked = JSON.parse(localStorage.getItem("liked_profiles") || "[]");
        if (Array.isArray(localLiked) && localLiked.includes(user.id)) {
          setHasLiked(true);
        }
      } catch (e) {}

      if (!loggedInUserId) return;

      try {
        const { data: likeRecord } = await supabase
          .from("profile_likes")
          .select("id")
          .eq("profile_id", user.id)
          .eq("user_id", loggedInUserId)
          .maybeSingle();

        if (likeRecord) {
          setHasLiked(true);
          const localLiked = JSON.parse(localStorage.getItem("liked_profiles") || "[]");
          if (!localLiked.includes(user.id)) {
            localStorage.setItem("liked_profiles", JSON.stringify([...localLiked, user.id]));
          }
        } else {
          const localLiked = JSON.parse(localStorage.getItem("liked_profiles") || "[]");
          if (localLiked.includes(user.id)) {
            localStorage.setItem(
              "liked_profiles",
              JSON.stringify(localLiked.filter((id: string) => id !== user.id))
            );
            setHasLiked(false);
          }
        }
      } catch (err) {
        console.error("Error checking profile like status:", err);
      }
    };

    checkUserLike();
  }, [user?.id, isOwner]);

  const handleToggleLike = async () => {
    if (likeLoading) return;

    const loggedInUserId = await getLoggedInUserId();
    if (!loggedInUserId) {
      alert("Please log in first to like this profile.");
      return;
    }

    // DISALLOW SELF-LIKE
    if (isOwner || loggedInUserId === user.id) {
      alert("You cannot like your own profile.");
      return;
    }

    setLikeLoading(true);

    try {
      if (hasLiked) {
        const { error } = await supabase
          .from("profile_likes")
          .delete()
          .eq("profile_id", user.id)
          .eq("user_id", loggedInUserId);

        if (!error) {
          setHasLiked(false);
          setLikesCount((prev) => Math.max(0, prev - 1));

          const localLiked = JSON.parse(localStorage.getItem("liked_profiles") || "[]");
          localStorage.setItem(
            "liked_profiles",
            JSON.stringify(localLiked.filter((id: string) => id !== user.id))
          );

          await supabase
            .from("profiles")
            .update({ likes_count: Math.max(0, (user.likes_count || likesCount) - 1) })
            .eq("id", user.id);
        }
      } else {
        const { error } = await supabase
          .from("profile_likes")
          .insert({ profile_id: user.id, user_id: loggedInUserId });

        if (!error) {
          setHasLiked(true);
          setLikesCount((prev) => prev + 1);

          const localLiked = JSON.parse(localStorage.getItem("liked_profiles") || "[]");
          if (!localLiked.includes(user.id)) {
            localStorage.setItem("liked_profiles", JSON.stringify([...localLiked, user.id]));
          }

          await supabase
            .from("profiles")
            .update({ likes_count: (user.likes_count || likesCount) + 1 })
            .eq("id", user.id);
        }
      }
    } catch (err) {
      console.error("Error toggling like:", err);
    } finally {
      setLikeLoading(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      let uploadedUrl = "";
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", "/profiles");
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        if (res.ok) {
          const data = await res.json();
          if (data.url) uploadedUrl = data.url;
        }
      } catch (e) {
        console.warn("Upload fallback:", e);
      }

      if (!uploadedUrl) {
        uploadedUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
      }

      onAvatarUpdate(uploadedUrl);
    } catch (err) {
      console.error("Error uploading photo:", err);
      alert("Failed to upload photo. Please try again.");
    } finally {
      setUploadingImage(false);
    }
  };

  const badge = getBadgeDetails(badgeTier, isVip);
  const avatarSrc = user.profileImage || user.avatar_url;

  return (
    <div
      className="bg-black text-white rounded-3xl shadow-lg border border-gray-800 p-6 md:p-8 mb-6 relative overflow-hidden"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
        backgroundSize: "28px 28px",
      }}
    >
      <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start justify-between relative z-10">
        {/* Left: Avatar & Main Info */}
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          {/* Avatar with optional VIP ring */}
          <div className="relative group shrink-0">
            <div
              className={`w-28 h-28 md:w-32 md:h-32 rounded-2xl overflow-hidden border-2 bg-gray-900 flex items-center justify-center shadow-xl ${
                isVip
                  ? "border-amber-400 ring-4 ring-amber-400/20"
                  : "border-white/20"
              }`}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user.fullName || user.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-4xl md:text-5xl">👤</span>
              )}
            </div>

            {isOwner && (
              <label
                className="absolute -bottom-2 -right-2 bg-white hover:bg-gray-200 text-black p-2 rounded-xl cursor-pointer shadow-md transition transform hover:scale-105 border border-gray-200"
                title="Change Profile Photo"
              >
                <Camera size={15} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                  disabled={uploadingImage}
                />
              </label>
            )}

            {uploadingImage && (
              <div className="absolute inset-0 bg-black/60 rounded-2xl flex items-center justify-center text-white text-xs font-semibold">
                Uploading...
              </div>
            )}
          </div>

          {/* User Details */}
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
                {user.fullName || user.displayName || user.username}
              </h1>

              {/* COA Verified Badge */}
              {user.coa_number && user.coa_is_active && (
                <span
                  className="inline-flex items-center gap-1 bg-white/10 text-white border border-white/20 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                  title={`Registered COA: ${user.coa_number}`}
                >
                  <ShieldCheck size={13} className="text-emerald-400" />
                  COA Verified
                </span>
              )}

              {/* VIP Status */}
              {isVip && (
                <span className="inline-flex items-center gap-1 bg-amber-400 text-black text-xs font-bold px-2.5 py-0.5 rounded-full shadow-sm">
                  <Sparkles size={12} />
                  VIP Member
                </span>
              )}
            </div>

            <p className="text-gray-400 text-sm font-medium mb-3">
              @{user.username}
            </p>

            {/* LinkedIn-style Tagline */}
            {user.tagline ? (
              <p className="text-sm md:text-base text-gray-200 font-medium mb-4 max-w-2xl leading-relaxed">
                {user.tagline}
              </p>
            ) : isOwner ? (
              <p className="text-sm italic text-gray-500 mb-4">
                Add a headline / tagline to stand out on the platform
              </p>
            ) : null}

            {/* Badges / Track / Experience Row */}
            <div className="flex flex-wrap items-center gap-2 text-xs">

              {/* User Track: Job Seeker, Student, Recruiter, Academician, Freelancer, Explorer */}
              {(() => {
                const getTrackBadge = (track: string) => {
                  switch (track) {
                    case "student":
                      return { label: "🎓 Architecture Student", style: "bg-blue-50 text-blue-700 border-blue-200" };
                    case "recruiter":
                      return { label: "🏢 Recruiter / Firm", style: "bg-purple-50 text-purple-700 border-purple-200" };
                    case "academician":
                      return { label: "🏛️ Academician / Educator", style: "bg-amber-50 text-amber-800 border-amber-200" };
                    case "freelancer":
                      return { label: "💼 Freelancer / Consultant", style: "bg-teal-50 text-teal-700 border-teal-200" };
                    case "explorer":
                      return { label: "☕ Architecture Enthusiast", style: "bg-orange-50 text-orange-700 border-orange-200" };
                    case "job_seeker":
                    default:
                      return { label: "🎯 Job Seeker", style: "bg-emerald-50 text-emerald-700 border-emerald-200" };
                  }
                };
                const trackInfo = getTrackBadge(user.user_track);
                return (
                  <span className={`px-3 py-1 rounded-full font-semibold border ${trackInfo.style}`}>
                    {trackInfo.label}
                  </span>
                );
              })()}

              {/* Tier Badge */}
              <span
                className={`px-3 py-1 rounded-full font-semibold border flex items-center gap-1 ${badge.bg} ${badge.color} ${badge.border}`}
              >
                <span>{badge.icon}</span>
                <span>{badge.title}</span>
              </span>

              {/* Profession Badges (supports single or dual professions) */}
              {user.profession &&
                user.profession
                  .split(",")
                  .map((p: string, idx: number) => {
                    const trimmed = p.trim();
                    if (!trimmed) return null;
                    return (
                      <span
                        key={idx}
                        className="bg-gray-100 text-gray-800 px-3 py-1 rounded-full font-medium"
                      >
                        {trimmed}
                      </span>
                    );
                  })}

              {/* Experience Duration */}
              {totalExpFormatted && totalExpFormatted !== "Fresher / No experience added" && (
                <span className="inline-flex items-center gap-1 bg-gray-50 text-gray-700 border border-gray-200 px-3 py-1 rounded-full font-medium">
                  <Briefcase size={12} className="text-gray-500" />
                  {totalExpFormatted}
                </span>
              )}

              {/* Architecture Quiz Standing Badge */}
              {quizStats && quizStats.totalPoints > 0 && (
                <button
                  type="button"
                  onClick={() => onTabChange ? onTabChange("quizzes") : window.location.href = "/quizzes"}
                  className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 rounded-full font-bold transition shadow-2xs cursor-pointer group"
                  title="View Architecture Quiz Standing & Score History"
                >
                  <Trophy size={13} className="text-amber-600 group-hover:scale-110 transition" />
                  <span>Rank #{quizStats.rank || "—"}</span>
                  <span className="text-amber-700 font-mono text-[11px]">({quizStats.totalPoints.toLocaleString()} PTS)</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Profile Actions (Share & Likes) */}
        <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto pt-4 md:pt-0 border-t md:border-t-0 border-gray-100 gap-2.5">
          {/* Share Profile Button */}
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition border border-gray-200 bg-white text-gray-800 hover:bg-gray-50 hover:border-black shadow-xs cursor-pointer"
            title="Share this profile"
          >
            <Share2 size={16} className="text-gray-600" />
            <span>Share Profile</span>
          </button>

          {/* Likes Button */}
          <button
            onClick={handleToggleLike}
            disabled={likeLoading}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition border shadow-sm ${
              isOwner
                ? "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100 cursor-pointer"
                : hasLiked
                ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 cursor-pointer"
                : "bg-white text-gray-700 border-gray-200 hover:border-red-300 hover:text-red-600 cursor-pointer"
            }`}
            title={isOwner ? "You cannot like your own profile" : hasLiked ? "Unlike profile" : "Like profile"}
          >
            <Heart
              size={18}
              className={`transition transform ${
                isOwner
                  ? "text-gray-400"
                  : hasLiked
                  ? "fill-red-600 text-red-600 scale-110"
                  : "text-gray-400 group-hover:text-red-500"
              }`}
            />
            <span>{isOwner ? "Likes Received" : hasLiked ? "Liked" : "Like Profile"}</span>
            <span
              className={`ml-1 text-xs px-2 py-0.5 rounded-full font-bold ${
                hasLiked
                  ? "bg-red-200 text-red-800"
                  : "bg-gray-100 text-gray-700"
              }`}
            >
              {likesCount}
            </span>
          </button>
        </div>
      </div>

      {/* Share Modal Dialog */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-gray-100 text-left relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center">
                  <Share2 size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">Share Profile</h3>
                  <p className="text-xs text-gray-500">@{user.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="text-gray-400 hover:text-black p-1.5 rounded-lg hover:bg-gray-100 transition text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-600 mb-4">
              Share this architectural profile with studios, recruiters, peers, and collaborators.
            </p>

            {/* WhatsApp Direct Share */}
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                `Check out ${user.fullName || user.username}'s architectural profile & portfolio on Trapped Into Architecture: ${
                  typeof window !== "undefined" ? window.location.origin : "https://trappedintoarchitecture.com"
                }/profile/${user.username}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full mb-3 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition"
            >
              <span className="text-base">📲</span>
              <span>Share on WhatsApp</span>
            </a>

            {/* Copy Link Input & Button */}
            <div className="flex items-center gap-2 mb-3 bg-gray-50 border border-gray-200 rounded-xl p-1.5 pl-3">
              <input
                type="text"
                readOnly
                value={typeof window !== "undefined" ? `${window.location.origin}/profile/${user.username}` : ""}
                className="bg-transparent text-xs text-gray-600 w-full outline-none font-mono"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-2 bg-black hover:bg-gray-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 transition cursor-pointer"
              >
                {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                <span>{copiedLink ? "Copied!" : "Copy"}</span>
              </button>
            </div>

            {/* Native Mobile Share Sheet */}
            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full py-2.5 px-4 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Share2 size={14} />
                <span>More Sharing Options...</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
