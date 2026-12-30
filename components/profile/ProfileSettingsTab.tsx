"use client";

import React, { useState, useEffect } from "react";
import { Check, Monitor, Smartphone, Tablet, LogOut, Loader2, Globe, Share2, Bell, Briefcase, Zap } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getDeviceMetadata } from "@/utils/deviceSession";
import {
  DEFAULT_PUSH_PREFS,
  PushPreferences,
  getActivePushEndpoint,
  getSavedPushPrefs,
  isWebPushSupported,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  updateWebPushPreferences,
} from "@/utils/webPush";

interface ProfileSettingsTabProps {
  user: any;
  onUserUpdate?: (updated: any) => void;
}

export default function ProfileSettingsTab({
  user,
  onUserUpdate,
}: ProfileSettingsTabProps) {
  const [displayProfilePublicly, setDisplayProfilePublicly] = useState<boolean>(
    user?.display_profile_publicly !== false
  );
  const [allowPublicSharing, setAllowPublicSharing] = useState<boolean>(
    user?.allow_public_sharing !== false
  );
  const [savingVisibility, setSavingVisibility] = useState<boolean>(false);

  const handleToggleVisibility = async (
    field: "display_profile_publicly" | "allow_public_sharing",
    newValue: boolean
  ) => {
    if (field === "display_profile_publicly") setDisplayProfilePublicly(newValue);
    if (field === "allow_public_sharing") setAllowPublicSharing(newValue);

    setSavingVisibility(true);
    try {
      const { data: updatedRows, error } = await supabase
        .from("profiles")
        .update({ [field]: newValue })
        .eq("id", user.id)
        .select("id");

      if (error || !updatedRows || updatedRows.length === 0) {
        const res = await fetch("/api/profile/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, payload: { [field]: newValue } }),
        });
        const resData = await res.json();
        if (!res.ok || !resData?.success) {
          throw new Error(resData?.error || error?.message || "Failed to update setting");
        }
      }

      if (onUserUpdate) {
        onUserUpdate({ ...user, [field]: newValue });
      }
      try {
        const stored = localStorage.getItem("currentUser");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.id === user.id) {
            localStorage.setItem("currentUser", JSON.stringify({ ...parsed, [field]: newValue }));
          }
        }
      } catch {}
    } catch (e: any) {
      console.error("Error updating visibility:", e);
      alert(e?.message || "Failed to update visibility setting.");
    } finally {
      setSavingVisibility(false);
    }
  };
  // Logged-In Devices State
  const [sessions, setSessions] = useState<any[]>([]);
  const [loadingSessions, setLoadingSessions] = useState<boolean>(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingAllOthers, setRevokingAllOthers] = useState<boolean>(false);
  const [sessionNotice, setSessionNotice] = useState<string>("");
  const currentDeviceId = typeof window !== "undefined" ? getDeviceMetadata().deviceId : "";

  const fetchActiveSessions = async () => {
    if (!user?.id) return;
    setLoadingSessions(true);
    try {
      const meta = getDeviceMetadata();
      await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "heartbeat",
          userId: user.id,
          ...meta,
        }),
      });
      const res = await fetch(
        `/api/auth/sessions?userId=${encodeURIComponent(user.id)}&deviceId=${encodeURIComponent(meta.deviceId)}`
      );
      const data = await res.json();
      if (data.success) {
        setSessions(data.sessions || []);
      }
    } catch (e) {
      console.warn("Failed to load active sessions:", e);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchActiveSessions();
  }, [user?.id]);

  const handleRevokeDevice = async (targetDeviceId: string, deviceName: string) => {
    if (!confirm(`Log out from "${deviceName}"?`)) return;
    setRevokingId(targetDeviceId);
    setSessionNotice("");
    try {
      const res = await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          userId: user.id,
          deviceId: targetDeviceId,
        }),
      });
      if (res.ok) {
        if (targetDeviceId === currentDeviceId) {
          await supabase.auth.signOut({ scope: "local" });
          localStorage.removeItem("currentUser");
          window.location.href = "/";
          return;
        }
        setSessions((prev) => prev.filter((s) => s.device_id !== targetDeviceId));
        setSessionNotice(`Logged out from ${deviceName}.`);
      }
    } catch (e) {
      console.warn("Failed revoking device:", e);
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllOthers = async () => {
    if (!confirm("Log out of all other browsers and devices except this one?")) return;
    setRevokingAllOthers(true);
    setSessionNotice("");
    try {
      await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke_others",
          userId: user.id,
          currentDeviceId,
        }),
      });
      setSessions((prev) => prev.filter((s) => s.device_id === currentDeviceId));
      setSessionNotice("All other devices have been logged out.");
    } catch (e) {
      console.warn("Failed revoking other devices:", e);
    } finally {
      setRevokingAllOthers(false);
    }
  };

  const [pushPrefs, setPushPrefs] = useState<PushPreferences>(DEFAULT_PUSH_PREFS);
  const [pushConnected, setPushConnected] = useState<boolean>(false);
  const [pushLoading, setPushLoading] = useState<boolean>(false);
  const [pushStatus, setPushStatus] = useState<string>("");
  const isCeo =
    String(user?.role || "")
      .toLowerCase()
      .replace(/[\s_]+/g, "") === "ceo";

  useEffect(() => {
    setPushPrefs(getSavedPushPrefs());
    getActivePushEndpoint().then((ep) => setPushConnected(Boolean(ep)));
  }, []);

  const handleSavePushPrefs = async (nextPrefs: PushPreferences) => {
    setPushPrefs(nextPrefs);
    setPushLoading(true);
    setPushStatus("");
    try {
      const endpoint = await getActivePushEndpoint();
      if (!endpoint && (nextPrefs.allow_quizzes || nextPrefs.allow_jobs)) {
        const res = await subscribeToWebPush(nextPrefs);
        if (!res.ok) {
          setPushStatus(res.error || "Please allow browser notifications to enable alerts.");
          return;
        }
        setPushConnected(true);
        setPushStatus("Notifications enabled and synced.");
      } else {
        await updateWebPushPreferences(nextPrefs);
        setPushStatus("Alert preferences saved.");
      }
    } finally {
      setPushLoading(false);
    }
  };

  const handleDisableAllPush = async () => {
    setPushLoading(true);
    setPushStatus("");
    try {
      await unsubscribeFromWebPush();
      setPushPrefs({ ...pushPrefs, allow_quizzes: false, quiz_rate: "off", allow_jobs: false, job_rate: "off" });
      setPushConnected(false);
      setPushStatus("Browser notifications turned off.");
    } finally {
      setPushLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* DIRECTORY & VISIBILITY */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
        <div className="mb-4 pb-3 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900">Settings</h2>
          <p className="text-xs text-gray-500 mt-1">
            Directory listing, profile sharing &amp; active sessions
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-gray-700 shrink-0">
                <Globe size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Display publicly in Professionals Directory</p>
                <p className="text-xs text-gray-500">Allow your profile to appear on the TI2A Professionals page</p>
              </div>
            </div>
            <button
              type="button"
              disabled={savingVisibility}
              onClick={() => handleToggleVisibility("display_profile_publicly", !displayProfilePublicly)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                displayProfilePublicly
                  ? "bg-black text-white border-black"
                  : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              {displayProfilePublicly ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-gray-700 shrink-0">
                <Share2 size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Allow Public Profile Sharing</p>
                <p className="text-xs text-gray-500">Let others share your public profile link</p>
              </div>
            </div>
            <button
              type="button"
              disabled={savingVisibility}
              onClick={() => handleToggleVisibility("allow_public_sharing", !allowPublicSharing)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                allowPublicSharing
                  ? "bg-black text-white border-black"
                  : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              {allowPublicSharing ? "Enabled" : "Disabled"}
            </button>
          </div>
        </div>
      </div>

      {/* BROWSER & MOBILE PUSH ALERTS */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Bell size={18} className="text-amber-500" /> Browser &amp; Mobile Push Alerts
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Get notified even when the site is closed — Quizzes at 5:30 PM IST, Job Summaries at 7:30 PM IST
            </p>
          </div>
          {pushConnected && (
            <button
              type="button"
              disabled={pushLoading}
              onClick={handleDisableAllPush}
              className="text-xs font-semibold text-red-600 hover:underline cursor-pointer shrink-0"
            >
              Turn Off All
            </button>
          )}
        </div>

        {!isWebPushSupported() ? (
          <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-xl p-3">
            Push notifications are not supported in this browser.
          </p>
        ) : (
          <div className="space-y-3">
            {isCeo && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-black text-amber-400 flex items-center justify-center shrink-0">
                    <Bell size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">CEO Instant Push Alerts (This Device)</p>
                    <p className="text-xs text-gray-600">
                      Daily-grouped user registrations, verifications, studio claims &amp; job alerts
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pushLoading}
                  onClick={async () => {
                    if (pushConnected) {
                      await handleDisableAllPush();
                    } else {
                      setPushLoading(true);
                      setPushStatus("");
                      try {
                        const res = await subscribeToWebPush({
                          allow_quizzes: pushPrefs.allow_quizzes,
                          quiz_rate: pushPrefs.quiz_rate,
                          allow_jobs: false,
                          job_rate: "off",
                        });
                        if (res.ok) {
                          setPushConnected(true);
                          setPushStatus("CEO Instant Push Alerts enabled on this device.");
                        } else {
                          setPushStatus(res.error || "Please allow browser notifications.");
                        }
                      } finally {
                        setPushLoading(false);
                      }
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                    pushConnected
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-black text-amber-400 border-black"
                  }`}
                >
                  {pushConnected ? "Connected" : "Allow CEO Alerts"}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Zap size={16} />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">Quick Quiz Alerts (5:30 PM IST)</p>
                  <p className="text-xs text-gray-500">1-tap daily architecture question straight from your notification bar</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  disabled={pushLoading}
                  value={pushPrefs.allow_quizzes ? pushPrefs.quiz_rate : "off"}
                  onChange={(e) => {
                    const val = e.target.value as "daily" | "weekly" | "off";
                    handleSavePushPrefs({
                      ...pushPrefs,
                      allow_quizzes: val !== "off",
                      quiz_rate: val,
                    });
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-gray-300 bg-white text-gray-800 cursor-pointer"
                >
                  <option value="daily">Daily (5:30 PM)</option>
                  <option value="weekly">Weekly</option>
                  <option value="off">Off</option>
                </select>
              </div>
            </div>

            {!isCeo && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                    <Briefcase size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">Job Summary Alerts (7:30 PM IST)</p>
                    <p className="text-xs text-gray-500">Strict opt-in digest of new studio openings &amp; internships</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    disabled={pushLoading}
                    value={pushPrefs.allow_jobs ? pushPrefs.job_rate : "off"}
                    onChange={(e) => {
                      const val = e.target.value as "daily" | "weekly" | "off";
                      handleSavePushPrefs({
                        ...pushPrefs,
                        allow_jobs: val !== "off",
                        job_rate: val,
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border border-gray-300 bg-white text-gray-800 cursor-pointer"
                  >
                    <option value="off">Off (Opt-in)</option>
                    <option value="daily">Daily (7:30 PM)</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>
            )}

            {pushStatus && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                {pushStatus}
              </p>
            )}
          </div>
        )}
      </div>

      {/* LOGGED-IN DEVICES & ACTIVE SESSIONS */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Logged-in Devices</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Active sessions for your account
            </p>
          </div>

        {sessions.length > 1 && (
          <button
            type="button"
            onClick={handleRevokeAllOthers}
            disabled={revokingAllOthers}
            className="text-xs font-bold px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition cursor-pointer flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-50"
          >
            <LogOut size={13} />
            <span>{revokingAllOthers ? "Logging out..." : "Log Out All Other Devices"}</span>
          </button>
        )}
      </div>

      {sessionNotice && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Check size={14} />
          <span>{sessionNotice}</span>
        </div>
      )}

      {loadingSessions ? (
        <div className="p-6 rounded-2xl border border-gray-100 bg-gray-50 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
          <Loader2 size={15} className="animate-spin" />
          <span>Checking active devices...</span>
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-5 rounded-2xl border border-gray-100 bg-gray-50 text-xs text-gray-600">
          Active session tracking will appear here once you log in across devices.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sessions.map((s) => {
            const isCurrent = s.device_id === currentDeviceId;
            const DevIcon =
              s.device_type === "mobile"
                ? Smartphone
                : s.device_type === "tablet"
                ? Tablet
                : Monitor;
            const lastActive = s.last_active_at
              ? new Date(s.last_active_at).toLocaleString("en-IN", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Recently";

            return (
              <div
                key={s.id || s.device_id}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border ${
                  isCurrent
                    ? "bg-emerald-50/40 border-emerald-200"
                    : "bg-gray-50 border-gray-200"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-white text-gray-600 border border-gray-200"
                    }`}
                  >
                    <DevIcon size={17} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {s.device_name || "Web Browser"}
                      </p>
                      {isCurrent && (
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          This Device
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Last active: {lastActive}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRevokeDevice(s.device_id, s.device_name || "this device")}
                  disabled={revokingId === s.device_id}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer shrink-0 flex items-center gap-1.5 disabled:opacity-50 ${
                    isCurrent
                      ? "bg-white hover:bg-gray-100 text-gray-700 border-gray-300"
                      : "bg-red-50 hover:bg-red-100 text-red-700 border-red-200"
                  }`}
                >
                  <LogOut size={12} />
                  <span>{revokingId === s.device_id ? "..." : "Log out"}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
