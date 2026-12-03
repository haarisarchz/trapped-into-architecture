"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { CheckCircle2, AlertCircle, Loader2, ShieldCheck, ArrowRight, Lock, Phone } from "lucide-react";

function VerifyPhoneContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"loading" | "needs_login" | "ready_to_confirm" | "wrong_account" | "success" | "error">("loading");
  const [message, setMessage] = useState("Checking verification link...");
  const [tokenInfo, setTokenInfo] = useState<{ userId: string; phone: string; username?: string } | null>(null);
  const [loggedInUser, setLoggedInUser] = useState<any>(null);
  const [confirming, setConfirming] = useState(false);

  // Inline Quick Login state (for users clicking WhatsApp link on an unauthenticated phone)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  const evaluateAuthAndToken = async (info: { userId: string; phone: string; username?: string }) => {
    let activeUser: any = null;
    try {
      const stored = localStorage.getItem("currentUser");
      if (stored) activeUser = JSON.parse(stored);
    } catch {}

    if (!activeUser?.id) {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user?.id) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", authData.user.id)
          .maybeSingle();
        if (prof) {
          activeUser = prof;
          localStorage.setItem("currentUser", JSON.stringify(prof));
        }
      }
    }

    setLoggedInUser(activeUser);

    if (!activeUser?.id) {
      setStatus("needs_login");
      setMessage("This is a Trapped Into Architecture phone number verification link. Please log in to your account to confirm.");
      return;
    }

    if (activeUser.id !== info.userId) {
      setStatus("wrong_account");
      setMessage(
        `This verification link belongs to another account (${info.username || "another user"}). Please log in to the account that requested phone verification.`
      );
      return;
    }

    setStatus("ready_to_confirm");
    setMessage("You are logged in. Click below to confirm and verify your phone number.");
  };

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing. Please request a fresh verification link from your Profile page.");
      return;
    }

    const inspect = async () => {
      try {
        const res = await fetch("/api/auth/phone-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "inspect-token", token }),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          setStatus("error");
          setMessage(data.error || "Invalid or expired verification link.");
          return;
        }

        const info = { userId: data.userId, phone: data.phone, username: data.username };
        setTokenInfo(info);

        if (data.alreadyUsed) {
          setStatus("success");
          setMessage("This phone number has already been verified!");
          return;
        }

        await evaluateAuthAndToken(info);
      } catch {
        setStatus("error");
        setMessage("Network error while checking your verification link. Please try again.");
      }
    };

    inspect();
  }, [token]);

  const handleQuickLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (error || !data.user) {
        setLoginError(error?.message || "Invalid email or password.");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile) {
        localStorage.setItem("currentUser", JSON.stringify(profile));
      }

      if (tokenInfo) {
        await evaluateAuthAndToken(tokenInfo);
      }
    } catch (err: any) {
      setLoginError(err.message || "Login failed. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleConfirmVerify = async () => {
    if (!loggedInUser?.id || !token) return;
    setConfirming(true);
    try {
      const res = await fetch("/api/auth/phone-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify-token",
          token,
          loggedInUserId: loggedInUser.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus("success");
        setMessage(data.message || "Your WhatsApp / phone number has been verified!");
        try {
          const stored = localStorage.getItem("currentUser");
          if (stored) {
            const parsed = JSON.parse(stored);
            parsed.phone_verified = true;
            parsed.is_phone_verified = true;
            if (data.phone) parsed.phone = data.phone;
            localStorage.setItem("currentUser", JSON.stringify(parsed));
          }
        } catch {}
      } else {
        setStatus("error");
        setMessage(data.error || "Could not complete verification.");
      }
    } catch {
      setStatus("error");
      setMessage("Network error while verifying. Please try again.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col text-black">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="bg-white border border-gray-200 rounded-3xl max-w-md w-full p-8 text-center shadow-lg space-y-5">
          {status === "loading" && (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Loader2 size={28} className="animate-spin" />
              </div>
              <h1 className="text-xl font-extrabold text-gray-900">Checking Verification Link...</h1>
              <p className="text-sm text-gray-500">{message}</p>
            </>
          )}

          {status === "needs_login" && (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
                <Lock size={26} />
              </div>
              <h1 className="text-xl font-extrabold text-gray-900">Phone Verification Link</h1>
              {tokenInfo?.phone && (
                <p className="text-sm font-mono font-bold text-gray-800 bg-gray-100 py-1.5 px-4 rounded-xl inline-block">
                  {tokenInfo.phone}
                </p>
              )}
              <p className="text-xs text-gray-600 leading-relaxed">{message}</p>

              <form onSubmit={handleQuickLogin} className="space-y-3 text-left pt-2">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Account Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Enter your Ti2A email"
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-black"
                  />
                </div>
                {loginError && (
                  <p className="text-xs text-red-600 font-semibold">{loginError}</p>
                )}
                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full py-3 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition cursor-pointer disabled:opacity-50"
                >
                  {loggingIn ? "Logging in..." : "Log In & Verify Phone"}
                </button>
              </form>
            </>
          )}

          {status === "ready_to_confirm" && (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                <Phone size={26} />
              </div>
              <h1 className="text-xl font-extrabold text-gray-900">Confirm Phone Verification</h1>
              {tokenInfo?.phone && (
                <p className="text-sm font-mono font-bold text-gray-800 bg-gray-100 py-2 px-4 rounded-xl inline-block">
                  {tokenInfo.phone}
                </p>
              )}
              <p className="text-xs text-gray-600 leading-relaxed">{message}</p>
              <button
                type="button"
                disabled={confirming}
                onClick={handleConfirmVerify}
                className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck size={18} />
                <span>{confirming ? "Verifying..." : "Confirm & Verify My Phone (+5%)"}</span>
              </button>
            </>
          )}

          {status === "wrong_account" && (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center">
                <AlertCircle size={28} />
              </div>
              <h1 className="text-xl font-extrabold text-gray-900">Different Account Logged In</h1>
              <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
              <Link
                href="/profile"
                className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2"
              >
                <span>Go to Profile</span>
                <ArrowRight size={16} />
              </Link>
            </>
          )}

          {status === "success" && (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                <CheckCircle2 size={30} />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <ShieldCheck size={14} />
                <span>+5% Profile Score Unlocked</span>
              </div>
              <h1 className="text-2xl font-extrabold text-gray-900">Phone Verified!</h1>
              {tokenInfo?.phone && (
                <p className="text-sm font-mono font-bold text-gray-800 bg-gray-100 py-2 px-4 rounded-xl inline-block">
                  {tokenInfo.phone}
                </p>
              )}
              <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
              <Link
                href="/profile"
                className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2"
              >
                <span>Go to My Profile</span>
                <ArrowRight size={16} />
              </Link>
            </>
          )}

          {status === "error" && (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center">
                <AlertCircle size={30} />
              </div>
              <h1 className="text-xl font-extrabold text-gray-900">Verification Failed</h1>
              <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
              <Link
                href="/profile"
                className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2"
              >
                <span>Back to Profile</span>
                <ArrowRight size={16} />
              </Link>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function VerifyPhonePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-gray-400" />
        </div>
      }
    >
      <VerifyPhoneContent />
    </Suspense>
  );
}
