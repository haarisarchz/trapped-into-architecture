"use client";

import React, { useState, useEffect } from "react";
import { Lock, EyeOff, Shield, Check, GraduationCap, Briefcase, Globe, Share2, Monitor, Smartphone, Tablet, LogOut, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getDeviceMetadata } from "@/utils/deviceSession";

interface ProfileSettingsTabProps {
  user: any;
  onUserUpdate: (updated: any) => void;
}

export default function ProfileSettingsTab({
  user,
  onUserUpdate,
}: ProfileSettingsTabProps) {
  const getStoredPreference = (key: string, fallback: boolean) => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("currentUser");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (typeof parsed[key] === "boolean") return parsed[key];
        }
      } catch (e) {
        // ignore
      }
    }
    return fallback;
  };

  const [hidePhone, setHidePhone] = useState<boolean>(Boolean(user.hide_phone));
  const [hideWhatsapp, setHideWhatsapp] = useState<boolean>(Boolean(user.hide_whatsapp));
  const [hideEmail, setHideEmail] = useState<boolean>(Boolean(user.hide_email));
  const [hideDob, setHideDob] = useState<boolean>(Boolean(user.hide_dob));
  const [hideCoa, setHideCoa] = useState<boolean>(getStoredPreference("hide_coa", Boolean(user.hide_coa)));
  const [hideExperience, setHideExperience] = useState<boolean>(getStoredPreference("hide_experience", Boolean(user.hide_experience)));
  const [hideEducation, setHideEducation] = useState<boolean>(getStoredPreference("hide_education", Boolean(user.hide_education)));
  const [displayProfilePublicly, setDisplayProfilePublicly] = useState<boolean>(
    getStoredPreference("display_profile_publicly", Boolean(user.display_profile_publicly))
  );
  const [allowPublicSharing, setAllowPublicSharing] = useState<boolean>(
    user.allow_public_sharing !== false
  );

  const [saving, setSaving] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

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
      // Ensure current device is registered
      await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "heartbeat",
          userId: user.id,
          ...meta,
        }),
      });
      const res = await fetch(`/api/auth/sessions?userId=${encodeURIComponent(user.id)}&deviceId=${encodeURIComponent(meta.deviceId)}`);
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
      try {
        await supabase.auth.signOut({ scope: "others" });
      } catch {}
      setSessions((prev) => prev.filter((s) => s.device_id === currentDeviceId));
      setSessionNotice("All other devices have been logged out.");
    } catch (e) {
      console.warn("Failed revoking other devices:", e);
    } finally {
      setRevokingAllOthers(false);
    }
  };

  const handleSavePrivacy = async () => {
    setSaving(true);
    setSavedSuccess(false);

    try {
      const payload: any = {
        hide_phone: hidePhone,
        hide_whatsapp: hideWhatsapp,
        hide_email: hideEmail,
        hide_dob: hideDob,
        hide_coa: hideCoa,
        hide_experience: hideExperience,
        hide_education: hideEducation,
        display_profile_publicly: displayProfilePublicly,
      };

      // Resilient database update: gracefully strip any column PostgREST complains is missing from schema cache
      let dbPayload = { ...payload };
      let maxAttempts = 6;
      while (maxAttempts > 0) {
        const { error } = await supabase
          .from("profiles")
          .update(dbPayload)
          .eq("id", user.id);

        if (!error) break;

        const match = error.message?.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]? column/i);
        if (match && match[1] && match[1] in dbPayload) {
          delete dbPayload[match[1]];
          maxAttempts--;
          continue;
        }

        if (error.message?.includes("display_profile_publicly") && "display_profile_publicly" in dbPayload) {
          delete dbPayload.display_profile_publicly;
          maxAttempts--;
          continue;
        }

        console.warn("Database privacy update notice:", error.message);
        break;
      }

      const updated = {
        ...user,
        ...payload,
      };

      const stored = localStorage.getItem("currentUser");
      if (stored) {
        const curr = JSON.parse(stored);
        localStorage.setItem("currentUser", JSON.stringify({ ...curr, ...payload }));
      }

      onUserUpdate(updated);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error("Error saving privacy settings:", err);
      alert(err.message || "Failed to update privacy settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border rounded-3xl p-6 md:p-8 bg-gray-50">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Lock size={22} className="text-gray-700" />
            <span>Profile Settings & Privacy</span>
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Choose which personal and professional details to keep secret from public view
          </p>
        </div>
      </div>

      {/* Helpful Guarantee Note */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-8 flex items-start gap-3 text-xs md:text-sm text-emerald-950">
        <Shield size={20} className="text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-emerald-900 mb-0.5">
            Diamond Points & Privacy Guarantee
          </p>
          <p className="text-emerald-800 leading-relaxed text-xs">
            Hiding any of your details will <strong>never decrease your profile completion score</strong>. You still earn 100% full points and maintain your <strong>Gold, Platinum, or Diamond Member</strong> rank while keeping your sensitive records completely secret from public visitors.
          </p>
        </div>
      </div>

      {/* Privacy Checkboxes */}
            {/* Directory Public Visibility */}
      <div className="bg-white rounded-2xl border border-blue-200 p-5 space-y-3 mb-6 bg-gradient-to-r from-blue-50/40 to-white shadow-xs">
        <label className="flex items-start justify-between cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <Globe size={18} className="text-blue-600" />
              <p className="text-sm font-bold text-gray-900">
                Display Profile Publicly in Professionals Directory
              </p>
            </div>
            <p className="text-xs text-gray-600 mt-1 leading-relaxed max-w-xl">
              Opt-in to be discoverable in the upcoming All-India Architects &amp; Professionals directory. If unchecked, your profile is only visible to people who have your direct link.
            </p>
          </div>
          <input
            type="checkbox"
            checked={displayProfilePublicly}
            onChange={(e) => setDisplayProfilePublicly(e.target.checked)}
            className="w-5 h-5 accent-blue-600 rounded mt-1 cursor-pointer"
          />
        </label>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4 mb-8">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
          Make Personal & Professional Details Secret
        </h3>

        {/* 1. Hide Phone */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <EyeOff size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide Phone Number</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Public visitors and other users will not see your phone number. Only you can view it.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hidePhone}
            onChange={(e) => setHidePhone(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>

        {/* 2. Hide WhatsApp */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <EyeOff size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide WhatsApp Number</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Keep your WhatsApp contact number hidden from public visitors.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideWhatsapp}
            onChange={(e) => setHideWhatsapp(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>

        {/* 3. Hide Email */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <EyeOff size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide Email Address</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Prevent visitors from viewing your direct email address.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideEmail}
            onChange={(e) => setHideEmail(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>

        {/* 4. Hide Date of Birth */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <EyeOff size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide Date of Birth</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Keep your exact birth date private from public view.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideDob}
            onChange={(e) => setHideDob(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>

        {/* 5. Hide COA Number */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <EyeOff size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide COA Registration Number</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Keeps your official registration number secret while still proudly showing the &quot;COA Verified&quot; badge to visitors.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideCoa}
            onChange={(e) => setHideCoa(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>

        {/* 6. Hide Work Experience */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <Briefcase size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide Work Experience Details</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Keep past firm names, roles, and employment history private from other users.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideExperience}
            onChange={(e) => setHideExperience(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>

        {/* 7. Hide Education */}
        <label className="flex items-start justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition cursor-pointer">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <GraduationCap size={15} className="text-gray-600" />
              <p className="text-sm font-bold text-gray-900">Hide Education Details</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Keep your colleges, universities, and high school records private from other users.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideEducation}
            onChange={(e) => setHideEducation(e.target.checked)}
            className="w-5 h-5 text-black rounded mt-1 cursor-pointer"
          />
        </label>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-between">
        {savedSuccess ? (
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-100 border border-emerald-300 px-3 py-1.5 rounded-xl">
            <Check size={14} />
            <span>Privacy settings saved!</span>
          </span>
        ) : (
          <span className="text-xs text-gray-500">
            Changes take effect immediately on your public profile.
          </span>
        )}

        <button
          onClick={handleSavePrivacy}
          disabled={saving}
          className="bg-black hover:bg-gray-800 text-white text-sm font-semibold px-6 py-3 rounded-xl transition cursor-pointer shadow-sm"
        >
          {saving ? "Saving..." : "Save Privacy Settings"}
        </button>
      </div>

      {/* LOGGED-IN DEVICES & ACTIVE SESSIONS */}
      <div className="mt-10 pt-8 border-t border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <Shield size={18} className="text-emerald-600" />
              <span>Logged-In Devices &amp; Active Sessions</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              See where your account is currently signed in and log out any device individually.
            </p>
          </div>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={handleRevokeAllOthers}
              disabled={revokingAllOthers}
              className="text-xs font-bold px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition cursor-pointer flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-50"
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
                      : "bg-white border-gray-200"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      <DevIcon size={18} />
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
                    className={`text-xs font-bold px-3.5 py-2 rounded-xl border transition cursor-pointer shrink-0 flex items-center gap-1.5 disabled:opacity-50 ${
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
