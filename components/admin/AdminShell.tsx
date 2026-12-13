"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Footer from "@/components/Footer";
import {
  LayoutDashboard,
  Activity,
  Briefcase,
  PlusCircle,
  Building2,
  Mail,
  MessageCircle,
  Database,
  HelpCircle,
  BookOpen,
  GraduationCap,
  Newspaper,
  BarChart3,
  Users,
  MessageSquare,
  Bell,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Menu,
  X,
  LogOut,
  User,
} from "lucide-react";

const getDisplayNameTierStyles = (tier: string) => {
  switch (tier) {
    case "diamond":
      return "bg-gradient-to-r from-purple-700 via-fuchsia-600 to-indigo-700 text-white border border-purple-300 shadow-sm font-black";
    case "platinum":
      return "bg-gradient-to-r from-cyan-400 via-sky-300 to-teal-300 text-slate-950 border border-cyan-200 shadow-sm font-black";
    case "gold":
      return "bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-amber-950 border border-amber-300 shadow-sm font-black";
    case "silver":
      return "bg-gradient-to-r from-slate-200 via-gray-100 to-slate-200 text-slate-950 border border-slate-300 shadow-sm font-black";
    case "bronze":
      return "bg-gradient-to-r from-[#935624] to-[#713D14] text-white border border-[#AD6E35] shadow-sm font-bold";
    default:
      return "border border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 font-semibold";
  }
};

