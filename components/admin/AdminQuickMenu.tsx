"use client";

import { useState, useRef, useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Menu, X, ChevronDown, ChevronRight } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

const ADMIN_ROLES = new Set(["superadmin", "admin", "ceo", "jobadmin"]);

export default function AdminQuickMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const router = useRouter();
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Accordion state
  const isJobActive =
    pathname === "/admin/jobs" ||
    pathname === "/admin/add-job" ||
    pathname === "/admin/companies";
  const isDbActive =
    pathname === "/admin/catalog" ||
    pathname === "/admin/quizzes" ||
    pathname === "/admin/resources" ||
    pathname === "/admin/institutions";
  const isAnalyticsActive = pathname?.startsWith("/admin/analytics");
  const isOthersActive =
    pathname === "/admin/news-feed" ||
    pathname === "/admin/contact" ||
    pathname === "/admin/mails" ||
    pathname === "/admin/whatsapp" ||
    pathname === "/admin/subscriptions" ||
    pathname === "/admin/social-config";

  const [jobOpen, setJobOpen] = useState(isJobActive);
  const [dbOpen, setDbOpen] = useState(isDbActive);
  const [analyticsOpen, setAnalyticsOpen] = useState(Boolean(isAnalyticsActive));
  const [othersOpen, setOthersOpen] = useState(isOthersActive);

  // Keep accordion open if user is currently on a child route
  useEffect(() => {
    if (isJobActive) setJobOpen(true);
    if (isDbActive) setDbOpen(true);
    if (isAnalyticsActive) setAnalyticsOpen(true);
    if (isOthersActive) setOthersOpen(true);
  }, [pathname, isJobActive, isDbActive, isAnalyticsActive, isOthersActive]);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const currentUser = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (currentUser?.role) {
          setUserRole(currentUser.role.toLowerCase().replace(/[\s_]+/g, ""));
        }
        if (currentUser?.username) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("username", currentUser.username)
            .maybeSingle();
          if (profile?.role) {
            setUserRole((profile.role || "").toLowerCase().replace(/[\s_]+/g, ""));
            return;
          }
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user?.id) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .maybeSingle();
          if (profile?.role) {
            setUserRole((profile.role || "").toLowerCase().replace(/[\s_]+/g, ""));
          }
        }
      } catch (err) {
        console.error("Quick menu auth check error:", err);
      }
    };
    checkAccess();
  }, []);

  useEffect(() => {
    const handleOutside = (event: Event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    function updatePosition() {
      if (isOpen && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const width = Math.min(268, vw - 24);
        const clampedLeft = Math.max(12, Math.min(vw - width - 12, rect.left));
        const spaceBelow = vh - rect.bottom - 16;
        const top =
          spaceBelow >= 220
            ? rect.bottom + 8
            : Math.max(12, rect.top - Math.min(460, rect.top - 16));

        setMenuStyle({
          position: "fixed",
          top,
          left: clampedLeft,
          width: `${width}px`,
          maxHeight: `${Math.max(220, vh - top - 16)}px`,
          zIndex: 999999,
        });
      }
    }

    if (isOpen) {
      document.addEventListener("pointerdown", handleOutside, true);
      document.addEventListener("touchstart", handleOutside, { passive: true, capture: true });
      document.addEventListener("keydown", handleKeyDown);
      window.addEventListener("scroll", updatePosition, true);
      window.addEventListener("resize", updatePosition);
      updatePosition();
    }
    return () => {
      document.removeEventListener("pointerdown", handleOutside, true);
      document.removeEventListener("touchstart", handleOutside, true);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen]);

  if (!ADMIN_ROLES.has(userRole)) {
    return null;
  }

  const navigate = (path: string) => {
    setIsOpen(false);
    router.push(path);
  };

  const isCeo = userRole === "ceo";
  const isCeoOrSuper = userRole === "ceo" || userRole === "superadmin";
  const isGeneralAdmin = userRole === "ceo" || userRole === "superadmin" || userRole === "admin";

  const renderMenu = () => {
    if (!isOpen || typeof document === "undefined") return null;

    const navItem = (href: string, label: string, isSub: boolean = false) => {
      const baseHref = href.split("?")[0];
      const isActive =
        pathname === href ||
        (baseHref !== "/admin" && pathname === baseHref && !href.includes("?"));
      return (
        <button
          key={href}
          type="button"
          onClick={() => navigate(href)}
          className={`w-full text-left transition flex items-center justify-between cursor-pointer ${
            isSub ? "pl-8 pr-4 py-1.5 text-[13px]" : "px-4 py-2 text-sm font-semibold"
          } ${
            isActive
              ? "bg-black text-white font-bold"
              : isSub
              ? "text-gray-600 hover:text-black hover:bg-gray-100"
              : "text-gray-800 hover:bg-gray-100"
          }`}
        >
          <span>{label}</span>
          {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white ml-2" />}
        </button>
      );
    };

    const menuContent = (
      <div
        ref={menuRef}
        className="bg-white rounded-2xl shadow-[0_12px_45px_rgba(0,0,0,0.18)] border border-gray-200 py-2.5 overflow-hidden flex flex-col overflow-y-auto"
        style={menuStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-1 text-[11px] font-black text-gray-500 uppercase tracking-wider flex items-center justify-between border-b border-gray-100 pb-1.5 mb-1">
          <span>Admin Menu</span>
          <span className="text-[10px] bg-gray-100 text-gray-600 font-bold px-1.5 py-0.5 rounded uppercase">
            {userRole}
          </span>
        </div>

        {/* 1. Core Admin */}
        {navItem("/admin", "Dashboard")}
        {navItem("/admin/activity", "Activity")}

        {/* 2. Analytics Section */}
        <div>
          <button
            type="button"
            onClick={() => setAnalyticsOpen(!analyticsOpen)}
            className={`w-full px-4 py-2 text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
              isAnalyticsActive ? "text-black bg-gray-50 font-bold" : "text-gray-800 hover:bg-gray-100"
            }`}
          >
            <span>Analytics</span>
            {analyticsOpen ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
          </button>
          {analyticsOpen && (
            <div className="bg-gray-50/70 py-1 border-y border-gray-100 space-y-0.5">
              {navItem("/admin/analytics", "Traffic & General", true)}
              {navItem("/admin/analytics/colleges", "Colleges Analytics", true)}
              {navItem("/admin/analytics/exams", "Exams Analytics", true)}
              {navItem("/admin/analytics/feeds", "Feeds Analytics", true)}
            </div>
          )}
        </div>

        {/* 3. Jobs & Companies (Expandable) */}
        <div>
          <button
            type="button"
            onClick={() => setJobOpen(!jobOpen)}
            className={`w-full px-4 py-2 text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
              isJobActive ? "text-black bg-gray-50 font-bold" : "text-gray-800 hover:bg-gray-100"
            }`}
          >
            <span>Jobs &amp; Companies</span>
            {jobOpen ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
          </button>
          {jobOpen && (
            <div className="bg-gray-50/70 py-1 border-y border-gray-100 space-y-0.5">
              {navItem("/admin/jobs", "Manage Jobs", true)}
              {navItem("/admin/add-job", "Add New Job", true)}
              {navItem("/admin/companies", "Manage Companies", true)}
            </div>
          )}
        </div>

        {/* 4. Colleges, Exams & Feeds (Independent Modules) */}
        {isCeoOrSuper && navItem("/admin/institutions", "Colleges (Institutions)")}
        {isCeo && navItem("/admin/resources", "Exams (Resources)")}
        {isCeo && navItem("/admin/quizzes", "Quizzes Manager")}
        {navItem("/admin/news-feed", "Feeds (News Feed)")}

        {/* 5. Architecture Catalog (CEO) */}
        {isCeo && (
          <div>
            <button
              type="button"
              onClick={() => setDbOpen(!dbOpen)}
              className={`w-full px-4 py-2 text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
                isDbActive ? "text-black bg-gray-50 font-bold" : "text-gray-800 hover:bg-gray-100"
              }`}
            >
              <span>Catalog</span>
              {dbOpen ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
            </button>
            {dbOpen && (
              <div className="bg-gray-50/70 py-1 border-y border-gray-100 space-y-0.5">
                {navItem("/admin/catalog", "Architecture Catalog", true)}
              </div>
            )}
          </div>
        )}

        {/* 6. Users (SuperAdmin / CEO) */}
        {isCeoOrSuper && navItem("/admin/users", "Users")}

        {/* 7. Communications & Others (Expandable) */}
        {isGeneralAdmin && (
          <div>
            <button
              type="button"
              onClick={() => setOthersOpen(!othersOpen)}
              className={`w-full px-4 py-2 text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
                isOthersActive ? "text-black bg-gray-50 font-bold" : "text-gray-800 hover:bg-gray-100"
              }`}
            >
              <span>Outreach &amp; Settings</span>
              {othersOpen ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
            </button>
            {othersOpen && (
              <div className="bg-gray-50/70 py-1 border-y border-gray-100 space-y-0.5">
                {navItem("/admin/mails", "Mail Center", true)}
                {navItem("/admin/whatsapp", "WhatsApp Center", true)}
                {isCeoOrSuper && navItem("/admin/subscriptions", "Subscriptions & SEO", true)}
                {navItem("/admin/contact", "Contact & Messages", true)}
                {isCeoOrSuper && navItem("/admin/social-config", "Social Config", true)}
              </div>
            )}
          </div>
        )}
      </div>
    );

    return createPortal(menuContent, document.body);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        aria-expanded={isOpen}
        aria-label="Toggle Admin Menu"
        className="inline-flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-2.5 py-2 rounded-xl transition shrink-0 shadow-xs cursor-pointer text-xs font-semibold"
      >
        {isOpen ? <X size={16} /> : <Menu size={16} />}
        <span className="hidden sm:inline">Admin Menu</span>
        <ChevronDown size={13} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {renderMenu()}
    </>
  );
}
