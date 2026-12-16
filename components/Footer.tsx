"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MessageCircle, Building2, Mail, Phone, MapPin, ArrowRight, ChevronDown } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { trackNavClick, trackOutboundClick, trackSiteEvent } from "@/utils/analytics";
import {
  WhatsAppBrandIcon,
  FacebookBrandIcon,
  LinkedInBrandIcon,
  TelegramBrandIcon,
  InstagramBrandIcon,
  XBrandIcon,
  GmailBrandIcon,
} from "@/components/icons/BrandIcons";
import { parseChannels, DEFAULT_WHATSAPP_CHANNELS, DEFAULT_TELEGRAM_CHANNELS } from "@/lib/channels";

const ensureHttp = (url?: string) => {
  if (!url) return "";
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

export default function Footer() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showNoCompanyModal, setShowNoCompanyModal] = useState(false);
  const [username, setUsername] = useState("");
  const [userRole, setUserRole] = useState("");
  const [settings, setSettings] = useState<any>(null);
  const [openMobileSection, setOpenMobileSection] = useState<string | null>(null);

  const toggleMobileSection = (key: string) => {
    setOpenMobileSection((prev) => (prev === key ? null : key));
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { supabase } = require("@/lib/supabase");
        const { data } = await supabase.from("site_settings").select("*").eq("id", "global").maybeSingle();
        if (data) setSettings(data);
      } catch (e) {}
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const userStr = localStorage.getItem("currentUser");
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user) {
            if (user.username) {
              setIsLoggedIn(true);
              setUsername(user.username);
            }
            const role = (user.role || "").toLowerCase().replace(/[\s_]+/g, "");
            setUserRole(role);
          }
        } catch (e) {}
      }
    }
  }, []);

  const handleCreateProfile = (e: React.MouseEvent) => {
    e.preventDefault();
    trackNavClick("Create Profile", "footer", "auth_register");
    if (isLoggedIn && username) {
      router.push(`/profile/${username}`);
    } else {
      window.dispatchEvent(new CustomEvent("openAuth", { detail: "register" }));
    }
  };

  const handleManageProfile = (e: React.MouseEvent) => {
    e.preventDefault();
    trackNavClick("Manage Profile", "footer", username ? `/profile/${username}` : "auth_login");
    if (isLoggedIn && username) {
      router.push(`/profile/${username}`);
    } else {
      window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }));
    }
  };

  const primaryWhatsapp = parseChannels(settings?.whatsapp_channel_url, DEFAULT_WHATSAPP_CHANNELS)[0]?.url;
  const primaryTelegram = parseChannels(settings?.website_url, DEFAULT_TELEGRAM_CHANNELS)[0]?.url;

  const handleJobAlerts = (e: React.MouseEvent) => {
    e.preventDefault();
    const waUrl = primaryWhatsapp || "https://chat.whatsapp.com/";
    trackNavClick("Get Job Alerts", "footer", waUrl);
    trackOutboundClick("WhatsApp Job Alerts", waUrl, "footer_alerts");
    window.open(waUrl, "_blank");
  };

  const handleCreateCompany = async (e: React.MouseEvent) => {
    e.preventDefault();
    trackNavClick("Create Company Profile", "footer", "/companies/new");
    if (!isLoggedIn) {
      router.push("/companies/new");
      return;
    }

    try {
      const user = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (user?.id) {
        const { data: comp } = await supabase
          .from("companies")
          .select("id, slug, firm_name")
          .or(`claimed_by.eq.${user.id},created_by.eq.${user.id}`)
          .maybeSingle();

        if (comp && comp.slug) {
          alert(`You are already registered as the admin of "${comp.firm_name}". Redirecting to your studio profile.`);
          router.push(`/companies/${comp.slug}`);
          return;
        }
      }
    } catch (err) {
      console.warn("Check owned company error:", err);
    }

    router.push("/companies/new");
  };

  const handleManageCompany = async (e: React.MouseEvent) => {
    e.preventDefault();
    trackNavClick("Manage Company Profile", "footer");
    if (!isLoggedIn) {
      alert("Please log in to manage your studio profile.");
      window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }));
      return;
    }

    try {
      const user = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (user?.id) {
        const { data: comp } = await supabase
          .from("companies")
          .select("id, slug, firm_name")
          .or(`claimed_by.eq.${user.id},created_by.eq.${user.id}`)
          .maybeSingle();

        if (comp && comp.slug) {
          router.push(`/companies/${comp.slug}`);
          return;
        }
      }
    } catch (err) {
      console.warn("Check owned company error:", err);
    }

    setShowNoCompanyModal(true);
  };

  const handlePostJob = (e: React.MouseEvent) => {
    e.preventDefault();
    router.push("/post-job");
  };

  return (
    <footer className="bg-black text-white">
      <div className="max-w-7xl mx-auto px-5 md:px-10 pt-7 pb-5 md:pt-9 md:pb-5 grid grid-cols-2 lg:grid-cols-5 gap-x-4 gap-y-3 md:gap-7">
        {/* BRAND */}
        <div className="col-span-2 lg:col-span-1 pb-4 md:pb-0 border-b border-gray-800/80 md:border-none">
          <div className="mb-3">
            <div className="flex items-center gap-2.5 mb-2">
              {settings?.logo_url && (
                <img src={settings.logo_url} alt="Site Logo" className="h-10 w-auto md:h-12 object-contain shrink-0" />
              )}
              <h2 className="text-lg md:text-xl font-bold leading-tight">Trapped Into Architecture</h2>
            </div>
            <p className="text-gray-400 leading-relaxed text-xs sm:text-sm">
              Careers, knowledge, opportunities and growth for architecture students and professionals.
            </p>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-3 text-gray-400">
            {primaryWhatsapp && (
              <a
                href={ensureHttp(primaryWhatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutboundClick("WhatsApp Channel", ensureHttp(primaryWhatsapp), "footer")}
                className="hover:opacity-80 transition hover:scale-110 transform"
                title="WhatsApp Channel"
              >
                <WhatsAppBrandIcon size={24} />
              </a>
            )}
            {settings?.facebook && (
              <a
                href={ensureHttp(settings.facebook)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutboundClick("Facebook", ensureHttp(settings.facebook), "footer")}
                className="hover:opacity-80 transition hover:scale-110 transform"
                title="Facebook"
              >
                <FacebookBrandIcon size={24} />
              </a>
            )}
            {settings?.twitter && (
              <a
                href={ensureHttp(settings.twitter)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutboundClick("X / Twitter", ensureHttp(settings.twitter), "footer")}
                className="hover:opacity-80 transition hover:scale-110 transform"
                title="X / Twitter"
              >
                <XBrandIcon size={24} />
              </a>
            )}
            {settings?.linkedin && (
              <a
                href={ensureHttp(settings.linkedin)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutboundClick("LinkedIn", ensureHttp(settings.linkedin), "footer")}
                className="hover:opacity-80 transition hover:scale-110 transform"
                title="LinkedIn"
              >
                <LinkedInBrandIcon size={24} />
              </a>
            )}
            {primaryTelegram && (
              <a
                href={ensureHttp(primaryTelegram)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutboundClick("Telegram Channel", ensureHttp(primaryTelegram), "footer")}
                className="hover:opacity-80 transition hover:scale-110 transform"
                title="Telegram"
              >
                <TelegramBrandIcon size={24} />
              </a>
            )}
            {settings?.instagram && (
              <a
                href={ensureHttp(settings.instagram)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutboundClick("Instagram", ensureHttp(settings.instagram), "footer")}
                className="hover:opacity-80 transition hover:scale-110 transform"
                title="Instagram"
              >
                <InstagramBrandIcon size={24} />
              </a>
            )}
          </div>
        </div>

        {/* 1. QUICK LINKS */}
        <div className="border-b border-gray-800/80 md:border-none pb-2.5 md:pb-0">
          <button
            type="button"
            onClick={() => toggleMobileSection("quick_links")}
            className="w-full flex items-center justify-between md:cursor-default md:pointer-events-none text-left py-1 md:py-0"
            aria-expanded={openMobileSection === "quick_links"}
          >
            <h3 className="text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-wider md:mb-4 text-white">
              Quick Links
            </h3>
            <ChevronDown
              size={15}
              className={`md:hidden text-gray-400 shrink-0 transition-transform duration-200 ${
                openMobileSection === "quick_links" ? "rotate-180 text-white" : ""
              }`}
            />
          </button>
          <ul
            className={`space-y-2.5 text-gray-400 text-xs sm:text-sm mt-2.5 md:mt-0 ${
              openMobileSection === "quick_links" ? "block" : "hidden md:block"
            }`}
          >
            <li>
              <Link href="/" onClick={() => trackNavClick("Home", "footer", "/")} className="hover:text-white transition block">
                Home
              </Link>
            </li>
            <li>
              <Link href="/jobs" onClick={() => trackNavClick("Browse Jobs", "footer", "/jobs")} className="hover:text-white transition block">
                Browse Jobs
              </Link>
            </li>
            <li>
              <Link href="/internships" onClick={() => trackNavClick("Browse Internships", "footer", "/internships")} className="hover:text-white transition block">
                Browse Internships
              </Link>
            </li>
            <li>
              <Link href="/quizzes" onClick={() => trackNavClick("Quizzes", "footer", "/quizzes")} className="hover:text-white transition block">
                Quizzes
              </Link>
            </li>
            <li>
              <Link href="/subscriptions" onClick={() => trackNavClick("Subscriptions", "footer", "/subscriptions")} className="hover:text-white transition block">
                Subscriptions &amp; Upgrades
              </Link>
            </li>
            <li>
              <Link href="/badges-and-perks" onClick={() => trackNavClick("Badges & Perks", "footer", "/badges-and-perks")} className="hover:text-white transition block">
                Badges &amp; Features
              </Link>
            </li>
          </ul>
        </div>

        {/* 2. DIRECTORIES */}
        <div className="border-b border-gray-800/80 md:border-none pb-2.5 md:pb-0">
          <button
            type="button"
            onClick={() => toggleMobileSection("directories")}
            className="w-full flex items-center justify-between md:cursor-default md:pointer-events-none text-left py-1 md:py-0"
            aria-expanded={openMobileSection === "directories"}
          >
            <h3 className="text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-wider md:mb-4 text-white">
              Directories
            </h3>
            <ChevronDown
              size={15}
              className={`md:hidden text-gray-400 shrink-0 transition-transform duration-200 ${
                openMobileSection === "directories" ? "rotate-180 text-white" : ""
              }`}
            />
          </button>
          <ul
            className={`space-y-2.5 text-gray-400 text-xs sm:text-sm mt-2.5 md:mt-0 ${
              openMobileSection === "directories" ? "block" : "hidden md:block"
            }`}
          >
            <li>
              <Link href="/institutions" onClick={() => trackNavClick("Architecture Institutions", "footer", "/institutions")} className="hover:text-white transition block">
                Architecture Institutions
              </Link>
            </li>
            <li>
              <Link href="/companies" onClick={() => trackNavClick("Companies", "footer", "/companies")} className="hover:text-white transition block">
                Companies
              </Link>
            </li>
            <li>
              <Link href="/leaderboard/profiles" onClick={() => trackNavClick("Professionals Leaderboard", "footer", "/leaderboard/profiles")} className="hover:text-white transition block">
                Professionals
              </Link>
            </li>
          </ul>
        </div>

        {/* 3 & 4. FOR JOB SEEKERS & FOR RECRUITERS (Separate cells on mobile 2-col grid, stacked in 1 column on desktop) */}
        <div className="contents lg:block">
          {/* FOR JOB SEEKERS */}
          <div className="border-b border-gray-800/80 md:border-none pb-2.5 md:pb-0">
            <button
              type="button"
              onClick={() => toggleMobileSection("job_seekers")}
              className="w-full flex items-center justify-between md:cursor-default md:pointer-events-none text-left py-1 md:py-0"
              aria-expanded={openMobileSection === "job_seekers"}
            >
              <h3 className="text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-wider md:mb-4 text-white">
                For Job Seekers
              </h3>
              <ChevronDown
                size={15}
                className={`md:hidden text-gray-400 shrink-0 transition-transform duration-200 ${
                  openMobileSection === "job_seekers" ? "rotate-180 text-white" : ""
                }`}
              />
            </button>
            <ul
              className={`space-y-2.5 text-gray-400 text-xs sm:text-sm mt-2.5 md:mt-0 ${
                openMobileSection === "job_seekers" ? "block" : "hidden md:block"
              }`}
            >
              {!isLoggedIn ? (
                <li>
                  <button type="button" onClick={handleCreateProfile} className="hover:text-white transition block text-left cursor-pointer">
                    Create Profile
                  </button>
                </li>
              ) : (
                <li>
                  <button type="button" onClick={handleManageProfile} className="hover:text-white transition block text-left cursor-pointer">
                    Manage Profile
                  </button>
                </li>
              )}
              <li>
                <button type="button" onClick={handleJobAlerts} className="hover:text-white transition block text-left cursor-pointer">
                  Get Job Alerts
                </button>
              </li>
            </ul>
          </div>

          {/* FOR RECRUITERS */}
          <div className="border-b border-gray-800/80 md:border-none pb-2.5 md:pb-0 lg:mt-6">
            <button
              type="button"
              onClick={() => toggleMobileSection("recruiters")}
              className="w-full flex items-center justify-between md:cursor-default md:pointer-events-none text-left py-1 md:py-0"
              aria-expanded={openMobileSection === "recruiters"}
            >
              <h3 className="text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-wider md:mb-4 text-white">
                For Recruiters
              </h3>
              <ChevronDown
                size={15}
                className={`md:hidden text-gray-400 shrink-0 transition-transform duration-200 ${
                  openMobileSection === "recruiters" ? "rotate-180 text-white" : ""
                }`}
              />
            </button>
            <ul
              className={`space-y-2.5 text-gray-400 text-xs sm:text-sm mt-2.5 md:mt-0 ${
                openMobileSection === "recruiters" ? "block" : "hidden md:block"
              }`}
            >
              <li>
                <button type="button" onClick={handleCreateCompany} className="hover:text-white transition block text-left cursor-pointer">
                  Create Company Profile
                </button>
              </li>
              <li>
                <button type="button" onClick={handleManageCompany} className="hover:text-white transition block text-left cursor-pointer">
                  Manage Company Profile
                </button>
              </li>
              <li>
                <button type="button" onClick={handlePostJob} className="hover:text-white transition block text-left cursor-pointer">
                  Post a Job Opening
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* 5 & 6. CONTACT & CONTACT US INQUIRY (Separate cells on mobile 2-col grid, stacked in 1 column on desktop) */}
        <div className="contents lg:block">
          {/* CONTACT DROPDOWN */}
          <div className="pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => toggleMobileSection("contact")}
              className="w-full flex items-center justify-between md:cursor-default md:pointer-events-none text-left py-1 md:py-0"
              aria-expanded={openMobileSection === "contact"}
            >
              <h3 className="text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-wider md:mb-4 text-white">
                Contact
              </h3>
              <ChevronDown
                size={15}
                className={`md:hidden text-gray-400 shrink-0 transition-transform duration-200 ${
                  openMobileSection === "contact" ? "rotate-180 text-white" : ""
                }`}
              />
            </button>
            <ul
              className={`space-y-3 text-gray-400 text-xs sm:text-sm mt-2.5 md:mt-0 ${
                openMobileSection === "contact" ? "block" : "hidden md:block"
              }`}
            >
              <li>
                <div className="flex items-center gap-1.5">
                  <a
                    href={`mailto:${settings?.email || "admin.ti2a@gmail.com"}`}
                    onClick={() => trackSiteEvent("contact_service", "click", "direct_email", { source: "footer" })}
                    className="hover:text-white transition inline-flex items-center gap-1.5 min-w-0"
                    title="Send Email"
                  >
                    <Mail size={14} className="shrink-0 text-gray-400" />
                    <span className="truncate">{settings?.email || "admin.ti2a@gmail.com"}</span>
                  </a>
                  <a
                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(settings?.email || "admin.ti2a@gmail.com")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackSiteEvent("contact_service", "click", "direct_email", { source: "footer_gmail" })}
                    className="shrink-0 hover:scale-110 transition transform p-1 rounded bg-white/10 hover:bg-white/20"
                    title="Compose in Gmail"
                    aria-label="Compose in Gmail"
                  >
                    <GmailBrandIcon size={14} />
                  </a>
                </div>
              </li>
              <li>
                <div className="flex items-center gap-2">
                  <a
                    href={settings?.phone ? `tel:${settings.phone}` : "tel:+918608609661"}
                    onClick={() => trackSiteEvent("contact_service", "click", "direct_phone", { source: "footer" })}
                    className="hover:text-white transition inline-flex items-center gap-1.5 min-w-0"
                    title="Call Now"
                  >
                    <Phone size={14} className="shrink-0 text-gray-400" />
                    <span className="truncate">{settings?.phone || "+91 8608609661"}</span>
                  </a>
                  <a
                    href={`https://wa.me/${(settings?.whatsapp || settings?.phone || "918608609661").replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackSiteEvent("contact_service", "click", "direct_whatsapp", { source: "footer" })}
                    className="shrink-0 hover:scale-110 transition transform"
                    title="Message on WhatsApp"
                    aria-label="Message on WhatsApp"
                  >
                    <WhatsAppBrandIcon size={17} />
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-1.5 text-gray-400">
                <MapPin size={14} className="shrink-0 text-gray-400" />
                <span>{settings?.contact_address || "Madurai, India"}</span>
              </li>
            </ul>
          </div>

          {/* CONTACT US / INQUIRY STANDALONE BUTTON */}
          <div className="flex items-start md:block lg:mt-4">
            <Link
              href="/contact"
              onClick={() => trackNavClick("Contact Us / Inquiry", "footer", "/contact")}
              className="w-full md:w-auto inline-flex items-center justify-center md:justify-start gap-1.5 text-amber-400 hover:text-amber-300 font-semibold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-2.5 sm:px-3 py-1.5 rounded-lg transition text-xs sm:text-sm whitespace-nowrap"
            >
              <span>Contact Us / Inquiry</span>
              <ArrowRight size={14} className="shrink-0" />
            </Link>
          </div>
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="border-t border-gray-900 py-2.5 px-6 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-gray-500 text-xs">
        <div>© {new Date().getFullYear()} Trapped Into Architecture. All rights reserved.</div>
        <div>
          <Link href="/privacy-policy" onClick={() => trackNavClick("Privacy Policy", "footer", "/privacy-policy")} className="hover:text-gray-300 transition underline underline-offset-4">
            Privacy Policy
          </Link>
        </div>
      </div>

      {/* NO COMPANY OWNED MODAL */}
      {showNoCompanyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-gray-900 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-gray-200">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Building2 size={24} />
            </div>
            <h3 className="text-xl font-extrabold text-gray-900 mb-2">
              You Don't Own a Studio Profile Yet
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 mb-6 leading-relaxed">
              You are not yet linked to an architecture practice. Would you like to create and register your studio on Trapped Into Architecture?
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowNoCompanyModal(false);
                  router.push("/companies/new");
                }}
                className="w-full py-3 px-4 bg-black hover:bg-gray-800 text-white font-bold rounded-xl text-sm transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <span>+ Register New Studio Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNoCompanyModal(false)}
                className="w-full py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-xs transition cursor-pointer"
              >
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
