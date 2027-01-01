"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { trackQuickPushEvent } from "@/utils/quizAnalytics";
import { Bell, BellOff, Check, Clock, Send, Sparkles, X } from "lucide-react";
import {
  DEFAULT_PUSH_PREFS,
  getActivePushEndpoint,
  getSavedPushPrefs,
  isWebPushSupported,
  PushPreferences,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  updateWebPushPreferences,
} from "@/utils/webPush";

export function PushSettingsModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [prefs, setPrefs] = useState<PushPreferences>(DEFAULT_PUSH_PREFS);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setSupported(isWebPushSupported());
    setPrefs(getSavedPushPrefs());
    getActivePushEndpoint().then((ep) => setIsSubscribed(Boolean(ep)));
  }, [isOpen]);

  if (!isOpen) return null;

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleToggleEnable = async () => {
    setBusy(true);
    const res = await subscribeToWebPush(prefs);
    setBusy(false);
    if (res.ok) {
      setIsSubscribed(true);
      showStatus("Browser notifications enabled!");
    } else {
      showStatus(res.error || "Could not enable notifications.");
    }
  };

  const handlePrefChange = async (patch: Partial<PushPreferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    await updateWebPushPreferences(patch);
    showStatus("Preferences saved.");
  };

  const handleUnsubscribe = async () => {
    setBusy(true);
    await unsubscribeFromWebPush();
    setIsSubscribed(false);
    setPrefs(getSavedPushPrefs());
    setBusy(false);
    showStatus("Unsubscribed from browser notifications.");
  };

  const handleSendTest = async () => {
    setBusy(true);
    try {
      const ep = await getActivePushEndpoint();
      if (!ep) {
        showStatus("Enable browser notifications first to test.");
        return;
      }
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "test_quiz", endpoint: ep }),
      });
      const data = await res.json();
      if (res.ok) {
        showStatus("Test notification dispatched! Check your OS notification tray.");
      } else {
        showStatus(data.error || "Could not send test notification.");
      }
    } catch {
      showStatus("Failed to send test notification.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Bell size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-gray-950">Notification Settings</h3>
              <p className="text-xs text-gray-500">Works for both Guests &amp; Registered Users</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {!supported ? (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            This browser does not support Web Push notifications. On iPhone, tap <strong>Share → Add to Home Screen</strong> first.
          </div>
        ) : !isSubscribed ? (
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
            <p className="text-xs text-gray-700 leading-relaxed">
              Enable browser notifications to get Daily Quick Quizzes (5/day) or opt-in Daily Job Summaries on your phone &amp; desktop.
            </p>
            <button
              type="button"
              onClick={handleToggleEnable}
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? "Enabling..." : "🔔 Enable Browser Notifications"}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Quizzes Toggle */}
            <div className="p-3.5 rounded-2xl border border-gray-200 bg-gray-50/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-gray-900">Quick Quiz Alerts</div>
                  <div className="text-[11px] text-gray-500 flex items-center gap-1">
                    <Clock size={11} /> Sent daily at 5:30 PM IST
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.allow_quizzes}
                  onChange={(e) =>
                    handlePrefChange({
                      allow_quizzes: e.target.checked,
                      quiz_rate: e.target.checked ? "daily" : "off",
                    })
                  }
                  className="w-4 h-4 accent-black cursor-pointer"
                />
              </div>
              {prefs.allow_quizzes && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-gray-500 font-semibold">Rate:</span>
                  {(["daily", "weekly"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handlePrefChange({ quiz_rate: r })}
                      className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                        prefs.quiz_rate === r
                          ? "bg-black text-white"
                          : "bg-white border border-gray-200 text-gray-700"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Job Summary Toggle */}
            <div className="p-3.5 rounded-2xl border border-gray-200 bg-gray-50/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-gray-900">Job Summary Alerts (Opt-In)</div>
                  <div className="text-[11px] text-gray-500 flex items-center gap-1">
                    <Clock size={11} /> Sent daily at 7:30 PM IST
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.allow_jobs}
                  onChange={(e) =>
                    handlePrefChange({
                      allow_jobs: e.target.checked,
                      job_rate: e.target.checked ? "daily" : "off",
                    })
                  }
                  className="w-4 h-4 accent-black cursor-pointer"
                />
              </div>
              {prefs.allow_jobs && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-gray-500 font-semibold">Rate:</span>
                  {(["daily", "weekly"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handlePrefChange({ job_rate: r })}
                      className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                        prefs.job_rate === r
                          ? "bg-black text-white"
                          : "bg-white border border-gray-200 text-gray-700"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleSendTest}
                disabled={busy}
                className="flex-1 py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send size={13} />
                <span>Send Test Notification</span>
              </button>
              <button
                type="button"
                onClick={handleUnsubscribe}
                disabled={busy}
                className="py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <BellOff size={13} />
                <span>Opt Out</span>
              </button>
            </div>
          </div>
        )}

        {statusMsg && (
          <div className="text-center text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3">
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  );
}

const DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
const POPUP_GAP_MS = 60 * 1000; // 1 minute breathing room between popups

function recordPopupClosed() {
  try {
    localStorage.setItem("ti2a_last_popup_closed_at", String(Date.now()));
  } catch {}
}

function getRemainingPopupGapMs(): number {
  try {
    const last = Number(localStorage.getItem("ti2a_last_popup_closed_at") || "0");
    if (!last) return 0;
    return Math.max(0, POPUP_GAP_MS - (Date.now() - last));
  } catch {
    return 0;
  }
}

function isDismissedRecently(key: string): boolean {
  try {
    const until = Number(localStorage.getItem(key) || "0");
    return until > Date.now();
  } catch {
    return false;
  }
}

function setDismissedCooldown(key: string) {
  try {
    localStorage.setItem(key, String(Date.now() + DISMISS_COOLDOWN_MS));
  } catch {}
}

export function GlobalPushOptInToasts() {
  const pathname = usePathname();
  const [activeToast, setActiveToast] = useState<"quiz" | "job" | null>(null);
  const [busy, setBusy] = useState(false);

  // Persist across route changes once activeToast is shown, until user explicitly allows or cancels.
  useEffect(() => {
    if (!isWebPushSupported()) return;
    if (pathname === "/quizzes/quick-daily") return;
    if (activeToast !== null) return;
    if (Notification.permission === "denied") return;

    let isCeo = false;
    try {
      const u = JSON.parse(localStorage.getItem("currentUser") || "null");
      isCeo = String(u?.role || "").toLowerCase().replace(/[\s_]+/g, "") === "ceo";
    } catch {}

    const prefs = getSavedPushPrefs();
    const canShowQuiz =
      !prefs.allow_quizzes &&
      !isDismissedRecently("ti2a_quiz_push_dismissed_until");

    const canShowJob =
      !isCeo &&
      !prefs.allow_jobs &&
      !isDismissedRecently("ti2a_job_push_dismissed_until") &&
      (pathname === "/jobs" || prefs.allow_quizzes === true);

    const gapMs = getRemainingPopupGapMs();

    // Priority 1: Quizzes (5s on /quizzes, 30s on any other page)
    if (canShowQuiz && (pathname === "/quizzes" || !canShowJob)) {
      const delayMs = Math.max(pathname === "/quizzes" ? 5000 : 30000, gapMs);
      const timer = setTimeout(() => setActiveToast("quiz"), delayMs);
      return () => clearTimeout(timer);
    }

    // Priority 2: Jobs (15s on /jobs, or 60s after allowing/closing a prior popup)
    if (canShowJob) {
      const delayMs = Math.max(15000, gapMs);
      const timer = setTimeout(() => setActiveToast("job"), delayMs);
      return () => clearTimeout(timer);
    }

    // Fallback: if on /jobs without quizzes allowed, still allow quiz toast at 30s if job is dismissed
    if (canShowQuiz) {
      const delayMs = Math.max(30000, gapMs);
      const timer = setTimeout(() => setActiveToast("quiz"), delayMs);
      return () => clearTimeout(timer);
    }
  }, [pathname, activeToast]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).__ti2aPushToastActive = Boolean(activeToast);
      window.dispatchEvent(
        new CustomEvent("ti2a_push_toast_state", {
          detail: { active: Boolean(activeToast) },
        })
      );
      if (activeToast) {
        trackQuickPushEvent("push_prompt_shown", { type: activeToast, page: pathname });
      }
    }
  }, [activeToast, pathname]);

  if (!activeToast) return null;

  if (activeToast === "quiz") {
    const handleAllow = async () => {
      setBusy(true);
      const res = await subscribeToWebPush({ allow_quizzes: true, quiz_rate: "daily" });
      trackQuickPushEvent("push_prompt_allow", { type: "quiz", granted: res.ok, page: pathname });
      setDismissedCooldown("ti2a_quiz_push_dismissed_until");
      recordPopupClosed();
      setBusy(false);
      setActiveToast(null);
    };

    const handleDismiss = () => {
      trackQuickPushEvent("push_prompt_dismiss", { type: "quiz", page: pathname });
      setDismissedCooldown("ti2a_quiz_push_dismissed_until");
      recordPopupClosed();
      setActiveToast(null);
    };

    return (
      <div className="fixed bottom-3 left-3 right-3 sm:left-6 sm:right-auto sm:bottom-6 z-[70] sm:w-[340px] max-w-[360px] bg-[#111827] text-white rounded-2xl p-4 shadow-2xl border border-white/10 border-l-[3px] border-l-amber-400 animate-in fade-in slide-in-from-bottom-4 duration-300">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close"
          className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <X size={14} />
        </button>

        <div className="pr-6 text-center">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400 mb-1">
            <Sparkles size={11} />
            <span>5:30 PM IST Daily</span>
          </div>
          <h4 className="text-sm font-black text-white leading-snug">
            Play Daily Quizzes
          </h4>
          <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
            5 free quick architecture questions every day.
          </p>
        </div>

        <div className="flex items-center justify-center gap-2.5 mt-3.5">
          <button
            type="button"
            onClick={handleAllow}
            disabled={busy}
            className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black cursor-pointer disabled:opacity-50 transition"
          >
            {busy ? "Enabling..." : "Allow"}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold cursor-pointer transition"
          >
            Later
          </button>
        </div>
      </div>
    );
  }

  const handleAllowJob = async () => {
    setBusy(true);
    const res = await subscribeToWebPush({ allow_jobs: true, job_rate: "daily" });
    trackQuickPushEvent("push_prompt_allow", { type: "job", granted: res.ok, page: pathname });
    setDismissedCooldown("ti2a_job_push_dismissed_until");
    recordPopupClosed();
    setBusy(false);
    setActiveToast(null);
  };

  const handleDismissJob = () => {
    trackQuickPushEvent("push_prompt_dismiss", { type: "job", page: pathname });
    setDismissedCooldown("ti2a_job_push_dismissed_until");
    recordPopupClosed();
    setActiveToast(null);
  };

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-6 sm:right-auto sm:bottom-6 z-[70] sm:w-[340px] max-w-[360px] bg-[#111827] text-white rounded-2xl p-4 shadow-2xl border border-white/10 border-l-[3px] border-l-slate-300 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <button
        type="button"
        onClick={handleDismissJob}
        aria-label="Close"
        className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
      >
        <X size={14} />
      </button>

      <div className="pr-6 text-center">
        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1">
          <Bell size={11} />
          <span>7:30 PM IST · Opt-In</span>
        </div>
        <h4 className="text-sm font-black text-white leading-snug">
          Daily Job Summary
        </h4>
        <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
          1 daily digest of new architecture jobs across India.
        </p>
      </div>

      <div className="flex items-center justify-center gap-2.5 mt-3.5">
        <button
          type="button"
          onClick={handleAllowJob}
          disabled={busy}
          className="px-4 py-1.5 rounded-xl bg-white hover:bg-slate-200 text-black text-xs font-black cursor-pointer disabled:opacity-50 transition"
        >
          {busy ? "Saving..." : "Allow"}
        </button>
        <button
          type="button"
          onClick={handleDismissJob}
          className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold cursor-pointer transition"
        >
          Later
        </button>
      </div>
    </div>
  );
}
