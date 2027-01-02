// @ts-nocheck
"use client";

import Link from "next/link";
import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import EmailSeparationModal from "@/components/auth/EmailSeparationModal";
import { Eye, EyeOff, Bell, Menu, X, ChevronDown, Check, ArrowRight, Mail, MailOpen, ShieldCheck, RefreshCw, AlertCircle, ExternalLink, Maximize2, Search } from "lucide-react";
import { calculateProfileCompletion } from "@/utils/profileCompletion";
import { calculateCompanyLevel } from "@/utils/companyLevel";
import { trackEvent, trackNavClick, trackSiteEvent } from "@/utils/analytics";
import { trackQuizRegStep, clearQuizRegContext } from "@/utils/quizAnalytics";
import { getDeviceMetadata } from "@/utils/deviceSession";
import { getCurrentWeekStartIstStr, getIstWeekRangeUtcIso } from "@/lib/dailyQuiz";
import {
  hasFirmKeywordInFullName,
  hasFirmKeywordInUsername,
  FIRM_FULL_NAME_ERROR,
  FIRM_USERNAME_ERROR,
} from "@/lib/validation";

export default function Navbar() {
  const router = useRouter();

  const [showVacanciesMenu, setShowVacanciesMenu] = useState(false);
  const [showExamsMenu, setShowExamsMenu] = useState(false);
  const [showProfilesMenu, setShowProfilesMenu] = useState(false);
  const [mobileVacanciesOpen, setMobileVacanciesOpen] = useState(false);
  const [mobileExamsOpen, setMobileExamsOpen] = useState(false);
  const [mobileProfilesOpen, setMobileProfilesOpen] = useState(false);
  const [hasUnreadFeed, setHasUnreadFeed] = useState(false);
  const [showFeedBubble, setShowFeedBubble] = useState(false);

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [claimedCompany, setClaimedCompany] = useState<{ slug: string; firm_name: string } | null>(null);
  const [studioNameWarning, setStudioNameWarning] = useState(false);

  const [showAuthPopup, setShowAuthPopup] =
    useState(false);

  const [showPassword, setShowPassword] = useState(false);

  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [showRegisterPassword, setShowRegisterPassword] =
  useState(false);

    const [currentUser, setCurrentUser] =
  useState<any>(null);

  useEffect(() => {
    if (!currentUser?.id) {
      setClaimedCompany(null);
      return;
    }
    supabase
      .from("companies")
      .select("slug, firm_name")
      .eq("claimed_by", currentUser.id)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.slug) setClaimedCompany(data);
        else setClaimedCompany(null);
      });
  }, [currentUser?.id]);
  const [showCompanyAdminModal, setShowCompanyAdminModal] = useState(false);
  const [isCompanyAdmin, setIsCompanyAdmin] = useState(false);

  const userRoleNormalized = (currentUser?.role || "").toLowerCase().replace(/[\s_]+/g, "");
  const isInternalAdmin = ["superadmin", "admin", "ceo", "jobadmin"].includes(userRoleNormalized);
  const isSuperAdminOrCeo = ["superadmin", "ceo"].includes(userRoleNormalized);
  const [userTier, setUserTier] = useState<string>("bronze");

  const getDisplayNameTierStyles = (tier: string) => {
    switch (tier) {
      case "diamond":
        return "bg-gradient-to-r from-indigo-950 via-blue-900 to-indigo-900 text-sky-100 border border-sky-400/80 shadow-sm font-black";
      case "platinum":
        return "bg-gradient-to-r from-zinc-900 via-neutral-800 to-black text-amber-300 border border-amber-400/70 shadow-sm font-black";
      case "gold":
        return "bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-amber-950 border border-amber-500/80 shadow-sm font-black";
      case "silver":
        return "bg-gradient-to-r from-slate-200 via-white to-slate-300 text-slate-900 border border-slate-400/80 shadow-sm font-black";
      case "bronze":
        return "bg-gradient-to-r from-amber-200 via-orange-200 to-amber-300 text-amber-950 border border-amber-400/80 shadow-sm font-bold";
      default:
        return "border border-white/80 bg-white/10 text-white hover:bg-white hover:text-black font-semibold";
    }
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const lastQuizRegFieldRef = useRef<string | null>(null);
  const handleQuizRegFieldTouch = (fieldName: string) => {
    if (lastQuizRegFieldRef.current !== fieldName) {
      lastQuizRegFieldRef.current = fieldName;
      trackQuizRegStep("form_started", { lastFieldTouched: fieldName });
    }
  };

  useEffect(() => {
    if (currentUser && typeof window !== 'undefined') {
      const hasSeen = localStorage.getItem('tia_has_seen_welcome');
      if (!hasSeen) {
        setShowWelcomeModal(true);
      }
    }
  }, [currentUser]);
  const [settings, setSettings] = useState<any>(null);

    const [authTab, setAuthTab] =
    useState<"login" | "register" | "verify" | "success">("login");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verificationFullName, setVerificationFullName] = useState("");
  const [verificationUserId, setVerificationUserId] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [verifyStatusMessage, setVerifyStatusMessage] = useState<{ text: string; type: "error" | "success" } | null>(null);
  const [resendingCode, setResendingCode] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotif, setShowNotif] = useState(false);
  const [calloutDismissed, setCalloutDismissed] = useState(false);
  const [lastRead, setLastRead] = useState<Date | null>(null);
  const [notifActiveTab, setNotifActiveTab] = useState<"all" | "approvals" | "replies" | "growth" | "dispatches">("all");
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [readNotifTimestamps, setReadNotifTimestamps] = useState<Record<string, string>>({});
  const [unreadNotifIds, setUnreadNotifIds] = useState<string[]>([]);
  const [showAllNotifsModal, setShowAllNotifsModal] = useState(false);
  const [notifModalSearch, setNotifModalSearch] = useState("");

  useEffect(() => {
    const handleClickOutside = (event: any) => {
      if (!(event.target).closest('.notif-container')) {
        setShowNotif(false);
      }
      if (!(event.target).closest('.vacancies-menu-container')) {
        setShowVacanciesMenu(false);
      }
      if (!(event.target).closest('.exams-menu-container')) {
        setShowExamsMenu(false);
      }
      if (!(event.target).closest('.profiles-menu-container')) {
        setShowProfilesMenu(false);
      }
      if (!(event.target).closest('.user-menu-container')) {
        setShowUserMenu(false);
      }
    };
    if (showNotif || showVacanciesMenu || showExamsMenu || showUserMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotif, showVacanciesMenu, showExamsMenu, showUserMenu]);

  // Check for unseen News Feed posts (red dot + 5-second "New Posts" bubble)
  useEffect(() => {
    let bubbleTimer: any = null;

    const handleFeedSeen = () => {
      setHasUnreadFeed(false);
      setShowFeedBubble(false);
    };
    window.addEventListener("ti2a_feed_seen", handleFeedSeen);

    const checkFeedUnread = async () => {
      try {
        if (window.location.pathname.startsWith("/news-feed")) {
          setHasUnreadFeed(false);
          setShowFeedBubble(false);
          return;
        }

        const weekStart = getCurrentWeekStartIstStr();
        const { startIso } = getIstWeekRangeUtcIso(weekStart);
        let latestFeedMs = new Date(startIso).getTime();

        const { data: latestPost } = await supabase
          .from("news_feed_posts")
          .select("published_at")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestPost?.published_at) {
          latestFeedMs = Math.max(latestFeedMs, new Date(latestPost.published_at).getTime());
        }

        let lastSeenMs = 0;
        const localSeen = localStorage.getItem("ti2a_feed_last_seen");
        if (localSeen) {
          const parsedMs = new Date(localSeen).getTime();
          if (!isNaN(parsedMs)) lastSeenMs = Math.max(lastSeenMs, parsedMs);
        }

        const storedUser = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (storedUser?.id) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("feed_last_seen_at")
            .eq("id", storedUser.id)
            .maybeSingle();
          if (prof?.feed_last_seen_at) {
            const profMs = new Date(prof.feed_last_seen_at).getTime();
            if (!isNaN(profMs)) {
              lastSeenMs = Math.max(lastSeenMs, profMs);
              if (profMs > new Date(localSeen || 0).getTime()) {
                localStorage.setItem("ti2a_feed_last_seen", prof.feed_last_seen_at);
              }
            }
          }
        }

        if (latestFeedMs > lastSeenMs) {
          setHasUnreadFeed(true);
          if (sessionStorage.getItem("ti2a_feed_bubble_shown") !== "true") {
            setShowFeedBubble(true);
            sessionStorage.setItem("ti2a_feed_bubble_shown", "true");
            bubbleTimer = setTimeout(() => {
              setShowFeedBubble(false);
            }, 5000);
          }
        } else {
          setHasUnreadFeed(false);
        }
      } catch {
        // Ignore non-critical feed badge check errors
      }
    };

    checkFeedUnread();

    return () => {
      window.removeEventListener("ti2a_feed_seen", handleFeedSeen);
      if (bubbleTimer) clearTimeout(bubbleTimer);
    };
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("notifLastRead");
    if (stored) setLastRead(new Date(stored));
    try {
      const storedIds = JSON.parse(localStorage.getItem("readNotifIds") || "[]");
      if (Array.isArray(storedIds)) setReadNotifIds(storedIds);
    } catch (e) {}
    try {
      const unreadIds = JSON.parse(localStorage.getItem("unreadNotifIds") || "[]");
      if (Array.isArray(unreadIds)) setUnreadNotifIds(unreadIds);
    } catch (e) {}
    try {
      const tsMap = JSON.parse(localStorage.getItem("readNotifTimestamps") || "{}");
      if (tsMap && typeof tsMap === "object") setReadNotifTimestamps(tsMap);
    } catch (e) {}
    try {
      if (sessionStorage.getItem("ti2a_notif_callout_dismissed") === "true") {
        setCalloutDismissed(true);
      }
    } catch (e) {}

    // Enforce per-device session tracking & remote logout
    const verifyDeviceSession = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (!storedUser?.id) return;
        const meta = getDeviceMetadata();
        const res = await fetch("/api/auth/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "heartbeat",
            userId: storedUser.id,
            ...meta,
          }),
        });
        const data = await res.json();
        if (data?.revoked) {
          localStorage.removeItem("currentUser");
          setCurrentUser(null);
          try {
            await supabase.auth.signOut({ scope: "local" });
          } catch {}
          window.location.href = "/";
        }
      } catch {}
    };
    verifyDeviceSession();
  }, []);

// Helper to group multiple positions posted in the same job form into a single notification
function groupJobsByBatch(jobs: any[]) {
  const groups: Array<{
    firm_name: string;
    positions: string[];
    jobIds: string[];
    time: string;
    firstJobId: string;
  }> = [];

  (jobs || []).forEach((j: any) => {
    const firm = (j.firm_name || "Studio").trim();
    const pos = (j.position || "").trim();
    const timeStr = j.posted_date || j.updated_at || j.created_at || "2025-01-01T00:00:00.000Z";
    const timeMs = new Date(timeStr).getTime();

    // Group jobs from the same firm posted within a 4-hour window (same flyer/form batch)
    const existingGroup = groups.find((g) => {
      if (g.firm_name.toLowerCase() !== firm.toLowerCase()) return false;
      const gTimeMs = new Date(g.time).getTime();
      return Math.abs(timeMs - gTimeMs) < 4 * 60 * 60 * 1000;
    });

    if (existingGroup) {
      if (pos && !existingGroup.positions.some((p) => p.toLowerCase() === pos.toLowerCase())) {
        existingGroup.positions.push(pos);
      }
      existingGroup.jobIds.push(j.id);
    } else {
      groups.push({
        firm_name: firm,
        positions: pos ? [pos] : [],
        jobIds: [j.id],
        time: timeStr,
        firstJobId: j.id,
      });
    }
  });

  return groups;
}

function formatPositionsText(positions: string[]) {
  if (!positions || positions.length === 0) return "";
  if (positions.length === 1) return `"${positions[0]}"`;
  if (positions.length === 2) return `2 positions ("${positions[0]}" & "${positions[1]}")`;
  if (positions.length === 3) return `3 positions ("${positions[0]}", "${positions[1]}", "${positions[2]}")`;
  return `${positions.length} positions ("${positions[0]}", "${positions[1]}" +${positions.length - 2} more)`;
}

