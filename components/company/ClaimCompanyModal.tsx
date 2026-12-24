"use client";

import React, { useState, useEffect } from "react";
import { X, Building2, ShieldCheck, Send, CheckCircle2, Sparkles, AlertCircle, Lock, ArrowRight, KeyRound, RefreshCw } from "lucide-react";
import { calculateProfileCompletion } from "@/utils/profileCompletion";
import { supabase } from "@/lib/supabase";
import { trackEvent, trackSiteEvent } from "@/utils/analytics";
import Link from "next/link";

interface ClaimCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId?: string;
  companySlug: string;
  companyName: string;
  onClaimSuccess?: (companyId: string) => void;
}

export default function ClaimCompanyModal({
  isOpen,
  onClose,
  companyId,
  companySlug,
  companyName,
  onClaimSuccess,
}: ClaimCompanyModalProps) {
  const [step, setStep] = useState<"form" | "otp" | "success">("form");
  const [fullName, setFullName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [designation, setDesignation] = useState("Principal Architect");
  const [verificationNotes, setVerificationNotes] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [userCompletion, setUserCompletion] = useState<number | null>(null);
  const [userUsername, setUserUsername] = useState<string>("");

  // OTP Verification state
  const [claimRequestId, setClaimRequestId] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [pendingAccountVerification, setPendingAccountVerification] = useState(false);
  const [accountChecks, setAccountChecks] = useState<{
    completionPercentage: number;
    isEmailVerified: boolean;
    isPhoneVerified: boolean;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      setStep("form");
      setOtpCode("");
      setErrorMsg("");
      setPendingAccountVerification(false);
      setAccountChecks(null);
      const userStr = localStorage.getItem("currentUser");
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          setIsLoggedIn(true);
          if (user.full_name) setFullName(user.full_name);
          if (user.email) setWorkEmail(user.email);
          if (user.username) setUserUsername(user.username);

          // Calculate profile completion score
          const uId = user.id;
          const uName = user.username;
          supabase
            .from("profiles")
            .select("*")
            .eq(uId ? "id" : "username", uId || uName)
            .maybeSingle()
            .then(async ({ data: prof }) => {
              if (prof) {
                if (prof.username) setUserUsername(prof.username);
                const { data: edus } = await supabase.from('profile_educations').select("*").eq("user_id", prof.id);
                const { data: exps } = await supabase.from('profile_experiences').select("*").eq("user_id", prof.id);
                const normalizedProf = { ...prof, fullName: prof.fullName || prof.full_name };
                const completion = calculateProfileCompletion(normalizedProf, edus || [], exps || []);
                const effectiveScore = Math.max(completion.percentage || 0, prof.completion_percentage || 0);
                const tier = (prof.badge_tier || user.badge_tier || user.badgeTier || "").toLowerCase();
                const isHighTier = ["silver", "gold", "platinum", "diamond"].includes(tier);
                setUserCompletion(isHighTier ? Math.max(effectiveScore, 75) : effectiveScore);
              }
            });
        } catch (e) {
          setIsLoggedIn(false);
        }
      }
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Request OTP to the company's official email
  const handleInitiateClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workEmail) {
      setErrorMsg("Please enter your official work email.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      const userStr = localStorage.getItem("currentUser");
      let userId: string | null = null;
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          userId = user.id || null;
        } catch (e) {}
      }

      const res = await fetch("/api/companies/claim-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          companySlug,
          requesterUserId: userId,
          requesterEmail: workEmail,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Fallback: If no official studio email is found on file, save standard manual claim request via API
        if (data.error && data.error.includes("does not have an official email")) {
          const manualRes = await fetch("/api/companies/claim-manual", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              companyId,
              companySlug,
              companyName,
              userId,
              fullName,
              workEmail,
              phoneNumber,
              designation,
              verificationNotes: verificationNotes || "No official studio email on file",
            }),
          });
          const manualData = await manualRes.json();
          if (!manualRes.ok) throw new Error(manualData.error || "Failed to submit manual claim.");
          setPendingAccountVerification(true);
          if (manualData.checks) setAccountChecks(manualData.checks);
          setStep("success");
          setSuccessMsg(
            "Claim request submitted for WhatsApp / Admin review! Complete the personal account checklist below so studio access can activate."
          );
          return;
        }
        throw new Error(data.error || "Failed to dispatch verification code.");
      }

      setClaimRequestId(data.requestId);
      setMaskedEmail(data.maskedEmail);
      setStep("otp");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to initiate verification.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitManualClaim = async () => {
    if (!fullName.trim() || !phoneNumber.trim()) {
      setErrorMsg("Please enter your Full Name and WhatsApp / Phone Number for manual verification.");
      return;
    }
    setSubmittingManual(true);
    setErrorMsg("");
    try {
      const userStr = localStorage.getItem("currentUser");
      let userId: string | null = null;
      if (userStr) {
        try {
          userId = JSON.parse(userStr)?.id || null;
        } catch {}
      }

      const res = await fetch("/api/companies/claim-manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          companySlug,
          companyName,
          userId,
          fullName,
          workEmail,
          phoneNumber,
          designation,
          verificationNotes: verificationNotes || "Requested WhatsApp / Admin verification",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit manual claim.");

      setPendingAccountVerification(true);
      if (data.checks) setAccountChecks(data.checks);
      setStep("success");
      setSuccessMsg(
        "Claim request submitted for WhatsApp / Admin review! Ownership will activate once reviewed and your personal account meets the verification checklist."
      );
      trackSiteEvent("claim_studio", "submitted", "claim_manual_submitted", {
        source: "claim_company_modal",
        targetPath: `/companies/${companySlug}`,
        meta: { company_id: companyId || null, company_name: companyName },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to submit manual claim.");
    } finally {
      setSubmittingManual(false);
    }
  };

  // Verify OTP Code
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.trim().length < 6) {
      setErrorMsg("Please enter the 6-digit verification code.");
      return;
    }

    setVerifyingOtp(true);
    setErrorMsg("");

    try {
      const userStr = localStorage.getItem("currentUser");
      let userId: string | null = null;
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          userId = user.id || null;
        } catch (e) {}
      }

      const res = await fetch("/api/companies/claim-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: claimRequestId,
          companyId,
          code: otpCode.trim(),
          userId,
          designation,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to verify code.");
      }

      if (data.pendingAccountVerification) {
        setPendingAccountVerification(true);
        if (data.checks) setAccountChecks(data.checks);
      } else {
        setPendingAccountVerification(false);
        if (onClaimSuccess && companyId) {
          onClaimSuccess(companyId);
        }
      }
      setStep("success");
      setSuccessMsg(data.message || `Ownership of ${companyName} has been verified and linked to your profile!`);
      trackEvent("claim_studio_verified", {
        company_id: companyId || null,
        company_slug: companySlug,
        company_name: companyName,
      });
      trackSiteEvent("claim_studio", "verified", "claim_otp_verified", {
        source: "claim_company_modal",
        targetPath: `/companies/${companySlug}`,
        meta: { company_id: companyId || null, company_name: companyName },
      });
    } catch (err: any) {
      setErrorMsg(err.message || "Invalid verification code.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border border-gray-100 my-auto text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Building2 size={20} />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-gray-900">
                Claim {companyName}
              </h3>
              <p className="text-xs text-gray-500">
                Verify studio leadership via official company email OTP
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {step === "success" ? (
          <div className="py-6 text-center flex flex-col items-center">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${pendingAccountVerification ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-600"}`}>
              {pendingAccountVerification ? <ShieldCheck size={34} /> : <CheckCircle2 size={36} />}
            </div>
            <h4 className="text-xl font-bold text-gray-900 mb-2">
              {pendingAccountVerification ? "Claim Request Saved — Activation Pending" : "Studio Ownership Confirmed! 🎉"}
            </h4>
            <p className="text-gray-600 text-sm max-w-sm mb-5 leading-relaxed">
              {successMsg || `You are now the verified administrator of ${companyName}. You can post vacancies, update studio portfolio, and verify team members.`}
            </p>

            {pendingAccountVerification && accountChecks && (
              <div className="w-full max-w-sm bg-gray-50 border border-gray-200 rounded-2xl p-4 mb-5 text-left space-y-2 text-xs">
                <div className="font-bold text-gray-900 uppercase tracking-wider text-[10px] mb-1">
                  Personal Account Requirements to Activate
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700">1. Email Verified</span>
                  <span className={`font-bold ${accountChecks.isEmailVerified ? "text-emerald-700" : "text-amber-700"}`}>
                    {accountChecks.isEmailVerified ? "✓ Done" : "Pending"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700">2. WhatsApp / Phone Verified</span>
                  <span className={`font-bold ${accountChecks.isPhoneVerified ? "text-emerald-700" : "text-amber-700"}`}>
                    {accountChecks.isPhoneVerified ? "✓ Done" : "Pending"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700">3. Profile Completion (45%+)</span>
                  <span className={`font-bold ${accountChecks.completionPercentage >= 45 ? "text-emerald-700" : "text-amber-700"}`}>
                    {accountChecks.completionPercentage >= 45 ? `✓ ${accountChecks.completionPercentage}%` : `${accountChecks.completionPercentage}% / 45%`}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full max-w-sm">
              {pendingAccountVerification ? (
                <Link
                  href={`/profile/${userUsername || ""}?tab=details`}
                  className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition text-center shadow-xs"
                >
                  Complete Personal Account →
                </Link>
              ) : (
                <Link
                  href="/post-a-job"
                  className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition text-center shadow-xs"
                >
                  Post a Job Now ↗
                </Link>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : step === "otp" ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2.5">
              <KeyRound size={20} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm text-gray-900 mb-0.5">Verification Code Dispatched</p>
                <p>
                  We sent a 6-digit verification code to the studio&apos;s registered official address: <strong className="text-black">{maskedEmail}</strong>.
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Enter 6-Digit Code *
              </label>
              <input
                type="text"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="• • • • • •"
                className="w-full text-center tracking-[12px] text-2xl font-mono font-bold py-3 px-4 bg-gray-50 border-2 border-gray-200 rounded-2xl focus:border-black focus:bg-white focus:outline-none transition shadow-inner"
              />
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="submit"
                disabled={verifyingOtp || otpCode.length < 6}
                className="w-full bg-black hover:bg-gray-800 text-white font-bold py-3 rounded-2xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {verifyingOtp ? <span>Verifying code...</span> : <span>Confirm &amp; Link Studio Profile</span>}
              </button>

              <button
                type="button"
                onClick={() => setStep("form")}
                className="text-xs text-gray-500 hover:text-black py-1 text-center"
              >
                ← Back to edit details
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleInitiateClaim} className="space-y-4">
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-900 flex items-start gap-2">
              <Sparkles size={16} className="text-blue-600 shrink-0 mt-0.5" />
              <p>
                An OTP will be sent to the studio&apos;s official contact inbox to verify you have direct authorization to manage <strong>{companyName}</strong>.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Your Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ar. Haaris"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-black"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Official Work / Studio Email *
                </label>
                <input
                  type="email"
                  required
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  placeholder="contact@studio.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Contact Phone
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-black"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Your Role / Designation at Firm *
              </label>
              <select
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-black bg-white"
              >
                <option value="Principal Architect">Principal Architect / Head</option>
                <option value="Founder / Partner">Founder / Partner / Director</option>
                <option value="HR / Studio Manager">HR / Talent Manager</option>
                <option value="Associate / Senior Architect">Associate / Senior Architect</option>
                <option value="Authorized Representative">Authorized Representative</option>
              </select>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                disabled={submitting || submittingManual}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3 rounded-2xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <span>Dispatching verification code...</span>
                ) : (
                  <>
                    <KeyRound size={16} />
                    <span>Send Verification Code to Official Email</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSubmitManualClaim}
                disabled={submitting || submittingManual}
                className="w-full bg-gray-50 hover:bg-gray-100 text-gray-800 border border-gray-200 font-bold py-2.5 px-4 rounded-2xl text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send size={14} />
                <span>
                  {submittingManual
                    ? "Submitting for Admin / WhatsApp Review..."
                    : "No access to studio email? Request WhatsApp / Admin Review"}
                </span>
              </button>

              {isLoggedIn && userCompletion !== null && userCompletion < 45 && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                  You can submit your claim now! Ownership activates once your personal account reaches <strong>45% + Email &amp; WhatsApp verified</strong>.
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
