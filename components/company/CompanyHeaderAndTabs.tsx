"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { ViewCountBadge, trackEntityView } from "@/components/ViewCountBadge";
import {
  Building2,
  Globe,
  Mail,
  MapPin,
  Briefcase,
  Users,
  Award,
  Sparkles,
  ShieldCheck,
  MailCheck,
  PhoneCall,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  FolderGit2,
  Trophy,
  Edit,
  PlusCircle,
  X,
  UserPlus,
  MessageCircle,
  Copy,
  Check,
  Compass,
} from "lucide-react";
import CompanyActions from "@/components/CompanyActions";
import CompanyBadgeExplanationModal from "./CompanyBadgeExplanationModal";
import ClaimCompanyModal from "./ClaimCompanyModal";
import LoginOrRegisterClaimModal from "./LoginOrRegisterClaimModal";
import { generateJobUrl } from "@/utils/jobUrl";
import { formatExperience } from "@/utils/formatJobDetails";
import { trackEvent, trackSiteEvent } from "@/utils/analytics";
import { calculateCompanyLevel } from "@/utils/companyLevel";

interface CompanyHeaderAndTabsProps {
  company: any;
  companyJobs: any[];
  slug: string;
  favoriteCount: number;
}

const ensureUrl = (url?: string) => {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `https://${trimmed}`;
};

const getDisplayUrl = (url?: string) => {
  if (!url) return "";
  const trimmed = url.trim();
  try {
    const full = trimmed.startsWith("http://") || trimmed.startsWith("https://") ? trimmed : `https://${trimmed}`;
    const parsed = new URL(full);
    const host = parsed.hostname.replace(/^www\./i, "");
    const pathname = parsed.pathname !== "/" ? parsed.pathname : "";
    return `${host}${pathname}`;
  } catch (e) {
    return trimmed.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
  }
};

const getInstagramHandle = (raw?: string) => {
  if (!raw) return "";
  const trimmed = raw.trim();
  const withoutQuery = trimmed.split("?")[0].split("#")[0];
  const cleaned = withoutQuery.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/$/, "");
  return cleaned.startsWith("@") ? cleaned : `@${cleaned}`;
};

const getLinkedInDisplay = (raw?: string) => {
  if (!raw) return "Profile";
  const trimmed = raw.trim();
  const cleaned = trimmed.replace(/^https?:\/\/(www\.)?linkedin\.com\/(company\/|in\/)?/i, "").replace(/\/$/, "");
  return cleaned || "Profile";
};

const formatPracticeTypology = (raw?: string): string => {
  if (!raw) return "Architecture Firm";
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  // If already ends with an architectural firm classification, keep as is
  if (/\b(firm|studio|practice|office|atelier|agency)\b$/i.test(trimmed)) {
    return trimmed;
  }

  if (lower.includes("architecture") && lower.includes("interior")) {
    return "Architecture & Interior Design Firm";
  }
  if (lower.includes("interior")) {
    return "Interior Design Studio";
  }
  if (lower.includes("architecture") || lower.includes("architectural")) {
    return "Architecture Firm";
  }
  return `${trimmed} Firm`;
};

