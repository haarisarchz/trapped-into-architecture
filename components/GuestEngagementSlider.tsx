"use client";

import React, { useState, useEffect, useRef } from "react";
import { X, Sparkles, ArrowRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { isExcludedAdminVisitor } from "@/utils/analytics";

const SLIDER_STORAGE_KEY = "ti2a_guest_slider_state_v2";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

interface SliderState {
  dayStart: number;
  shownCount: number;
  firstShownAt?: number;
  firstDismissedAt?: number;
}

export default function GuestEngagementSlider() {
  const [visible, setVisible] = useState(false);
  const [isQuizActive, setIsQuizActive] = useState(false);
  const isQuizActiveRef = useRef(false);
  const pendingShowRef = useRef<{ showNumber: number; source: string } | null>(null);
  const pathname = usePathname();
  const activeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Helper to safely dispatch Google Analytics events
  const trackGaEvent = (eventName: string, params: Record<string, any>) => {
    try {
      if (isExcludedAdminVisitor()) return;
      if (typeof window !== "undefined") {
        if (typeof (window as any).gtag === "function") {
          (window as any).gtag("event", eventName, params);
        } else if ((window as any).dataLayer) {
          (window as any).dataLayer.push({
            event: eventName,
            ...params,
          });
        }
      }
    } catch (e) {}
  };

  const isUserLoggedInOrRegistered = () => {
    try {
      if (typeof window === "undefined") return false;
      if (localStorage.getItem("currentUser")) return true;
      if (localStorage.getItem("ti2a_user_registered") === "true") return true;
    } catch (e) {}
    return false;
  };

  const readSliderState = (): SliderState => {
    const now = Date.now();
    try {
      const raw = localStorage.getItem(SLIDER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SliderState;
        if (parsed && typeof parsed.dayStart === "number" && now - parsed.dayStart < ONE_DAY_MS) {
          return parsed;
        }
      }
    } catch (e) {}
    const fresh: SliderState = { dayStart: now, shownCount: 0 };
    try {
      localStorage.setItem(SLIDER_STORAGE_KEY, JSON.stringify(fresh));
    } catch (e) {}
    return fresh;
  };

  const writeSliderState = (next: SliderState) => {
    try {
      localStorage.setItem(SLIDER_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {}
  };

  const isJobsBrowsingPath = (path: string | null) => {
    if (!path) return false;
    return (
      path.startsWith("/jobs") ||
      path.startsWith("/internships") ||
      path.startsWith("/companies")
    );
  };

  const triggerShow = (showNumber: number, source: string) => {
    if (isUserLoggedInOrRegistered()) return;
    const pushToastActive =
      typeof window !== "undefined" && Boolean((window as any).__ti2aPushToastActive);
    if (isQuizActiveRef.current || pushToastActive) {
      // Defer until the active quiz round or push opt-in toast ends
      pendingShowRef.current = { showNumber, source };
      return;
    }

    const state = readSliderState();
    if (state.shownCount >= showNumber || state.shownCount >= 2) return;

    writeSliderState({
      ...state,
      shownCount: showNumber,
      firstShownAt: showNumber === 1 ? Date.now() : state.firstShownAt,
    });
    setVisible(true);

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ti2a_guest_slider_state", { detail: { visible: true } }));
    }

    trackGaEvent("guest_popup_view", {
      source,
      show_number: showNumber,
    });
  };

  // Global event listeners: hide immediately on auth/register/login/chat or active quiz
  useEffect(() => {
    const hideImmediately = () => {
      if (activeTimerRef.current) clearTimeout(activeTimerRef.current);
      pendingShowRef.current = null;
      setVisible(false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("ti2a_guest_slider_state", { detail: { visible: false } }));
      }
    };

    const handleAuthComplete = () => {
      try {
        localStorage.setItem("ti2a_user_registered", "true");
      } catch (e) {}
      hideImmediately();
    };

    const handleOpenAuth = () => {
      setVisible(false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("ti2a_guest_slider_state", { detail: { visible: false } }));
      }
    };

    const handleQuizStart = () => {
      isQuizActiveRef.current = true;
      setIsQuizActive(true);
      setVisible(false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("ti2a_guest_slider_state", { detail: { visible: false } }));
      }
    };

    const handleQuizEnd = () => {
      isQuizActiveRef.current = false;
      setIsQuizActive(false);
      if (pendingShowRef.current && !isUserLoggedInOrRegistered()) {
        const pending = pendingShowRef.current;
        pendingShowRef.current = null;
        setTimeout(() => {
          triggerShow(pending.showNumber, pending.source);
        }, 1200);
      }
    };

    const handlePushToastState = (e: any) => {
      if (!e?.detail?.active && pendingShowRef.current) {
        const pending = pendingShowRef.current;
        pendingShowRef.current = null;
        setTimeout(() => {
          triggerShow(pending.showNumber, pending.source);
        }, 60 * 1000);
      }
    };

    window.addEventListener("ti2a_chat_opened", handleOpenAuth);
    window.addEventListener("ti2a-auth-modal-opened", handleOpenAuth);
    window.addEventListener("openAuth", handleOpenAuth);
    window.addEventListener("open-auth", handleOpenAuth);
    window.addEventListener("ti2a-auth-registered", handleAuthComplete);
    window.addEventListener("ti2a-auth-login", handleAuthComplete);
    window.addEventListener("ti2a-quiz-started", handleQuizStart);
    window.addEventListener("ti2a-quiz-ended", handleQuizEnd);
    window.addEventListener("ti2a_push_toast_state", handlePushToastState);

    return () => {
      window.removeEventListener("ti2a_chat_opened", handleOpenAuth);
      window.removeEventListener("ti2a-auth-modal-opened", handleOpenAuth);
      window.removeEventListener("openAuth", handleOpenAuth);
      window.removeEventListener("open-auth", handleOpenAuth);
      window.removeEventListener("ti2a-auth-registered", handleAuthComplete);
      window.removeEventListener("ti2a-auth-login", handleAuthComplete);
      window.removeEventListener("ti2a-quiz-started", handleQuizStart);
      window.removeEventListener("ti2a-quiz-ended", handleQuizEnd);
      window.removeEventListener("ti2a_push_toast_state", handlePushToastState);
    };
  }, []);

  // Session-wide non-resetting scheduler:
  // - Jobs browsing: 1st popup @ 10s, 2nd popup @ 5 mins after 1st dismissed
  // - Quizzes / General: 1st popup @ 30s, 2nd popup @ 10 mins after 1st dismissed
  // - Never pops up immediately when navigating between pages
  useEffect(() => {
    if (activeTimerRef.current) {
      clearTimeout(activeTimerRef.current);
      activeTimerRef.current = null;
    }

    if (pathname && pathname.startsWith("/admin")) return;
    if (isUserLoggedInOrRegistered()) {
      setVisible(false);
      return;
    }

    const state = readSliderState();
    if (state.shownCount >= 2) return;

    const jobsMode = isJobsBrowsingPath(pathname);
    const now = Date.now();

    if (state.shownCount === 0) {
      const firstDelayMs = jobsMode ? 25 * 1000 : 45 * 1000;
      const elapsed = now - state.dayStart;
      // If user already spent > delay browsing earlier in session and navigated, enforce at least a short non-intrusive buffer or exact remaining time
      const remaining = Math.max(2500, firstDelayMs - elapsed);
      activeTimerRef.current = setTimeout(() => {
        triggerShow(1, jobsMode ? "slider_first_jobs_25s" : "slider_first_45s");
      }, remaining);
    } else if (state.shownCount === 1 && state.firstDismissedAt) {
      const secondIntervalMs = jobsMode ? 5 * 60 * 1000 : 10 * 60 * 1000;
      const targetTime = state.firstDismissedAt + secondIntervalMs;
      const remaining = Math.max(0, targetTime - now);
      activeTimerRef.current = setTimeout(() => {
        triggerShow(2, jobsMode ? "slider_second_jobs_5m" : "slider_second_10m");
      }, remaining);
    }

    return () => {
      if (activeTimerRef.current) {
        clearTimeout(activeTimerRef.current);
        activeTimerRef.current = null;
      }
    };
  }, [pathname]);

  const handleDismiss = () => {
    setVisible(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ti2a_guest_slider_state", { detail: { visible: false } }));
    }

    const state = readSliderState();
    const now = Date.now();
    const updated: SliderState = {
      ...state,
      firstDismissedAt: state.shownCount === 1 ? now : state.firstDismissedAt,
    };
    writeSliderState(updated);

    if (updated.shownCount === 1 && !isUserLoggedInOrRegistered()) {
      const jobsMode = isJobsBrowsingPath(pathname);
      const secondIntervalMs = jobsMode ? 5 * 60 * 1000 : 10 * 60 * 1000;
      if (activeTimerRef.current) clearTimeout(activeTimerRef.current);
      activeTimerRef.current = setTimeout(() => {
        triggerShow(2, jobsMode ? "slider_second_jobs_5m" : "slider_second_10m");
      }, secondIntervalMs);
    }
  };

  const handleRegisterClick = () => {
    setVisible(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ti2a_guest_slider_state", { detail: { visible: false } }));
    }
    const state = readSliderState();
    writeSliderState({
      ...state,
      shownCount: 2,
      firstDismissedAt: state.firstDismissedAt || Date.now(),
    });

    // Track conversion click
    trackGaEvent("guest_register_click", {
      source: "guest_slider_popup",
      category: "conversion",
    });
    trackGaEvent("register_intent_click", {
      source: "guest_slider",
      category: "conversion",
    });

    // Trigger registration modal in Navbar
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("openAuth", { detail: "register" }));
    }
  };

  if (!visible || isQuizActive || pathname === "/quizzes/quick-daily" || isUserLoggedInOrRegistered()) return null;

  const isJobPage = pathname && pathname.startsWith("/jobs/");

  return (
    <div
      role="dialog"
      aria-label="Unlock more features on Trapped Into Architecture"
      className="fixed bottom-3 left-3 right-3 sm:left-6 sm:right-auto sm:bottom-6 z-40 sm:w-[400px] max-w-[calc(100vw-1.5rem)] bg-[#14161d] border border-[#282c38] rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-2xl transition-all animate-in fade-in slide-in-from-bottom-6 duration-300 text-left overflow-hidden text-slate-100"
    >
      {/* ARCHITECTURAL AMBER ACCENT RULER */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />

      {/* CLOSE BUTTON */}
      <button
        onClick={handleDismiss}
        aria-label="Close prompt"
        className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 w-7 h-7 flex items-center justify-center rounded-lg bg-[#1f232d] border border-[#2d3340] text-gray-400 hover:text-white transition cursor-pointer"
      >
        <X size={14} />
      </button>

      {/* TOPMOST BADGE */}
      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-wider bg-amber-500/15 border border-amber-500/35 text-amber-300 mb-1.5 sm:mb-2">
        <Sparkles size={11} className="text-amber-400" />
        <span>Unlock More Features</span>
      </div>

      {/* HEADLINE */}
      <h4 className="text-[13.5px] sm:text-base font-extrabold text-white leading-tight mb-2.5 sm:mb-3 pr-6">
        {isJobPage ? (
          <>
            Save Opening &amp;{" "}
            <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
              Apply in 1-Click
            </span>
          </>
        ) : (
          <>
            Join{" "}
            <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
              10,000+ Architects
            </span>{" "}
            &amp; Students across India
          </>
        )}
      </h4>

      {/* 2-COLUMN STRUCTURED FEATURE CHIPS (COMPACT & MOBILE-OPTIMIZED) */}
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2 mb-3 sm:mb-4">
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#1c202a] border border-[#2a303e] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold text-slate-200">
          <span className="text-[12px] sm:text-[13px] shrink-0">🏛️</span>
          <span className="truncate">Create / Claim Firms</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#1c202a] border border-[#2a303e] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold text-slate-200">
          <span className="text-[12px] sm:text-[13px] shrink-0">📢</span>
          <span className="truncate">Post Job Openings</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#1c202a] border border-[#2a303e] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold text-slate-200">
          <span className="text-[12px] sm:text-[13px] shrink-0">✨</span>
          <span className="truncate">Enrich Profile &amp; Bio</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#1c202a] border border-[#2a303e] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold text-slate-200">
          <span className="text-[12px] sm:text-[13px] shrink-0">🎯</span>
          <span className="truncate">Architecture Quizzes</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#1c202a] border border-[#2a303e] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold text-slate-200">
          <span className="text-[12px] sm:text-[13px] shrink-0">🔖</span>
          <span className="truncate">Bookmark Openings</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 bg-amber-500/10 border border-amber-500/30 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-bold text-amber-300">
          <span className="text-[12px] sm:text-[13px] shrink-0">⚡</span>
          <span className="truncate">&amp; Much More</span>
        </div>
      </div>

      {/* ACTIONS */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <button
          onClick={handleRegisterClick}
          className="flex-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-extrabold text-xs sm:text-sm py-2 sm:py-2.5 px-3.5 rounded-xl transition flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer"
        >
          <span>Register Free in 15s</span>
          <ArrowRight size={14} />
        </button>
        <button
          onClick={handleDismiss}
          className="text-xs text-slate-400 hover:text-white font-bold px-2 py-1.5 cursor-pointer transition shrink-0"
        >
          Later
        </button>
      </div>
    </div>
  );
}
