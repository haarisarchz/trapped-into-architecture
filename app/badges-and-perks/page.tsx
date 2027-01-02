"use client";

import React, { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Link from "next/link";
import { trackSiteEvent } from "@/utils/analytics";
import {
  BadgesAndPerksConfig,
  DEFAULT_BADGES_AND_PERKS_CONFIG,
} from "@/lib/badgesAndPerksConfig";
import {
  Award,
  ShieldCheck,
  Building2,
  Sparkles,
  CheckCircle2,
  Lock,
  ArrowRight,
  EyeOff,
  Check,
  Users,
  Briefcase,
  Star,
  GraduationCap,
  Flame,
  Shield,
  Info,
  Phone,
  Mail,
  Zap,
  ChevronRight,
  BadgeCheck,
  Share2,
} from "lucide-react";

type ActiveTab = "members" | "studios" | "badges";

export default function BadgesAndPerksPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("members");
  const [config, setConfig] = useState<BadgesAndPerksConfig>(DEFAULT_BADGES_AND_PERKS_CONFIG);

  useEffect(() => {
    trackSiteEvent("community", "view", "badges_perks_view", { source: "badges_and_perks" });
    fetch("/api/badges-config")
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d.config) setConfig(d.config);
      })
      .catch(() => {});
  }, []);

  return (
    <main className="min-h-screen bg-[#F7F5F0] text-gray-900 flex flex-col">
      <Navbar />

      {/* HERO SECTION WITH WARM ARCHITECTURAL SANDSTONE / BEACH EMBOSSED THEME */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#ECE7DC] via-[#F2EDE4] to-[#F7F5F0] border-b border-[#E2DBD0] pt-12 pb-16 md:py-20 px-6 text-center">
        {/* Subtle architectural grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(#000 1px, transparent 1px)`,
            backgroundSize: "20px 20px",
          }}
        />

        <div className="relative max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E5DFD3] border border-[#D5CDBD] text-[#635542] text-xs font-bold uppercase tracking-wider mb-5 shadow-xs">
            <Award size={15} className="text-[#966E2E]" />
            <span>Levels, Badges &amp; Platform Privileges</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-gray-900 tracking-tight leading-tight max-w-4xl mx-auto">
            Badges, Tiers &amp; Studio Features
          </h1>

          <p className="mt-4 text-sm sm:text-base md:text-lg text-gray-700 max-w-2xl mx-auto leading-relaxed">
            Trapped Into Architecture is powered by verified trust. Discover features, privileges, and milestones for architects, designers, and architectural practices across India.
          </p>

          {/* STREAMLINED TAB SELECTOR (Member Perks | Studio Perks | Special Badges) */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-9 max-w-xl mx-auto p-1.5 bg-[#E2DBD0]/70 backdrop-blur-xs rounded-2xl border border-[#D0C7B8] shadow-inner">
            <button
              onClick={() => setActiveTab("members")}
              className={`flex-1 min-w-[140px] px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === "members"
                  ? "bg-black text-white shadow-md transform scale-[1.02]"
                  : "text-gray-700 hover:text-black hover:bg-white/40"
              }`}
            >
              <Users size={16} />
              <span>Member Features</span>
            </button>

            <button
              onClick={() => setActiveTab("studios")}
              className={`flex-1 min-w-[140px] px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === "studios"
                  ? "bg-black text-white shadow-md transform scale-[1.02]"
                  : "text-gray-700 hover:text-black hover:bg-white/40"
              }`}
            >
              <Building2 size={16} />
              <span>Studio Features</span>
            </button>

            <button
              onClick={() => setActiveTab("badges")}
              className={`flex-1 min-w-[140px] px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === "badges"
                  ? "bg-black text-white shadow-md transform scale-[1.02]"
                  : "text-gray-700 hover:text-black hover:bg-white/40"
              }`}
            >
              <BadgeCheck size={16} />
              <span>Special Badges</span>
            </button>
          </div>
        </div>
      </section>

      {/* MAIN CONTENT CANVAS */}
      <div className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-12 w-full space-y-12">
        {/* ================= TAB 1: MEMBER PERKS ================= */}
        {activeTab === "members" && (
          <div className="space-y-10 animate-in fade-in duration-200">
            {/* EMBOSSED MEMBER INTRO BANNER */}
            <div className="bg-gradient-to-br from-white via-[#FCFAF7] to-[#F5EFE6] rounded-3xl p-6 sm:p-8 border border-[#E4DCD0] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-100/70 border border-amber-200 text-amber-900 flex items-center justify-center font-bold text-xl shrink-0 shadow-xs">
                    👨‍💼
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                      {config.membersIntroTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                      {config.membersIntroBody}
                    </p>
                  </div>
                </div>

                <Link
                  href="/profile"
                  className="px-5 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                >
                  <span>Check Your Score</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* 5 EMBOSSED TIER BOXES WITH DISTINCT ARCHITECTURAL COLOR VARIATIONS */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {config.memberTiers.map((tier) => {
                const styles: Record<string, { card: string; pill: string; border: string; perk: string }> = {
                  bronze: {
                    card: "bg-gradient-to-br from-[#FFFDF9] via-[#FAF6EE] to-[#F4EEE0] border-[#E2D4BE]",
                    pill: "bg-[#EFE3CF] text-[#784F17] border-[#DECDAF]",
                    border: "border-[#E8DEC9]",
                    perk: "text-[#7C5A24] font-semibold",
                  },
                  silver: {
                    card: "bg-gradient-to-br from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0] border-[#CBD5E1]",
                    pill: "bg-[#E2E8F0] text-[#334155] border-[#CBD5E1]",
                    border: "border-[#CBD5E1]",
                    perk: "text-slate-800 font-bold",
                  },
                  gold: {
                    card: "bg-gradient-to-br from-[#FFFDF2] via-[#FEFCE8] to-[#FEF08A]/40 border-2 border-[#EAB308]/60 relative overflow-hidden",
                    pill: "bg-[#FEF08A] text-[#854D0E] border-[#FACC15]",
                    border: "border-[#FACC15]/40",
                    perk: "text-yellow-950 font-bold",
                  },
                  platinum: {
                    card: "bg-gradient-to-br from-[#F0F9FF] via-[#E0F2FE] to-[#BAE6FD]/40 border-[#7DD3FC]",
                    pill: "bg-[#BAE6FD] text-[#0369A1] border-[#7DD3FC]",
                    border: "border-[#7DD3FC]/50",
                    perk: "text-sky-950 font-bold",
                  },
                  diamond: {
                    card: "bg-gradient-to-br from-[#FAF5FF] via-[#F3E8FF] to-[#DDD6FE]/40 border-[#C4B5FD]",
                    pill: "bg-[#DDD6FE] text-[#6B21A8] border-[#C4B5FD]",
                    border: "border-[#C4B5FD]/50",
                    perk: "text-purple-950 font-bold",
                  },
                };
                const st = styles[tier.key] || styles.bronze;
                return (
                  <div
                    key={tier.key}
                    className={`${st.card} rounded-3xl p-5 border flex flex-col justify-between hover:translate-y-[-2px] transition-all`}
                  >
                    {tier.gateLabel && (
                      <div className="absolute top-0 right-0 bg-[#EAB308] text-black font-extrabold text-[9px] uppercase px-3 py-0.5 rounded-bl-xl tracking-wider">
                        {tier.gateLabel}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-2xl drop-shadow-xs">{tier.icon}</span>
                        <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full border ${st.pill}`}>
                          {tier.range}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-gray-900 text-base mb-1.5">{tier.title}</h3>
                      <p className="text-xs text-gray-700 leading-relaxed">{tier.description}</p>
                    </div>
                    <div className={`pt-3 border-t ${st.border} mt-4 space-y-1.5 text-[11px] ${st.perk}`}>
                      {(tier.perks || []).map((pk, i) => (
                        <p key={i}>✓ {pk}</p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 100% POINTS BREAKDOWN TABLE WITH DISTINCT SECTION COLORS */}
            <div className="bg-white rounded-3xl border border-[#E2DBD0] overflow-hidden shadow-xs">
              <div className="p-6 bg-gradient-to-r from-[#FAF8F5] to-[#F3EEE6] border-b border-[#E2DBD0] flex items-center justify-between">
                <div>
                  <h3 className="font-black text-gray-900 text-lg">
                    Member Points Breakdown (100% Total)
                  </h3>
                  <p className="text-xs text-gray-600 mt-0.5">
                    How every section and credential adds up to your dynamic score
                  </p>
                </div>
                <span className="text-xs font-extrabold bg-[#E6DFD3] text-[#554633] border border-[#D5CDBD] px-3.5 py-1 rounded-full">
                  100% Full Scale
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#EFEAE1] text-gray-800 font-extrabold border-b border-[#E2DBD0]">
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Profile Field / Milestone</th>
                      <th className="py-3 px-4 text-center">Verification Method</th>
                      <th className="py-3 px-4 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE5DC]">
                    {/* Basic Identity */}
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-gray-900" rowSpan={4}>
                        Basic Identity<br/>
                        <span className="text-[10px] text-gray-500 font-medium">20% total</span>
                      </td>
                      <td className="py-3 px-4 text-gray-800 font-semibold">Full Name &amp; Unique Username</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">On Signup</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Email Address Added</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">On Signup</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Profile Picture / Avatar Uploaded</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Media Upload</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Professional Tagline / Headline</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Text Entry</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>

                    {/* Contact & Verification */}
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-gray-900" rowSpan={4}>
                        Contact &amp; Verifications<br/>
                        <span className="text-[10px] text-gray-500 font-medium">20% total</span>
                      </td>
                      <td className="py-3 px-4 text-gray-800 font-semibold">Phone Number Added</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Can be marked Secret</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">WhatsApp Number (or Same as Phone)</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Direct Contact</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Email Address Verification</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Email Link</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Phone / WhatsApp Verification</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Active Contact</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>

                    {/* Professional Credentials & Social */}
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-gray-900" rowSpan={3}>
                        Credentials &amp; Social<br/>
                        <span className="text-[10px] text-gray-500 font-medium">25% total</span>
                      </td>
                      <td className="py-3 px-4 text-gray-800 font-semibold">Profession Selection</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">On Signup</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+10%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">
                        Council of Architecture (COA) Registration / Highest Qual
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">High-Trust Proof</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+10%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">LinkedIn Profile or Portfolio Website URL</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">External Work Link</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>

                    {/* Bio & Personal */}
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-gray-900" rowSpan={2}>
                        Bio &amp; Personal<br/>
                        <span className="text-[10px] text-gray-500 font-medium">10% total</span>
                      </td>
                      <td className="py-3 px-4 text-gray-800 font-semibold">About Me / Professional Biography</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Text Narrative</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Date of Birth &amp; Gender</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Can be marked Secret</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+5%</td>
                    </tr>

                    {/* Education & Experience */}
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-gray-900" rowSpan={2}>
                        Experience &amp; Edu<br/>
                        <span className="text-[10px] text-gray-500 font-medium">25% total</span>
                      </td>
                      <td className="py-3 px-4 text-gray-800 font-semibold">Add at least one Education Degree (B.Arch, M.Arch, etc.)</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Degree Details</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+15%</td>
                    </tr>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 text-gray-800 font-semibold">Add at least one Professional Work Experience</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-medium">Work Experience</span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900 font-mono text-xs">+10%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* PRIVACY GUARANTEE BANNER */}
            <div className="p-5 rounded-3xl bg-gradient-to-r from-[#F0FDF4] via-[#DCFCE7]/60 to-[#F0FDF4] border border-emerald-300 text-emerald-950 flex items-start gap-3 shadow-xs">
              <EyeOff size={22} className="text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed">
                <p className="font-extrabold text-emerald-900 mb-0.5">
                  100% Privacy Protection Guarantee
                </p>
                <p>
                  You can set your <strong>Phone Number, WhatsApp Number, Email, Date of Birth, or COA Number</strong> to <strong>Secret</strong> under your Profile Details tab.
                  Secret fields are completely hidden from public visitors while still awarding <strong>100% full points</strong> toward your tier progression!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: STUDIO PERKS ================= */}
        {activeTab === "studios" && (
          <div className="space-y-10 animate-in fade-in duration-200">
            {/* EMBOSSED STUDIO INTRO BANNER */}
            <div className="bg-gradient-to-br from-white via-[#FCFAF7] to-[#F5EFE6] rounded-3xl p-6 sm:p-8 border border-[#E4DCD0] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100/70 border border-purple-200 text-purple-900 flex items-center justify-center font-bold text-xl shrink-0 shadow-xs">
                    🏛️
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                      {config.studiosIntroTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                      {config.studiosIntroBody}
                    </p>
                  </div>
                </div>

                <Link
                  href="/companies/new"
                  className="px-5 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                >
                  <span>Register a Practice</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* 5 EMBOSSED STUDIO TIER BOXES */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {config.studioTiers.map((tier) => {
                const styles: Record<string, { card: string; pill: string; border: string; perk: string }> = {
                  bronze: {
                    card: "bg-gradient-to-br from-[#FFFDF9] via-[#FAF6EE] to-[#F4EEE0] border-[#E2D4BE]",
                    pill: "bg-[#EFE3CF] text-[#784F17] border-[#DECDAF]",
                    border: "border-[#E8DEC9]",
                    perk: "text-[#7C5A24] font-semibold",
                  },
                  silver: {
                    card: "bg-gradient-to-br from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0] border-[#CBD5E1]",
                    pill: "bg-[#E2E8F0] text-[#334155] border-[#CBD5E1]",
                    border: "border-[#CBD5E1]",
                    perk: "text-slate-800 font-bold",
                  },
                  gold: {
                    card: "bg-gradient-to-br from-[#FFFDF2] via-[#FEFCE8] to-[#FEF08A]/40 border-2 border-[#EAB308]/60 relative overflow-hidden",
                    pill: "bg-[#FEF08A] text-[#854D0E] border-[#FACC15]",
                    border: "border-[#FACC15]/40",
                    perk: "text-yellow-950 font-bold",
                  },
                  platinum: {
                    card: "bg-gradient-to-br from-[#F0F9FF] via-[#E0F2FE] to-[#BAE6FD]/40 border-[#7DD3FC]",
                    pill: "bg-[#BAE6FD] text-[#0369A1] border-[#7DD3FC]",
                    border: "border-[#7DD3FC]/50",
                    perk: "text-sky-950 font-bold",
                  },
                  diamond: {
                    card: "bg-gradient-to-br from-[#FAF5FF] via-[#F3E8FF] to-[#DDD6FE]/40 border-[#C4B5FD]",
                    pill: "bg-[#DDD6FE] text-[#6B21A8] border-[#C4B5FD]",
                    border: "border-[#C4B5FD]/50",
                    perk: "text-purple-950 font-bold",
                  },
                };
                const st = styles[tier.key] || styles.bronze;
                return (
                  <div
                    key={tier.key}
                    className={`${st.card} rounded-3xl p-5 border flex flex-col justify-between hover:translate-y-[-2px] transition-all`}
                  >
                    {tier.gateLabel && (
                      <div className="absolute top-0 right-0 bg-[#EAB308] text-black font-extrabold text-[9px] uppercase px-3 py-0.5 rounded-bl-xl tracking-wider">
                        {tier.gateLabel}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-2xl drop-shadow-xs">{tier.icon}</span>
                        <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full border ${st.pill}`}>
                          {tier.range}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-gray-900 text-base mb-1.5">{tier.title}</h3>
                      <p className="text-xs text-gray-700 leading-relaxed">{tier.description}</p>
                    </div>
                    <div className={`pt-3 border-t ${st.border} mt-4 space-y-1 text-[11px] ${st.perk}`}>
                      {(tier.perks || []).map((pk, i) => (
                        <p key={i}>✓ {pk}</p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* SPECIAL CARD: COLLEGES & UNIVERSITIES (ACADEMIC TIER TRACK) */}
            <div className="p-5 rounded-3xl bg-gradient-to-r from-indigo-50 via-purple-50 to-indigo-50 border border-indigo-200 text-indigo-950 flex items-start gap-3 shadow-xs">
              <span className="text-2xl shrink-0 mt-0.5">🏛️</span>
              <div className="text-xs sm:text-sm leading-relaxed">
                <p className="font-extrabold text-indigo-900 mb-0.5 flex items-center gap-2">
                  <span>Colleges &amp; Universities: Gold Level Institution Track</span>
                  <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">Academic Track</span>
                </p>
                <p className="text-indigo-950/80">
                  Colleges and universities rank as <strong>Bronze, Silver, Gold, Platinum, or Diamond Level Institution</strong>. Reaching <strong>Gold Level Institution</strong> strictly requires a claimed profile and 66%+ completeness to publish faculty and architectural openings. Unclaimed institutions remain capped at Silver.
                </p>
              </div>
            </div>

            {/* STUDIO SCORING CRITERIA TABLE */}
            <div className="bg-white rounded-3xl border border-[#E2DBD0] overflow-hidden shadow-xs">
              <div className="p-6 bg-gradient-to-r from-[#FAF8F5] to-[#F3EEE6] border-b border-[#E2DBD0]">
                <h3 className="font-black text-gray-900 text-lg">
                  100% Studio Completeness Criteria (Primary • Secondary • Tertiary)
                </h3>
                <p className="text-xs text-gray-600 mt-0.5">
                  Reaching Gold (66%+) strictly requires Claimed Ownership + both Email &amp; Phone Verified.
                </p>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1">1. Primary — Basic (45%)</div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Name &amp; Typology</span><span className="font-extrabold">+10%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Studio Logo</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">About / Bio</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">City &amp; State</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Email &amp; Phone/WhatsApp</span><span className="font-extrabold">+10%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Social Media (2+ for full)</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Principal Architect</span><span className="font-extrabold">+5%</span></div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-yellow-700 mb-1">2. Secondary — Trust (30%)</div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-yellow-50/70 border border-yellow-200"><span className="font-bold text-gray-900">Claimed Ownership</span><span className="font-extrabold">+10%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-yellow-50/70 border border-yellow-200"><span className="font-bold text-gray-900">Email Verified</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-yellow-50/70 border border-yellow-200"><span className="font-bold text-gray-900">Phone Verified</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Official Website</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Custom Domain Email</span><span className="font-extrabold">+5%</span></div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-purple-700 mb-1">3. Tertiary — Depth (25%)</div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Team Size &amp; Founded Year</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Firm Registration No.</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DEC9]"><span className="font-bold text-gray-900">Complete Street Address</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-purple-50/70 border border-purple-200"><span className="font-bold text-gray-900">Project 1 (Image + Details)</span><span className="font-extrabold">+5%</span></div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-purple-50/70 border border-purple-200"><span className="font-bold text-gray-900">3+ Full Portfolio Projects</span><span className="font-extrabold">+5%</span></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: SPECIAL BADGES ================= */}
        {activeTab === "badges" && (
          <div className="space-y-10 animate-in fade-in duration-200">
            {/* Header */}
            <div className="bg-gradient-to-br from-white via-[#FCFAF7] to-[#F5EFE6] rounded-3xl p-6 sm:p-8 border border-[#E4DCD0] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-100/70 border border-amber-200 text-amber-900 flex items-center justify-center font-bold text-xl shrink-0 shadow-xs">
                  🛡️
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                    {config.badgesIntroTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                    {config.badgesIntroBody}
                  </p>
                </div>
              </div>
            </div>

            {/* BADGES GRID WITH VARIED EMBOSSED BACKGROUNDS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {config.specialBadges.map((b) => {
                const badgeStyles: Record<string, { card: string; pill: string; tag: string; box: string }> = {
                  recruiter: {
                    card: "bg-gradient-to-br from-white via-[#FAF5FF] to-[#F3E8FF]/60 border-[#DDD6FE]",
                    pill: "bg-gradient-to-r from-purple-100 to-indigo-100 text-indigo-900 border-indigo-200",
                    tag: "text-purple-700 bg-purple-100",
                    box: "border-purple-200",
                  },
                  coa: {
                    card: "bg-gradient-to-br from-white via-[#F0F9FF] to-[#E0F2FE]/60 border-[#BAE6FD]",
                    pill: "bg-blue-100 text-blue-900 border-blue-300",
                    tag: "text-blue-700 bg-blue-100",
                    box: "border-blue-200",
                  },
                  vip: {
                    card: "bg-gradient-to-br from-white via-[#FFFDF2] to-[#FEF9C3]/50 border-[#FDE047]",
                    pill: "bg-amber-100 text-amber-950 border-amber-300",
                    tag: "text-amber-800 bg-amber-100",
                    box: "border-amber-200",
                  },
                  contact: {
                    card: "bg-gradient-to-br from-white via-[#F0FDF4] to-[#DCFCE7]/50 border-[#86EFAC]",
                    pill: "bg-emerald-100 text-emerald-950 border-emerald-300",
                    tag: "text-emerald-800 bg-emerald-100",
                    box: "border-emerald-200",
                  },
                };
                const bs = badgeStyles[b.key] || badgeStyles.recruiter;
                return (
                  <div key={b.key} className={`${bs.card} rounded-3xl p-6 sm:p-7 border shadow-xs space-y-3.5`}>
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 border text-xs font-black rounded-full shadow-xs ${bs.pill}`}>
                        <span>{b.pillText}</span>
                      </span>
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${bs.tag}`}>
                        {b.tag}
                      </span>
                    </div>
                    <h3 className="font-black text-lg text-gray-900">{b.title}</h3>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{b.description}</p>
                    <div className={`text-[11px] text-gray-700 bg-white/80 p-3.5 rounded-2xl border ${bs.box}`}>
                      <strong>How to unlock:</strong> {b.unlockNote}
                    </div>
                  </div>
                );
              })}

              {/* User Tracks */}
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E2DBD0] shadow-xs space-y-4 md:col-span-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-lg text-gray-900">Community Track Roles</h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-100 px-2.5 py-1 rounded">Role Categories</span>
                </div>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  Displayed on your profile hero to help hiring studios, mentors, and peers understand your focus:
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1 text-xs">
                  <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-blue-900 font-bold">
                    🎯 Job Seeker / Candidate
                  </div>
                  <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 text-purple-900 font-bold">
                    🎓 Architecture Student / Intern
                  </div>
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-indigo-900 font-bold">
                    🏢 Recruiter / Architecture Firm
                  </div>
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-emerald-900 font-bold">
                    🏛️ Academician / Researcher
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-900 font-bold">
                    💼 Freelancer / Consultant
                  </div>
                  <div className="p-3.5 rounded-2xl bg-gray-100 border border-gray-200 text-gray-800 font-bold">
                    ☕ Explorer / Enthusiast
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM ACTION CTA */}
        <section className="bg-gradient-to-br from-white via-[#FCFAF7] to-[#F5EFE6] rounded-3xl p-8 sm:p-12 border border-[#E2DBD0] shadow-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center mx-auto mb-4 shadow-md">
            <Award size={32} />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">
            Build Your Architectural Dossier
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-lg mx-auto leading-relaxed mb-6">
            Complete your profile, verify credentials, and unlock your recruiter or candidate privileges across India's premier architecture platform.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
            <Link
              href="/profile"
              className="py-3 px-6 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>View Your Profile Score</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              href="/companies"
              className="py-3 px-6 bg-white hover:bg-gray-100 text-gray-900 border border-gray-300 rounded-xl text-xs font-bold transition flex items-center justify-center"
            >
              Browse 100+ Architecture Studios
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </main>
  );
}