function getNotifColorStyle(n: any, isUnread: boolean, useSubcategoryShades = false) {
  const id = String(n?.id || "");
  const cat = String(n?.category || "");

  // Approvals -> Red/Rose family
  if (cat === "approvals") {
    if (useSubcategoryShades) {
      if (id.startsWith("claim-")) {
        return {
          row: `border-l-4 border-l-rose-700 ${isUnread ? "bg-rose-100/50 hover:bg-rose-100/80" : "bg-rose-50/30 hover:bg-rose-50/60"}`,
          modalCard: `border-l-4 border-l-rose-700 ${isUnread ? "bg-rose-100/50 border-rose-300 shadow-xs" : "bg-rose-50/30 border-gray-200 hover:border-rose-300"}`,
          badge: "text-rose-900 bg-rose-200/70 border-rose-300",
          dot: "bg-rose-700",
          action: "text-rose-800",
        };
      }
      if (id.startsWith("phone-req-")) {
        return {
          row: `border-l-4 border-l-rose-300 ${isUnread ? "bg-rose-50/40 hover:bg-rose-50/70" : "bg-white hover:bg-rose-50/30"}`,
          modalCard: `border-l-4 border-l-rose-300 ${isUnread ? "bg-rose-50/40 border-rose-200 shadow-xs" : "bg-white border-gray-200 hover:border-rose-200"}`,
          badge: "text-rose-700 bg-rose-50 border-rose-200",
          dot: "bg-rose-400",
          action: "text-rose-600",
        };
      }
      // Pending jobs -> medium red
      return {
        row: `border-l-4 border-l-red-500 ${isUnread ? "bg-red-50/60 hover:bg-red-50" : "bg-red-50/20 hover:bg-red-50/40"}`,
        modalCard: `border-l-4 border-l-red-500 ${isUnread ? "bg-red-50/60 border-red-200 shadow-xs" : "bg-red-50/20 border-gray-200 hover:border-red-200"}`,
        badge: "text-red-800 bg-red-100 border-red-200",
        dot: "bg-red-600",
        action: "text-red-700",
      };
    }

    return {
      row: `border-l-4 border-l-rose-500 ${isUnread ? "bg-rose-50/60 hover:bg-rose-50" : "bg-rose-50/20 hover:bg-rose-50/40"}`,
      modalCard: `border-l-4 border-l-rose-500 ${isUnread ? "bg-rose-50/60 border-rose-200 shadow-xs" : "bg-rose-50/20 border-gray-200 hover:border-rose-200"}`,
      badge: "text-rose-800 bg-rose-100 border-rose-200",
      dot: "bg-rose-600",
      action: "text-rose-700",
    };
  }

  // Messages -> Blue family
  if (cat === "replies") {
    if (useSubcategoryShades && (id.startsWith("direct-chat-") || id.startsWith("chat-"))) {
      return {
        row: `border-l-4 border-l-sky-400 ${isUnread ? "bg-sky-50/60 hover:bg-sky-50" : "bg-sky-50/20 hover:bg-sky-50/40"}`,
        modalCard: `border-l-4 border-l-sky-400 ${isUnread ? "bg-sky-50/60 border-sky-200 shadow-xs" : "bg-sky-50/20 border-gray-200 hover:border-sky-200"}`,
        badge: "text-sky-800 bg-sky-100 border-sky-200",
        dot: "bg-sky-500",
        action: "text-sky-700",
      };
    }

    return {
      row: `border-l-4 border-l-blue-500 ${isUnread ? "bg-blue-50/60 hover:bg-blue-50" : "bg-blue-50/20 hover:bg-blue-50/40"}`,
      modalCard: `border-l-4 border-l-blue-500 ${isUnread ? "bg-blue-50/60 border-blue-200 shadow-xs" : "bg-blue-50/20 border-gray-200 hover:border-blue-200"}`,
      badge: "text-blue-800 bg-blue-100 border-blue-200",
      dot: "bg-blue-600",
      action: "text-blue-700",
    };
  }

  // Growth -> Green family
  if (cat === "growth") {
    if (useSubcategoryShades) {
      if (id.startsWith("growth-reg-")) {
        // Fresh Mint Green
        return {
          row: `border-l-4 border-l-emerald-400 ${isUnread ? "bg-emerald-50/45 hover:bg-emerald-50/80" : "bg-white hover:bg-emerald-50/30"}`,
          modalCard: `border-l-4 border-l-emerald-400 ${isUnread ? "bg-emerald-50/45 border-emerald-200 shadow-xs" : "bg-white border-gray-200 hover:border-emerald-200"}`,
          badge: "text-emerald-700 bg-emerald-50 border-emerald-200",
          dot: "bg-emerald-400",
          action: "text-emerald-600",
        };
      }
      if (id.startsWith("growth-verif-") || id.startsWith("growth-phone-")) {
        // Medium Pure Green
        return {
          row: `border-l-4 border-l-green-500 ${isUnread ? "bg-green-50/60 hover:bg-green-50" : "bg-green-50/20 hover:bg-green-50/40"}`,
          modalCard: `border-l-4 border-l-green-500 ${isUnread ? "bg-green-50/60 border-green-200 shadow-xs" : "bg-green-50/20 border-gray-200 hover:border-green-200"}`,
          badge: "text-green-800 bg-green-100 border-green-200",
          dot: "bg-green-600",
          action: "text-green-700",
        };
      }
      if (id.startsWith("growth-tier-") || id.startsWith("member-tier-")) {
        // Deep Forest Green
        return {
          row: `border-l-4 border-l-emerald-700 ${isUnread ? "bg-emerald-100/45 hover:bg-emerald-100/70" : "bg-emerald-50/30 hover:bg-emerald-50/50"}`,
          modalCard: `border-l-4 border-l-emerald-700 ${isUnread ? "bg-emerald-100/45 border-emerald-300 shadow-xs" : "bg-emerald-50/30 border-gray-200 hover:border-emerald-300"}`,
          badge: "text-emerald-900 bg-emerald-200/70 border-emerald-300",
          dot: "bg-emerald-700",
          action: "text-emerald-800",
        };
      }
      if (id.startsWith("studio-reg-") || id.startsWith("comp-tier-")) {
        // Teal-Green
        return {
          row: `border-l-4 border-l-teal-500 ${isUnread ? "bg-teal-50/55 hover:bg-teal-50" : "bg-teal-50/20 hover:bg-teal-50/40"}`,
          modalCard: `border-l-4 border-l-teal-500 ${isUnread ? "bg-teal-50/55 border-teal-200 shadow-xs" : "bg-teal-50/20 border-gray-200 hover:border-teal-200"}`,
          badge: "text-teal-800 bg-teal-100 border-teal-200",
          dot: "bg-teal-600",
          action: "text-teal-700",
        };
      }
      if (id.startsWith("growth-sub-")) {
        // Sage / Lime Green
        return {
          row: `border-l-4 border-l-lime-600 ${isUnread ? "bg-lime-50/55 hover:bg-lime-50" : "bg-lime-50/20 hover:bg-lime-50/40"}`,
          modalCard: `border-l-4 border-l-lime-600 ${isUnread ? "bg-lime-50/55 border-lime-200 shadow-xs" : "bg-lime-50/20 border-gray-200 hover:border-lime-200"}`,
          badge: "text-lime-800 bg-lime-100 border-lime-200",
          dot: "bg-lime-600",
          action: "text-lime-700",
        };
      }
    }

    return {
      row: `border-l-4 border-l-emerald-500 ${isUnread ? "bg-emerald-50/60 hover:bg-emerald-50" : "bg-emerald-50/20 hover:bg-emerald-50/40"}`,
      modalCard: `border-l-4 border-l-emerald-500 ${isUnread ? "bg-emerald-50/60 border-emerald-200 shadow-xs" : "bg-emerald-50/20 border-gray-200 hover:border-emerald-200"}`,
      badge: "text-emerald-800 bg-emerald-100 border-emerald-200",
      dot: "bg-emerald-600",
      action: "text-emerald-700",
    };
  }

  // Dispatches -> Neutral Gray family (with shades only in Dispatches tab)
  if (useSubcategoryShades) {
    if (id.startsWith("dispatch-email-")) {
      return {
        row: `border-l-4 border-l-amber-500 ${isUnread ? "bg-amber-50/50 hover:bg-amber-50" : "bg-amber-50/15 hover:bg-amber-50/30"}`,
        modalCard: `border-l-4 border-l-amber-500 ${isUnread ? "bg-amber-50/50 border-amber-200 shadow-xs" : "bg-amber-50/15 border-gray-200 hover:border-amber-200"}`,
        badge: "text-amber-800 bg-amber-100 border-amber-200",
        dot: "bg-amber-600",
        action: "text-amber-700",
      };
    }
    if (id.startsWith("pub-intern-")) {
      return {
        row: `border-l-4 border-l-zinc-400 ${isUnread ? "bg-zinc-50/80 hover:bg-zinc-100/70" : "bg-white hover:bg-zinc-50"}`,
        modalCard: `border-l-4 border-l-zinc-400 ${isUnread ? "bg-zinc-50/80 border-zinc-300 shadow-xs" : "bg-white border-gray-200/80 hover:border-zinc-300"}`,
        badge: "text-zinc-700 bg-zinc-100 border-zinc-200",
        dot: "bg-zinc-500",
        action: "text-zinc-700",
      };
    }
    if (id.startsWith("pub-job-")) {
      return {
        row: `border-l-4 border-l-slate-700 ${isUnread ? "bg-slate-100/60 hover:bg-slate-100" : "bg-slate-50/30 hover:bg-slate-50/60"}`,
        modalCard: `border-l-4 border-l-slate-700 ${isUnread ? "bg-slate-100/60 border-slate-300 shadow-xs" : "bg-slate-50/30 border-gray-200 hover:border-slate-300"}`,
        badge: "text-slate-800 bg-slate-200/80 border-slate-300",
        dot: "bg-slate-700",
        action: "text-slate-800",
      };
    }
  }

  return {
    row: isUnread ? "bg-gray-50/70 hover:bg-gray-100/70" : "bg-white hover:bg-gray-50",
    modalCard: isUnread ? "bg-gray-50/70 border-gray-300 shadow-xs" : "bg-white border-gray-200/80 hover:border-gray-300",
    badge: "text-gray-600 bg-gray-100 border-gray-200",
    dot: "bg-gray-500",
    action: "text-gray-700",
  };
}

  useEffect(() => {
    const fetchNotifs = async () => {
      if (!currentUser) return;
      const notifs: any[] = [];
      const seenDispatchKeys = new Set<string>();

      let userId = currentUser.id;
      let userProf: any = null;
      if (userId) {
        const { data: pData } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
        userProf = pData;
      }
      if (!userProf && currentUser.username) {
        const { data: pData } = await supabase.from("profiles").select("*").ilike("username", currentUser.username).maybeSingle();
        userProf = pData;
        if (userProf) userId = userProf.id;
      }
      if (!userProf && currentUser.email) {
        const { data: pData } = await supabase.from("profiles").select("*").eq("email", currentUser.email).maybeSingle();
        userProf = pData;
        if (userProf) userId = userProf.id;
      }

      const role = (userProf?.role || currentUser.role || "").toLowerCase().replace(/[\s_]+/g, "");
      const isCeoOrSuper = ["ceo", "superadmin", "admin"].includes(role);
      const isJobAdmin = role === "jobadmin";

      // Sync cross-device notification read/unread state from Supabase (USER_NOTIF_STATE)
      if (userId) {
        try {
          const stateRes = await fetch(`/api/notifications/state?userId=${encodeURIComponent(userId)}`);
          const stateJson = stateRes.ok ? await stateRes.json() : null;
          const parsedState = stateJson?.state || null;

          if (parsedState) {
            const dbLastRead = parsedState?.lastRead ? new Date(parsedState.lastRead) : null;
            const localLastReadStr = localStorage.getItem("notifLastRead");
            const localLastRead = localLastReadStr ? new Date(localLastReadStr) : null;

            const effectiveLastRead =
              dbLastRead && !isNaN(dbLastRead.getTime()) && (!localLastRead || dbLastRead >= localLastRead)
                ? dbLastRead
                : localLastRead;

            if (effectiveLastRead && !isNaN(effectiveLastRead.getTime())) {
              setLastRead(effectiveLastRead);
              localStorage.setItem("notifLastRead", effectiveLastRead.toISOString());
            }

            if (Array.isArray(parsedState?.readNotifIds)) {
              setReadNotifIds((prev) => {
                const merged = Array.from(new Set([...prev, ...parsedState.readNotifIds])).slice(-200);
                localStorage.setItem("readNotifIds", JSON.stringify(merged));
                return merged;
              });
            }
            if (parsedState?.readNotifTimestamps && typeof parsedState.readNotifTimestamps === "object") {
              setReadNotifTimestamps((prev) => {
                const merged = { ...prev, ...parsedState.readNotifTimestamps };
                localStorage.setItem("readNotifTimestamps", JSON.stringify(merged));
                return merged;
              });
            }
            if (Array.isArray(parsedState?.unreadNotifIds) && (!dbLastRead || !localLastRead || dbLastRead >= localLastRead)) {
              setUnreadNotifIds(parsedState.unreadNotifIds);
              localStorage.setItem("unreadNotifIds", JSON.stringify(parsedState.unreadNotifIds));
            }
          }
        } catch (e) {
          console.warn("Could not sync cross-device notification state:", e);
        }
      }

      // A. Member Milestone Level-Up Notifications (Silver 45%, Gold 66%, Platinum 81%, Diamond 91%)
      if (userProf && userId) {
        try {
          const { data: edus } = await supabase.from('profile_educations').select("*").eq("user_id", userId);
          const { data: exps } = await supabase.from('profile_experiences').select("*").eq("user_id", userId);
          const { percentage, badgeTier } = calculateProfileCompletion(userProf, edus || [], exps || []);
          const profTime = userProf.updated_at || userProf.created_at || "2025-01-01T00:00:00.000Z";
          const calculatedTier = badgeTier || "bronze";
          setUserTier(calculatedTier);

          notifs.push({
            id: `profile-scoring-upgrade-v2-${userId}`,
            category: "growth",
            categoryLabel: "System Update",
            icon: "✨",
            message: `We have upgraded our Profile Scoring & Tier System to make profiles trustworthy for Clients and Recruiters. Your updated rank is ${calculatedTier.toUpperCase()} (${percentage}%). Add more details to boost your rank.`,
            time: "2026-12-20T00:00:00.000Z",
            link: `/profile/${userProf.username || ""}?tab=details`,
            actionText: "Update Profile →"
          });

          if (calculatedTier === "diamond") {
            notifs.push({
              id: `member-tier-diamond-${userId}`,
              category: "growth",
              categoryLabel: "Milestone",
              icon: "👑",
              message: `Diamond Rank Unlocked (${percentage}%)! Your profile is among the top 1% of architecture professionals.`,
              time: profTime,
              link: `/profile/${userProf.username || ""}`,
              actionText: "View Profile →"
            });
          } else if (calculatedTier === "platinum") {
            notifs.push({
              id: `member-tier-platinum-${userId}`,
              category: "growth",
              categoryLabel: "Milestone",
              icon: "💎",
              message: `Platinum Member Unlocked (${percentage}%)! You receive priority recommendations and exclusive alerts.`,
              time: profTime,
              link: `/profile/${userProf.username || ""}`,
              actionText: "View Profile →"
            });
          } else if (calculatedTier === "gold") {
            notifs.push({
              id: `member-tier-gold-${userId}`,
              category: "growth",
              categoryLabel: "Milestone",
              icon: "🏆",
              message: `Gold Member Unlocked (${percentage}%)! You can now publish job openings and feature your profile.`,
              time: profTime,
              link: `/profile/${userProf.username || ""}`,
              actionText: "View Profile →"
            });
          } else if (calculatedTier === "silver") {
            notifs.push({
              id: `member-tier-silver-${userId}`,
              category: "growth",
              categoryLabel: "Milestone",
              icon: "🥈",
              message: `Silver Member Unlocked (${percentage}%)! You can now claim existing studios or register a new practice.`,
              time: profTime,
              link: `/profile/${userProf.username || ""}`,
              actionText: "View Profile →"
            });
          }
        } catch (e) {
          console.warn("Could not calculate profile milestone notif:", e);
        }
      }

      // B. Studio Milestone Level-Up Notifications (for companies owned or claimed by this user)
      if (userId) {
        try {
          const { data: myComps } = await supabase
            .from("companies")
            .select("*")
            .or(`created_by.eq.${userId},claimed_by.eq.${userId}`);

          (myComps || []).forEach((c: any) => {
            const compLvl = calculateCompanyLevel(c);
            const compTime = c.updated_at || c.created_at || "2025-01-01T00:00:00.000Z";
            if (compLvl.score >= 45) {
              notifs.push({
                id: `comp-tier-${c.id}-${compLvl.tier}`,
                category: "growth",
                categoryLabel: "Studio Milestone",
                icon: compLvl.icon,
                message: `${compLvl.isInstitution ? "Institution Milestone" : "Studio Milestone"}: ${c.firm_name} is a ${compLvl.label} (${compLvl.score}%).${compLvl.tier === 'gold' || compLvl.tier === 'platinum' || compLvl.tier === 'diamond' ? (compLvl.isInstitution ? ' Eligible to post academic openings!' : ' Eligible to post job openings!') : ''}`,
                time: compTime,
                link: compLvl.isInstitution ? `/institutions/${c.slug}` : `/companies/${c.slug}`,
                actionText: "View Studio →"
              });
            }
          });
        } catch (e) {
          console.warn("Could not calculate studio milestone notif:", e);
        }
      }

      // C. User's Submitted Jobs Review Notifications (Approved / Rejected)
      if (userId) {
        try {
          const { data: userJobs } = await supabase
            .from("jobs")
            .select("id, firm_name, position, status, updated_at, posted_date")
            .eq("author_id", userId)
            .order("posted_date", { ascending: false })
            .limit(20);

          const publishedUserJobs = (userJobs || []).filter((j: any) => j.status === "published");
          const rejectedUserJobs = (userJobs || []).filter((j: any) => j.status === "rejected");

          const userJobGroups = groupJobsByBatch(publishedUserJobs);

          userJobGroups.forEach((group) => {
            const posText =
              group.positions.length > 1
                ? `Your job listings for ${formatPositionsText(group.positions)} at ${group.firm_name} have been approved and published!`
                : `Your job listing for "${group.positions[0] || "position"}" at ${group.firm_name} has been approved and published!`;

            notifs.push({
              id: `job-pub-${group.firstJobId}`,
              category: "dispatches",
              categoryLabel: "Published",
              icon: "✅",
              message: posText,
              time: group.time,
              link: `/jobs`,
              actionText: group.positions.length > 1 ? "View Jobs →" : "View Job →"
            });
          });

          rejectedUserJobs.forEach((j: any) => {
            const jTime = j.updated_at || j.posted_date || "2025-01-01T00:00:00.000Z";
            notifs.push({
              id: `job-rej-${j.id}`,
              category: "dispatches",
              categoryLabel: "Needs Revision",
              icon: "⚠️",
              message: `Your job submission for "${j.position}" was not approved. Review details and resubmit.`,
              time: jTime,
              link: `/post-job`,
              actionText: "Resubmit →"
            });
          });
        } catch (e) {
          console.warn("Could not fetch user job status notif:", e);
        }
      }
      
      // D. CEO & Super Admin Action-Oriented Notifications (Approvals, Replies, Growth, Dispatches)
      if (isCeoOrSuper) {
        // 1. Studio Claim Requests (Pending) -> Needs Approval
        try {
          const { data: claims } = await supabase
            .from("company_claim_requests")
            .select("id, company_name, company_slug, requester_name, work_email, created_at, status")
            .eq("status", "pending")
            .order("created_at", { ascending: false })
            .limit(15);

          (claims || []).forEach((cl: any) => {
            notifs.push({
              id: `claim-${cl.id}`,
              category: "approvals",
              categoryLabel: "Needs Approval",
              icon: "🏛️",
              message: `Studio Claim Request: ${cl.requester_name || "An architect"} requested ownership of ${cl.company_name}.`,
              time: cl.created_at,
              link: `/admin/companies?tab=claims`,
              actionText: "Review Claim →"
            });
          });
        } catch (err) {
          console.warn("Error fetching claim requests for notifs:", err);
        }

        // 2. Pending Candidate Job Submissions -> Needs Approval
        try {
          const { data: pendingJobs } = await supabase
            .from("jobs")
            .select("id, firm_name, position, posted_date, status")
            .eq("status", "pending")
            .order("posted_date", { ascending: false })
            .limit(15);

          (pendingJobs || []).forEach((pj: any) => {
            notifs.push({
              id: `pending-job-${pj.id}`,
              category: "approvals",
              categoryLabel: "Needs Approval",
              icon: "📝",
              message: `Candidate Job Review: New opening for "${pj.position}" at ${pj.firm_name} is awaiting approval.`,
              time: pj.posted_date || "2025-01-01T00:00:00.000Z",
              link: `/admin/jobs`,
              actionText: "Review Job →"
            });
          });
        } catch (err) {
          console.warn("Error fetching pending jobs for notifs:", err);
        }

        // 3. Visitor Contact Inquiries, Suggestions, New Users & Emails
        try {
          const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
          const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

          const { data: contactMsgs } = await supabase
            .from("contact_inquiries")
            .select("id, name, email, phone, subject, message, created_at, is_read")
            .order("created_at", { ascending: false })
            .limit(150);

          const SYSTEM_SUBJECTS = new Set([
            "NOTIFIED_COMPANY_JOB_POSTING",
            "COMPANY_JOB_EMAIL_SENT",
            "COMPANY_JOB_EMAIL_PENDING",
            "COMPANY_JOB_EMAIL_FAILED",
            "EMAIL_DELIVERY_FAILED",
            "PASSWORD_RESET_ATTEMPT",
            "USER_VERIFICATION_SENT",
            "VERIFICATION_NUDGE_SENT",
            "NEW_USER_REGISTERED",
            "USER_VERIFIED",
            "USER_PHONE_VERIFIED",
            "USER_TIER_UPGRADED",
            "USER_NOTIF_STATE",
            "ADMIN_PANEL_SEEN",
            "PHONE_VERIFICATION_REQUEST",
            "PHONE_VERIFICATION_REQUEST_ALERT",
            "STUDIO_CLAIM_REQUEST",
            "NEW_STUDIO_REGISTERED",
            "SUBSCRIBE_FORTNIGHTLY_BRIEFING",
            "SUBSCRIBE_JOB_ALERTS",
            "UNSUBSCRIBE_WEEKLY_DIGEST",
            "UNSUBSCRIBE_FORTNIGHTLY_BRIEFING",
          ]);

          const seenDirectChatSessions = new Set<string>();
          const seenTierUpgrades = new Set<string>();

          (contactMsgs || []).forEach((log: any) => {
            const subj = (log.subject || "").trim();
            const logTime = new Date(log.created_at);

            // Skip WhatsApp dispatches, internal state rows, and blank Ti2A Activity placeholders
            if (
              subj.startsWith("WHATSAPP_") ||
              subj.startsWith("PUSH_SENT_") ||
              subj === "USER_NOTIF_STATE" ||
              subj === "ADMIN_PANEL_SEEN" ||
              subj === "VERIFICATION_NUDGE_SENT" ||
              (log.name === "Ti2A Activity" && !subj && !log.message)
            ) {
              return;
            }

            if (subj.startsWith("[Direct Chat]")) {
              const sessionId = subj.replace("[Direct Chat]", "").trim() || log.id;
              if (!log.is_read && !seenDirectChatSessions.has(sessionId)) {
                seenDirectChatSessions.add(sessionId);
                const preview = log.message ? (log.message.length > 65 ? log.message.slice(0, 65) + "..." : log.message) : "New visitor message";
                notifs.push({
                  id: `direct-chat-${sessionId}`,
                  category: "replies",
                  categoryLabel: "Needs Reply",
                  icon: "⚡",
                  message: `Live Chat from ${log.name || "Visitor"}: "${preview}"`,
                  time: log.created_at,
                  link: `/admin/contact?tab=chat&session=${encodeURIComponent(sessionId)}`,
                  actionText: "Open Live Chat →"
                });
              }
            } else if (!SYSTEM_SUBJECTS.has(subj)) {
              const preview = log.message ? (log.message.length > 70 ? log.message.slice(0, 70) + "..." : log.message) : "";
              notifs.push({
                id: `inquiry-${log.id}`,
                category: "replies",
                categoryLabel: "Needs Reply",
                icon: "💬",
                message: `${log.name ? log.name + ': ' : ''}"${subj}" — ${preview}`,
                time: log.created_at,
                link: `/admin/contact?tab=inbox`,
                actionText: "Reply in Inbox →"
              });
            } else if (subj === "PHONE_VERIFICATION_REQUEST") {
              if (!log.is_read) {
                let parsedPhone = log.phone || "";
                let parsedUsername = "";
                try {
                  const parsed = JSON.parse(log.message || "{}");
                  if (parsed?.phone) parsedPhone = parsed.phone;
                  if (parsed?.username) parsedUsername = parsed.username;
                } catch {}
                const who = log.name || (parsedUsername ? `@${parsedUsername}` : "An architect");
                notifs.push({
                  id: `phone-req-${log.id}`,
                  category: "approvals",
                  categoryLabel: "Needs Approval",
                  icon: "📱",
                  message: `Phone Verification Request: ${who} (${parsedPhone || "phone"}) requested WhatsApp/phone verification.`,
                  time: log.created_at,
                  link: `/admin/users?tab=verifications`,
                  actionText: "Verify / Send Link →"
                });
              }
            } else if (subj === "NEW_STUDIO_REGISTERED") {
              if (logTime >= new Date(twoWeeksAgo)) {
                notifs.push({
                  id: `studio-reg-${log.id}`,
                  category: "growth",
                  categoryLabel: "Growth & Studios",
                  icon: "🏢",
                  message: log.message,
                  time: log.created_at,
                  link: `/admin/companies?tab=submissions`,
                  actionText: "View Studio →"
                });
              }
            } else if (subj === "SUBSCRIBE_FORTNIGHTLY_BRIEFING" || subj === "SUBSCRIBE_JOB_ALERTS") {
              if (logTime >= new Date(twoWeeksAgo)) {
                let subMsg = log.message || "";
                if (subj === "SUBSCRIBE_FORTNIGHTLY_BRIEFING") {
                  subMsg = `New Fortnightly Briefing Subscriber: ${log.email || log.name || "Visitor"}`;
                } else {
                  let planLabel = "Job Alerts";
                  try {
                    if (log.message && log.message.startsWith("{")) {
                      const parsed = JSON.parse(log.message);
                      if (parsed?.plan) planLabel = parsed.plan;
                    }
                  } catch {}
                  subMsg = `New ${planLabel} Subscriber: ${log.name || log.email || "Visitor"}${log.email && log.name ? ` (${log.email})` : ""}`;
                }
                notifs.push({
                  id: `growth-sub-${log.id}`,
                  category: "growth",
                  categoryLabel: "New Subscriber",
                  icon: "📬",
                  message: subMsg,
                  time: log.created_at,
                  link: `/admin/subscriptions`,
                  actionText: "View Subscribers →"
                });
              }
            } else if (subj === "NEW_USER_REGISTERED") {
              if (logTime >= new Date(oneWeekAgo)) {
                notifs.push({
                  id: `growth-reg-${log.id}`,
                  category: "growth",
                  categoryLabel: "Growth & Users",
                  icon: "👤",
                  message: log.message,
                  time: log.created_at,
                  link: `/admin/users`,
                  actionText: "View Users →"
                });
              }
            } else if (subj === "USER_VERIFIED") {
              if (logTime >= new Date(oneWeekAgo)) {
                notifs.push({
                  id: `growth-verif-${log.id}`,
                  category: "growth",
                  categoryLabel: "Growth & Users",
                  icon: "🔒",
                  message: log.message,
                  time: log.created_at,
                  link: `/admin/users`,
                  actionText: "View Users →"
                });
              }
            } else if (subj === "USER_PHONE_VERIFIED") {
              if (logTime >= new Date(oneWeekAgo)) {
                notifs.push({
                  id: `growth-phone-${log.id}`,
                  category: "growth",
                  categoryLabel: "Growth & Users",
                  icon: "📱",
                  message: log.message,
                  time: log.created_at,
                  link: `/admin/users`,
                  actionText: "View Users →"
                });
              }
            } else if (subj === "USER_TIER_UPGRADED") {
              if (logTime >= new Date(oneWeekAgo)) {
                const dedupeKey = (log.message || "").replace(/\(\d+%\)/g, "").trim().toLowerCase();
                if (!seenTierUpgrades.has(dedupeKey)) {
                  seenTierUpgrades.add(dedupeKey);
                  notifs.push({
                    id: `growth-tier-${log.id}`,
                    category: "growth",
                    categoryLabel: "Tier Upgrade",
                    icon: "🏆",
                    message: log.message,
                    time: log.created_at,
                    link: `/admin/users?tab=levels`,
                    actionText: "View User Levels →"
                  });
                }
              }
            } else if (
              subj === "COMPANY_JOB_EMAIL_PENDING" ||
              subj === "COMPANY_JOB_EMAIL_FAILED" ||
              subj === "EMAIL_DELIVERY_FAILED" ||
              subj === "PASSWORD_RESET_ATTEMPT"
            ) {
              // Only notify admins if an email failed or is stuck pending (skip successful sent mails)
              if (logTime >= new Date(oneWeekAgo)) {
                const dispatchRecipient = (log.email || log.name || log.message || "").toLowerCase().trim();
                const dispatchHourBucket = Math.floor(new Date(log.created_at).getTime() / (4 * 60 * 60 * 1000));
                const dispatchKey = `${subj}-${dispatchRecipient}-${dispatchHourBucket}`;

                if (!seenDispatchKeys.has(dispatchKey)) {
                  seenDispatchKeys.add(dispatchKey);
                  const isPending = subj === "COMPANY_JOB_EMAIL_PENDING";
                  notifs.push({
                    id: `dispatch-email-${log.id}`,
                    category: "dispatches",
                    categoryLabel: isPending ? "Mail Pending" : "Mail Failed",
                    icon: isPending ? "⏳" : "⚠️",
                    message: log.message,
                    time: log.created_at,
                    link: `/admin/mails`,
                    actionText: "Check Mails →"
                  });
                }
              }
            }
          });
        } catch (err) {
          console.warn("Failed to fetch contact inquiries for notifications:", err);
        }

        // 4. Live Visitor Direct Chats (Unread) -> Needs Reply
        try {
          const { data: directChats } = await supabase
            .from("chat_messages")
            .select("id, session_id, message, sender, is_read, created_at")
            .eq("sender", "visitor")
            .eq("is_read", false)
            .order("created_at", { ascending: false })
            .limit(20);

          if (directChats && directChats.length > 0) {
            const sessionMap: Record<string, any> = {};
            directChats.forEach((m: any) => {
              if (!sessionMap[m.session_id]) {
                sessionMap[m.session_id] = m;
              }
            });

            Object.values(sessionMap).forEach((chat: any) => {
              const preview = chat.message ? (chat.message.length > 65 ? chat.message.slice(0, 65) + "..." : chat.message) : "New visitor message";
              notifs.push({
                id: `chat-${chat.session_id}`,
                category: "replies",
                categoryLabel: "Needs Reply",
                icon: "⚡",
                message: `Live Visitor Chat: "${preview}"`,
                time: chat.created_at,
                link: `/admin/contact?tab=chat&session=${chat.session_id}`,
                actionText: "Open Live Chat →"
              });
            });
          }
        } catch (err) {
          // chat_messages might be optional or fallback
        }

        // 5. Site-Wide Published Jobs & Internships Feed (Past 1 Week / 7 Days)
        try {
          const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
          const { data: pubJobs } = await supabase
            .from('jobs')
            .select('id, firm_name, position, posted_date, status, employment_type')
            .eq('status', 'published')
            .gte('posted_date', oneWeekAgo)
            .order('posted_date', { ascending: false })
            .limit(80);

          const isInternPost = (j: any) =>
            (j.employment_type || "").toLowerCase().includes("intern") ||
            (j.position || "").toLowerCase().includes("intern");

          const regularJobPosts = (pubJobs || []).filter((j: any) => !isInternPost(j));
          const internshipPosts = (pubJobs || []).filter((j: any) => isInternPost(j));

          // Group multiple positions from the same job form into a single notification
          groupJobsByBatch(regularJobPosts).forEach((group) => {
            const posText =
              group.positions.length > 1
                ? `hiring post for ${formatPositionsText(group.positions)} is published on website.`
                : `hiring post for "${group.positions[0] || "Architecture Role"}" is published on website.`;

            notifs.push({
              id: `pub-job-${group.firstJobId}`,
              category: "dispatches",
              categoryLabel: "Job Published",
              icon: "💼",
              message: `${group.firm_name} ${posText}`,
              time: group.time,
              link: `/jobs`,
              actionText: group.positions.length > 1 ? "View Openings →" : "View Opening →"
            });
          });

          groupJobsByBatch(internshipPosts).forEach((group) => {
            const posText =
              group.positions.length > 1
                ? `internship post for ${formatPositionsText(group.positions)} is published on website.`
                : `internship post for "${group.positions[0] || "Architecture Intern"}" is published on website.`;

            notifs.push({
              id: `pub-intern-${group.firstJobId}`,
              category: "dispatches",
              categoryLabel: "Internship Published",
              icon: "🎓",
              message: `${group.firm_name} ${posText}`,
              time: group.time,
              link: `/jobs?type=internship`,
              actionText: group.positions.length > 1 ? "View Internships →" : "View Internship →"
            });
          });
        } catch (err) {
          console.warn("Failed to fetch published jobs for CEO notifs:", err);
        }
      }

      // E. Job Admin Exclusive Notifications (Published Posts + Weekly Earnings Digest)
      if (isJobAdmin && userId) {
        // 1. Published jobs authored by this Job Admin
        try {
          const { data: myPublishedJobs } = await supabase
            .from("jobs")
            .select("id, firm_name, position, posted_date, status, updated_at")
            .eq("author_id", userId)
            .eq("status", "published")
            .order("posted_date", { ascending: false })
            .limit(30);

          const myJobGroups = groupJobsByBatch(myPublishedJobs || []);

          myJobGroups.forEach((group) => {
            const posText =
              group.positions.length > 1
                ? `Your job listings for ${formatPositionsText(group.positions)} at ${group.firm_name} are published live!`
                : `Your job listing for "${group.positions[0] || "position"}" at ${group.firm_name} is published live!`;

            notifs.push({
              id: `jobadmin-pub-${group.firstJobId}`,
              category: "dispatches",
              categoryLabel: "Published",
              icon: "✅",
              message: posText,
              time: group.time,
              link: `/jobs`,
              actionText: group.positions.length > 1 ? "View Jobs →" : "View Job →"
            });
          });
        } catch (err) {
          console.warn("Error fetching jobadmin published jobs:", err);
        }

        // 2. Weekly Motivational Activity & Earnings Summary
        try {
          const now = new Date();
          const currentDay = now.getDay();
          const diffToMonday = (currentDay === 0 ? -6 : 1) - currentDay;

          const thisMonday = new Date(now);
          thisMonday.setDate(now.getDate() + diffToMonday);
          thisMonday.setHours(0, 0, 0, 0);

          const lastMonday = new Date(thisMonday);
          lastMonday.setDate(thisMonday.getDate() - 7);

          const lastSunday = new Date(thisMonday);
          lastSunday.setMilliseconds(-1);

          const threeWeeksAgo = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString();
          const { data: recentJobs } = await supabase
            .from("jobs")
            .select("id, posted_date, created_at, status")
            .eq("author_id", userId)
            .eq("status", "published")
            .gte("posted_date", threeWeeksAgo);

          let rupeesPerPost = 10;
          try {
            const { data: st } = await supabase.from("site_settings").select("rupees_per_post").single();
            if (st?.rupees_per_post) rupeesPerPost = st.rupees_per_post;
          } catch (e) {}

          let thisWeekCount = 0;
          let lastWeekCount = 0;

          (recentJobs || []).forEach((j: any) => {
            const pDate = new Date(j.posted_date || j.created_at);
            if (pDate >= thisMonday) {
              thisWeekCount++;
            } else if (pDate >= lastMonday && pDate <= lastSunday) {
              lastWeekCount++;
            }
          });

          const thisWeekEarned = thisWeekCount * rupeesPerPost;
          const lastWeekEarned = lastWeekCount * rupeesPerPost;

          let motivationMsg = "";
          if (thisWeekCount > lastWeekCount) {
            const pct = Math.round(((thisWeekCount - lastWeekCount) / Math.max(lastWeekCount, 1)) * 100);
            motivationMsg = `💼 Weekly Summary: You posted ${thisWeekCount} jobs this week and earned ₹${thisWeekEarned}! (Last week: ${lastWeekCount} jobs, ₹${lastWeekEarned} — 🔥 +${pct}% increase!). Keep up the great momentum!`;
          } else if (thisWeekCount < lastWeekCount) {
            motivationMsg = `💼 Weekly Summary: You posted ${thisWeekCount} jobs this week and earned ₹${thisWeekEarned}. (Last week: ${lastWeekCount} jobs, ₹${lastWeekEarned}). A fresh week is here — let's boost your postings and earnings!`;
          } else if (thisWeekCount > 0) {
            motivationMsg = `💼 Weekly Summary: You posted ${thisWeekCount} jobs this week and earned ₹${thisWeekEarned}. Steady posting performance!`;
          } else {
            motivationMsg = `💼 Weekly Kickoff: You haven't posted any jobs yet this week (Last week: ${lastWeekCount} jobs, ₹${lastWeekEarned}). Post openings to earn ₹${rupeesPerPost} per post!`;
          }

          const weekNumber = Math.ceil((((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000) + 1) / 7);
          notifs.push({
            id: `jobadmin-weekly-${now.getFullYear()}-w${weekNumber}`,
            category: "growth",
            categoryLabel: "Weekly Earnings",
            icon: "💼",
            message: motivationMsg,
            time: thisMonday.toISOString(),
            link: `/admin/activity`,
            actionText: "View My Activity & Earnings →"
          });
        } catch (err) {
          console.warn("Error calculating weekly activity digest for Job Admin:", err);
        }
      }

      setNotifications(notifs.sort((a,b) => new Date(b.time).getTime() - new Date(a.time).getTime()));
    };
    
    fetchNotifs();
  }, [currentUser]);

  const handleBellClick = () => {
    setShowNotif(!showNotif);
    setCalloutDismissed(true);
    try {
      sessionStorage.setItem("ti2a_notif_callout_dismissed", "true");
    } catch {}
  };

  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  const isReadExpired = (n: any) => {
    if (!n?.id) return false;
    if (unreadNotifIds.includes(n.id)) return false;
    const isRead =
      readNotifIds.includes(n.id) ||
      (lastRead && n?.time && new Date(n.time) <= lastRead);
    if (!isRead) return false;
    const ts = readNotifTimestamps[n.id] || (lastRead ? lastRead.toISOString() : null);
    if (!ts) return false;
    const readMs = new Date(ts).getTime();
    return !isNaN(readMs) && Date.now() - readMs > SEVEN_DAYS_MS;
  };

  const saveNotifStateToDb = async (
    nextLastRead: Date | null,
    nextReadIds: string[],
    nextUnreadIds: string[],
    nextReadTimestamps: Record<string, string> = readNotifTimestamps
  ) => {
    const uid = currentUser?.id;
    if (!uid) return;
    try {
      await fetch("/api/notifications/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: uid,
          name: currentUser?.username || currentUser?.fullName || "User",
          state: {
            lastRead: nextLastRead ? nextLastRead.toISOString() : null,
            readNotifIds: nextReadIds.slice(-200),
            unreadNotifIds: nextUnreadIds.slice(-200),
            readNotifTimestamps: nextReadTimestamps,
            updatedAt: new Date().toISOString(),
          },
        }),
      });
    } catch (e) {
      console.warn("Failed to persist notification state:", e);
    }
  };

  const markAllAsRead = () => {
    const now = new Date();
    const nowIso = now.toISOString();
    setLastRead(now);
    localStorage.setItem("notifLastRead", nowIso);
    const allIds = Array.from(
      new Set([
        ...readNotifIds,
        ...notifications.map((n) => n.id),
        ...groupedAllNotifs.map((n) => n.id),
      ])
    );
    const nextTs = { ...readNotifTimestamps };
    allIds.forEach((id) => {
      if (!nextTs[id]) nextTs[id] = nowIso;
    });
    setReadNotifIds(allIds);
    setReadNotifTimestamps(nextTs);
    setUnreadNotifIds([]);
    localStorage.setItem("readNotifIds", JSON.stringify(allIds));
    localStorage.setItem("readNotifTimestamps", JSON.stringify(nextTs));
    localStorage.removeItem("unreadNotifIds");
    saveNotifStateToDb(now, allIds, [], nextTs);
  };

  const toggleReadStatus = (notifId: string) => {
    const isCurrentlyUnread = isNotifUnread({ id: notifId });
    if (isCurrentlyUnread) {
      const nextUnread = unreadNotifIds.filter((id) => id !== notifId);
      const nextRead = readNotifIds.includes(notifId) ? readNotifIds : [...readNotifIds, notifId];
      const nextTs = { ...readNotifTimestamps, [notifId]: new Date().toISOString() };
      setUnreadNotifIds(nextUnread);
      setReadNotifIds(nextRead);
      setReadNotifTimestamps(nextTs);
      localStorage.setItem("unreadNotifIds", JSON.stringify(nextUnread));
      localStorage.setItem("readNotifIds", JSON.stringify(nextRead));
      localStorage.setItem("readNotifTimestamps", JSON.stringify(nextTs));
      saveNotifStateToDb(lastRead, nextRead, nextUnread, nextTs);
    } else {
      const nextRead = readNotifIds.filter((id) => id !== notifId);
      const nextUnread = unreadNotifIds.includes(notifId) ? unreadNotifIds : [...unreadNotifIds, notifId];
      const nextTs = { ...readNotifTimestamps };
      delete nextTs[notifId];
      setReadNotifIds(nextRead);
      setReadNotifTimestamps(nextTs);
      setUnreadNotifIds(nextUnread);
      localStorage.setItem("readNotifIds", JSON.stringify(nextRead));
      localStorage.setItem("readNotifTimestamps", JSON.stringify(nextTs));
      localStorage.setItem("unreadNotifIds", JSON.stringify(nextUnread));
      saveNotifStateToDb(lastRead, nextRead, nextUnread, nextTs);
    }
  };

  const handleNotificationClick = (n: any) => {
    if (n.id) {
      const nextUnread = unreadNotifIds.filter((id) => id !== n.id);
      const nextRead = readNotifIds.includes(n.id) ? readNotifIds : [...readNotifIds, n.id];
      const nextTs = {
        ...readNotifTimestamps,
        [n.id]: readNotifTimestamps[n.id] || new Date().toISOString(),
      };
      setUnreadNotifIds(nextUnread);
      setReadNotifIds(nextRead);
      setReadNotifTimestamps(nextTs);
      localStorage.setItem("unreadNotifIds", JSON.stringify(nextUnread));
      localStorage.setItem("readNotifIds", JSON.stringify(nextRead));
      localStorage.setItem("readNotifTimestamps", JSON.stringify(nextTs));
      saveNotifStateToDb(lastRead, nextRead, nextUnread, nextTs);
    }
    if (n.link) {
      window.open(n.link, "_blank", "noopener,noreferrer");
      setShowNotif(false);
    }
  };

  const isNotifUnread = (n: any) => {
    if (unreadNotifIds.includes(n.id)) return true;
    if (readNotifIds.includes(n.id)) return false;
    if (!lastRead) return true;
    return new Date(n.time) > lastRead;
  };

  const isCeoOrSuper = ["ceo", "superadmin", "admin"].includes(userRoleNormalized);

  const groupedAllNotifs = useMemo(() => {
    const activeNotifs = notifications.filter((n) => !isReadExpired(n));
    if (!isCeoOrSuper) return activeNotifs;

    type GroupBucket = {
      key: string;
      category: string;
      categoryLabel: string;
      icon: string;
      items: any[];
      latestTime: string;
      link: string;
      actionText: string;
      singular: string;
      plural: string;
    };

    const buckets = new Map<string, GroupBucket>();
    const standalone: any[] = [];

    const addToBucket = (
      key: string,
      meta: Omit<GroupBucket, "key" | "items" | "latestTime">,
      item: any
    ) => {
      const existing = buckets.get(key);
      if (existing) {
        existing.items.push(item);
        if (new Date(item.time) > new Date(existing.latestTime)) {
          existing.latestTime = item.time;
        }
      } else {
        buckets.set(key, {
          key,
          ...meta,
          items: [item],
          latestTime: item.time,
        });
      }
    };

    const getDayMeta = (isoTime: string) => {
      const d = new Date(isoTime);
      if (isNaN(d.getTime())) return { key: "unknown", label: "" };
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const key = `${y}-${m}-${day}`;

      const now = new Date();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const yest = new Date(now);
      yest.setDate(now.getDate() - 1);
      const yestKey = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, "0")}-${String(yest.getDate()).padStart(2, "0")}`;

      const label =
        key === todayKey
          ? "today"
          : key === yestKey
          ? "yesterday"
          : `on ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;

      return { key, label };
    };

    activeNotifs.forEach((n) => {
      const id = String(n.id || "");
      const dayMeta = getDayMeta(n.time);
      const daySuffix = dayMeta.label ? ` ${dayMeta.label}` : "";
      if (id.startsWith("claim-")) {
        addToBucket(
          "approvals-claims",
          {
            category: "approvals",
            categoryLabel: "Needs Approval",
            icon: "🏛️",
            link: "/admin/companies?tab=claims",
            actionText: "Review Claims →",
            singular: "Studio Claim Request awaiting approval",
            plural: "Studio Claim Requests awaiting approval",
          },
          n
        );
      } else if (id.startsWith("pending-job-")) {
        addToBucket(
          "approvals-jobs",
          {
            category: "approvals",
            categoryLabel: "Needs Approval",
            icon: "📝",
            link: "/admin/jobs",
            actionText: "Review Jobs →",
            singular: "Job Submission awaiting approval",
            plural: "Job Submissions awaiting approval",
          },
          n
        );
      } else if (id.startsWith("phone-req-")) {
        addToBucket(
          "approvals-phone",
          {
            category: "approvals",
            categoryLabel: "Needs Approval",
            icon: "📱",
            link: "/admin/users?tab=verifications",
            actionText: "Verify Phones →",
            singular: "Phone Verification Request awaiting approval",
            plural: "Phone Verification Requests awaiting approval",
          },
          n
        );
      } else if (id.startsWith("direct-chat-") || id.startsWith("chat-")) {
        addToBucket(
          "replies-chat",
          {
            category: "replies",
            categoryLabel: "Messages",
            icon: "⚡",
            link: "/admin/contact?tab=chat",
            actionText: "Open Live Chats →",
            singular: "Live Visitor Chat waiting for reply",
            plural: "Live Visitor Chats waiting for reply",
          },
          n
        );
      } else if (id.startsWith("inquiry-")) {
        addToBucket(
          "replies-inbox",
          {
            category: "replies",
            categoryLabel: "Messages",
            icon: "💬",
            link: "/admin/contact?tab=inbox",
            actionText: "Open Inbox →",
            singular: "Contact Inquiry / Suggestion",
            plural: "Contact Inquiries / Suggestions",
          },
          n
        );
      } else if (id.startsWith("growth-reg-")) {
        addToBucket(
          `growth-reg-${dayMeta.key}`,
          {
            category: "growth",
            categoryLabel: dayMeta.label === "today" ? "New Users • Today" : "New Users",
            icon: "👤",
            link: "/admin/users",
            actionText: "View Users →",
            singular: `new user registered${daySuffix}`,
            plural: `new users registered${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("growth-verif-") || id.startsWith("growth-phone-")) {
        addToBucket(
          `growth-verif-${dayMeta.key}`,
          {
            category: "growth",
            categoryLabel: dayMeta.label === "today" ? "Verifications • Today" : "Verifications",
            icon: "✅",
            link: "/admin/users?tab=levels",
            actionText: "View Verifications →",
            singular: `user verified (Email / Phone)${daySuffix}`,
            plural: `users verified (Email / Phone)${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("growth-tier-")) {
        addToBucket(
          `growth-tier-${dayMeta.key}`,
          {
            category: "growth",
            categoryLabel: dayMeta.label === "today" ? "Tier Upgrades • Today" : "Tier Upgrades",
            icon: "🏆",
            link: "/admin/users?tab=levels",
            actionText: "View User Levels →",
            singular: `member upgraded tier${daySuffix}`,
            plural: `members upgraded tier${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("studio-reg-")) {
        addToBucket(
          `growth-studio-${dayMeta.key}`,
          {
            category: "growth",
            categoryLabel: dayMeta.label === "today" ? "Studios • Today" : "Studios",
            icon: "🏢",
            link: "/admin/companies?tab=submissions",
            actionText: "View Studios →",
            singular: `new studio registered${daySuffix}`,
            plural: `new studios registered${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("growth-sub-")) {
        addToBucket(
          `growth-sub-${dayMeta.key}`,
          {
            category: "growth",
            categoryLabel: dayMeta.label === "today" ? "Subscribers • Today" : "Subscribers",
            icon: "📬",
            link: "/admin/subscriptions",
            actionText: "View Subscribers →",
            singular: `new subscriber${daySuffix}`,
            plural: `new subscribers${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("pub-job-")) {
        addToBucket(
          `dispatches-jobs-${dayMeta.key}`,
          {
            category: "dispatches",
            categoryLabel: dayMeta.label === "today" ? "Jobs • Today" : "Jobs Published",
            icon: "💼",
            link: "/jobs",
            actionText: "View Jobs →",
            singular: `job post published${daySuffix}`,
            plural: `job posts published${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("pub-intern-")) {
        addToBucket(
          `dispatches-interns-${dayMeta.key}`,
          {
            category: "dispatches",
            categoryLabel: dayMeta.label === "today" ? "Internships • Today" : "Internships Published",
            icon: "🎓",
            link: "/jobs?type=internship",
            actionText: "View Internships →",
            singular: `internship post published${daySuffix}`,
            plural: `internship posts published${daySuffix}`,
          },
          n
        );
      } else if (id.startsWith("dispatch-email-")) {
        addToBucket(
          "dispatches-failed",
          {
            category: "dispatches",
            categoryLabel: "Mail Alerts",
            icon: "⚠️",
            link: "/admin/mails",
            actionText: "Check Mails →",
            singular: "mail failed / pending alert",
            plural: "mail failed / pending alerts",
          },
          n
        );
      } else {
        standalone.push(n);
      }
    });

    const grouped = Array.from(buckets.values()).map((b) => {
      const count = b.items.length;
      const latestPreview = b.items[0]?.message || "";
      const shortPreview =
        latestPreview.length > 75 ? latestPreview.slice(0, 75) + "..." : latestPreview;
      if (
        count === 1 &&
        !b.key.startsWith("growth-") &&
        !b.key.startsWith("dispatches-jobs-") &&
        !b.key.startsWith("dispatches-interns-")
      ) {
        return {
          ...b.items[0],
          id: `grp-${b.key}-${b.items[0].id}`,
        };
      }
      return {
        id: `grp-${b.key}-${count}-${b.latestTime}`,
        category: b.category,
        categoryLabel: b.categoryLabel,
        icon: b.icon,
        message: `${count} ${count === 1 ? b.singular : b.plural} — ${count === 1 ? shortPreview : `Latest: ${shortPreview}`}`,
        time: b.latestTime,
        link: b.link,
        actionText: b.actionText,
      };
    });

    return [...grouped, ...standalone].sort(
      (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
    );
  }, [notifications, isCeoOrSuper]);

  const activeListForUnread = isCeoOrSuper ? groupedAllNotifs : notifications;
  const unreadNotifs = activeListForUnread.filter(isNotifUnread);
  const hasUnread = unreadNotifs.length > 0;
  const unreadCount = unreadNotifs.length;

  const approvalCount = notifications.filter((n) => n.category === "approvals").length;
  const replyCount = notifications.filter((n) => n.category === "replies").length;
  const growthCount = notifications.filter((n) => n.category === "growth").length;
  const dispatchCount = notifications.filter((n) => n.category === "dispatches").length;

  const displayedNotifs =
    isCeoOrSuper && notifActiveTab === "all"
      ? groupedAllNotifs
      : isCeoOrSuper && notifActiveTab !== "all"
      ? notifications.filter((n) => n.category === notifActiveTab)
      : notifications;

  const modalFilteredNotifs = useMemo(() => {
    let list =
      isCeoOrSuper && notifActiveTab === "all"
        ? groupedAllNotifs
        : isCeoOrSuper && notifActiveTab !== "all"
        ? notifications.filter((n) => n.category === notifActiveTab)
        : notifications;

    if (notifModalSearch.trim()) {
      const q = notifModalSearch.toLowerCase().trim();
      list = list.filter(
        (n) =>
          (n.message || "").toLowerCase().includes(q) ||
          (n.categoryLabel || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [notifications, groupedAllNotifs, notifActiveTab, isCeoOrSuper, notifModalSearch]);

  const timeAgo = (dateStr: string) => {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} minute${mins !== 1 ? 's' : ''} ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs !== 1 ? 's' : ''} ago`;
    const days = Math.floor(hrs / 24);
    return `${days} day${days !== 1 ? 's' : ''} ago`;
  };

  const renderNotificationDropdown = () => (
    <div className="absolute right-0 top-10 mt-2 w-[340px] sm:w-[400px] bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-[999] text-black animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="p-3.5 sm:p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/80">
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-950 text-base">Notifications</span>
          {unreadCount > 0 && (
            <span className="bg-red-600 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>
        {notifications.length > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="text-xs font-semibold text-gray-500 hover:text-black transition cursor-pointer"
          >
            Mark all as read
          </button>
        )}
      </div>

      {/* Filter Tabs for CEO & Super Admin */}
      {isCeoOrSuper && (
        <div className="flex items-center gap-1.5 p-2 bg-gray-100/70 border-b border-gray-200/70 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setNotifActiveTab("all")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
              notifActiveTab === "all"
                ? "bg-black text-white shadow-xs"
                : "text-gray-600 hover:text-black hover:bg-gray-200/60"
            }`}
          >
            All ({isCeoOrSuper ? groupedAllNotifs.length : notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setNotifActiveTab("approvals")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1 ${
              notifActiveTab === "approvals"
                ? "bg-amber-600 text-white shadow-xs"
                : "text-gray-600 hover:text-black hover:bg-gray-200/60"
            }`}
          >
            <span>🚨 Approvals</span>
            {approvalCount > 0 && (
              <span
                className={`text-[10px] px-1 rounded-full ${
                  notifActiveTab === "approvals"
                    ? "bg-amber-800 text-white"
                    : "bg-amber-100 text-amber-800 font-extrabold"
                }`}
              >
                {approvalCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setNotifActiveTab("replies")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1 ${
              notifActiveTab === "replies"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-gray-600 hover:text-black hover:bg-gray-200/60"
            }`}
          >
            <span>💬 Messages</span>
            {replyCount > 0 && (
              <span
                className={`text-[10px] px-1 rounded-full ${
                  notifActiveTab === "replies"
                    ? "bg-blue-800 text-white"
                    : "bg-blue-100 text-blue-800 font-extrabold"
                }`}
              >
                {replyCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setNotifActiveTab("growth")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1 ${
              notifActiveTab === "growth"
                ? "bg-emerald-700 text-white shadow-xs"
                : "text-gray-600 hover:text-black hover:bg-gray-200/60"
            }`}
          >
            <span>🎉 Growth</span>
            {growthCount > 0 && (
              <span
                className={`text-[10px] px-1 rounded-full ${
                  notifActiveTab === "growth"
                    ? "bg-emerald-900 text-white"
                    : "bg-emerald-100 text-emerald-800 font-extrabold"
                }`}
              >
                {growthCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setNotifActiveTab("dispatches")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1 ${
              notifActiveTab === "dispatches"
                ? "bg-zinc-800 text-white shadow-xs"
                : "text-gray-600 hover:text-black hover:bg-gray-200/60"
            }`}
          >
            <span>📢 Dispatches</span>
            {dispatchCount > 0 && (
              <span
                className={`text-[10px] px-1 rounded-full ${
                  notifActiveTab === "dispatches"
                    ? "bg-zinc-950 text-white"
                    : "bg-gray-200 text-gray-800 font-extrabold"
                }`}
              >
                {dispatchCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Notification Items List */}
      <div className="max-h-[380px] overflow-y-auto divide-y divide-gray-100">
        {displayedNotifs.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            No notifications in this category
          </div>
        ) : (
          displayedNotifs.map((n: any) => {
            const isItemUnread = isNotifUnread(n);
            const cStyle = getNotifColorStyle(n, isItemUnread, isCeoOrSuper && notifActiveTab !== "all");
            return (
              <div
                key={n.id}
                onClick={() => handleNotificationClick(n)}
                className={`p-3.5 transition text-left cursor-pointer group flex items-start gap-3 ${cStyle.row}`}
              >
                <div className="text-xl shrink-0 mt-0.5">{n.icon || "🔔"}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    {n.categoryLabel && (
                      <span className={`text-[10px] font-bold uppercase tracking-wider border px-1.5 py-0.5 rounded ${cStyle.badge}`}>
                        {n.categoryLabel}
                      </span>
                    )}
                    <span className="text-[11px] text-gray-400 shrink-0 font-medium">
                      {timeAgo(n.time)}
                    </span>
                  </div>
                  <p className="text-[13px] font-medium leading-snug text-gray-900 group-hover:text-black">
                    {n.message}
                  </p>
                  {n.actionText && (
                    <div className={`mt-1.5 text-xs font-bold ${cStyle.action} group-hover:text-black group-hover:underline flex items-center gap-1`}>
                      <span>{n.actionText}</span>
                      <ExternalLink size={11} className="inline-block" />
                    </div>
                  )}
                </div>
                <div className="shrink-0 flex items-center gap-1 self-center mt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleReadStatus(n.id);
                    }}
                    title={isItemUnread ? "Mark as read" : "Mark as unread"}
                    className={`p-1 rounded-md transition cursor-pointer ${
                      isItemUnread
                        ? `${cStyle.action} hover:bg-black/5`
                        : "text-gray-400 hover:bg-gray-200/70 hover:text-gray-700"
                    }`}
                  >
                    {isItemUnread ? <MailOpen size={13} /> : <Mail size={13} />}
                  </button>
                  {isItemUnread && (
                    <span className={`w-2 h-2 rounded-full ${cStyle.dot}`} />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer: See All in Large Dialog Box */}
      <div className="p-2.5 bg-gray-50/90 border-t border-gray-100 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setShowNotif(false);
            setShowAllNotifsModal(true);
          }}
          className="w-full py-2 px-3 text-center font-bold text-xs text-gray-800 hover:text-black bg-white hover:bg-gray-100 rounded-xl border border-gray-200 transition shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Maximize2 size={13} />
          <span>See All Notifications (Large Dialog)</span>
        </button>
      </div>
    </div>
  );

useEffect(() => {
    supabase.from("site_settings").select("logo_url").eq("id", "global").maybeSingle().then(({data}) => {
      if(data) setSettings(data);
    });
  }, []);

  useEffect(() => {
    if (showAuthPopup) {
      window.dispatchEvent(new CustomEvent("ti2a-auth-modal-opened"));
    }
  }, [showAuthPopup]);

  const [oauthPendingUser, setOauthPendingUser] = useState<{
    id: string;
    email: string;
    fullName: string;
    avatarUrl?: string | null;
    provider?: string;
  } | null>(null);

  const handleOAuthSignUp = async (provider: "google" | "linkedin_oidc") => {
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("ti2a_oauth_intent", "register");
      }
      const redirectTo = typeof window !== "undefined" ? window.location.href : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (error) {
        if (typeof window !== "undefined") sessionStorage.removeItem("ti2a_oauth_intent");
        alert(error.message || `${provider === "linkedin_oidc" ? "LinkedIn" : "Google"} sign-up failed.`);
      }
    } catch (err: any) {
      if (typeof window !== "undefined") sessionStorage.removeItem("ti2a_oauth_intent");
      alert(err?.message || "Could not start sign-up.");
    }
  };

  // Pre-fill Full Name and Email when returning from Google / LinkedIn OAuth
  useEffect(() => {
    if (!oauthPendingUser || authTab !== "register" || !showAuthPopup) return;
    const timer = setTimeout(() => {
      const nameInput = document.getElementById("register-name") as HTMLInputElement | null;
      const emailInput = document.getElementById("register-email") as HTMLInputElement | null;
      if (nameInput && !nameInput.value && oauthPendingUser.fullName) {
        nameInput.value = oauthPendingUser.fullName;
      }
      if (emailInput && oauthPendingUser.email) {
        emailInput.value = oauthPendingUser.email;
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [oauthPendingUser, authTab, showAuthPopup]);

  // Auto-sync OAuth session: returning users log in; new users MUST complete the registration form (no bypass)
  useEffect(() => {
    const syncOAuthUser = async (authUser: any) => {
      if (!authUser?.id) return;
      try {
        const storedRaw = localStorage.getItem("currentUser");
        if (storedRaw) {
          const parsed = JSON.parse(storedRaw);
          if (parsed?.id === authUser.id) return;
        }

        let { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", authUser.id)
          .maybeSingle();

        // Also check by email to prevent duplicate accounts across providers
        if (!prof && authUser.email) {
          const { data: emailProf } = await supabase
            .from("profiles")
            .select("*")
            .ilike("email", authUser.email.trim())
            .limit(1)
            .maybeSingle();
          if (emailProf) {
            prof = emailProf;
          }
        }

        const oauthIntent = typeof window !== "undefined" ? sessionStorage.getItem("ti2a_oauth_intent") : null;
        if (typeof window !== "undefined") sessionStorage.removeItem("ti2a_oauth_intent");

        if (!prof) {
          // New OAuth user: do NOT bypass registration form! Pre-fill Name & Email and require full form completion.
          const baseName =
            authUser.user_metadata?.full_name ||
            authUser.user_metadata?.name ||
            authUser.email?.split("@")[0] ||
            "";
          const providerName = authUser.app_metadata?.provider === "linkedin_oidc" ? "LinkedIn" : "Google";

          setOauthPendingUser({
            id: authUser.id,
            email: authUser.email || "",
            fullName: baseName,
            avatarUrl: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null,
            provider: providerName,
          });
          setAuthTab("register");
          setShowAuthPopup(true);
          return;
        }

        // Existing user: log them in directly (no duplicate account created)
        if (oauthIntent === "register") {
          alert(`Welcome back! An account with ${authUser.email} already exists, so we logged you in.`);
        }

        const sessionObj = {
          id: prof.id || authUser.id,
          fullName: prof?.full_name || authUser.user_metadata?.full_name || authUser.email?.split("@")[0],
          displayName: prof?.display_name || prof?.full_name || authUser.user_metadata?.full_name || authUser.email?.split("@")[0],
          email: prof?.email || authUser.email,
          username: prof?.username || authUser.email?.split("@")[0],
          role: prof?.role || "user",
          profession: prof?.profession || "Architect",
        };
        localStorage.setItem("currentUser", JSON.stringify(sessionObj));
        localStorage.setItem("ti2a_user_registered", "true");
        setCurrentUser(sessionObj);
        setOauthPendingUser(null);
        setShowAuthPopup(false);
        window.dispatchEvent(new Event("storage"));
      } catch (e) {
        console.warn("OAuth profile sync error:", e);
      }
    };

    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) syncOAuthUser(data.user);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) syncOAuthUser(session.user);
    });

    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleOpenAuth = (e: any) => {
      const tab = e?.detail === "login" ? "login" : "register";
      setAuthTab(tab);
      setShowAuthPopup(true);
      if (tab === "register") {
        lastQuizRegFieldRef.current = null;
        trackQuizRegStep("form_opened");
      }
    };
    window.addEventListener('openAuth', handleOpenAuth);
    window.addEventListener('open-auth', handleOpenAuth);

    // Auto-open Register/Login modal when arriving via ?auth=register or ?auth=login (e.g. /register or /login)
    try {
      const params = new URLSearchParams(window.location.search);
      const authParam = (params.get("auth") || "").toLowerCase();
      if (authParam === "register" || authParam === "login") {
        const storedUser = localStorage.getItem("currentUser");
        if (!storedUser) {
          setAuthTab(authParam);
          setShowAuthPopup(true);
          if (authParam === "register") {
            lastQuizRegFieldRef.current = null;
            trackQuizRegStep("form_opened");
          }
        }
        params.delete("auth");
        const nextQs = params.toString();
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", nextUrl);
      }
    } catch {}

    return () => {
      window.removeEventListener('openAuth', handleOpenAuth);
      window.removeEventListener('open-auth', handleOpenAuth);
    };
  }, []);

useEffect(() => {
    let isMounted = true;
    const checkCompanyAdminStatus = async () => {
      if (!currentUser) {
        setIsCompanyAdmin(false);
        return;
      }
      const r = (currentUser.role || "").toLowerCase().replace(/[\s_]+/g, "");
      if (["superadmin", "admin", "ceo", "jobadmin"].includes(r)) {
        return;
      }
      if (r === "companyadmin") {
        if (isMounted) setIsCompanyAdmin(true);
        return;
      }
      let uid = currentUser.id;
      if (!uid && currentUser.username) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("id, role")
          .ilike("username", currentUser.username)
          .maybeSingle();
        if (prof) {
          uid = prof.id;
          const profRole = (prof.role || "").toLowerCase().replace(/[\s_]+/g, "");
          if (profRole === "companyadmin") {
            if (isMounted) setIsCompanyAdmin(true);
            return;
          }
        }
      }
      if (uid) {
        const { data: comps } = await supabase
          .from("companies")
          .select("id")
          .or(`created_by.eq.${uid},claimed_by.eq.${uid}`)
          .limit(1);
        if (isMounted) {
          setIsCompanyAdmin(!!(comps && comps.length > 0));
        }
      }
    };
    checkCompanyAdminStatus();
    const handleOpenModal = () => setShowCompanyAdminModal(true);
    window.addEventListener("openCompanyAdminModal", handleOpenModal);
    return () => {
      isMounted = false;
      window.removeEventListener("openCompanyAdminModal", handleOpenModal);
    };
  }, [currentUser]);

useEffect(() => {
  const storedUser = localStorage.getItem("currentUser");
  if (storedUser) {
    const parsed = JSON.parse(storedUser);
    setCurrentUser(parsed);
    
    // Auto-patch missing role for older sessions
    if (!parsed.role && parsed.username) {
      supabase.from("profiles").select("role").ilike("username", parsed.username).single().then(({data}) => {
        if (data && data.role) {
          parsed.role = data.role;
          localStorage.setItem("currentUser", JSON.stringify(parsed));
          setCurrentUser({...parsed});
        }
      });
    }
  }
}, []);


  const handleVerifyOtp = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setVerifyStatusMessage({ text: "Please enter the 6-digit code.", type: "error" });
      return;
    }
    setIsVerifyingCode(true);
    setVerifyStatusMessage(null);

    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: verificationEmail,
          userId: verificationUserId,
          code: verificationCode.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        trackEvent("register_verified", { email: verificationEmail });
        trackQuizRegStep("email_verified", {
          completed: true,
          emailVerified: true,
          registeredEmail: verificationEmail,
          userId: verificationUserId,
          dropReason: null,
        });
        clearQuizRegContext();
        setVerifyStatusMessage({
          text: data.message || "Email verified successfully! You've unlocked your Verified Badge (+5%).",
          type: "success",
        });
      } else {
        setVerifyStatusMessage({
          text: data.error || "Invalid verification code. Please try again.",
          type: "error",
        });
      }
    } catch (err: any) {
      setVerifyStatusMessage({ text: "Network error. Please try again.", type: "error" });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleResendVerificationCode = async () => {
    if (!verificationEmail || resendCooldown > 0) return;
    setResendingCode(true);
    try {
      const res = await fetch("/api/auth/send-verification-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: verificationEmail,
          fullName: verificationFullName,
          userId: verificationUserId,
          isResend: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        trackEvent("register_verified", { email: verificationEmail });
        setResendCooldown(60);
        setVerifyStatusMessage({ text: "A fresh 6-digit code has been sent to your email!", type: "success" });
      } else {
        setVerifyStatusMessage({ text: data.error || "Failed to resend code.", type: "error" });
      }
    } catch (e) {
      setVerifyStatusMessage({ text: "Could not resend code. Please try again.", type: "error" });
    } finally {
      setResendingCode(false);
    }
  };

  return (
    <>

  <nav className="bg-black text-white relative z-[100]">

  {/* MOBILE HEADER - 2 LINES */}
  <div className="md:hidden flex flex-col w-full">
    <div className="w-full text-center py-4 border-b border-gray-800">
      <Link href="/" onClick={() => trackNavClick("Brand Logo / Home", "navbar_mobile", "/")} className="text-sm sm:text-base md:text-xl font-bold tracking-wide md:tracking-widest uppercase flex items-center justify-center gap-2 whitespace-nowrap">
        {settings?.logo_url && <img src={settings.logo_url} alt="Site Logo" className="h-8 md:h-10 object-contain inline-block" />}
        <span>Trapped Into Architecture</span>
      </Link>
    </div>
    
    <div className="flex items-center justify-between px-4 py-3">
      <button 
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className="flex items-center gap-2 text-lg font-medium hover:text-gray-300 transition"
        aria-label="Open navigation menu"
      >
        <Menu size={24} />
        <span>Menu</span>
      </button>

      <div className="flex items-center">


          {currentUser ? (
          
            <div className="relative user-menu-container">
              <button 
                onClick={() => setShowUserMenu(!showUserMenu)} 
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm transition flex items-center gap-1.5 ${getDisplayNameTierStyles(userTier)}`}
                aria-label="Open account menu"
                title={`${userTier.toUpperCase()} Member`}
              >
                <span>{currentUser.displayName || currentUser.username || "Profile"}</span>
                <ChevronDown size={14} className="opacity-80" />
              </button>
              
    {showUserMenu && (
      <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white text-black shadow-lg overflow-hidden z-[200] border border-gray-100">
        <button
          onClick={() => {
            router.push(`/profile/${currentUser.username}?highlight=displayName`);
            setShowUserMenu(false);
          }}
          className="w-full text-left px-5 py-4 hover:bg-red-50 text-red-500 font-bold border-b border-gray-100"
        >
          My Profile
        </button>

        {claimedCompany && (
          <button
            onClick={() => {
              trackNavClick("Visit My Company", "navbar_desktop", `/companies/${claimedCompany.slug}`);
              router.push(`/companies/${claimedCompany.slug}`);
              setShowUserMenu(false);
            }}
            className="w-full text-left px-5 py-3.5 hover:bg-emerald-50 text-emerald-700 font-bold border-t border-gray-100 flex items-center justify-between"
          >
            <span>Visit My Company</span>
            <span className="text-[10px] font-semibold text-emerald-600 truncate max-w-[110px]">{claimedCompany.firm_name}</span>
          </button>
        )}

        {/* Internal Admins (Super Admin, CEO, Job Admin) */}
        {isInternalAdmin && (
          <>
            <button
              onClick={() => {
                router.push("/admin/add-job");
                setShowUserMenu(false);
              }}
              className="w-full text-left px-5 py-4 hover:bg-gray-50 border-b border-gray-100 font-medium text-gray-900"
            >
              Add New Job
            </button>
            {isSuperAdminOrCeo && (
              <button
                onClick={() => {
                  trackEvent("post_job_click", { source: "navbar_admin_preview" });
                  trackNavClick("Post a Job", "navbar_desktop", "/post-a-job");
                  router.push("/post-a-job?preview=true");
                  setShowUserMenu(false);
                }}
                className="w-full text-left px-5 py-4 hover:bg-gray-50 border-b border-gray-100 font-medium text-gray-900 flex items-center gap-1.5"
              >
                <span>Post a Job (User View)</span>
              </button>
            )}
            <button
              onClick={() => {
                router.push("/admin");
                setShowUserMenu(false);
              }}
              className="w-full text-left px-5 py-4 hover:bg-gray-50 border-b border-gray-100 font-medium text-gray-900"
            >
              Admin Panel
            </button>
          </>
        )}

        {/* Company Admins (Client-side / Employer Admins) */}
        {!isInternalAdmin && isCompanyAdmin && (
          <button
            onClick={() => {
              trackEvent("post_job_click", { source: "navbar_company_admin" });
              trackNavClick("Post a Job", "navbar_desktop", "/post-a-job");
              router.push("/post-a-job");
              setShowUserMenu(false);
            }}
            className="w-full text-left px-5 py-4 hover:bg-gray-50 border-b border-gray-100 font-medium text-gray-900"
          >
            Post a Job
          </button>
        )}

        {/* Regular Users (Job Seekers / Non-admin) */}
        {!isInternalAdmin && !isCompanyAdmin && (
          <button
            onClick={() => {
              trackEvent("post_job_click", { source: "navbar_regular_user" });
              trackNavClick("Post a Job", "navbar_desktop", "/post-a-job");
              router.push("/post-a-job");
              setShowUserMenu(false);
            }}
            className="w-full text-left px-5 py-4 hover:bg-gray-50 border-b border-gray-100 font-medium text-gray-900"
          >
            Post a Job
          </button>
        )}

        <button
          onClick={async () => {
            try {
              const storedUser = JSON.parse(localStorage.getItem("currentUser") || "null");
              if (storedUser?.id) {
                const meta = getDeviceMetadata();
                await fetch("/api/auth/sessions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "revoke",
                    userId: storedUser.id,
                    deviceId: meta.deviceId,
                  }),
                });
              }
            } catch {}
            try {
              await supabase.auth.signOut({ scope: "local" });
            } catch {}
            localStorage.removeItem("currentUser");
            window.location.href = "/";
          }}
          className="w-full text-left px-5 py-4 hover:bg-gray-50 text-red-600 font-medium"
        >
          Logout
        </button>
      </div>
    )}

            </div>
          
        ) : (
          <div className="flex gap-4">
            <button 
              onClick={() => { trackNavClick("Login", "navbar_desktop", "auth_login"); setAuthTab("login"); setShowAuthPopup(true); }}
              className="font-semibold hover:text-gray-300 transition"
            >
              Login
            </button>
            <button 
              onClick={() => { 
                trackEvent("register_intent_click", { source: "navbar_desktop" });
                trackNavClick("Register", "navbar_desktop", "auth_register");
                setAuthTab("register"); 
                setShowAuthPopup(true); 
              }}
              className="font-semibold hover:text-gray-300 transition"
            >
              Register
            </button>
          </div>
        )}
        {/* BELL ICON */}
        {currentUser && (
          <div className="relative flex items-center ml-3 md:ml-4 notif-container">
            <button onClick={handleBellClick} className="text-white hover:text-gray-300 relative p-1 transition">
              <Bell size={24} />
              {hasUnread && unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-black shadow">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            {/* FLOATING CALLOUT POPUP */}
            {hasUnread && !calloutDismissed && unreadCount > 0 && !showNotif && (
              <div className="absolute right-0 top-full mt-2.5 z-50 flex items-center bg-zinc-950 text-white text-xs font-semibold py-1.5 pl-3 pr-2 rounded-full shadow-2xl border border-zinc-700 whitespace-nowrap">
                <div 
                  onClick={handleBellClick} 
                  className="cursor-pointer flex items-center gap-1.5 hover:text-gray-200 transition"
                >
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                  <span>{unreadCount} new notification{unreadCount !== 1 ? 's' : ''}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCalloutDismissed(true);
                  }}
                  className="ml-2 p-0.5 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 transition"
                  title="Dismiss"
                  aria-label="Dismiss"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {showNotif && renderNotificationDropdown()}
          </div>
        )}
      </div>
    </div>
  </div>

  {/* DESKTOP HEADER */}
  <div className="hidden md:flex px-8 py-5 items-center justify-between w-full">
    <Link href="/" onClick={() => trackNavClick("Brand Logo / Home", "navbar_desktop", "/")} className="text-2xl font-bold flex items-center gap-3">
        {settings?.logo_url && <img src={settings.logo_url} alt="Site Logo" className="h-8 md:h-10 object-contain inline-block" />}
        <span>Trapped Into Architecture</span>
      </Link>

    <div className="flex items-center gap-4 lg:gap-5">

      {/* HOME */}
      <Link
        href="/"
        onClick={() => trackNavClick("Home", "navbar_desktop", "/")}
        className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1"
      >
        Home
      </Link>

      {/* FEED */}
      <div className="relative">
        <Link
          href="/news-feed"
          onClick={() => {
            trackNavClick("Feed", "navbar_desktop", "/news-feed");
            setHasUnreadFeed(false);
            setShowFeedBubble(false);
          }}
          className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1 inline-flex items-center gap-1.5"
        >
          <span>Feed</span>
          {hasUnreadFeed && (
            <span
              className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-black inline-block animate-pulse"
              aria-label="New posts available"
            />
          )}
        </Link>

        {showFeedBubble && hasUnreadFeed && (
          <Link
            href="/news-feed"
            onClick={() => {
              setHasUnreadFeed(false);
              setShowFeedBubble(false);
            }}
            className="absolute left-1/2 -translate-x-1/2 top-full mt-2.5 z-50 whitespace-nowrap bg-red-600 text-white text-[11px] font-extrabold px-3 py-1 rounded-full shadow-lg border border-red-400/50 animate-in fade-in slide-in-from-top-1 duration-200"
          >
            <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-red-600 rotate-45 border-l border-t border-red-400/50" />
            New Posts
          </Link>
        )}
      </div>

      {/* VACANCIES (DROPDOWN: JOBS & INTERNSHIP) */}
      <div className="relative vacancies-menu-container">
        <button
          onClick={() => {
            if (!showVacanciesMenu) trackNavClick("Vacancies Dropdown", "navbar_desktop");
            setShowVacanciesMenu(!showVacanciesMenu);
            setShowExamsMenu(false);
            setShowProfilesMenu(false);
          }}
          className="text-sm font-semibold text-gray-200 hover:text-white transition flex items-center gap-1 cursor-pointer whitespace-nowrap py-1"
          aria-expanded={showVacanciesMenu}
        >
          <span>Vacancies</span>
          <ChevronDown size={14} className={`transition-transform duration-200 opacity-80 ${showVacanciesMenu ? 'rotate-180' : ''}`} />
        </button>

        {showVacanciesMenu && (
          <div className="absolute left-0 mt-2.5 w-52 rounded-2xl bg-white text-black shadow-2xl overflow-hidden z-50 border border-gray-200 animate-in fade-in zoom-in-95 duration-100 divide-y divide-gray-200">
            <Link
              href="/jobs"
              onClick={() => { trackNavClick("Jobs", "navbar_desktop", "/jobs"); setShowVacanciesMenu(false); }}
              className="w-full text-left px-5 py-3.5 hover:bg-gray-100 text-[15px] font-bold text-gray-900 flex items-center justify-between transition group"
            >
              <span>Jobs</span>
              <span className="text-xs text-gray-400 group-hover:text-black transition">&rarr;</span>
            </Link>
            <Link
              href="/internships"
              onClick={() => { trackNavClick("Internships", "navbar_desktop", "/internships"); setShowVacanciesMenu(false); }}
              className="w-full text-left px-5 py-3.5 hover:bg-gray-100 text-[15px] font-bold text-gray-900 flex items-center justify-between transition group"
            >
              <span>Internship</span>
              <span className="text-xs text-gray-400 group-hover:text-black transition">&rarr;</span>
            </Link>
          </div>
        )}
      </div>

      {/* COMPANIES */}
      <Link
        href="/companies"
        onClick={() => trackNavClick("Companies", "navbar_desktop", "/companies")}
        className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1"
      >
        Companies
      </Link>

      {/* PROFESSIONALS */}
      <Link
        href="/professionals"
        onClick={() => trackNavClick("Professionals", "navbar_desktop", "/professionals")}
        className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1"
      >
        Professionals
      </Link>

      {/* INSTITUTIONS */}
      <Link
        href="/institutions"
        onClick={() => trackNavClick("Institutions", "navbar_desktop", "/institutions")}
        className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1"
      >
        Institutions
      </Link>

      {/* QUIZZES */}
      <Link
        href="/quizzes"
        onClick={() => trackNavClick("Quizzes", "navbar_desktop", "/quizzes")}
        className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1"
      >
        Quizzes
      </Link>

      {/* EXAMS & CERTIFICATIONS SPLIT NAV */}
      <div className="relative exams-menu-container flex items-center">
        <Link
          href="/exams"
          onClick={() => {
            trackNavClick("Exams", "navbar_desktop", "/exams");
            setShowExamsMenu(false);
            setShowVacanciesMenu(false);
            setShowProfilesMenu(false);
          }}
          className="text-sm font-semibold text-gray-200 hover:text-white transition whitespace-nowrap py-1 pr-1"
        >
          Exams
        </Link>
        <button
          type="button"
          onClick={() => {
            if (!showExamsMenu) trackNavClick("Exams Dropdown", "navbar_desktop");
            setShowExamsMenu(!showExamsMenu);
            setShowVacanciesMenu(false);
            setShowProfilesMenu(false);
          }}
          className="text-gray-200 hover:text-white transition flex items-center cursor-pointer py-1 pl-0.5"
          aria-expanded={showExamsMenu}
          aria-label="Toggle Exams submenu"
        >
          <ChevronDown size={14} className={`transition-transform duration-200 opacity-80 ${showExamsMenu ? "rotate-180" : ""}`} />
        </button>

        {showExamsMenu && (
          <div className="absolute right-0 top-full mt-2.5 w-72 rounded-2xl bg-white text-black shadow-2xl overflow-hidden z-50 border border-gray-200 animate-in fade-in zoom-in-95 duration-100 divide-y divide-gray-100">
            <div className="py-1.5">
              <div className="px-4 py-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                Entrance Exams
              </div>
              <Link
                href="/exams/nata"
                onClick={() => { trackNavClick("NATA", "navbar_desktop", "/exams/nata"); setShowExamsMenu(false); }}
                className="w-full text-left px-4 py-2.5 hover:bg-indigo-50 text-sm font-bold text-gray-800 flex items-center justify-between transition group"
              >
                <span className="flex items-center gap-2">
                  <span>NATA</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">LIVE</span>
                </span>
                <span className="text-xs text-gray-400 group-hover:text-indigo-700 transition">&rarr;</span>
              </Link>
              <Link
                href="/exams/gate"
                onClick={() => { trackNavClick("GATE AR", "navbar_desktop", "/exams/gate"); setShowExamsMenu(false); }}
                className="w-full text-left px-4 py-2.5 hover:bg-indigo-50 text-sm font-bold text-gray-800 flex items-center justify-between transition group"
              >
                <span className="flex items-center gap-2">
                  <span>GATE (AR)</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">LIVE</span>
                </span>
                <span className="text-xs text-gray-400 group-hover:text-indigo-700 transition">&rarr;</span>
              </Link>
            </div>

            <div className="py-1.5">
              <div className="px-4 py-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                Green Certifications
              </div>
              <Link
                href="/exams/igbc"
                onClick={() => { trackNavClick("IGBC", "navbar_desktop", "/exams/igbc"); setShowExamsMenu(false); }}
                className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 text-sm font-bold text-gray-800 flex items-center justify-between transition group"
              >
                <span className="flex items-center gap-2">
                  <span>IGBC AP &amp; Associate</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">LIVE</span>
                </span>
                <span className="text-xs text-gray-400 group-hover:text-emerald-700 transition">&rarr;</span>
              </Link>
              <Link
                href="/exams/leed"
                onClick={() => { trackNavClick("LEED", "navbar_desktop", "/exams/leed"); setShowExamsMenu(false); }}
                className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 text-sm font-bold text-gray-800 flex items-center justify-between transition group"
              >
                <span className="flex items-center gap-2">
                  <span>LEED GA &amp; AP</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">LIVE</span>
                </span>
                <span className="text-xs text-gray-400 group-hover:text-emerald-700 transition">&rarr;</span>
              </Link>
            </div>
          </div>
        )}
      </div>

          {/* LOGIN REGISTER BUTTON */}


  {currentUser ? (
  <div className="relative user-menu-container">
    <button
      onClick={() => setShowUserMenu(!showUserMenu)}
      className={`px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer shadow-xs ${getDisplayNameTierStyles(userTier)}`}
      title={`${userTier.toUpperCase()} Member`}
    >
      <span>{currentUser.displayName || currentUser.username || "Profile"}</span>
      <ChevronDown size={14} className="opacity-80" />
    </button>

    {showUserMenu && (
      <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white text-black shadow-lg overflow-hidden z-50">

        <button
          onClick={() => {
            trackNavClick("My Profile", "navbar_desktop", `/profile/${currentUser.username}`);
            router.push(`/profile/${currentUser.username}`);
            setShowUserMenu(false);
          }}
          className="w-full text-left px-5 py-4 hover:bg-red-50 text-red-500 font-bold"
        >
          My Profile
        </button>

        {claimedCompany && (
          <button
            onClick={() => {
              trackNavClick("Visit My Company", "navbar_desktop", `/companies/${claimedCompany.slug}`);
              router.push(`/companies/${claimedCompany.slug}`);
              setShowUserMenu(false);
            }}
            className="w-full text-left px-5 py-3.5 hover:bg-emerald-50 text-emerald-700 font-bold border-t border-gray-100 flex items-center justify-between"
          >
            <span>Visit My Company</span>
            <span className="text-[10px] font-semibold text-emerald-600 truncate max-w-[110px]">{claimedCompany.firm_name}</span>
          </button>
        )}

        {/* Internal Admins (Super Admin, CEO, Job Admin) */}
        {isInternalAdmin && (
          <>
            <button
              onClick={() => {
                router.push("/admin/add-job");
                setShowUserMenu(false);
              }}
              className="w-full text-left px-5 py-3 hover:bg-gray-100 border-b border-gray-100 font-medium text-gray-900"
            >
              Add New Job
            </button>
            {isSuperAdminOrCeo && (
              <button
                onClick={() => {
                  trackEvent("post_job_click", { source: "navbar_mobile_admin_preview" });
                  router.push("/post-a-job?preview=true");
                  setShowUserMenu(false);
                }}
                className="w-full text-left px-5 py-3 hover:bg-gray-100 border-b border-gray-100 font-medium text-gray-900 flex items-center gap-1.5"
              >
                <span>Post a Job (User View)</span>
              </button>
            )}
            <button
              onClick={() => {
                router.push("/admin");
                setShowUserMenu(false);
              }}
              className="w-full text-left px-5 py-3 hover:bg-gray-100 border-b border-gray-100 font-medium text-gray-900"
            >
              Admin Panel
            </button>
          </>
        )}

        {/* Company Admins (Client-side / Employer Admins) */}
        {!isInternalAdmin && isCompanyAdmin && (
          <button
            onClick={() => {
              trackEvent("post_job_click", { source: "navbar_mobile_company_admin" });
              router.push("/post-a-job");
              setShowUserMenu(false);
            }}
            className="w-full text-left px-5 py-3 hover:bg-gray-100 border-b border-gray-100 font-medium text-gray-900"
          >
            Post a Job
          </button>
        )}

        {/* Regular Users (Job Seekers / Non-admin) */}
        {!isInternalAdmin && !isCompanyAdmin && (
          <button
            onClick={() => {
              trackEvent("post_job_click", { source: "navbar_mobile_regular_user" });
              router.push("/post-a-job");
              setShowUserMenu(false);
            }}
            className="w-full text-left px-5 py-3 hover:bg-gray-100 border-b border-gray-100 font-medium text-gray-900"
          >
            Post a Job
          </button>
        )}

        <button
          onClick={async () => {
            try {
              const storedUser = JSON.parse(localStorage.getItem("currentUser") || "null");
              if (storedUser?.id) {
                const meta = getDeviceMetadata();
                await fetch("/api/auth/sessions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "revoke",
                    userId: storedUser.id,
                    deviceId: meta.deviceId,
                  }),
                });
              }
            } catch {}
            try {
              await supabase.auth.signOut({ scope: "local" });
            } catch {}
            localStorage.removeItem("currentUser");
            window.location.href = "/";
          }}
          className="w-full text-left px-5 py-4 hover:bg-gray-100 text-red-500"
        >
          Logout
        </button>

      </div>
    )}
  </div>
) : (
  <button
    onClick={() => {
      trackEvent("register_intent_click", { source: "navbar_mobile" });
      trackNavClick("Login / Register", "navbar_mobile", "auth");
      setShowAuthPopup(true);
    }}
    className="border border-white px-5 py-2 rounded-xl hover:bg-white hover:text-black transition"
  >
    Login / Register
  </button>
)}
        {/* BELL ICON */}
        {currentUser && (
          <div className="relative flex items-center ml-3 md:ml-4 notif-container">
            <button onClick={handleBellClick} className="text-white hover:text-gray-300 relative p-1 transition">
              <Bell size={24} />
              {hasUnread && unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-black shadow">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            {/* FLOATING CALLOUT POPUP */}
            {hasUnread && !calloutDismissed && unreadCount > 0 && !showNotif && (
              <div className="absolute right-0 top-full mt-2.5 z-50 flex items-center bg-zinc-950 text-white text-xs font-semibold py-1.5 pl-3 pr-2 rounded-full shadow-2xl border border-zinc-700 whitespace-nowrap">
                <div 
                  onClick={handleBellClick} 
                  className="cursor-pointer flex items-center gap-1.5 hover:text-gray-200 transition"
                >
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                  <span>{unreadCount} new notification{unreadCount !== 1 ? 's' : ''}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCalloutDismissed(true);
                  }}
                  className="ml-2 p-0.5 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 transition"
                  title="Dismiss"
                  aria-label="Dismiss"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {showNotif && renderNotificationDropdown()}
          </div>
        )}

        </div>

  </div>

  {/* MOBILE MENU */}
{mobileMenuOpen && (
  <div className="absolute top-full left-0 w-full bg-black text-white border-t border-gray-800 md:hidden z-50 shadow-2xl flex flex-col">
    <Link href="/" className="block px-6 py-2.5 border-b border-gray-800 text-lg hover:bg-gray-900 transition" onClick={() => { trackNavClick("Home", "navbar_mobile", "/"); setMobileMenuOpen(false); }}>Home</Link>
    <Link
      href="/news-feed"
      className="flex items-center justify-between px-6 py-2.5 border-b border-gray-800 text-lg hover:bg-gray-900 transition"
      onClick={() => {
        trackNavClick("Feed", "navbar_mobile", "/news-feed");
        setHasUnreadFeed(false);
        setShowFeedBubble(false);
        setMobileMenuOpen(false);
      }}
    >
      <span className="inline-flex items-center gap-2">
        <span>Feed</span>
        {hasUnreadFeed && (
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block animate-pulse" />
        )}
      </span>
      {hasUnreadFeed && (
        <span className="text-[10px] font-extrabold uppercase tracking-wider bg-red-600 text-white px-2 py-0.5 rounded-full">
          New
        </span>
      )}
    </Link>
    
    {/* MOBILE VACANCIES DROPDOWN */}
    <div className="border-b border-gray-800">
      <button
        onClick={() => { if (!mobileVacanciesOpen) trackNavClick("Vacancies Dropdown", "navbar_mobile"); setMobileVacanciesOpen(!mobileVacanciesOpen); }}
        className="w-full flex items-center justify-between px-6 py-2.5 text-lg hover:bg-gray-900 transition text-left cursor-pointer"
      >
        <span>Vacancies</span>
        <ChevronDown size={18} className={`transition-transform duration-200 opacity-80 ${mobileVacanciesOpen ? 'rotate-180' : ''}`} />
      </button>
      {mobileVacanciesOpen && (
        <div className="bg-gray-900 pl-10 pr-6 py-1 divide-y divide-gray-800">
          <Link href="/jobs" className="block py-2.5 text-base font-bold text-white hover:text-amber-400 transition" onClick={() => { trackNavClick("Jobs", "navbar_mobile", "/jobs"); setMobileMenuOpen(false); }}>Jobs</Link>
          <Link href="/internships" className="block py-2.5 text-base font-bold text-white hover:text-amber-400 transition" onClick={() => { trackNavClick("Internships", "navbar_mobile", "/internships"); setMobileMenuOpen(false); }}>Internship</Link>
        </div>
      )}
    </div>

    {/* MOBILE COMPANIES */}
    <Link href="/companies" className="block px-6 py-2.5 border-b border-gray-800 text-lg hover:bg-gray-900 transition" onClick={() => { trackNavClick("Companies", "navbar_mobile", "/companies"); setMobileMenuOpen(false); }}>Companies</Link>

    {/* MOBILE PROFESSIONALS */}
    <Link href="/professionals" className="block px-6 py-2.5 border-b border-gray-800 text-lg hover:bg-gray-900 transition" onClick={() => { trackNavClick("Professionals", "navbar_mobile", "/professionals"); setMobileMenuOpen(false); }}>Professionals</Link>

    <Link href="/institutions" className="block px-6 py-2.5 border-b border-gray-800 text-lg hover:bg-gray-900 transition" onClick={() => { trackNavClick("Institutions", "navbar_mobile", "/institutions"); setMobileMenuOpen(false); }}>Institutions</Link>
    <Link href="/quizzes" className="block px-6 py-2.5 border-b border-gray-800 text-lg hover:bg-gray-900 transition" onClick={() => { trackNavClick("Quizzes", "navbar_mobile", "/quizzes"); setMobileMenuOpen(false); }}>Quizzes</Link>
    {/* MOBILE EXAMS DROPDOWN */}
    <div className="border-b border-gray-800">
      <button
        type="button"
        onClick={() => {
          if (!mobileExamsOpen) trackNavClick("Exams Dropdown", "navbar_mobile");
          setMobileExamsOpen(!mobileExamsOpen);
        }}
        className="w-full flex items-center justify-between px-6 py-2.5 text-lg hover:bg-gray-900 transition text-left cursor-pointer"
      >
        <span>Exams</span>
        <ChevronDown size={18} className={`transition-transform duration-200 opacity-80 ${mobileExamsOpen ? "rotate-180" : ""}`} />
      </button>
      {mobileExamsOpen && (
        <div className="bg-gray-900 pl-10 pr-6 py-1 divide-y divide-gray-800">
          <Link href="/exams" className="block py-2.5 text-base font-bold text-amber-400 hover:text-amber-300 transition" onClick={() => { trackNavClick("All Exams", "navbar_mobile", "/exams"); setMobileMenuOpen(false); }}>All Exams &amp; Certifications</Link>
          <Link href="/exams/nata" className="block py-2 text-sm font-bold text-white hover:text-amber-400 transition" onClick={() => { trackNavClick("NATA", "navbar_mobile", "/exams/nata"); setMobileMenuOpen(false); }}>NATA</Link>
          <Link href="/exams/gate" className="block py-2 text-sm font-bold text-white hover:text-amber-400 transition" onClick={() => { trackNavClick("GATE AR", "navbar_mobile", "/exams/gate"); setMobileMenuOpen(false); }}>GATE (AR)</Link>
          <Link href="/exams/igbc" className="block py-2 text-sm font-bold text-white hover:text-amber-400 transition" onClick={() => { trackNavClick("IGBC", "navbar_mobile", "/exams/igbc"); setMobileMenuOpen(false); }}>IGBC AP &amp; Associate</Link>
          <Link href="/exams/leed" className="block py-2 text-sm font-bold text-white hover:text-amber-400 transition" onClick={() => { trackNavClick("LEED", "navbar_mobile", "/exams/leed"); setMobileMenuOpen(false); }}>LEED GA &amp; AP</Link>
        </div>
      )}
    </div>
  </div>
)}
</nav>


{/* COMPANY ADMIN ACCESS REQUIRED MODAL */}
      {showCompanyAdminModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white text-black w-full max-w-md rounded-3xl p-6 sm:p-8 relative shadow-2xl border border-gray-100 text-center">
            <button
              type="button"
              onClick={() => setShowCompanyAdminModal(false)}
              className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:text-black hover:bg-gray-200 transition cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 border border-amber-200">
              <ShieldCheck size={28} />
            </div>

            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 mb-2">
              Company Admin Access Required
            </h3>

            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              You must own or be registered as a Company Admin to post a job.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  setShowCompanyAdminModal(false);
                  router.push("/companies");
                }}
                className="bg-black hover:bg-gray-800 text-white font-bold py-3 px-5 rounded-xl transition text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <span>Register / Claim Company</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => setShowCompanyAdminModal(false)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-3 px-5 rounded-xl transition text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AUTH POPUP */}

      {showAuthPopup && (

        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[999] p-4">

          <div className="bg-white text-black w-full max-w-md rounded-3xl p-8 relative shadow-2xl max-h-[90vh] overflow-y-auto">

            {/* CLOSE BUTTON */}

            <button
              onClick={() => {
                if (authTab === "register") {
                  trackQuizRegStep("form_started", {
                    lastFieldTouched: lastQuizRegFieldRef.current,
                    dropReason: lastQuizRegFieldRef.current
                      ? `Closed register modal at: ${lastQuizRegFieldRef.current}`
                      : "Closed register modal before typing",
                  });
                }
                setShowAuthPopup(false);
              }}
              className="absolute top-3 right-3 w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-md text-3xl hover:bg-gray-100 transition z-50"
             aria-label="Close dialog">
              <X size={20} />
            </button>

            {/* TABS */}

            <div className="flex mb-8 border rounded-2xl overflow-hidden">

              <button
                onClick={() =>
                  setAuthTab("login")
                }
                className={`flex-1 py-3 font-semibold transition
                ${
                  authTab === "login"
                    ? "bg-black text-white"
                    : "bg-white text-black"
                }`}
              >
                Login
              </button>

              <button
                onClick={() => {
                  setAuthTab("register");
                  lastQuizRegFieldRef.current = null;
                  trackQuizRegStep("form_opened");
                }}
                className={`flex-1 py-3 font-semibold transition
                ${
                  authTab === "register"
                    ? "bg-black text-white"
                    : "bg-white text-black"
                }`}
              >
                Register
              </button>

            </div>

  {/* LOGIN */}

{authTab === "login" && (

  <div className="space-y-5">

    <h2 className="text-3xl font-bold text-center">
      Welcome Back
    </h2>

    {/* EMAIL / PHONE / USERNAME */}

    <div>

      <label className="block mb-2 font-medium">
        Email / Phone / Username
        <span className="text-red-500">
          {" "}*
        </span>
      </label>

      <input
        id="login-identity"
        type="text"
        placeholder="Enter email, phone or username"
        className="w-full border rounded-xl px-4 py-3"
        required
      />

    </div>

    {/* PASSWORD */}

    <div>

      <label className="block mb-2 font-medium">
        Password
        <span className="text-red-500">
          {" "}*
        </span>
      </label>

      <div className="relative">

  <div className="relative">

  <input
    id="login-password"
    type={showLoginPassword ? "text" : "password"}
    placeholder="Enter password"
    className="w-full border rounded-xl px-4 py-3 pr-12"
    required
  />

  <button
    type="button"
    onClick={() =>
      setShowLoginPassword(!showLoginPassword)
    }
    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-black"
  >
    {showLoginPassword ? (
  <EyeOff size={20} />
) : (
  <Eye size={20} />
)}
  </button>

</div>

</div>

    </div>

    {/* FORGOT OPTIONS */}

    <div className="flex justify-between text-sm">

      <button
        type="button"
        onClick={async () => {
          const identityInput = document.getElementById(
            "login-identity"
          ) as HTMLInputElement | null;
          const currentVal = identityInput?.value?.trim() || "";
          const initialEmail = currentVal.includes("@") ? currentVal : "";

          const promptMessage =
            "💡 Tip: You can also log in directly using your Email ID and Password without your username!\n\n" +
            "If you still want to recover your @username, enter your registered email address below and we will email it to you:";

          const prompted = prompt(promptMessage, initialEmail);
          if (!prompted) return;
          const email = prompted.trim();

          if (!email || !email.includes("@")) {
            alert("Please enter a valid email address.");
            return;
          }

          try {
            const res = await fetch("/api/auth/forgot-username", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
              alert(
                "📧 If an account is associated with this email address, we have sent your username to your inbox.\n\n💡 Remember: You can also log in right now using your Email ID and Password!"
              );
            } else {
              alert(
                data.error ||
                  "Could not retrieve username. Please verify your email address."
              );
            }
          } catch (e) {
            alert("Error sending username reminder. Please try again.");
          }
        }}
        className="text-gray-500 hover:text-black transition cursor-pointer"
      >
        Forgot Username?
      </button>

      <button
        type="button"
        onClick={async () => {
          const identityInput = document.getElementById(
            "login-identity"
          ) as HTMLInputElement | null;
          let email = identityInput?.value?.trim() || "";

          // If no email entered in login box or does not contain @, prompt user
          if (!email || !email.includes("@")) {
            const prompted = prompt(
              "Enter your registered email address to receive a password reset link:",
              email.includes("@") ? email : ""
            );
            if (!prompted) return;
            email = prompted.trim();
          }

          try {
            const res = await fetch("/api/auth/forgot-password", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
              alert(
                data.message ||
                  "Password reset link has been sent to your email! Please check your inbox and spam folder."
              );
            } else {
              alert(
                data.error ||
                  "Failed to send reset link. Please verify your email."
              );
            }
          } catch (e) {
            alert("Failed to send reset link. Please try again.");
          }
        }}
        className="text-gray-500 hover:text-black transition cursor-pointer"
      >
        Forgot Password?
      </button>

    </div>

    {/* LOGIN BUTTON */}

    <button
      onClick={async () => {

        const identity =
          (
            document.getElementById(
              "login-identity"
            ) as HTMLInputElement
          )?.value?.trim();

        const password =
          (
            document.getElementById(
              "login-password"
            ) as HTMLInputElement
          )?.value;

        if (!identity || !password) {

          alert(
            "Please fill all required fields."
          );

          return;

        }

        // Support logging in via Email, Username (@username or username), or Phone
        let resolvedEmail = identity;
        if (!resolvedEmail.includes("@")) {
          const cleanIdent = resolvedEmail.replace(/^@/, "").trim().toLowerCase();
          try {
            const { data: matchedProfile } = await supabase
              .from("profiles")
              .select("email")
              .or(`username.ilike.${cleanIdent},phone.ilike.%${cleanIdent}%`)
              .maybeSingle();

            if (matchedProfile?.email) {
              resolvedEmail = matchedProfile.email;
            }
          } catch (lookupErr) {
            console.warn("Could not resolve username/phone to email:", lookupErr);
          }
        }

        const { data, error } =
  await supabase.auth.signInWithPassword({
    email: resolvedEmail,
    password,
  });

if (error) {

  alert(error.message);

  return;

}

if (data.user) {
  let userProfile = null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("email", data.user.email)
    .single();

  userProfile = profile;

  // Auto-heal missing profile row if earlier registration was blocked by RLS
  if (!userProfile) {
    try {
      const healRes = await fetch("/api/auth/create-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: data.user.id,
          email: data.user.email,
          username: data.user.email?.split("@")[0],
          fullName: data.user.user_metadata?.full_name || data.user.email?.split("@")[0],
          displayName: data.user.user_metadata?.display_name || data.user.email?.split("@")[0],
          role: "user",
        }),
      });
      const healData = await healRes.json();
      if (healData.profile) userProfile = healData.profile;
    } catch (e) {
      console.warn("Auto-heal profile error:", e);
    }
  }

  const sessionObj = {
    id: data.user.id,
    fullName: userProfile?.full_name || data.user.email?.split("@")[0],
    displayName: userProfile?.display_name || userProfile?.full_name || data.user.email?.split("@")[0],
    email: data.user.email,
    username: userProfile?.username || data.user.email?.split("@")[0],
    role: userProfile?.role || "user",
    profession: userProfile?.profession || "Architect",
  };

  localStorage.setItem("currentUser", JSON.stringify(sessionObj));
  setCurrentUser(sessionObj);

  // Register this browser/device in user_sessions
  try {
    const meta = getDeviceMetadata();
    fetch("/api/auth/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "login",
        userId: data.user.id,
        ...meta,
      }),
    }).catch(() => {});
  } catch {}

  // Global Score Recovery: Claim any pending guest quiz attempt in localStorage
  try {
    const pendingStr = localStorage.getItem("pending_quiz_attempt");
    const guestId = localStorage.getItem("quiz_guest_id");
    if (pendingStr || guestId) {
      let pendingObj: any = null;
      try { if (pendingStr) pendingObj = JSON.parse(pendingStr); } catch (e) {}

      const activeGuestId = pendingObj?.guestSessionId || guestId;
      if (activeGuestId) {
        const displayName = sessionObj.displayName || sessionObj.fullName || sessionObj.username || "Architect";
        
        // Claim all attempts matching this guest session
        await supabase
          .from("quiz_scores")
          .update({
            user_id: data.user.id,
            display_name: displayName,
          })
          .is("user_id", null)
          .eq("guest_session_id", activeGuestId);

        if (pendingObj?.attemptId) {
          await supabase
            .from("quiz_scores")
            .update({
              user_id: data.user.id,
              display_name: displayName,
            })
            .is("user_id", null)
            .eq("id", pendingObj.attemptId);
        }

        localStorage.removeItem("pending_quiz_attempt");
      }
    }
  } catch (claimErr) {
    console.warn("Global quiz score claim error:", claimErr);
  }
}

setShowAuthPopup(false);

try {
  localStorage.setItem("ti2a_user_registered", "true");
  window.dispatchEvent(new CustomEvent("ti2a-auth-login", { detail: data.user }));
} catch (e) {}

// If currently on a quiz page, do NOT reload (which would wipe out the active quiz or scorecard)
if (!window.location.pathname.startsWith("/quizzes")) {
  window.location.reload();
}

      }}
      className="w-full bg-black text-white py-3 rounded-xl hover:opacity-90 transition"
    >
      Login
    </button>

  </div>

)}


{/* SUCCESS */}

{/* VERIFY CODE */}
{authTab === "verify" && (
  <div className="text-center space-y-5 py-3">
    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-inner border border-blue-100">
      <Mail size={32} strokeWidth={2.2} />
    </div>

    <div className="space-y-1">
      <h2 className="text-2xl font-extrabold text-gray-900">
        Verify Your Email
      </h2>
      <p className="text-xs font-semibold text-blue-700 bg-blue-50 py-1 px-3 rounded-full inline-block border border-blue-200">
        Verification Code Sent
      </p>
    </div>

    <p className="text-gray-600 text-xs sm:text-sm max-w-sm mx-auto leading-relaxed">
      We sent a 6-digit verification code to <strong className="text-gray-900">{verificationEmail || "your email"}</strong>. Enter it below to unlock your <strong className="text-emerald-700">Verified Badge (+5% score)</strong>.
    </p>

    {verifyStatusMessage && (
      <div className={`p-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 ${
        verifyStatusMessage.type === "success" 
          ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
          : "bg-red-50 text-red-700 border border-red-200"
      }`}>
        {verifyStatusMessage.type === "success" ? <Check size={14} /> : <AlertCircle size={14} />}
        <span>{verifyStatusMessage.text}</span>
      </div>
    )}

    {verifyStatusMessage?.type === "success" ? (
      <button
        type="button"
        onClick={() => {
          setAuthTab("login");
          setVerifyStatusMessage(null);
          setVerificationCode("");
        }}
        className="w-full bg-black hover:bg-gray-800 text-white py-3.5 rounded-2xl font-bold transition shadow-sm mt-2 cursor-pointer flex items-center justify-center gap-2"
      >
        <span>Proceed to Login</span>
        <ArrowRight size={16} />
      </button>
    ) : (
      <div className="space-y-3">
        <div>
          <input
            type="text"
            maxLength={6}
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
            placeholder="• • • • • •"
            className="w-full text-center tracking-[12px] text-2xl font-mono font-bold py-3.5 px-4 bg-gray-50 border-2 border-gray-200 rounded-2xl focus:border-black focus:bg-white focus:outline-none transition shadow-inner"
          />
        </div>

        <button
          type="button"
          disabled={verificationCode.length !== 6 || isVerifyingCode}
          onClick={handleVerifyOtp}
          className="w-full bg-black hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 rounded-2xl font-bold transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
        >
          {isVerifyingCode ? (
            <span>Verifying Code...</span>
          ) : (
            <>
              <ShieldCheck size={18} />
              <span>Verify Email (+5% Score)</span>
            </>
          )}
        </button>

        <div className="flex items-center justify-between text-xs text-gray-500 pt-2 px-1">
          <button
            type="button"
            disabled={resendingCode || resendCooldown > 0}
            onClick={handleResendVerificationCode}
            className="hover:text-black font-semibold underline underline-offset-4 cursor-pointer disabled:opacity-50 disabled:no-underline"
          >
            {resendingCode
              ? "Sending fresh code..."
              : resendCooldown > 0
              ? `Resend in ${resendCooldown}s`
              : "Resend Code"}
          </button>

          <button
            type="button"
            onClick={() => {
              setAuthTab("login");
              setVerifyStatusMessage(null);
            }}
            className="hover:text-gray-900 cursor-pointer text-gray-400"
          >
            Verify later & Log In →
          </button>
        </div>
      </div>
    )}
  </div>
)}

{authTab === "success" && (
  <div className="text-center space-y-5 py-6">
    <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2 shadow-inner">
      <Check size={44} strokeWidth={2.5} />
    </div>
    <div className="space-y-1">
      <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
        Thanks for Registering with Us! 🎉
      </h2>
      <p className="text-xs sm:text-sm font-semibold text-emerald-700 bg-emerald-50 py-1 px-3 rounded-full inline-block border border-emerald-200 mt-1">
        Welcome to Trapped Into Architecture
      </p>
    </div>
    <p className="text-gray-600 text-sm max-w-sm mx-auto leading-relaxed">
      Your account is ready. Log in now to build your architectural profile, explore studios, and connect with firms across India.
    </p>

    <div className="space-y-3 pt-2">
      <button 
        type="button"
        onClick={() => setAuthTab("login")} 
        className="w-full bg-black hover:bg-gray-800 text-white py-3.5 rounded-2xl font-bold transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
      >
        <span>Proceed to Login</span>
        <ArrowRight size={16} />
      </button>

      {verificationEmail && (
        <button
          type="button"
          disabled={resendingCode}
          onClick={async () => {
            await handleResendVerificationCode();
            setAuthTab("verify");
          }}
          className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 py-3 rounded-2xl font-bold transition cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm"
        >
          <ShieldCheck size={16} />
          <span>{resendingCode ? "Sending code..." : "Request Verification Code (+5% Score)"}</span>
        </button>
      )}
    </div>
  </div>
)}

{/* REGISTER */}

{authTab === "register" && (

  <div className="space-y-5">

    <h2 className="text-3xl font-bold text-center">
      Create Account
    </h2>

    {/* Quick Google & LinkedIn Sign-Up (Pre-fills Name & Email — no form bypass) */}
    {oauthPendingUser ? (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-900 flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">
            ✓ Connected via {oauthPendingUser.provider} ({oauthPendingUser.email})
          </p>
          <p className="text-emerald-700 mt-0.5">
            Your Name and verified Email are pre-filled. Please choose a username, password, and complete the remaining fields below.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut();
            setOauthPendingUser(null);
            const emailEl = document.getElementById("register-email") as HTMLInputElement | null;
            if (emailEl) emailEl.value = "";
          }}
          className="text-emerald-700 hover:text-emerald-950 font-bold underline shrink-0 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    ) : (
      <>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => handleOAuthSignUp("google")}
            className="w-full flex items-center justify-center gap-2.5 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 font-bold py-2.5 px-4 rounded-xl shadow-2xs transition cursor-pointer text-sm"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            <span>Create account using Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleOAuthSignUp("linkedin_oidc")}
            className="w-full flex items-center justify-center gap-2.5 bg-[#0A66C2] hover:bg-[#004182] text-white font-bold py-2.5 px-4 rounded-xl shadow-2xs transition cursor-pointer text-sm"
          >
            <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
            </svg>
            <span>Create account using LinkedIn</span>
          </button>
        </div>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-gray-200" />
          <span className="shrink mx-3 text-xs font-semibold text-gray-400 uppercase">auto-fill name &amp; email, then complete form</span>
          <div className="flex-grow border-t border-gray-200" />
        </div>
      </>
    )}

    {/* FULL NAME */}

    <div>

      <label className="block mb-2 font-medium">
        Full Name
        <span className="text-red-500">
          {" "}*
        </span>
      </label>

      <input
        id="register-name"
        type="text"
        placeholder="Enter full name"
        onChange={(e) => {
          handleQuizRegFieldTouch("Full Name");
          setStudioNameWarning(/\b(architects|studio|associates|consultants|interiors)\b/i.test(e.target.value));
        }}
        className="w-full border rounded-xl px-4 py-3"
        required
      />
      {studioNameWarning && (
        <p className="mt-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          ⚠️ It looks like you entered a studio name. Please use your <strong>personal name</strong> for your user profile—you can register or claim your Studio Page separately.
        </p>
      )}

    </div>
{/* USERNAME */}

<div className="relative">

  {/* LABEL */}

  <div className="flex items-center gap-2 mb-2">

    <label className="font-medium">
      Username
      <span className="text-red-500">
        {" "}*
      </span>
    </label>

    {/* QUESTION MARK */}

    <div className="relative group">

      <div className="w-5 h-5 rounded-full bg-gray-200 text-black flex items-center justify-center text-xs cursor-pointer">
        ?
      </div>

      {/* TOOLTIP */}

      <div className="absolute left-7 top-0 hidden group-hover:block bg-black text-white text-xs rounded-xl px-4 py-3 w-72 z-50 shadow-lg">

        &bull; Minimum 5 characters <br />
        &bull; Maximum 12 characters <br />
        &bull; Username is non-case sensitive <br />
        &bull; Only letters, numbers, dots and underscore allowed <br />
        &bull; No spaces allowed

      </div>

    </div>

  </div>

  {/* INPUT */}

  <input
    id="register-username"
    type="text"
    placeholder="Choose username"
    className="w-full border rounded-xl px-4 py-3"
    required
    minLength={5}
    maxLength={12}
    onChange={(e) => {
      handleQuizRegFieldTouch("Username");
      const value =
        e.target.value.toLowerCase();

      const usernameMessage =
        document.getElementById(
          "username-message"
        );

      if (!usernameMessage) return;

      /* VALID CHARACTERS */

      const validPattern =
        /^[a-z0-9._]+$/;

      
        if (value.length < 5) {
          usernameMessage.innerHTML = "Minimum 5 characters required";
          usernameMessage.className = "text-sm mt-2 text-red-500";
        } else if (value.length > 12) {
          usernameMessage.innerHTML = "Maximum 12 characters allowed";
          usernameMessage.className = "text-sm mt-2 text-red-500";
        } else if (!validPattern.test(value)) {
          usernameMessage.innerHTML = "Only letters, numbers, dots and underscore allowed";
          usernameMessage.className = "text-sm mt-2 text-red-500";
        } else {
          usernameMessage.innerHTML = "Checking availability...";
          usernameMessage.className = "text-sm mt-2 text-gray-500";
          
          supabase.from('profiles').select('username').ilike('username', value).maybeSingle().then(({ data }) => {
            if (data) {
              usernameMessage.innerHTML = "Username already taken";
              usernameMessage.className = "text-sm mt-2 text-red-500";
            } else {
              usernameMessage.innerHTML = "Username available &#10003;";
              usernameMessage.className = "text-sm mt-2 text-green-600";
            }
          });
        }

    }}
  />

  {/* LIVE MESSAGE */}

  <p
    id="username-message"
    className="text-sm mt-2"
  ></p>

</div>


  
  {/* PROFESSION */}
  <div>
    <label className="block mb-2 font-medium">
      Profession
      <span className="text-red-500"> *</span>
    </label>
    <select
      id="register-profession"
      onChange={() => handleQuizRegFieldTouch("Profession")}
      className="w-full border rounded-xl px-4 py-3"
      required
    >
      <option value="">Select Profession</option>
      <option value="Practising Architect / Principal Architect">Practising Architect / Principal Architect</option>
      <option value="Academician / Professor / Faculty">Academician / Professor / Faculty</option>
      <option value="Architecture Student">Architecture Student (Undergraduate / Postgraduate)</option>
      <option value="NATA / B.Arch Aspirant (School Student)">NATA / B.Arch Aspirant (10th / 12th Student)</option>
      <option value="Research Scholar / PhD">Research Scholar / PhD</option>
      <option value="Other Design Professional">Other Design Professional / Enthusiast</option>
    </select>
  </div>

  {/* DISPLAY NAME */}
  <div className="relative">
    <div className="flex items-center gap-2 mb-2">
      <label className="font-medium text-gray-800">
        Display Name
        <span className="text-gray-400 font-normal text-xs ml-1.5">(Optional)</span>
      </label>
      
      {/* QUESTION MARK */}
      <div className="relative group">
        <div className="w-5 h-5 rounded-full bg-gray-200 text-gray-700 flex items-center justify-center text-xs font-bold cursor-pointer">
          ?
        </div>
        
        {/* TOOLTIP */}
        <div className="absolute left-7 top-0 hidden group-hover:block bg-gray-950 text-white text-[11px] rounded-xl px-3.5 py-2.5 w-60 z-50 shadow-xl leading-relaxed">
          If left blank, your @username will be used automatically. You can customize this anytime in your profile settings.
        </div>
      </div>
    </div>
    
    <input
      id="register-display-name"
      type="text"
      placeholder="Leave blank to use @username"
      className="w-full border rounded-xl px-4 py-3 text-black text-base"
    />
  </div>
  
  {/* CONTACT METHOD */}

<div className="space-y-5">

  {/* EMAIL */}

  <div>

    <label className="flex items-center justify-between mb-2 font-medium">
      <span>
        Email
        <span className="text-red-500">
          {" "}*
        </span>
      </span>
      {oauthPendingUser && (
        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
          Verified via {oauthPendingUser.provider} ✓
        </span>
      )}
    </label>

    <input
      id="register-email"
      type="email"
      placeholder="Enter email"
      readOnly={Boolean(oauthPendingUser)}
      className={`w-full border rounded-xl px-4 py-3 ${oauthPendingUser ? "bg-gray-100 text-gray-600 cursor-not-allowed" : ""}`}
      onChange={(e) => {
        handleQuizRegFieldTouch("Email");
        const value =
          e.target.value.toLowerCase();

        const emailMessage =
          document.getElementById(
            "email-message"
          );

        if (!emailMessage) return;

        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!validEmail.test(value)) {
          emailMessage.innerHTML = "Enter valid email address";
          emailMessage.className = "text-sm mt-2 text-red-500";
        } else {
          emailMessage.innerHTML = "Checking availability...";
          emailMessage.className = "text-sm mt-2 text-gray-500";
          
          supabase.from('profiles').select('email').ilike('email', value).maybeSingle().then(({ data }) => {
            if (data) {
              emailMessage.innerHTML = "Email already registered";
              emailMessage.className = "text-sm mt-2 text-red-500";
            } else {
              emailMessage.innerHTML = "Email available &#10003;";
              emailMessage.className = "text-sm mt-2 text-green-600";
            }
          });
        }

      }}
    />

    <p
      id="email-message"
      className="text-sm mt-2"
    ></p>

  </div>

 {/* PHONE */}

<div>

  <label className="block mb-2 font-medium">
    Phone Number
    <span className="text-red-500"> *</span>
  </label>

  {/* INSTRUCTION */}

  <p className="text-sm text-gray-500 mb-2">
    Enter number along with country code
    (Example: +91 9876543210)
  </p>

  <div className="flex gap-3">

    {/* COUNTRY CODE */}

    <input
      type="text"
      placeholder="+91"
      id="country-code"
      className="w-24 border rounded-xl px-4 py-3"
    />

    {/* PHONE NUMBER */}

    <input
      id="register-phone"
      type="tel"
      placeholder="9876543210"
      className="flex-1 border rounded-xl px-4 py-3"
      onChange={(e) => {
        handleQuizRegFieldTouch("Phone Number");
        const value =
          e.target.value;

        const code =
          (
            document.getElementById(
              "country-code"
            ) as HTMLInputElement
          )?.value || "";

        const fullPhone =
          code + value;

        const phoneMessage =
          document.getElementById(
            "phone-message"
          );

        if (!phoneMessage) return;

        
        const validPhone = /^[0-9]{10}$/;
        if (!validPhone.test(value)) {
          phoneMessage.innerHTML = "Enter 10-digit number";
          phoneMessage.className = "text-sm mt-2 text-red-500";
        } else {
          phoneMessage.innerHTML = "Checking availability...";
          phoneMessage.className = "text-sm mt-2 text-gray-500";
          
          supabase.from('profiles').select('phone').eq('phone', fullPhone).maybeSingle().then(({ data }) => {
            if (data) {
              phoneMessage.innerHTML = "Phone number already registered";
              phoneMessage.className = "text-sm mt-2 text-red-500";
            } else {
              phoneMessage.innerHTML = "Phone available &#10003;";
              phoneMessage.className = "text-sm mt-2 text-green-600";
            }
          });
        }

      }}
    />

  </div>

  {/* MESSAGE */}

  <p
    id="phone-message"
    className="text-sm mt-2"
  ></p>

</div>

</div>

    {/* PASSWORD */}

<div className="relative">

  {/* LABEL */}

  <div className="flex items-center gap-2 mb-2">

    <label className="font-medium">
      Password
      <span className="text-red-500">
        {" "}*
      </span>
    </label>

    {/* QUESTION MARK */}

    <div className="relative group">

      <div className="w-5 h-5 rounded-full bg-gray-200 text-black flex items-center justify-center text-xs cursor-pointer">
        ?
      </div>

      {/* TOOLTIP */}

      <div className="absolute left-7 top-0 hidden group-hover:block bg-black text-white text-xs rounded-xl px-4 py-3 w-64 z-50 shadow-lg">

        &bull; Minimum 8 characters <br />
        &bull; Maximum 16 characters <br />
        &bull; Must contain letters and numbers <br />
        &bull; Special characters allowed

      </div>

    </div>

  </div>

  {/* PASSWORD INPUT */}

  <div className="relative">

  <input
    id="register-password"
    type={
      showRegisterPassword
        ? "text"
        : "password"
    }
    placeholder="Create password"
    className="w-full border rounded-xl px-4 py-3 pr-12"
    required
    minLength={8}
    maxLength={16}
    onChange={(e) => {
      handleQuizRegFieldTouch("Password");
      const value = e.target.value;

      const passwordMessage =
        document.getElementById(
          "password-message"
        );

      if (!passwordMessage) return;

      if (value.length < 8) {

        passwordMessage.innerHTML =
          "Minimum 8 characters required";

        passwordMessage.className =
          "text-sm mt-2 text-red-500";

      } else if (value.length > 16) {

        passwordMessage.innerHTML =
          "Maximum 16 characters allowed";

        passwordMessage.className =
          "text-sm mt-2 text-red-500";

      } else if (
        !/[A-Za-z]/.test(value) ||
        !/[0-9]/.test(value)
      ) {

        passwordMessage.innerHTML =
          "Password must contain letters and numbers";

        passwordMessage.className =
          "text-sm mt-2 text-red-500";

      } else {

        passwordMessage.innerHTML =
          "Strong password &#10003;";

        passwordMessage.className =
          "text-sm mt-2 text-green-600";

      }

    }}
  />

  <button
  type="button"
  onClick={() =>
    setShowRegisterPassword(
      !showRegisterPassword
    )
  }
  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-black"
>
  {showRegisterPassword ? (
    <EyeOff size={20} />
  ) : (
    <Eye size={20} />
  )}
</button>

</div>

  {/* LIVE MESSAGE */}

  <p
    id="password-message"
    className="text-sm mt-2"
  ></p>

</div>

    {/* PRIVACY POLICY CHECKBOX */}
    <label className="flex items-start gap-2.5 cursor-pointer text-xs text-gray-700 mb-4 select-none group">
      <input
        type="checkbox"
        id="agree-privacy-policy"
        checked={agreedToPolicy}
        onChange={(e) => {
          handleQuizRegFieldTouch("Privacy Policy");
          setAgreedToPolicy(e.target.checked);
        }}
        className="w-4 h-4 mt-0.5 rounded border-gray-300 text-black focus:ring-black accent-black cursor-pointer shrink-0"
      />
      <span className="leading-snug">
        I have read and agree to the{" "}
        <Link
          href="/privacy-policy"
          onClick={() => setShowAuthPopup(false)}
          className="text-black underline font-semibold hover:text-gray-600"
        >
          Privacy Policy
        </Link>
        .
      </span>
    </label>

    {/* REGISTER BUTTON */}

    <button
      type="button"
      onClick={async () => {
        /* GET VALUES */

        const fullName = (
          document.getElementById(
            "register-name"
          ) as HTMLInputElement
        )?.value.trim();

        
          const displayName = (
            document.getElementById(
              "register-display-name"
            ) as HTMLInputElement
          )?.value.trim();
  const username = (
          document.getElementById(
            "register-username"
          ) as HTMLInputElement
        )?.value.trim();

        const password = (
          document.getElementById(
            "register-password"
          ) as HTMLInputElement
        )?.value;

        const email = (
          document.getElementById(
            "register-email"
          ) as HTMLInputElement
        )?.value.trim();

        const phone = (
          document.getElementById(
            "register-phone"
          ) as HTMLInputElement
        )?.value.trim();

        const profession = (
            document.getElementById(
              "register-profession"
            ) as HTMLSelectElement
          )?.value;
          
          

        /* VALIDATIONS */

        if (!fullName) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Full Name", dropReason: "Validation: Missing full name" });
          alert("Enter full name");
          return;
        }

        /* USERNAME RULES */

        if (!profession) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Profession", dropReason: "Validation: Profession not selected" });
          alert("Select profession");
          return;
        }

        const usernameRegex = /^[a-zA-Z0-9._]{5,12}$/;

        if (!usernameRegex.test(username)) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Username", dropReason: "Validation: Username rule (5-12 chars)" });
          alert(
            "Username must be 5 to 12 characters and only contain letters, numbers, dots, or underscores."
          );
          return;
        }

        /* HARD BLOCK: FIRM / STUDIO KEYWORDS IN PERSONAL NAME OR USERNAME */
        if (hasFirmKeywordInFullName(fullName)) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Full Name", dropReason: "Validation: Firm/Studio keyword in Full Name" });
          alert(FIRM_FULL_NAME_ERROR);
          return;
        }

        if (hasFirmKeywordInUsername(username)) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Username", dropReason: "Validation: Firm/Studio keyword in Username" });
          alert(FIRM_USERNAME_ERROR);
          return;
        }

        /* PASSWORD RULES */

        const passwordRegex =
          /^[a-zA-Z0-9!@#$%^&*()_+={}:;"'<>,.?/-]{8,16}$/;

        if (!passwordRegex.test(password)) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Password", dropReason: "Validation: Password rule (8-16 chars)" });
          alert("Password must be 8 to 16 characters.");
          return;
        }

        /* EMAIL & PHONE VALIDATION */

        if (!email) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Email", dropReason: "Validation: Missing email address" });
          alert("Enter email address");
          return;
        }

        if (!phone) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Phone Number", dropReason: "Validation: Missing phone number" });
          alert("Enter phone number");
          return;
        }

        if (!agreedToPolicy) {
          trackQuizRegStep("validation_failed", { lastFieldTouched: "Privacy Policy", dropReason: "Validation: Privacy Policy unchecked" });
          alert("Please tick the checkbox to agree to the Privacy Policy before registering.");
          return;
        }

        let fullPhone = null;
        if (phone) {
          const countryCode = (document.getElementById("country-code") as HTMLInputElement)?.value || "";
          fullPhone = countryCode + phone;
        }

        const finalDisplayName = displayName || username;

        /* CHECK COMMON EMAIL DOMAIN TYPOS BEFORE SIGNUP */
        const emailLower = String(email || "").trim().toLowerCase();
        const typoMap: Record<string, string> = {
          "@gamil.com": "@gmail.com",
          "@gmial.com": "@gmail.com",
          "@gmai.com": "@gmail.com",
          "@gnail.com": "@gmail.com",
          "@yaho.com": "@yahoo.com",
          "@outlok.com": "@outlook.com",
        };
        const matchedTypo = Object.keys(typoMap).find((t) => emailLower.endsWith(t));
        if (matchedTypo) {
          alert(`Please check your email address — did you mean "${emailLower.replace(matchedTypo, typoMap[matchedTypo])}"?`);
          return;
        }

        /* PREVENT DUPLICATE ACCOUNTS BY PHONE NUMBER */
        if (fullPhone) {
          const { data: existingPhoneRow } = await supabase
            .from("profiles")
            .select("id")
            .eq("phone", fullPhone)
            .limit(1)
            .maybeSingle();

          if (existingPhoneRow && existingPhoneRow.id !== oauthPendingUser?.id) {
            trackQuizRegStep("validation_failed", {
              lastFieldTouched: "Phone Number",
              dropReason: "Duplicate phone number",
            });
            alert("An account with this phone number already exists. Please log in instead.");
            return;
          }
        }

        /* CREATE OR UPDATE USER IN SUPABASE AUTH */
        trackEvent("register_submit_click", { profession });
        trackQuizRegStep("submit_clicked", {
          profession,
          registeredName: finalDisplayName || fullName,
          registeredEmail: email,
        });

        let registeredUser: any = null;

        if (oauthPendingUser) {
          const { data: updatedData, error: updateErr } = await supabase.auth.updateUser({
            password,
            data: {
              username,
              full_name: fullName,
              display_name: finalDisplayName,
              profession,
              phone: fullPhone || null,
            },
          });

          if (updateErr) {
            trackQuizRegStep("auth_failed", {
              dropReason: `OAuth update error: ${updateErr.message}`,
              registeredName: finalDisplayName || fullName,
              registeredEmail: email,
              profession,
            });
            alert(updateErr.message);
            return;
          }
          registeredUser = updatedData?.user || { id: oauthPendingUser.id, email: oauthPendingUser.email };
        } else {
          const { data: authData, error: authError } =
            await supabase.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo:
                  typeof window !== "undefined" ? `${window.location.origin}/verify-email` : undefined,
                data: {
                  username,
                  full_name: fullName,
                  display_name: finalDisplayName,
                  profession,
                  phone: fullPhone || null,
                },
              },
            });

          if (authError) {
            trackQuizRegStep("auth_failed", {
              dropReason: `Signup error: ${authError.message}`,
              registeredName: finalDisplayName || fullName,
              registeredEmail: email,
              profession,
            });
            alert(authError.message);
            return;
          }
          registeredUser = authData.user;
        }

        const authData = { user: registeredUser };

        /* CREATE PROFILE */

        if (authData.user) {
          console.log("AUTH USER:", authData.user);

          let profileCreated = false;
          if (oauthPendingUser) {
            const res = await fetch("/api/auth/create-profile", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: authData.user.id,
                email,
                username,
                fullName,
                displayName: finalDisplayName,
                phone: fullPhone || null,
                profession,
                role: "user",
                avatarUrl: oauthPendingUser.avatarUrl || null,
                isEmailVerified: true,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data?.success) {
              alert(data?.error || "Could not complete registration.");
              return;
            }
            profileCreated = true;
          } else {
            try {
              const {
                data: profileData,
                error: profileError,
              } = await supabase
                .from("profiles")
                .upsert(
                  [
                    {
                      id: authData.user.id,
                      username,
                      full_name: fullName,
                      display_name: finalDisplayName,
                      email,
                      phone: fullPhone || null,
                      profession,
                      role: "user",
                      bio: "",
                    },
                  ],
                  { onConflict: "id" }
                )
                .select();

              if (!profileError && profileData?.length) {
                profileCreated = true;
              } else if (profileError) {
                console.warn("Client profile upsert error, invoking backend fallback:", profileError);
              }
            } catch (insertErr) {
              console.warn("Client upsert failed:", insertErr);
            }
          }

          // Fallback: If client insert failed (e.g. Row Level Security policy blocked it), create via service role
          if (!profileCreated) {
            try {
              const res = await fetch("/api/auth/create-profile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userId: authData.user.id,
                  email,
                  username,
                  fullName,
                  displayName: finalDisplayName,
                  phone: fullPhone || null,
                  profession,
                  role: "user",
                }),
              });
              const data = await res.json();
              if (data.success) {
                profileCreated = true;
              }
            } catch (backendErr) {
              console.error("Backend profile fallback error:", backendErr);
            }
          }

          console.log("PROFILE CREATED SUCCESSFULLY");

          // Score Preservation: Instantly claim any pending guest quiz attempt upon registration
          let claimedQuizScore = false;
          try {
            const pendingStr = localStorage.getItem("pending_quiz_attempt");
            const guestId = localStorage.getItem("quiz_guest_id");
            if (pendingStr || guestId) {
              let pendingObj: any = null;
              try { if (pendingStr) pendingObj = JSON.parse(pendingStr); } catch (e) {}
              const activeGuestId = pendingObj?.guestSessionId || guestId;
              if (activeGuestId) {
                const targetName = displayName || fullName || username || "Architect";
                const { data: claimedGuestRows } = await supabase
                  .from("quiz_scores")
                  .update({
                    user_id: authData.user.id,
                    display_name: targetName,
                  })
                  .is("user_id", null)
                  .eq("guest_session_id", activeGuestId)
                  .select("id");
                if (claimedGuestRows && claimedGuestRows.length > 0) claimedQuizScore = true;

                // Also link any guest quiz_attempts rows to this registered user
                await supabase
                  .from("quiz_attempts")
                  .update({
                    user_id: authData.user.id,
                    display_name: targetName,
                    player_type: "registered",
                  })
                  .is("user_id", null)
                  .eq("guest_session_id", activeGuestId);

                if (pendingObj?.attemptId) {
                  const { data: claimedIdRows } = await supabase
                    .from("quiz_scores")
                    .update({
                      user_id: authData.user.id,
                      display_name: targetName,
                    })
                    .is("user_id", null)
                    .eq("id", pendingObj.attemptId)
                    .select("id");
                  if (claimedIdRows && claimedIdRows.length > 0) claimedQuizScore = true;
                }
              }
            }
          } catch (claimErr) {
            console.warn("Registration quiz score claim error:", claimErr);
          }

          trackQuizRegStep("account_created", {
            completed: true,
            scoresClaimed: claimedQuizScore,
            userId: authData.user.id,
            registeredName: finalDisplayName || fullName,
            registeredEmail: email,
            profession,
            dropReason: null,
          });

          // Dispatch CEO Alert for New User Registration (awaited with keepalive so it isn't aborted)
          try {
            await fetch("/api/notify/ceo", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              keepalive: true,
              body: JSON.stringify({
                type: "USER_REGISTRATION",
                data: {
                  userId: authData.user.id,
                  fullName,
                  username,
                  email,
                  phone: fullPhone || null,
                  profession,
                },
              }),
            });
          } catch (err) {
            console.warn("Failed to notify CEO of new registration:", err);
          }

          
                    // Save registration details in case user requests verification
          setVerificationEmail(email);
          setVerificationFullName(fullName);
          setVerificationUserId(authData.user.id);
          setVerificationCode("");
          setVerifyStatusMessage(null);

          // Automatically dispatch verification email on manual registration (OAuth emails are already verified)
          if (!oauthPendingUser) {
            try {
              const verifyRes = await fetch("/api/auth/send-verification-code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  email,
                  fullName: finalDisplayName || fullName,
                  userId: authData.user.id,
                }),
              });
              const verifyJson = await verifyRes.json().catch(() => ({}));
              if (verifyRes.ok && verifyJson?.emailSent) {
                setVerifyStatusMessage({
                  text: `Verification email sent to ${email}. Please check your inbox or spam folder.`,
                  type: "success",
                });
              } else {
                setVerifyStatusMessage({
                  text: verifyJson?.error || "Account created, but we could not send the email automatically. Click Request Verification Code below.",
                  type: "error",
                });
              }
            } catch {
              setVerifyStatusMessage({
                text: "Account created. Click Request Verification Code below to receive your verification email.",
                type: "error",
              });
            }
          }

          setOauthPendingUser(null);
          await supabase.auth.signOut();
          try {
            localStorage.setItem("ti2a_user_registered", "true");
            window.dispatchEvent(new CustomEvent("ti2a-auth-registered", { detail: { userId: authData.user.id, email } }));
          } catch (e) {}
          trackEvent("register_success", { userId: authData.user.id });
          setAuthTab("success");
        }
      }}
      className="w-full bg-black text-white py-4 rounded-2xl font-semibold hover:opacity-90 transition"
    >
      Register
    </button>
  </div>
)}

</div>

</div>

)}
  
      {/* FIRST-TIME LOGIN WELCOME MODAL */}
      {showWelcomeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => {
            localStorage.setItem("tia_has_seen_welcome", "true");
            setShowWelcomeModal(false);
          }}
        >
          <div
            className="bg-[#FBF9F5] border border-[#E8E2D5] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl text-left relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background architectural glow */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-amber-200/20 rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="flex items-start justify-between mb-4 relative z-10">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
                  🏛️ Welcome to TIA
                </span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                  Welcome, {currentUser?.displayName || currentUser?.username || "Architect"}!
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                  You are now part of India&apos;s premier platform dedicated exclusively to architecture, interior design, and studio careers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem("tia_has_seen_welcome", "true");
                  setShowWelcomeModal(false);
                }}
                className="p-1.5 text-gray-400 hover:text-black rounded-lg hover:bg-gray-100 transition cursor-pointer"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* 3 Quick Action Steps */}
            <div className="space-y-2.5 mb-6 relative z-10">
              <Link
                href={`/profile/${currentUser?.username || ""}?tab=details`}
                onClick={() => {
                  localStorage.setItem("tia_has_seen_welcome", "true");
                  setShowWelcomeModal(false);
                }}
                className="flex items-center gap-3.5 p-3 rounded-2xl bg-white border border-gray-200 hover:border-black transition group cursor-pointer shadow-xs"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
                  1
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-gray-900 group-hover:text-black">
                    Complete Your Profile
                  </h4>
                  <p className="text-[11px] text-gray-500 truncate">
                    Reach Gold Tier (66%+) to post jobs, claim studios, and get verified.
                  </p>
                </div>
                <ArrowRight size={14} className="text-gray-400 group-hover:text-black transition" />
              </Link>

              <Link
                href="/companies"
                onClick={() => {
                  localStorage.setItem("tia_has_seen_welcome", "true");
                  setShowWelcomeModal(false);
                }}
                className="flex items-center gap-3.5 p-3 rounded-2xl bg-white border border-gray-200 hover:border-black transition group cursor-pointer shadow-xs"
              >
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-sm shrink-0">
                  2
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-gray-900 group-hover:text-black">
                    Claim or Register Your Studio
                  </h4>
                  <p className="text-[11px] text-gray-500 truncate">
                    Manage your practice dossier, invite team, and publish openings.
                  </p>
                </div>
                <ArrowRight size={14} className="text-gray-400 group-hover:text-black transition" />
              </Link>

              <div className="p-3 rounded-2xl bg-[#E8F8EE] border border-[#A7E8BD] flex items-center gap-3.5 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center text-lg shrink-0">
                  📲
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-gray-900">
                    Invite Peers on WhatsApp
                  </h4>
                  <p className="text-[11px] text-gray-600">
                    Help fellow architects, students, and studios discover the portal.
                  </p>
                </div>
              </div>
            </div>

            {/* Buttons: Direct WhatsApp Invite + Get Started */}
            <div className="flex flex-col sm:flex-row gap-2.5 relative z-10">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  "Hey! I just joined Trapped Into Architecture — India's dedicated architectural job, studio directory & professional networking portal. Explore studios, jobs, quizzes & features: https://trappedintoarchitecture.com"
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition"
              >
                <span>📲</span>
                <span>Invite Friends on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  localStorage.setItem("tia_has_seen_welcome", "true");
                  setShowWelcomeModal(false);
                }}
                className="py-3 px-5 rounded-xl bg-black hover:bg-gray-800 text-white font-bold text-xs sm:text-sm transition cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL DIALOG BOX: ALL NOTIFICATIONS & ACTIVITY CENTER */}
      {showAllNotifsModal && (
        <div 
          className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150"
          onClick={() => setShowAllNotifsModal(false)}
        >
          <div 
            className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 text-black animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-200 flex items-center justify-between bg-gray-50/80 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center shadow-md shrink-0">
                  <Bell size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-black text-gray-900 leading-tight">Notification Center</h2>
                    {unreadCount > 0 && (
                      <span className="bg-red-600 text-white text-xs font-black px-2 py-0.5 rounded-full">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    Comprehensive overview of all administrative requests, visitor inquiries, team dispatches, and user growth
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 transition cursor-pointer"
                  >
                    Mark All as Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAllNotifsModal(false)}
                  className="w-9 h-9 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 flex items-center justify-center text-gray-600 hover:text-black transition cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="p-3 sm:p-4 bg-gray-100/60 border-b border-gray-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shrink-0">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search notifications by keyword, firm, or user..."
                  value={notifModalSearch}
                  onChange={(e) => setNotifModalSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-black font-medium"
                />
              </div>

              {isCeoOrSuper && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  <button
                    type="button"
                    onClick={() => setNotifActiveTab("all")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                      notifActiveTab === "all" ? "bg-black text-white shadow-xs" : "bg-white text-gray-600 border border-gray-200 hover:text-black"
                    }`}
                  >
                    All ({isCeoOrSuper ? groupedAllNotifs.length : notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifActiveTab("approvals")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      notifActiveTab === "approvals" ? "bg-amber-600 text-white shadow-xs" : "bg-white text-gray-600 border border-gray-200 hover:text-black"
                    }`}
                  >
                    <span>🚨 Approvals</span>
                    {approvalCount > 0 && <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-full font-black">{approvalCount}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifActiveTab("replies")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      notifActiveTab === "replies" ? "bg-blue-600 text-white shadow-xs" : "bg-white text-gray-600 border border-gray-200 hover:text-black"
                    }`}
                  >
                    <span>💬 Messages</span>
                    {replyCount > 0 && <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded-full font-black">{replyCount}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifActiveTab("growth")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      notifActiveTab === "growth" ? "bg-emerald-700 text-white shadow-xs" : "bg-white text-gray-600 border border-gray-200 hover:text-black"
                    }`}
                  >
                    <span>🎉 Growth</span>
                    {growthCount > 0 && <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full font-black">{growthCount}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifActiveTab("dispatches")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      notifActiveTab === "dispatches" ? "bg-zinc-800 text-white shadow-xs" : "bg-white text-gray-600 border border-gray-200 hover:text-black"
                    }`}
                  >
                    <span>📢 Dispatches</span>
                    {dispatchCount > 0 && <span className="text-[10px] bg-gray-200 text-gray-800 px-1.5 py-0.2 rounded-full font-black">{dispatchCount}</span>}
                  </button>
                </div>
              )}
            </div>

            {/* Modal Body (Scrollable List with Large Cards) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {modalFilteredNotifs.length === 0 ? (
                <div className="py-16 text-center text-gray-400">
                  <p className="text-base font-bold text-gray-600">No notifications match your filter</p>
                  <p className="text-xs text-gray-400 mt-1">Try switching categories or clearing your search keywords</p>
                </div>
              ) : (
                modalFilteredNotifs.map((n: any) => {
                  const isItemUnread = isNotifUnread(n);
                  const cStyle = getNotifColorStyle(n, isItemUnread, isCeoOrSuper && notifActiveTab !== "all");
                  return (
                    <div
                      key={n.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${cStyle.modalCard}`}
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        <div className="text-2xl shrink-0 mt-0.5">{n.icon || "🔔"}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            {n.categoryLabel && (
                              <span className={`text-[11px] font-black uppercase tracking-wider border px-2 py-0.5 rounded-md ${cStyle.badge}`}>
                                {n.categoryLabel}
                              </span>
                            )}
                            <span className="text-xs text-gray-400 font-medium">
                              {new Date(n.time).toLocaleString("en-US", {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit"
                              })}
                            </span>
                            <span className="text-xs text-gray-300">•</span>
                            <span className="text-xs text-gray-500 font-semibold">
                              {timeAgo(n.time)}
                            </span>
                            {isItemUnread && (
                              <span className={`text-[10px] font-black uppercase text-white px-2 py-0.5 rounded-full ml-auto ${cStyle.dot}`}>
                                New
                              </span>
                            )}
                          </div>
                          <p className="text-sm sm:text-base font-medium text-gray-900 leading-snug">
                            {n.message}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 self-end sm:self-center flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleReadStatus(n.id);
                          }}
                          title={isItemUnread ? "Mark as read" : "Mark as unread"}
                          className={`px-3 py-2 rounded-xl border transition cursor-pointer flex items-center gap-1.5 text-xs font-bold ${
                            isItemUnread
                              ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                              : "bg-white text-gray-500 border-gray-200 hover:text-black hover:bg-gray-100"
                          }`}
                        >
                          {isItemUnread ? <MailOpen size={14} /> : <Mail size={14} />}
                          <span className="hidden sm:inline">
                            {isItemUnread ? "Mark Read" : "Mark Unread"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer whitespace-nowrap"
                        >
                          <span>{n.actionText || "Open in New Tab"}</span>
                          <ExternalLink size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 sm:p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500 shrink-0">
              <span>Showing {modalFilteredNotifs.length} notification{modalFilteredNotifs.length !== 1 ? 's' : ''}</span>
              <button
                type="button"
                onClick={() => setShowAllNotifsModal(false)}
                className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl transition cursor-pointer"
              >
                Close Dialog
              </button>
            </div>
          </div>
        </div>
      )}
      <EmailSeparationModal
        currentUser={currentUser}
        onLogout={async () => {
          localStorage.removeItem("currentUser");
          setCurrentUser(null);
          await supabase.auth.signOut().catch(() => {});
          window.location.href = "/";
        }}
      />
</>
);
}