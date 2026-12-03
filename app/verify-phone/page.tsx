"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CheckCircle2, AlertCircle, Loader2, ShieldCheck, ArrowRight } from "lucide-react";

function VerifyPhoneContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Verifying your phone number...");
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing. Please request a fresh verification link from your Profile page.");
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch("/api/auth/phone-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify-token", token }),
        });
        const data = await res.json();

        if (res.ok && data.success) {
          setStatus("success");
          setMessage(data.message || "Your WhatsApp / phone number has been verified!");
          setVerifiedPhone(data.phone || null);

          // Update localStorage if the user is logged in on this browser
          try {
            const stored = localStorage.getItem("currentUser");
            if (stored) {
              const parsed = JSON.parse(stored);
              if (!data.userId || parsed.id === data.userId) {
                parsed.phone_verified = true;
                parsed.is_phone_verified = true;
                if (data.phone) parsed.phone = data.phone;
                localStorage.setItem("currentUser", JSON.stringify(parsed));
              }
            }
          } catch {}
        } else {
          setStatus("error");
          setMessage(data.error || "Invalid or expired verification link.");
        }
      } catch (err: any) {
        setStatus("error");
        setMessage("Network error while verifying your phone number. Please try again.");
      }
    };

    verify();
  }, [token]);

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
              <h1 className="text-xl font-extrabold text-gray-900">Verifying Phone Number...</h1>
              <p className="text-sm text-gray-500">{message}</p>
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
              {verifiedPhone && (
                <p className="text-sm font-mono font-bold text-gray-800 bg-gray-100 py-2 px-4 rounded-xl inline-block">
                  {verifiedPhone}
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
