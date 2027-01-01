"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Mail, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

const STUDIO_NAME_REGEX = /\b(architects|studio|associates|consultants|interiors|group)\b|m\/s\.?/i;

export default function EmailSeparationModal({
  currentUser,
  onLogout,
}: {
  currentUser: any;
  onLogout: () => void;
}) {
  const [conflictCompany, setConflictCompany] = useState<string | null>(null);
  const [hasStudioName, setHasStudioName] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setConflictCompany(null);
      setHasStudioName(false);
      return;
    }
    const nameStr = `${currentUser.full_name || currentUser.fullName || ""} ${currentUser.display_name || currentUser.displayName || ""} ${currentUser.username || ""}`;
    setHasStudioName(STUDIO_NAME_REGEX.test(nameStr));

    if (!currentUser.email) {
      setConflictCompany(null);
      return;
    }
    const emailLower = String(currentUser.email).trim().toLowerCase();
    const isFreeMail = /@(gmail\.com|yahoo\.com|yahoo\.co\.in|outlook\.com|hotmail\.com|icloud\.com)$/i.test(emailLower);
    supabase
      .from("companies")
      .select("firm_name, claimed_by")
      .ilike("email", emailLower)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.firm_name && !(isFreeMail && data.claimed_by === currentUser.id)) {
          setConflictCompany(data.firm_name);
        } else {
          setConflictCompany(null);
        }
      });
  }, [currentUser]);

  if (!conflictCompany && !hasStudioName) return null;

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setErrorMsg("Please enter a valid personal email address.");
      return;
    }
    if (trimmed === String(currentUser.email).trim().toLowerCase()) {
      setErrorMsg("Please enter a different personal email address.");
      return;
    }

    setSaving(true);
    try {
      // Ensure new email is not already used by another user or company
      const [{ data: existingUser }, { data: existingComp }] = await Promise.all([
        supabase.from("profiles").select("id").ilike("email", trimmed).limit(1).maybeSingle(),
        supabase.from("companies").select("id").ilike("email", trimmed).limit(1).maybeSingle(),
      ]);
      if (existingUser || existingComp) {
        setErrorMsg("This email is already registered on the website. Please use another personal email.");
        setSaving(false);
        return;
      }

      const updatePayload: Record<string, any> = {};
      if (conflictCompany) {
        updatePayload.email = trimmed;
        updatePayload.email_verified = false;
      }
      if (hasStudioName && newFullName.trim()) {
        updatePayload.full_name = newFullName.trim();
      }

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", currentUser.id);
      if (error) throw error;

      const updated = { ...currentUser, ...updatePayload };
      localStorage.setItem("currentUser", JSON.stringify(updated));
      setSuccessMsg("Personal email updated! Please verify it from your profile or inbox.");
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to update email.");
    } finally {
      setSaving(false);
    }
  };

  const handleReleaseAndLogout = async () => {
    setSaving(true);
    try {
      if (currentUser?.id) {
        await supabase
          .from("companies")
          .update({ is_claimed: false, claimed_by: null, claimed_at: null })
          .eq("claimed_by", currentUser.id);
      }
    } finally {
      setSaving(false);
      onLogout();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-red-200 relative">
        <button
          type="button"
          onClick={() => setConfirmRelease(true)}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-stone-100 text-stone-500 hover:text-slate-900 transition cursor-pointer"
          title="Close"
        >
          <X size={18} />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
          <AlertTriangle size={24} />
        </div>

        <h2 className="text-lg font-extrabold text-slate-900 mb-2">
          Personal Profile Details Required
        </h2>
        {conflictCompany && (
          <p className="text-xs text-stone-600 leading-relaxed mb-2">
            Your user account is currently using <strong>{currentUser.email}</strong>, which is registered as the official email for <strong>{conflictCompany}</strong>.
          </p>
        )}
        {hasStudioName && (
          <p className="text-xs text-stone-600 leading-relaxed mb-3">
            Your profile name (<strong>{currentUser.full_name || currentUser.fullName || currentUser.username}</strong>) looks like a studio/firm name. Please use your <strong>personal name</strong> for your individual account.
          </p>
        )}
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold mb-4">
          ⚠️ If you do not update to a separate personal email and verify it, you will lose your studio&apos;s claim.
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold mb-3">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold mb-3">
            {successMsg}
          </div>
        )}

        {confirmRelease ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-semibold leading-relaxed">
              Are you sure? If you don&apos;t update your personal email, you will <strong>lose your company&apos;s claim</strong> for <strong>{conflictCompany}</strong> and your account will be logged out.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmRelease(false)}
                disabled={saving}
                className="flex-1 py-2.5 px-4 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-extrabold transition cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleReleaseAndLogout}
                disabled={saving}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                {saving ? "Releasing..." : "Yes, Release & Log Out"}
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleUpdateEmail} className="space-y-3">
          {hasStudioName && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Your Personal Full Name
              </label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="e.g. Ar. Rahul Sharma"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          )}
          {conflictCompany && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                New Personal Email Address
              </label>
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 px-4 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
            >
              {saving ? "Updating..." : "Okay — Update Email"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRelease(true)}
              className="py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
