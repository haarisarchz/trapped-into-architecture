"use client";

import React, { useEffect } from "react";
import { X, LogIn, UserPlus, Building2, ShieldCheck, ArrowRight } from "lucide-react";
import { trackSiteEvent } from "@/utils/analytics";
import { supabase } from "@/lib/supabase";

interface LoginOrRegisterClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName: string;
}

export default function LoginOrRegisterClaimModal({
  isOpen,
  onClose,
  companyName,
}: LoginOrRegisterClaimModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      trackSiteEvent("claim_studio", "view", "logged_out_prompt_shown", {
        source: "claim_auth_modal",
        meta: { companyName },
      });
    } else {
      document.body.style.overflow = "unset";
    }
    const handleGoogleClaimAuth = async () => {
    trackSiteEvent("claim_studio", "click", "logged_out_google_click", {
      source: "claim_auth_modal",
      meta: { companyName },
    });
    const redirectTo = typeof window !== "undefined" ? window.location.href : undefined;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
  };

  return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, companyName]);

  if (!isOpen) return null;

  const handleOpenLogin = () => {
    trackSiteEvent("claim_studio", "click", "logged_out_login_click", {
      source: "claim_auth_modal",
      meta: { companyName },
    });
    onClose();
    window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }));
  };

  const handleOpenRegister = () => {
    trackSiteEvent("claim_studio", "click", "logged_out_register_click", {
      source: "claim_auth_modal",
      meta: { companyName },
    });
    onClose();
    window.dispatchEvent(new CustomEvent("openAuth", { detail: "register" }));
  };

  const handleGoogleClaimAuth = async () => {
    trackSiteEvent("claim_studio", "click", "logged_out_google_click", {
      source: "claim_auth_modal",
      meta: { companyName },
    });
    const redirectTo = typeof window !== "undefined" ? window.location.href : undefined;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-gray-100 my-auto text-left relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* CLOSE BUTTON */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100 transition cursor-pointer"
          title="Close dialog"
        >
          <X size={20} />
        </button>

        {/* HEADER ICON & TITLE */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Building2 size={24} />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight leading-tight">
              Login or Register to Claim this Studio
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Verify your affiliation to represent <span className="font-semibold text-gray-800">{companyName}</span>
            </p>
          </div>
        </div>

        <p className="text-sm text-gray-600 mb-5 leading-relaxed">
          Claiming this studio allows you to edit studio statements, showcase built architectural projects, post career openings, and maintain your practice profile. Please choose how you want to proceed:
        </p>

        {/* 1-TAP GOOGLE SIGN UP */}
        <button
          type="button"
          onClick={handleGoogleClaimAuth}
          className="w-full mb-5 flex items-center justify-center gap-2.5 bg-white hover:bg-gray-50 text-gray-900 border-2 border-gray-200 hover:border-black font-extrabold py-3 px-4 rounded-2xl shadow-2xs transition cursor-pointer text-sm"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
          </svg>
          <span>Continue with Google (Fastest)</span>
        </button>

        {/* TWO INTERACTIVE BOXES: LOGIN & REGISTER */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          {/* BOX 1: LOGIN */}
          <div
            onClick={handleOpenLogin}
            className="group relative bg-gray-50 hover:bg-blue-50/50 border-2 border-gray-200 hover:border-blue-500 rounded-2xl p-5 cursor-pointer transition-all duration-200 flex flex-col justify-between shadow-2xs hover:shadow-md"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-white text-blue-600 border border-gray-200 group-hover:border-blue-300 flex items-center justify-center mb-3 shadow-2xs group-hover:scale-105 transition-transform">
                <LogIn size={20} />
              </div>
              <h4 className="text-base font-extrabold text-gray-900 group-hover:text-blue-700 transition">
                Login
              </h4>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                Already registered? Sign in to your account to claim and manage {companyName}.
              </p>
            </div>

            <div className="mt-5 pt-3 border-t border-gray-200/60 flex items-center justify-between text-xs font-bold text-blue-600 group-hover:text-blue-700">
              <span>Sign In to Continue</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* BOX 2: REGISTER */}
          <div
            onClick={handleOpenRegister}
            className="group relative bg-gray-50 hover:bg-indigo-50/50 border-2 border-gray-200 hover:border-indigo-500 rounded-2xl p-5 cursor-pointer transition-all duration-200 flex flex-col justify-between shadow-2xs hover:shadow-md"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center mb-3 shadow-2xs group-hover:scale-105 transition-transform">
                <UserPlus size={20} />
              </div>
              <h4 className="text-base font-extrabold text-gray-900 group-hover:text-indigo-700 transition">
                Register
              </h4>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                New user? Create a free account in seconds to submit your studio claim request.
              </p>
            </div>

            <div className="mt-5 pt-3 border-t border-gray-200/60 flex items-center justify-between text-xs font-bold text-indigo-600 group-hover:text-indigo-700">
              <span>Create Free Account</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {/* FOOTER NOTICE */}
        <div className="flex items-center gap-2 text-xs text-gray-400 bg-gray-50 px-3.5 py-2.5 rounded-xl border border-gray-150">
          <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
          <span>All studio claims are reviewed to ensure only verified studio representatives have access.</span>
        </div>
      </div>
    </div>
  );
}