interface NavItem {
  label: string;
  href: string;
  icon: any;
  badge?: string;
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userTier, setUserTier] = useState<string>("bronze");
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [jobsOpen, setJobsOpen] = useState(true);
  const [companiesOpen, setCompaniesOpen] = useState(true);
  const [dbOpen, setDbOpen] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const stored = localStorage.getItem("currentUser");
        if (stored) {
          const parsed = JSON.parse(stored);
          setCurrentUser(parsed);
          if (parsed?.tier) setUserTier(parsed.tier.toLowerCase());
          if (parsed?.username) {
            const { data } = await supabase
              .from("profiles")
              .select("display_name, username, role, tier")
              .eq("username", parsed.username)
              .maybeSingle();
            if (data) {
              setCurrentUser((prev: any) => ({
                ...prev,
                displayName: data.display_name || prev?.displayName,
                username: data.username || prev?.username,
                role: data.role || prev?.role,
              }));
              if (data.tier) setUserTier(data.tier.toLowerCase());
            }
          }
          return;
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user?.id) {
          const { data } = await supabase
            .from("profiles")
            .select("display_name, username, role, tier")
            .eq("id", session.user.id)
            .maybeSingle();
          if (data) {
            setCurrentUser({
              displayName: data.display_name,
              username: data.username,
              role: data.role,
            });
            if (data.tier) setUserTier(data.tier.toLowerCase());
          }
        }
      } catch (err) {
        console.error("AdminShell user load error:", err);
      }
    };
    loadUser();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const userRoleNormalized = (currentUser?.role || "").toLowerCase().replace(/[\s_]+/g, "");
  const isCEO = userRoleNormalized === "ceo";
  const isSuperAdminOrCeo = ["superadmin", "ceo"].includes(userRoleNormalized);
  const isGeneralAdmin = ["superadmin", "ceo", "admin"].includes(userRoleNormalized);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname?.startsWith(href + "/");
  };

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    return (
      <div
        key={item.href}
        className={`group flex items-center justify-between rounded-lg transition-colors ${
          active
            ? "bg-slate-800 text-slate-50 border border-slate-700 font-bold"
            : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100"
        }`}
      >
        <Link
          href={item.href}
          className="flex items-center gap-2.5 px-3 py-2 text-xs flex-1 min-w-0"
        >
          <Icon className={`w-4 h-4 shrink-0 ${active ? "text-emerald-400" : "text-slate-400 group-hover:text-slate-200"}`} />
          <span className="truncate">{item.label}</span>
          {item.badge && (
            <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-700 text-slate-200">
              {item.badge}
            </span>
          )}
        </Link>
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open ${item.label} in new tab`}
          className="p-2 text-slate-500 hover:text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0b1120] text-slate-100">
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-500">
        {/* Core */}
        <div className="space-y-1">
          {renderNavLink({ label: "Admin Overview", href: "/admin", icon: LayoutDashboard })}
          {renderNavLink({ label: "Admin Activity", href: "/admin/activity", icon: Activity })}
        </div>

        {/* Jobs Section */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setJobsOpen(!jobsOpen)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
          >
            <span>Jobs</span>
            {jobsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {jobsOpen && (
            <div className="space-y-1">
              {renderNavLink({ label: "Manage Jobs", href: "/admin/jobs", icon: Briefcase })}
              {renderNavLink({ label: "Add New Job", href: "/admin/add-job", icon: PlusCircle })}
            </div>
          )}
        </div>

        {/* Companies Section */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setCompaniesOpen(!companiesOpen)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
          >
            <span>Companies</span>
            {companiesOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {companiesOpen && (
            <div className="space-y-1">
              {renderNavLink({ label: "Manage Companies", href: "/admin/companies", icon: Building2 })}
              {isGeneralAdmin && renderNavLink({ label: "Dispatched Mails", href: "/admin/mails", icon: Mail })}
              {isGeneralAdmin && renderNavLink({ label: "Dispatched WhatsApp", href: "/admin/whatsapp", icon: MessageCircle })}
            </div>
          )}
        </div>

        {/* Database Section (Hidden for Job Admin) */}
        {isGeneralAdmin && (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setDbOpen(!dbOpen)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
            >
              <span>Database</span>
              {dbOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {dbOpen && (
              <div className="space-y-1">
                {isCEO && renderNavLink({ label: "Architecture Catalog", href: "/admin/catalog", icon: Database })}
                {isCEO && renderNavLink({ label: "Manage Quizzes", href: "/admin/quizzes", icon: HelpCircle })}
                {renderNavLink({ label: "Exam Resources", href: "/admin/resources", icon: BookOpen })}
                {isSuperAdminOrCeo && renderNavLink({ label: "Institutions", href: "/admin/institutions", icon: GraduationCap, badge: "COA" })}
              </div>
            )}
          </div>
        )}

        {/* Community & Growth */}
        <div className="space-y-1">
          <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Community &amp; Growth
          </div>
          {isCEO && renderNavLink({ label: "Users & Verifications", href: "/admin/users", icon: Users })}
          {isSuperAdminOrCeo && renderNavLink({ label: "Subscriptions & SEO", href: "/admin/subscriptions", icon: Bell })}
          {renderNavLink({ label: "News Feed & Approvals", href: "/admin/news-feed", icon: Newspaper })}
          {isGeneralAdmin && renderNavLink({ label: "Contact & Suggestions", href: "/admin/contact", icon: MessageSquare })}
          {renderNavLink({ label: "Analytics", href: "/admin/analytics", icon: BarChart3 })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#eef2f6] text-slate-900">
      {/* Slim Admin Top Bar with Logged-in User Profile */}
      <header className="sticky top-0 z-40 h-14 bg-[#0b1120] text-slate-100 border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Toggle Admin Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="Trapped Into Architecture"
              className="w-7 h-7 rounded bg-slate-100 object-contain p-0.5 shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <span className="font-extrabold tracking-tight text-sm sm:text-base text-slate-50 truncate">
              Trapped Into Architecture
            </span>
          </Link>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] font-bold text-emerald-400">
            Admin Panel
          </span>
        </div>

        {/* Right: Discreet Live Links + Logged-in User Profile Section */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <a
            href="/jobs"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <span>Jobs Page</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <span>Live Site</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          {/* Logged-in User Profile Dropdown (matching main home page Navbar) */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setShowUserMenu(!showUserMenu)}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm transition flex items-center gap-1.5 cursor-pointer ${getDisplayNameTierStyles(
                userTier
              )}`}
              aria-label="Open account menu"
              title={`${userTier.toUpperCase()} Member`}
            >
              <User className="w-3.5 h-3.5 opacity-85" />
              <span>{currentUser?.displayName || currentUser?.username || "Admin"}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#f8fafc] text-slate-900 shadow-xl overflow-hidden z-50 border border-slate-300">
                <div className="px-4 py-3 bg-slate-100 border-b border-slate-200">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {currentUser?.displayName || currentUser?.username || "Admin"}
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mt-0.5">
                    {currentUser?.role || "Administrator"}
                  </div>
                </div>

                {currentUser?.username && (
                  <button
                    type="button"
                    onClick={() => {
                      router.push(`/profile/${currentUser.username}?highlight=displayName`);
                      setShowUserMenu(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-100 text-slate-900 font-bold text-xs border-b border-slate-200 cursor-pointer"
                  >
                    My Profile
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    router.push("/admin/add-job");
                    setShowUserMenu(false);
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-slate-100 border-b border-slate-200 font-medium text-xs text-slate-800 cursor-pointer"
                >
                  + Add New Job
                </button>

                {isSuperAdminOrCeo && (
                  <button
                    type="button"
                    onClick={() => {
                      window.open("/post-a-job?preview=true", "_blank", "noopener,noreferrer");
                      setShowUserMenu(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-100 border-b border-slate-200 font-medium text-xs text-slate-800 cursor-pointer flex items-center justify-between"
                  >
                    <span>Post a Job (User View)</span>
                    <ExternalLink className="w-3 h-3 text-slate-500" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("currentUser");
                    window.location.href = "/";
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-red-50 text-red-700 font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body: Permanent Independent-Scroll Sidebar + Right Content & Permanent Footer */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Permanent Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] border-r border-slate-800 bg-[#0b1120]">
          {sidebarContent}
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] h-full bg-[#0b1120] border-r border-slate-800 z-10 flex flex-col">
              <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
                <span className="font-extrabold text-sm text-slate-100">Admin Navigation</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 min-h-0">{sidebarContent}</div>
            </aside>
          </div>
        )}

        {/* Right Main Panel + Permanent Footer */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#eef2f6]">
          <main className="flex-1 min-w-0">{children}</main>
          <Footer />
        </div>
      </div>
    </div>
  );
}