// Interactive Phone Dropdown: On Desktop shows Copy + WhatsApp, on Mobile shows Call + WhatsApp
function PhoneActionDropdown({ phone, isMobile }: { phone: string; isMobile: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const cleanNumber = phone.replace(/\D/g, "");
  const waNumber = cleanNumber.length === 10 ? `91${cleanNumber}` : cleanNumber;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      setIsOpen(false);
    }, 1200);
  };

  const handleCall = () => {
    window.location.href = `tel:${cleanNumber}`;
    setIsOpen(false);
  };

  const handleWhatsApp = () => {
    window.open(`https://wa.me/${waNumber}`, "_blank", "noopener,noreferrer");
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="font-medium hover:text-blue-600 underline decoration-dotted underline-offset-2 transition cursor-pointer flex items-center gap-1"
        title="Click to view contact options"
      >
        <span>{phone}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-white border border-gray-200 shadow-2xl rounded-2xl py-1.5 min-w-[210px] text-xs font-semibold text-gray-800 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1 text-[10px] uppercase font-bold text-gray-400 border-b border-gray-100 mb-1 flex items-center justify-between">
            <span>{phone}</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-black p-0.5 cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>

          {/* DESKTOP VS MOBILE PRIMARY ACTION */}
          {isMobile ? (
            <button
              type="button"
              onClick={handleCall}
              className="w-full text-left px-3.5 py-2.5 hover:bg-gray-50 flex items-center gap-2 text-gray-900 transition cursor-pointer"
            >
              <PhoneCall size={14} className="text-blue-600" />
              <span>Call {phone}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCopy}
              className="w-full text-left px-3.5 py-2.5 hover:bg-gray-50 flex items-center justify-between text-gray-900 transition cursor-pointer"
            >
              <div className="flex items-center gap-2">
                {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} className="text-gray-600" />}
                <span>{copied ? "Phone Number Copied!" : "Copy Phone Number"}</span>
              </div>
              {copied && <span className="text-[10px] text-emerald-600 font-bold">✓</span>}
            </button>
          )}

          {/* WHATSAPP ACTION */}
          <button
            type="button"
            onClick={handleWhatsApp}
            className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/60 flex items-center gap-2 text-emerald-700 transition cursor-pointer"
          >
            <MessageCircle size={14} className="text-emerald-600 fill-emerald-600" />
            <span>Chat on WhatsApp</span>
          </button>
        </div>
      )}

      {/* REPORT / FLAG MODAL */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowReportModal(false)}>
          <div className="bg-white text-gray-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-gray-900 mb-1">🚩 Report Studio Page</h3>
            <p className="text-xs text-gray-500 mb-4">Report impersonation, fake claim, or incorrect details for <strong>{company.firm_name}</strong>.</p>
            {reportSent ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center">
                ✓ Report submitted to Admin Team. Thank you!
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setReportSending(true);
                  try {
                    await fetch("/api/contact", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        name: "Studio Report",
                        email: reportEmail.trim() || "report@trappedintoarchitecture.com",
                        subject: `[Report] ${reportReason} — ${company.firm_name}`,
                        message: `Studio: ${company.firm_name} (/companies/${slug})\nReason: ${reportReason}\nDetails: ${reportDetails}`,
                      }),
                    });
                    setReportSent(true);
                  } finally {
                    setReportSending(false);
                  }
                }}
                className="space-y-3"
              >
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold bg-white"
                >
                  <option value="Impersonation / Fake Claim">Impersonation / Fake Claim</option>
                  <option value="Incorrect Studio Details">Incorrect Studio Details</option>
                  <option value="Duplicate Listing">Duplicate Listing</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="email"
                  required
                  placeholder="Your email (so Admin can follow up)"
                  value={reportEmail}
                  onChange={(e) => setReportEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the issue..."
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={reportSending} className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50">
                    {reportSending ? "Sending..." : "Submit Report"}
                  </button>
                  <button type="button" onClick={() => setShowReportModal(false)} className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl cursor-pointer">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CompanyHeaderAndTabs({
  company,
  companyJobs = [],
  slug,
  favoriteCount = 0,
}: CompanyHeaderAndTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"overview" | "jobs" | "team" | "projects" | "awards">("overview");
  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);
  const [viewAsVisitor, setViewAsVisitor] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("Impersonation / Fake Claim");
  const [reportDetails, setReportDetails] = useState("");
  const [reportEmail, setReportEmail] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [isLogoZoomOpen, setIsLogoZoomOpen] = useState(false);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [isAuthChoiceModalOpen, setIsAuthChoiceModalOpen] = useState(false);
  const [showEditConfirmModal, setShowEditConfirmModal] = useState(false);
  const [connectedTeam, setConnectedTeam] = useState<any[]>([]);
  const [claimedOwnerProfile, setClaimedOwnerProfile] = useState<any>(null);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [teamUsernameInput, setTeamUsernameInput] = useState("");
  const [teamRoleInput, setTeamRoleInput] = useState("Architect");
  const [linkingMember, setLinkingMember] = useState(false);
  const [teamLinkMsg, setTeamLinkMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (activeTab === "team" && company?.id) {
      setLoadingTeam(true);
      (async () => {
        try {
          const [{ data: byId }, { data: byName }, ownerRes] = await Promise.all([
            supabase
              .from("profile_experiences")
              .select("id, position, is_current, start_date, end_date, user_id, profiles(id, full_name, username, avatar_url, role, headline, badge_tier)")
              .eq("company_id", company.id)
              .order("is_current", { ascending: false }),
            company.firm_name
              ? supabase
                  .from("profile_experiences")
                  .select("id, position, is_current, start_date, end_date, user_id, profiles(id, full_name, username, avatar_url, role, headline, badge_tier)")
                  .is("company_id", null)
                  .ilike("firm_name", company.firm_name.trim())
              : Promise.resolve({ data: [] as any[] }),
            company.claimed_by
              ? supabase
                  .from("profiles")
                  .select("id, full_name, username, avatar_url")
                  .eq("id", company.claimed_by)
                  .maybeSingle()
              : Promise.resolve({ data: null }),
          ]);

          const merged = [...(byId || [])];
          const seenUserIds = new Set(merged.map((m: any) => m.user_id).filter(Boolean));
          for (const m of byName || []) {
            if (m.user_id && !seenUserIds.has(m.user_id)) {
              seenUserIds.add(m.user_id);
              merged.push(m);
            }
          }
          setConnectedTeam(merged);
          setClaimedOwnerProfile(ownerRes?.data || null);
        } catch (e) {
          // ignore
        } finally {
          setLoadingTeam(false);
        }
      })();
    }
  }, [activeTab, company?.id, company?.firm_name, company?.claimed_by]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    trackEntityView("company", company?.slug);
  }, [company?.slug]);

  useEffect(() => {
    try {
      const userStr = localStorage.getItem("currentUser");
      if (userStr) {
        const user = JSON.parse(userStr);
        setCurrentUser(user);
        const role = (user.role || "").toLowerCase().replace(/[\s_]+/g, "");
        if (role === "admin" || role === "superadmin" || role === "ceo" || role === "jobadmin") {
          setIsAdmin(true);
        }
      }
    } catch (e) {}

    const checkMobile = () => {
      setIsMobile(/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);

    // Auto-trigger claim workflow if ?claim=true is in URL
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("claim") === "true") {
        setTimeout(() => {
          const userStr = localStorage.getItem("currentUser");
          if (!userStr) {
            setIsAuthChoiceModalOpen(true);
          } else {
            setIsClaimModalOpen(true);
          }
        }, 500);
      }
    }
    const handleStorageSync = () => {
      try {
        const userStr = localStorage.getItem("currentUser");
        if (userStr) {
          const user = JSON.parse(userStr);
          setCurrentUser(user);
          const role = (user.role || "").toLowerCase().replace(/[\s_]+/g, "");
          if (role === "admin" || role === "superadmin" || role === "ceo" || role === "jobadmin") {
            setIsAdmin(true);
          }
          const urlParams = new URLSearchParams(window.location.search);
          if (urlParams.get("claim") === "true" && !company.is_claimed) {
            setIsAuthChoiceModalOpen(false);
            setIsClaimModalOpen(true);
          }
        }
      } catch {}
    };
    window.addEventListener("storage", handleStorageSync);
    return () => {
      window.removeEventListener("resize", checkMobile);
      window.removeEventListener("storage", handleStorageSync);
    };
  }, []);

  const handleClaimClick = () => {
    trackEvent("claim_studio_click", {
      company_id: company.id,
      company_name: company.firm_name,
    });
    trackSiteEvent("claim_studio", "click", "claim_button_click", {
      source: "company_header",
      targetPath: `/companies/${company.slug}`,
      meta: { company_id: company.id, company_name: company.firm_name },
    });
    const userStr = localStorage.getItem("currentUser");
    if (!userStr) {
      setIsAuthChoiceModalOpen(true);
      return;
    }
    setIsClaimModalOpen(true);
  };

  const levelInfo = calculateCompanyLevel(company);
  const tier = levelInfo.tier;
  const completionPercentage = levelInfo.score;
  const isClaimed = Boolean(company.is_claimed);
  const isVerified = Boolean(company.is_verified);
  const isEmailVerified = Boolean(company.email_verified);
  const isPhoneVerified = Boolean(company.phone_verified);

  const isCompanyOwner = Boolean(
    currentUser &&
    company &&
    (
      (company.claimed_by && company.claimed_by === currentUser.id) ||
      (company.created_by && company.created_by === currentUser.id)
    )
  );
  const canEditCompany = isAdmin || isCompanyOwner;

  const handleEditClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isAdmin) {
      router.push(`/admin/companies/edit/${company.id || "new"}?name=${encodeURIComponent(company.firm_name)}`);
    } else if (isCompanyOwner) {
      setShowEditConfirmModal(true);
    }
  };

  const tierBadgeInfo: Record<string, { label: string; icon: string; bg: string; text: string; border: string }> = {
    bronze: { label: "Bronze Level Studio", icon: "🥉", bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200" },
    silver: { label: "Silver Level Studio", icon: "🥈", bg: "bg-slate-100", text: "text-slate-800", border: "border-slate-300" },
    gold: { label: "Gold Level Studio", icon: "🥇", bg: "bg-yellow-50", text: "text-yellow-800", border: "border-yellow-300" },
    platinum: { label: "Platinum Level Studio", icon: "💎", bg: "bg-cyan-50", text: "text-cyan-800", border: "border-cyan-300" },
    diamond: { label: "Diamond Level Studio", icon: "👑", bg: "bg-purple-50", text: "text-purple-800", border: "border-purple-300" },
  };

  const currentTierBadge = {
    label: levelInfo.label,
    icon: levelInfo.icon,
    bg: levelInfo.bg,
    text: levelInfo.text,
    border: levelInfo.border,
  };
  const location = [company.neighborhood, company.address, company.city, company.state].filter(Boolean).join(", ");
  const googleMapsUrl = location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${company.firm_name} ${location}`)}`
    : "";

  const websiteRaw = company.website || company.website_link;
  const websiteUrl = ensureUrl(websiteRaw);
  const displayWebsite = getDisplayUrl(websiteRaw);
  const emailAddr = company.email || company.contact_email;
  const formattedTypology = formatPracticeTypology(company.organization_type);

  return (
    <div className="w-full relative">
      {/* NAVIGATION: VIEW ALL COMPANIES BUTTON */}
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/companies"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 hover:text-black rounded-xl text-xs font-bold transition shadow-2xs group cursor-pointer"
        >
          <ChevronLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
          <span>View All Companies</span>
        </Link>
      </div>

      {/* COMPANY HEADER CARD */}
      <div className="bg-white rounded-3xl p-6 md:p-10 shadow-xs border border-stone-200 flex flex-col md:flex-row gap-8 items-start mb-8">
        {/* LOGO */}
        <div
          onClick={() => company.logo_url && setIsLogoZoomOpen(true)}
          className={`w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden border border-gray-200 shadow-xs p-2 ${
            company.logo_url ? "cursor-zoom-in hover:border-gray-400 transition" : ""
          }`}
          title={company.logo_url ? "Click to zoom logo" : undefined}
        >
          {company.logo_url ? (
            <img src={company.logo_url} alt={company.firm_name} className="w-full h-full object-contain" />
          ) : (
            <Building2 size={40} className="text-gray-400" />
          )}
        </div>

        {/* DETAILS */}
        <div className="flex-1 w-full">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">{company.firm_name}</h1>

                {/* LEVEL BADGE PILL WITH QUESTION MARK */}
                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${currentTierBadge.bg} ${currentTierBadge.text} ${currentTierBadge.border}`}>
                  <span>{currentTierBadge.icon}</span>
                  <span>{currentTierBadge.label}</span>
                  {(isCompanyOwner || isAdmin) && !viewAsVisitor && (
                    <span className="text-[11px] font-extrabold opacity-80">({levelInfo.score}%)</span>
                  )}
                  {(isCompanyOwner || isAdmin) && !viewAsVisitor && levelInfo.capReason && (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full ml-1">
                      ⚠️ {levelInfo.capReason}
                    </span>
                  )}
                  <button
                    onClick={() => setIsBadgeModalOpen(true)}
                    className="p-0.5 rounded-full hover:bg-black/10 transition cursor-pointer text-gray-500 hover:text-black ml-0.5"
                    title="View Studio Level & Badges Info"
                  >
                    <HelpCircle size={14} />
                  </button>
                </div>

                {/* DUAL PILL: TRUST STATUS (SHOWN WHEN CLAIMED & VERIFIED) */}
                {isClaimed && isVerified && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-emerald-50 text-emerald-800 border-emerald-300">
                    <ShieldCheck size={13} className="text-emerald-600" />
                    <span>{levelInfo.isInstitution ? "Claimed Institution" : "Claimed Studio"}</span>
                  </div>
                )}

                {isAdmin && !viewAsVisitor && (
                  <ViewCountBadge count={company.view_count || 0} variant="pill" forceShow />
                )}
              </div>

              {/* SPECIFIC TYPOLOGY + PRIMARY ACTION (ADMIN EDIT OR USER CLAIM) + VERIFICATION BADGES */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block px-3 py-1 bg-gray-100 text-gray-800 text-xs font-bold rounded-lg">
                  {formattedTypology}
                </span>

                {/* 1. CLAIM BUTTON: Available if NOT yet claimed */}
                {!isClaimed ? (
                  <button
                    onClick={handleClaimClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-lg shadow-xs hover:shadow-md transition cursor-pointer"
                  >
                    <Building2 size={13} />
                    <span>{levelInfo.isInstitution ? "Claim this Institution" : "Claim this Studio"}</span>
                  </button>
                ) : !isVerified ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold rounded-lg">
                    <ShieldCheck size={13} className="text-blue-600" />
                    <span>{isCompanyOwner ? (levelInfo.isInstitution ? "Verified Institution Owner" : "Verified Studio Owner") : (levelInfo.isInstitution ? "Claimed Institution" : "Claimed Practice")}</span>
                  </span>
                ) : null}

                {/* 2. EDIT / ADD DETAILS BUTTON: Available to Admins (Superadmin, Admin, CEO, Jobadmin) or Verified Owner */}
                {canEditCompany && !viewAsVisitor && (
                  <button
                    onClick={handleEditClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-black hover:bg-gray-800 text-white font-bold text-xs rounded-lg shadow-xs transition cursor-pointer"
                  >
                    <Edit size={13} />
                    <span>{isCompanyOwner && !isAdmin ? "Edit Studio Profile" : "Edit / Add Company Details"}</span>
                  </button>
                )}

                {canEditCompany && (
                  <button
                    onClick={() => setViewAsVisitor((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 font-bold text-xs rounded-lg border transition cursor-pointer ${
                      viewAsVisitor
                        ? "bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <span>{viewAsVisitor ? "👁️ Exit Visitor View" : "👁️ View as Visitor"}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setReportSent(false);
                    setShowReportModal(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-xs rounded-lg border border-gray-200 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-gray-500 transition cursor-pointer"
                  title="Report impersonation or incorrect details"
                >
                  <span>🚩 Report</span>
                </button>

                {isEmailVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-lg">
                    <MailCheck size={13} className="text-emerald-600" />
                    <span>Email Verified</span>
                  </span>
                )}

                {isPhoneVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-lg">
                    <PhoneCall size={13} className="text-indigo-600" />
                    <span>Phone Verified</span>
                  </span>
                )}
              </div>
            </div>

            {/* LIKE & SHARE ACTIONS ONLY (CLEAN AND COMPACT) */}
            <div className="md:ml-auto shrink-0 pt-2 md:pt-0 flex items-center gap-2">
              <CompanyActions
                slug={slug}
                companyName={company.firm_name}
                initialFavorites={favoriteCount}
                variant="page"
                location={location}
                logoUrl={company.logo_url}
                isClaimed={company.is_claimed}
                claimedBy={company.claimed_by}
              />
            </div>
          </div>

          {/* CONTACT & LOCATION SNIPPETS */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-gray-600 text-xs md:text-sm mt-4">
            {/* GOOGLE MAPS LOCATION LINK */}
            {location && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-blue-600 transition group"
                title="Open address in Google Maps"
              >
                <MapPin size={16} className="text-gray-400 group-hover:text-red-500 transition shrink-0" />
                <span className="underline decoration-dotted underline-offset-2">{location}</span>
                <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
              </a>
            )}

            {/* WEBSITE LINK WITH ACTUAL URL (ONLY SHOWN IF URL EXISTS) */}
            {websiteUrl && (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-blue-600 transition group"
                title="Open official studio website"
              >
                <Globe size={16} className="text-gray-400 group-hover:text-blue-500 transition shrink-0" />
                <span className="font-medium">{displayWebsite}</span>
                <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
              </a>
            )}

            {/* MAILING EMAIL LINK */}
            {emailAddr && (
              <a
                href={`mailto:${emailAddr}`}
                className="flex items-center gap-1.5 hover:text-blue-600 transition group"
                title={`Send email to ${emailAddr}`}
              >
                <Mail size={16} className="text-gray-400 group-hover:text-indigo-500 transition shrink-0" />
                <span>{emailAddr}</span>
              </a>
            )}

            {/* CLEAN PHONE NUMBER WITH POPUP OPTIONS */}
            {company.phone && (
              <div className="flex items-center gap-1.5">
                <PhoneCall size={16} className="text-gray-400 shrink-0" />
                <div className="flex flex-wrap items-center gap-2">
                  {String(company.phone)
                    .split(",")
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((ph, idx, arr) => (
                      <span key={idx} className="flex items-center gap-1">
                        <PhoneActionDropdown phone={ph} isMobile={isMobile} />
                        {idx < arr.length - 1 && <span className="text-gray-300">,</span>}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SUB-MENU TABS */}
      <div className="flex items-center gap-2 border-b border-gray-200 mb-8 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
            activeTab === "overview"
              ? "border-black text-black font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          Overview
        </button>

        <button
          onClick={() => setActiveTab("jobs")}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
            activeTab === "jobs"
              ? "border-black text-black font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          <span>Open Positions</span>
          <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-xs font-bold">
            {companyJobs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("team")}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
            activeTab === "team"
              ? "border-black text-black font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          People & Team
        </button>

        <button
          onClick={() => setActiveTab("projects")}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
            activeTab === "projects"
              ? "border-black text-black font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          Projects & Portfolio
        </button>

        <button
          onClick={() => setActiveTab("awards")}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
            activeTab === "awards"
              ? "border-black text-black font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          Awards & Press
        </button>
      </div>

      {/* TAB CONTENT: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="bg-white rounded-3xl p-6 md:p-10 shadow-xs border border-gray-100 divide-y divide-gray-100 space-y-8">
          {/* SECTION 1: ABOUT */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg md:text-xl font-extrabold text-gray-900">
                About
              </h2>
              {canEditCompany && (
                <button
                  onClick={handleEditClick}
                  className="text-xs font-semibold text-gray-600 hover:text-black flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Edit size={12} />
                  <span>Edit</span>
                </button>
              )}
            </div>

            {(company.company_description || company.description) ? (
              <p className="text-gray-700 leading-relaxed whitespace-pre-wrap text-sm md:text-base font-normal">
                {company.company_description || company.description}
              </p>
            ) : (
              <div className="p-6 md:p-8 rounded-2xl bg-gray-50 border border-gray-150 text-center flex flex-col items-center justify-center">
                <p className="text-base font-extrabold text-gray-900 mb-3">
                  {levelInfo.isInstitution ? "Do you represent this institution or university?" : "Do you represent this studio or firm?"}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {!isClaimed && (
                    <button
                      onClick={handleClaimClick}
                      className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl transition shadow-xs cursor-pointer"
                    >
                      <Building2 size={14} />
                    <span>{levelInfo.isInstitution ? "Claim this Institution" : "Claim this Studio"}</span>
                    </button>
                  )}
                  {isAdmin && (
                    <Link
                      href={`/admin/companies/edit/${company.id || "new"}?name=${encodeURIComponent(company.firm_name)}`}
                      className="inline-flex items-center gap-1.5 bg-black hover:bg-gray-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow-xs"
                    >
                      <Edit size={13} />
                      <span>Edit / Add Details</span>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: DETAILS */}
          <div className="pt-8">
            <h3 className="text-lg md:text-xl font-extrabold text-gray-900 mb-4">
              Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-150">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                  Practice Typology
                </span>
                <span className="text-sm font-bold text-gray-900">
                  {formattedTypology}
                </span>
              </div>

              {location && (
                <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-150">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                    Headquarters
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {location}
                  </span>
                </div>
              )}

              {company.principal_architect && (
                <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-150">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                    Principal Architect / Founder
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {company.principal_architect}
                  </span>
                </div>
              )}

              {company.founded_year && (
                <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-150">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                    Established Year
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {company.founded_year}
                  </span>
                </div>
              )}

              {company.employee_size && (
                <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-150">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                    Studio Team Scale
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {company.employee_size} Employees
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 3: SOCIAL MEDIA CHANNELS & CONTACTS */}
          <div className="pt-8">
            <h3 className="text-lg md:text-xl font-extrabold text-gray-900 mb-4">
              Social Media Channels & Contacts
            </h3>

            <div className="flex flex-wrap items-center gap-3">
              {/* WEBSITE */}
              {websiteUrl && (
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium transition group"
                >
                  <Globe size={14} className="text-blue-600" />
                  <span className="font-bold text-gray-500">Website:</span>
                  <span className="font-semibold text-blue-600 underline decoration-dotted group-hover:text-blue-800">
                    {displayWebsite}
                  </span>
                  <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
                </a>
              )}

              {/* INSTAGRAM */}
              {company.instagram && (
                <a
                  href={company.instagram.startsWith("http") ? company.instagram : `https://instagram.com/${company.instagram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium transition group"
                >
                  <span className="text-sm">📸</span>
                  <span className="font-bold text-gray-500">Instagram:</span>
                  <span className="font-semibold text-pink-600 underline decoration-dotted group-hover:text-pink-800">
                    {getInstagramHandle(company.instagram)}
                  </span>
                  <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
                </a>
              )}

              {/* EMAIL */}
              {emailAddr && (
                <a
                  href={`mailto:${emailAddr}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium transition group"
                >
                  <Mail size={14} className="text-indigo-600" />
                  <span className="font-bold text-gray-500">Email:</span>
                  <span className="font-semibold text-indigo-600 underline decoration-dotted group-hover:text-indigo-800">
                    {emailAddr}
                  </span>
                </a>
              )}

              {/* PHONE */}
              {company.phone && (
                <div className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium">
                  <PhoneCall size={14} className="text-emerald-600" />
                  <span className="font-bold text-gray-500">Phone:</span>
                  <div className="flex flex-wrap items-center gap-1 font-semibold text-gray-900">
                    {String(company.phone)
                      .split(",")
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((ph, idx, arr) => (
                        <span key={idx} className="flex items-center gap-1">
                          <PhoneActionDropdown phone={ph} isMobile={isMobile} />
                          {idx < arr.length - 1 && <span className="text-gray-300">,</span>}
                        </span>
                      ))}
                  </div>
                </div>
              )}

              {/* LINKEDIN */}
              {company.linkedin && (
                <a
                  href={company.linkedin.startsWith("http") ? company.linkedin : `https://linkedin.com/company/${company.linkedin.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium transition group"
                >
                  <span className="text-sm">💼</span>
                  <span className="font-bold text-gray-500">LinkedIn:</span>
                  <span className="font-semibold text-blue-700 underline decoration-dotted group-hover:text-blue-900">
                    {getLinkedInDisplay(company.linkedin)}
                  </span>
                  <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
                </a>
              )}

              {/* FACEBOOK */}
              {company.facebook && (
                <a
                  href={ensureUrl(company.facebook)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium transition group"
                >
                  <span className="font-bold text-gray-500">Facebook</span>
                  <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
                </a>
              )}

              {/* TWITTER */}
              {company.twitter && (
                <a
                  href={ensureUrl(company.twitter)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-900 rounded-xl text-xs font-medium transition group"
                >
                  <span className="font-bold text-gray-500">X (Twitter)</span>
                  <ExternalLink size={11} className="text-gray-400 opacity-60 group-hover:opacity-100" />
                </a>
              )}

              {/* EMPTY CHANNELS NOTICE */}
              {!websiteUrl && !company.instagram && !company.linkedin && !company.facebook && !company.twitter && !emailAddr && !company.phone && (
                <p className="text-xs text-gray-400 italic">No contact channels added yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: JOBS & OPEN POSITIONS */}
      {activeTab === "jobs" && (
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Current Open Positions</h2>
              <span className="text-xs text-gray-500 font-medium">
                {companyJobs.length} {companyJobs.length === 1 ? "position" : "positions"} available
              </span>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2">
                <Link
                  href={`/admin/add-job?firm_name=${encodeURIComponent(company.firm_name)}`}
                  className="bg-black text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-gray-800 transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <PlusCircle size={14} />
                  <span>Add / Post Position</span>
                </Link>
                <Link
                  href={`/admin/companies/edit/${company.id || "new"}?name=${encodeURIComponent(company.firm_name)}`}
                  className="bg-white border border-gray-200 text-gray-700 px-3 py-2 rounded-xl text-xs font-bold hover:bg-gray-50 transition flex items-center gap-1 cursor-pointer"
                >
                  <Edit size={13} />
                  <span>Edit Studio</span>
                </Link>
              </div>
            )}
          </div>

          {companyJobs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {companyJobs.map((job: any) => (
                <Link
                  key={job.id}
                  href={generateJobUrl(job)}
                  className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 hover:shadow-md hover:border-gray-300 transition group flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 group-hover:text-red-500 transition mb-2">
                      {job.position}
                    </h3>
                    <div className="flex items-center gap-2 text-gray-500 text-xs mb-4">
                      <Briefcase size={14} />
                      <span>{job.experience ? formatExperience(job.experience) : "Experience not specified"}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {job.employment_type && (
                      <span className="px-2 py-1 bg-gray-50 text-gray-600 text-xs rounded-md border border-gray-200">
                        {job.employment_type}
                      </span>
                    )}
                    {job.workplace_type && (
                      <span className="px-2 py-1 bg-gray-50 text-gray-600 text-xs rounded-md border border-gray-200">
                        {job.workplace_type}
                      </span>
                    )}
                    {(job.city || job.state) && (
                      <span className="px-2 py-1 bg-gray-50 text-gray-600 text-xs rounded-md border border-gray-200 flex items-center gap-1">
                        <MapPin size={11} />
                        {[job.city, job.state].filter(Boolean).join(", ")}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-10 text-center border border-gray-100">
              <p className="text-gray-500 text-sm mb-4">No open positions available at this time.</p>
              {isAdmin && (
                <Link
                  href={`/admin/add-job?firm_name=${encodeURIComponent(company.firm_name)}`}
                  className="inline-flex items-center gap-1.5 bg-black text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-gray-800 transition cursor-pointer"
                >
                  <PlusCircle size={14} />
                  <span>Post First Job for {company.firm_name}</span>
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: PEOPLE & TEAM (PREVIEW) */}
      {activeTab === "team" && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 md:p-8 shadow-xs border border-gray-100">
            <h3 className="text-lg font-bold text-gray-900 mb-2">People & Studio Team</h3>
            <p className="text-xs text-gray-500 mb-6">
              Core leadership, principal architects, and team members associated with this practice.
            </p>

            {/* 1. Official Studio Leadership & Connected Members */}
            {canEditCompany && !viewAsVisitor && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!teamUsernameInput.trim() || !currentUser?.id) return;
                  setLinkingMember(true);
                  setTeamLinkMsg(null);
                  try {
                    const res = await fetch("/api/companies/team/link", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        companyId: company.id,
                        companyName: company.firm_name,
                        requesterUserId: currentUser.id,
                        memberUsername: teamUsernameInput.trim(),
                        position: teamRoleInput.trim() || "Architect",
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || "Could not link member.");
                    if (data.member) {
                      setConnectedTeam((prev) => {
                        const filtered = prev.filter((m) => m.user_id !== data.member.user_id);
                        return [data.member, ...filtered];
                      });
                    }
                    setTeamUsernameInput("");
                    setTeamLinkMsg({ type: "ok", text: "Team member linked to your studio!" });
                  } catch (err: any) {
                    setTeamLinkMsg({ type: "err", text: err?.message || "Failed to link team member." });
                  } finally {
                    setLinkingMember(false);
                  }
                }}
                className="mb-5 p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-2.5"
              >
                <div className="text-xs font-bold text-gray-900">
                  Link a Registered Team Member by @username
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={teamUsernameInput}
                    onChange={(e) => setTeamUsernameInput(e.target.value)}
                    placeholder="@username (e.g. ar.kavya)"
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs focus:outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    value={teamRoleInput}
                    onChange={(e) => setTeamRoleInput(e.target.value)}
                    placeholder="Role (e.g. Senior Architect)"
                    className="sm:w-48 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs focus:outline-none focus:border-black"
                  />
                  <button
                    type="submit"
                    disabled={linkingMember || !teamUsernameInput.trim()}
                    className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {linkingMember ? "Linking..." : "Add Member"}
                  </button>
                </div>
                {teamLinkMsg && (
                  <p className={`text-xs font-semibold ${teamLinkMsg.type === "ok" ? "text-emerald-700" : "text-red-600"}`}>
                    {teamLinkMsg.text}
                  </p>
                )}
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
              {company.principal_architect &&
                String(company.principal_architect)
                  .split(/[,&]/)
                  .map((n) => n.trim())
                  .filter(Boolean)
                  .map((founderName, idx) => {
                    const matchedMember = connectedTeam.find(
                      (m) =>
                        m.profiles?.full_name?.toLowerCase().trim() === founderName.toLowerCase()
                    );
                    const leaderHref = matchedMember?.profiles?.username
                      ? `/profile/${matchedMember.profiles.username}`
                      : idx === 0 && claimedOwnerProfile?.username
                      ? `/profile/${claimedOwnerProfile.username}`
                      : null;

                    const cardInner = (
                      <>
                        <div className="w-12 h-12 rounded-full bg-amber-200 text-amber-900 flex items-center justify-center font-extrabold text-base shrink-0 shadow-xs">
                          {founderName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className={`font-bold text-gray-900 text-sm truncate ${leaderHref ? "group-hover:text-blue-600 transition" : ""}`}>
                              {founderName}
                            </h4>
                            <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded shrink-0">CEO / Head</span>
                          </div>
                          <p className="text-xs text-gray-500 truncate">
                            Principal Architect{leaderHref ? " • View Profile →" : ""}
                          </p>
                        </div>
                      </>
                    );

                    return leaderHref ? (
                      <Link
                        key={`founder-${idx}`}
                        href={leaderHref}
                        className="p-4 rounded-2xl border border-gray-200 bg-gradient-to-br from-amber-50/50 to-orange-50/30 hover:border-black hover:shadow-md transition flex items-center gap-3.5 group"
                      >
                        {cardInner}
                      </Link>
                    ) : (
                      <div key={`founder-${idx}`} className="p-4 rounded-2xl border border-gray-200 bg-gradient-to-br from-amber-50/50 to-orange-50/30 flex items-center gap-3.5">
                        {cardInner}
                      </div>
                    );
                  })}

              {connectedTeam.map((mem: any) => {
                const prof = mem.profiles;
                if (!prof) return null;
                const isLeader = /principal|founder|ceo|partner|director|head|lead/i.test(mem.position || "");
                return (
                  <Link
                    key={mem.id}
                    href={`/profile/${prof.username || prof.id}`}
                    className="p-4 rounded-2xl border border-gray-200 bg-white hover:border-black hover:shadow-md transition flex items-center gap-3.5 group"
                  >
                    {prof.avatar_url ? (
                      <img
                        src={prof.avatar_url}
                        alt={prof.full_name || "Architect"}
                        className="w-12 h-12 rounded-full object-cover border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-700 font-bold flex items-center justify-center text-base shrink-0">
                        {(prof.full_name || "A").charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-bold text-gray-900 text-sm group-hover:text-blue-600 truncate transition">
                          {prof.full_name || prof.username || "Team Member"}
                        </h4>
                        {isLeader && (
                          <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                            Verified Leader
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600 truncate">{mem.position || "Architect"}</p>
                      {mem.is_current && (
                        <span className="text-[10px] text-gray-400 font-medium">Currently here</span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>

            {loadingTeam && (
              <div className="py-4 text-center text-xs text-gray-400">Loading studio team members...</div>
            )}

            {/* CONNECT INVITATION */}
            <div className="mt-6 p-6 rounded-2xl border border-dashed border-gray-300 text-center flex flex-col items-center">
              <Users size={32} className="text-gray-400 mb-2" />
              <h4 className="text-sm font-bold text-gray-900 mb-1">
                Are you working at {company.firm_name}?
              </h4>
              <p className="text-xs text-gray-500 max-w-sm mb-4">
                Connect your individual architect or designer profile with this studio to appear in the team roster.
              </p>
              <Link
                href="/profile"
                className="bg-black text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-gray-800 transition"
              >
                Add Experience to Your Profile
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: PROJECTS & PORTFOLIO (PREVIEW) */}
      {activeTab === "projects" && (
        <div className="bg-white rounded-3xl p-6 md:p-10 shadow-xs border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 text-gray-600 flex items-center justify-center mx-auto mb-4">
            <FolderGit2 size={32} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Built Projects & Portfolio</h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
            Architectural studios will soon be able to showcase their built works, 3D renderings, and project drawings directly on their profile.
          </p>
          {!isClaimed && (
            <button
              onClick={handleClaimClick}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs shadow-md transition cursor-pointer"
            >
              {levelInfo.isInstitution ? "Claim this Institution to Add Campus Info" : "Claim this Studio to Add Projects"}
            </button>
          )}
        </div>
      )}

      {/* TAB CONTENT: AWARDS & PRESS (PREVIEW) */}
      {activeTab === "awards" && (
        <div className="bg-white rounded-3xl p-6 md:p-10 shadow-xs border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <Trophy size={32} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Awards, Honors & Publications</h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
            Design competition honors, Council of Architecture awards, and architectural magazine features will appear in this section.
          </p>
          <span className="inline-block px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">
            Coming Soon
          </span>
        </div>
      )}

      {/* LOGO ZOOM MODAL */}
      {isLogoZoomOpen && company.logo_url && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsLogoZoomOpen(false)}
        >
          <div
            className="relative bg-white rounded-3xl p-4 sm:p-6 max-w-lg w-full shadow-2xl border border-gray-200 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsLogoZoomOpen(false)}
              className="absolute top-3 right-3 p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
              aria-label="Close logo preview"
            >
              <X size={18} />
            </button>
            <img
              src={company.logo_url}
              alt={company.firm_name}
              className="max-h-[70vh] w-auto object-contain rounded-xl"
            />
            <p className="text-xs font-bold text-gray-600 mt-3">{company.firm_name}</p>
          </div>
        </div>
      )}

      {/* EXPLANATION MODAL */}
      <CompanyBadgeExplanationModal
        isOpen={isBadgeModalOpen}
        onClose={() => setIsBadgeModalOpen(false)}
        currentTier={tier}
        currentPercentage={completionPercentage}
      />

      {/* CLAIM PROFILE MODAL */}
      <ClaimCompanyModal
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        companyId={company.id}
        companySlug={slug}
        companyName={company.firm_name}
      />

      {/* LOGIN OR REGISTER CHOICE MODAL */}
      <LoginOrRegisterClaimModal
        isOpen={isAuthChoiceModalOpen}
        onClose={() => setIsAuthChoiceModalOpen(false)}
        companyName={company.firm_name}
      />

{/* OWNER EDIT CONFIRMATION MODAL */}
      {showEditConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-gray-900 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-gray-200">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
              <Edit size={24} />
            </div>
            <h3 className="text-xl font-extrabold text-gray-900 mb-2">
              Edit Studio Profile
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 mb-6 leading-relaxed">
              Are you sure you want to edit your company profile? Changes will be submitted for administrative verification before appearing live on the directory.
            </p>

            <div className="space-y-2.5">
              <button
                onClick={() => {
                  setShowEditConfirmModal(false);
                  router.push(`/admin/companies/edit/${company.id || "new"}?name=${encodeURIComponent(company.firm_name)}`);
                }}
                className="w-full py-3 px-4 bg-black hover:bg-gray-800 text-white font-bold rounded-xl text-sm transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <span>✓ Yes, Continue to Edit Form</span>
              </button>
              <button
                onClick={() => setShowEditConfirmModal(false)}
                className="w-full py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-xs transition cursor-pointer"
              >
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* REPORT / FLAG MODAL */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowReportModal(false)}>
          <div className="bg-white text-gray-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-gray-900 mb-1">🚩 Report Studio Page</h3>
            <p className="text-xs text-gray-500 mb-4">Report impersonation, fake claim, or incorrect details for <strong>{company.firm_name}</strong>.</p>
            {reportSent ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center">
                ✓ Report submitted to Admin Team. Thank you!
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setReportSending(true);
                  try {
                    await fetch("/api/contact", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        name: "Studio Report",
                        email: reportEmail.trim() || "report@trappedintoarchitecture.com",
                        subject: `[Report] ${reportReason} — ${company.firm_name}`,
                        message: `Studio: ${company.firm_name} (/companies/${slug})\nReason: ${reportReason}\nDetails: ${reportDetails}`,
                      }),
                    });
                    setReportSent(true);
                  } finally {
                    setReportSending(false);
                  }
                }}
                className="space-y-3"
              >
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold bg-white"
                >
                  <option value="Impersonation / Fake Claim">Impersonation / Fake Claim</option>
                  <option value="Incorrect Studio Details">Incorrect Studio Details</option>
                  <option value="Duplicate Listing">Duplicate Listing</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="email"
                  required
                  placeholder="Your email (so Admin can follow up)"
                  value={reportEmail}
                  onChange={(e) => setReportEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the issue..."
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={reportSending} className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50">
                    {reportSending ? "Sending..." : "Submit Report"}
                  </button>
                  <button type="button" onClick={() => setShowReportModal(false)} className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl cursor-pointer">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
