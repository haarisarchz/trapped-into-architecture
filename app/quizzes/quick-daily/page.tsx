"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DailyQuickQuizCard from "@/components/quizzes/DailyQuickQuizCard";
import { ArrowLeft } from "lucide-react";

export default function QuickDailyQuizPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const syncUser = () => {
      try {
        const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
        setCurrentUser(stored);
      } catch {
        setCurrentUser(null);
      }
    };
    syncUser();
    window.addEventListener("ti2a-auth-registered", syncUser);
    window.addEventListener("ti2a-auth-login", syncUser);
    return () => {
      window.removeEventListener("ti2a-auth-registered", syncUser);
      window.removeEventListener("ti2a-auth-login", syncUser);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="flex items-center justify-between gap-3 mb-4">
          <Link
            href="/quizzes"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-black transition"
          >
            <ArrowLeft size={14} />
            <span>Back to All Quizzes</span>
          </Link>
        </div>

        <DailyQuickQuizCard
          isRegistered={Boolean(currentUser)}
          userTier={currentUser?.tier || currentUser?.badge_tier || currentUser?.user_metadata?.tier || null}
          playerName={currentUser?.full_name || currentUser?.fullName || currentUser?.username || null}
        />
      </main>
      <Footer />
    </div>
  );
}
