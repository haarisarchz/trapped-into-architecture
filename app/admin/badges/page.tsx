"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { Award, Building2, ExternalLink, ShieldCheck, Users } from "lucide-react";

const USER_TIERS = [
  {
    tier: "Bronze Member",
    range: "0% – 44%",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    summary: "Basic account created; incomplete profile details or missing verification.",
  },
  {
    tier: "Silver Member",
    range: "45% – 65%",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    summary: "Core profile details + verified Email or Phone/WhatsApp.",
  },
  {
    tier: "Gold Member",
    range: "66% – 80%",
    badgeClass: "bg-yellow-50 text-yellow-900 border-yellow-300",
    summary: "Detailed education/experience history + verified contact channels.",
  },
  {
    tier: "Diamond Member",
    range: "81% – 100%",
    badgeClass: "bg-purple-50 text-purple-900 border-purple-200",
    summary: "Complete architectural dossier with portfolio/COA/work records; eligible for VIP.",
  },
];

export default function AdminBadgesAndPerksPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAuth() {
      try {
        const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
        let role = (stored?.role || "").toLowerCase().replace(/[\s_]+/g, "");
        if (!role) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.user?.id) {
            const { data: prof } = await supabase
              .from("profiles")
              .select("role")
              .eq("id", session.user.id)
              .single();
            role = (prof?.role || "").toLowerCase().replace(/[\s_]+/g, "");
          }
        }
        if (!["ceo", "superadmin"].includes(role)) {
          router.push("/admin");
          return;
        }
        setAuthorized(true);
      } catch {
        router.push("/admin");
      } finally {
        setLoading(false);
      }
    }
    checkAuth();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eef2f6] text-slate-500 text-sm font-medium">
        Loading Badges &amp; Perks...
      </div>
    );
  }
  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-[#eef2f6] text-[#0f172a] p-4 sm:p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f172a] flex items-center gap-2">
                <Award size={24} className="text-amber-600" />
                <span>Badges &amp; Perks</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                Central hub to manage User Tiers &amp; Completion Percentages, VIP status, and Studio Levels &amp; Badges.
              </p>
            </div>
          </div>

          <Link
            href="/badges-and-perks"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition"
          >
            <span>Public /badges-and-perks Guide</span>
            <ExternalLink size={13} />
          </Link>
        </div>

        {/* Quick Launch Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between shadow-xs space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold">
                <Users size={14} />
                <span>User Tiers, Percentages &amp; VIP</span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Manage User Levels &amp; Verifications
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Review each user&apos;s completion percentage, Bronze/Silver/Gold/Diamond tier, COA registration, Email/WhatsApp verification, and grant or revoke VIP status.
              </p>
            </div>
            <Link
              href="/admin/users?tab=levels"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition"
            >
              <ShieldCheck size={15} />
              <span>Open User Levels &amp; VIP Manager</span>
            </Link>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between shadow-xs space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold">
                <Building2 size={14} />
                <span>Studio Levels &amp; Badges</span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Manage Studio Levels &amp; Company Badges
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Assign studio levels, verification badges, and featured studio status across architecture practices in the directory.
              </p>
            </div>
            <Link
              href="/admin/companies?tab=badges"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition"
            >
              <Award size={15} />
              <span>Open Studio Levels &amp; Badges</span>
            </Link>
          </div>
        </div>

        {/* User Tier Threshold Reference */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              User Profile Percentage &amp; Tier Thresholds
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Calculated automatically from profile completion, education, experience, and verification checks.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {USER_TIERS.map((t) => (
              <div key={t.tier} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${t.badgeClass}`}>
                  {t.tier}
                </span>
                <div className="text-xl font-black text-slate-900">{t.range}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
