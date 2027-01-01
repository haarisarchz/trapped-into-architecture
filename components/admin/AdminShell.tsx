"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Navbar from "@/components/Navbar";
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
  TrendingUp,
  Sparkles,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: any;
  badge?: string;
}

/**
 * Shared admin wrapper that preserves the main website Navbar & Footer.
 * Renders the permanent left sidebar ONLY on the main /admin dashboard page;
 * all other /admin/* pages render without the left sidebar.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMainAdminPage = pathname === "/admin";

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userRoleNormalized, setUserRoleNormalized] = useState<string>("");

  const [jobsOpen, setJobsOpen] = useState(true);
  const [dbOpen, setDbOpen] = useState(true);
  const [communityOpen, setCommunityOpen] = useState(true);

  useEffect(() => {
    if (!isMainAdminPage) return;
    const loadRole = async () => {
      try {
        const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (stored?.role) {
          setUserRoleNormalized(stored.role.toLowerCase().replace(/[\s_]+/g, ""));
        }
        if (stored?.username) {
          const { data } = await supabase
            .from("profiles")
            .select("role")
            .eq("username", stored.username)
            .maybeSingle();
          if (data?.role) {
            setUserRoleNormalized(data.role.toLowerCase().replace(/[\s_]+/g, ""));
          }
          return;
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user?.id) {
          const { data } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .maybeSingle();
          if (data?.role) {
            setUserRoleNormalized(data.role.toLowerCase().replace(/[\s_]+/g, ""));
          }
        }
      } catch (err) {
        console.error("AdminShell role load error:", err);
      }
    };
    loadRole();
  }, [isMainAdminPage]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (!isMainAdminPage) {
    return (
      <div className="min-h-screen flex flex-col bg-[#eef2f6] text-slate-900">
        <Navbar />
        <main className="flex-1 min-w-0">{children}</main>
        <Footer />
      </div>
    );
  }

  const isCEO = userRoleNormalized === "ceo";
  const isSuperAdminOrCeo = ["superadmin", "ceo"].includes(userRoleNormalized);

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
          className="flex items-center gap-2.5 px-3 py-1.5 text-xs flex-1 min-w-0"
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
          className="p-1.5 text-slate-500 hover:text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0b1120] text-slate-100">
      <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
        <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
          Admin Panel
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {userRoleNormalized || "Staff"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pt-2 pb-16 space-y-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-500">
        {/* Core */}
        <div className="space-y-0.5">
          {renderNavLink({ label: "Admin Overview", href: "/admin", icon: LayoutDashboard })}
          {renderNavLink({ label: "Admin Activity", href: "/admin/activity", icon: Activity })}
          {renderNavLink({ label: "Analytics", href: "/admin/analytics", icon: BarChart3 })}
        </div>

        {/* Jobs & Internships */}
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => setJobsOpen(!jobsOpen)}
            className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <span>Jobs &amp; Internships</span>
            {jobsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {jobsOpen && (
            <div className="space-y-0.5">
              {renderNavLink({ label: "Manage Jobs", href: "/admin/jobs", icon: Briefcase })}
              {renderNavLink({ label: "Add New Job", href: "/admin/add-job", icon: PlusCircle })}
            </div>
          )}
        </div>

        {/* Standalone Category: Manage Companies */}
        <div className="space-y-0.5">
          <div className="group flex items-center justify-between rounded-lg hover:bg-slate-800/50 transition-colors">
            <Link
              href="/admin/companies"
              className="flex-1 min-w-0 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 truncate"
            >
              Manage Companies
            </Link>
            <a
              href="/admin/companies"
              target="_blank"
              rel="noopener noreferrer"
              title="Open Manage Companies in new tab"
              className="p-1.5 text-slate-500 hover:text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Standalone Category: Manage Users */}
        {isSuperAdminOrCeo && (
          <div className="space-y-0.5">
            <div className="group flex items-center justify-between rounded-lg hover:bg-slate-800/50 transition-colors">
              <Link
                href="/admin/users"
                className="flex-1 min-w-0 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 truncate"
              >
                Manage Users
              </Link>
              <a
                href="/admin/users"
                target="_blank"
                rel="noopener noreferrer"
                title="Open Manage Users in new tab"
                className="p-1.5 text-slate-500 hover:text-slate-100 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}

        {/* Database Section (CEO only) */}
        {isCEO && (
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setDbOpen(!dbOpen)}
              className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <span>Database</span>
              {dbOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {dbOpen && (
              <div className="space-y-0.5">
                {renderNavLink({ label: "Architecture Catalog", href: "/admin/catalog", icon: Database })}
                {renderNavLink({ label: "Manage Quizzes", href: "/admin/quizzes", icon: HelpCircle })}
                {renderNavLink({ label: "Exam Resources", href: "/admin/resources", icon: BookOpen })}
                {renderNavLink({ label: "Institutions", href: "/admin/institutions", icon: GraduationCap, badge: "COA" })}
              </div>
            )}
          </div>
        )}

        {/* Community & Growth */}
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => setCommunityOpen(!communityOpen)}
            className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <span>Community &amp; Growth</span>
            {communityOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {communityOpen && (
            <div className="space-y-0.5">
              {isSuperAdminOrCeo && renderNavLink({ label: "Dispatched Mails", href: "/admin/mails", icon: Mail })}
              {isSuperAdminOrCeo && renderNavLink({ label: "Dispatched WhatsApp", href: "/admin/whatsapp", icon: MessageCircle })}
              {isSuperAdminOrCeo && renderNavLink({ label: "Subscriptions & SEO", href: "/admin/subscriptions", icon: Bell })}
              {renderNavLink({ label: "News Feed & Approvals", href: "/admin/news-feed", icon: Newspaper })}
              {isSuperAdminOrCeo && renderNavLink({ label: "Contact & Messages", href: "/admin/contact", icon: MessageSquare })}
              {isCEO && renderNavLink({ label: "Growth Autopilot", href: "/admin/growth", icon: TrendingUp })}
              {isSuperAdminOrCeo && renderNavLink({ label: "Content Studio", href: "/admin/content-studio", icon: Sparkles })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#eef2f6] text-slate-900">
      <div className="shrink-0">
        <Navbar />
      </div>

      {/* Mobile Admin Menu Bar (Main /admin page only) */}
      <div className="lg:hidden bg-[#0b1120] text-slate-100 border-b border-slate-800 px-4 py-2.5 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-100 hover:text-emerald-400 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>Admin Menu</span>
        </button>
        <Link href="/admin" className="text-xs font-semibold text-emerald-400">
          Admin Overview
        </Link>
      </div>

      {/* Body: Left Sidebar (own scrollbar) + Right Admin Page (separate scrollbar) */}
      <div className="flex flex-1 min-h-0 lg:overflow-hidden">
        <aside className="hidden lg:block w-64 shrink-0 h-full border-r border-slate-800 bg-[#0b1120]">
          {sidebarContent}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-[150] lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] h-full bg-[#0b1120] border-r border-slate-800 z-10 flex flex-col">
              <div className="h-12 px-4 flex items-center justify-between border-b border-slate-800">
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

        <div className="flex-1 min-w-0 flex flex-col bg-[#eef2f6] lg:h-full lg:overflow-y-auto [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-slate-200/70 [&::-webkit-scrollbar-thumb]:bg-slate-400 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-500">
          <main className="flex-1 min-w-0">{children}</main>
          <Footer />
        </div>
      </div>
    </div>
  );
}
