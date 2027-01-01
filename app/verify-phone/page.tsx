"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { trackEvent } from "@/utils/analytics";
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
  const [retryTrigger, setRetryTrigger] = useState(0);

  const confirmVerificationForUser = async (activeUser: any, info: { userId: string; phone: string; username?: string }) => {
    setConfirming(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const res = await fetch("/api/auth/phone-verification", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "verify-token",
          token,
          loggedInUserId: activeUser.id,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        trackEvent("user_phone_verified", { phone: data.phone || info.phone });
        setStatus("success");
        setMessage(data.message || "Your WhatsApp / phone number has been verified!");
        try {
          const stored = localStorage.getItem("currentUser");
          if (stored) {
            const parsed = JSON.parse(stored);
            if ((info as any).field === "whatsapp_number") {
              parsed.whatsapp_verified = true;
              if (data.phone || info.phone) parsed.whatsapp_number = data.phone || info.phone;
            } else {
              parsed.phone_verified = true;
              parsed.is_phone_verified = true;
              if (parsed.whatsapp_same_as_phone !== false) parsed.whatsapp_verified = true;
              if (data.phone || info.phone) parsed.phone = data.phone || info.phone;
            }
            localStorage.setItem("currentUser", JSON.stringify(parsed));
          }
        } catch {}
        return;
      }

      // Direct authenticated client fallback if server lacked service role key
      const { data: directProf, error: directErr } = await supabase
        .from("profiles")
        .update({ phone_verified: true, phone: info.phone })
        .eq("id", activeUser.id)
        .select("id, phone_verified")
        .maybeSingle();

      if (!directErr && directProf?.phone_verified) {
        setStatus("success");
        setMessage("Your WhatsApp / phone number has been verified! (+5% profile score)");
        try {
          const stored = localStorage.getItem("currentUser");
          if (stored) {
            const parsed = JSON.parse(stored);
            parsed.phone_verified = true;
            parsed.is_phone_verified = true;
            if (info.phone) parsed.phone = info.phone;
            localStorage.setItem("currentUser", JSON.stringify(parsed));
          }
        } catch {}
      } else {
        setStatus("ready_to_confirm");
        setMessage(data.error || "Click below to confirm and verify your phone number.");
      }
    } catch {
      setStatus("ready_to_confirm");
      setMessage("Click below to confirm and verify your phone number.");
    } finally {
      setConfirming(false);
    }
  };

  const evaluateAuthAndToken = async (info: { userId: string; phone: string; username?: string }) => {
    let activeUser: any = null;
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

    if (!activeUser?.id) {
      try {
        const stored = localStorage.getItem("currentUser");
        if (stored) activeUser = JSON.parse(stored);
      } catch {}
    }

    setLoggedInUser(activeUser);

    // Attempt true 1-click verification immediately (works even if another account is open in another tab when backend service_role/RPC is enabled)
    try {
      const isMatchingUser = Boolean(activeUser?.id && activeUser.id === info.userId);
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = isMatchingUser ? sessionData?.session?.access_token : undefined;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const res = await fetch("/api/auth/phone-verification", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "verify-token",
          token,
          loggedInUserId: isMatchingUser ? activeUser.id : "",
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        trackEvent("user_phone_verified", { phone: data.phone || info.phone });
        setStatus("success");
        setMessage(data.message || "Your WhatsApp / phone number has been verified!");
        if (isMatchingUser) {
          try {
            const stored = localStorage.getItem("currentUser");
            if (stored) {
              const parsed = JSON.parse(stored);
              parsed.phone_verified = true;
              parsed.is_phone_verified = true;
              if (data.phone || info.phone) parsed.phone = data.phone || info.phone;
              localStorage.setItem("currentUser", JSON.stringify(parsed));
            }
          } catch {}
        }
        return;
      }

      if (activeUser?.id && activeUser.id !== info.userId) {
        setStatus("wrong_account");
        setMessage(
          `This verification link belongs to @${info.username || "another user"}, while this browser is currently logged in as @${activeUser.username || "another account"}. Please log in to @${info.username || "the requesting account"} or use an Incognito window.`
        );
        return;
      }

      if (activeUser?.id) {
        await confirmVerificationForUser(activeUser, info);
        return;
      }

      if (data.needsLoginFallback) {
        setStatus("needs_login");
        setMessage("Please log in once to automatically confirm and verify your WhatsApp number.");
        return;
      }

      setStatus("error");
      setMessage(data.error || "Could not complete verification.");
    } catch {
      if (activeUser?.id && activeUser.id !== info.userId) {
        setStatus("wrong_account");
        setMessage(
          `This verification link belongs to @${info.username || "another user"}. Please log in to that account to complete verification.`
        );
        return;
      }
      if (activeUser?.id) {
        await confirmVerificationForUser(activeUser, info);
      } else {
        setStatus("needs_login");
        setMessage("Please log in once to confirm and verify your phone number.");
      }
    }
  };

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing. Please request a fresh verification link from your Profile page.");
      return;
    }

    const inspect = async (attempt = 1) => {
      setStatus("loading");
      setMessage("Checking verification link...");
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
        if (attempt < 2) {
          setTimeout(() => inspect(attempt + 1), 1000);
          return;
        }
        setStatus("error");
        setMessage("Network error while checking your verification link. Please tap Retry below.");
      }
    };

    inspect();
  }, [token, retryTrigger]);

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

  const handleGoogleLogin = async () => {
    setLoginError("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.href,
        },
      });
      if (error) setLoginError(error.message);
    } catch (err: any) {
      setLoginError(err.message || "Google sign-in failed.");
    }
  };

  const handleConfirmVerify = async () => {
    if (!loggedInUser?.id || !token || !tokenInfo) return;
    await confirmVerificationForUser(loggedInUser, tokenInfo);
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
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 bg-white hover:bg-gray-50 border border-gray-300 text-gray-800 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Continue with Google</span>
                </button>
                <div className="flex items-center gap-2 text-[11px] text-gray-400 uppercase font-bold">
                  <span className="flex-1 h-px bg-gray-200" />
                  <span>or email &amp; password</span>
                  <span className="flex-1 h-px bg-gray-200" />
                </div>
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
              <button
                type="button"
                onClick={() => setRetryTrigger((c) => c + 1)}
                className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition cursor-pointer"
              >
                Retry Verification
              </button>
              <Link
                href="/profile"
                className="w-full py-3 px-5 bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2"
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
              <button
                type="button"
                onClick={() => setRetryTrigger((c) => c + 1)}
                className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition cursor-pointer"
              >
                Retry Verification
              </button>
              <Link
                href="/profile"
                className="w-full py-3 px-5 bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2"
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
              <button
                type="button"
                onClick={() => setRetryTrigger((c) => c + 1)}
                className="w-full py-3 px-5 bg-black hover:bg-gray-800 text-white font-bold text-sm rounded-2xl transition cursor-pointer"
              >
                Retry Verification
              </button>
              <Link
                href="/profile"
                className="w-full py-3 px-5 bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-2"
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
