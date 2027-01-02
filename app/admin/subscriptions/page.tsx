// @ts-nocheck
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import {
  CATEGORY_META,
  DEFAULT_SUBSCRIPTION_PLANS,
  SubscriptionCategory,
  SubscriptionPlan,
  UserSubscription,
  formatPlanPrice,
  getPlanTheme,
} from "@/lib/subscriptions";
import {
  Award,
  Bell,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Layers,
  Mail,
  MessageCircle,
  Pencil,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";

interface Subscriber {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message?: string;
  created_at: string;
  is_read?: boolean;
  sourceType?: "guest_briefing" | "guest_alerts" | "registered_user";
}

type AdminSubTab = "overview" | "exams" | "alerts" | "career" | "employer";
const ADMIN_SUB_TABS: AdminSubTab[] = ["overview", "exams", "alerts", "career", "employer"];

export default function AdminSubscriptionsHubPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [adminLabel, setAdminLabel] = useState("Admin");

  const [activeTab, setActiveTab] = useState<AdminSubTab>("overview");
  const swipeHandlers = useSwipeTabs({
    tabs: ADMIN_SUB_TABS,
    activeTab,
    onChangeTab: setActiveTab,
  });

  // Legacy Subscribers Directory (Fortnightly Briefing, Registered Accounts, Guest Alerts)
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [subSearch, setSubSearch] = useState("");
  const [subFilter, setSubFilter] = useState<"all" | "briefing" | "registered" | "alerts">("all");

  // New Subscriptions System
  const [needsMigration, setNeedsMigration] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [userSubs, setUserSubs] = useState<UserSubscription[]>([]);
  const [jobsList, setJobsList] = useState<any[]>([]);
  const [companiesList, setCompaniesList] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState("");

  // Plan editor state: confirmEditKey -> openEditKey -> editingPrice
  const [confirmEditKey, setConfirmEditKey] = useState<string | null>(null);
  const [openEditKey, setOpenEditKey] = useState<string | null>(null);
  const [editingPrice, setEditingPrice] = useState<Record<string, string>>({});
  // Target job/company overrides for pending employer subscriptions
  const [targetOverrides, setTargetOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    async function checkRole() {
      try {
        const stored = localStorage.getItem("currentUser");
        let role = "";
        if (stored) {
          const parsed = JSON.parse(stored);
          role = (parsed?.role || "").toLowerCase().replace(/[\s_]+/g, "");
          if (parsed?.full_name || parsed?.username) {
            setAdminLabel(parsed.full_name || parsed.username);
          }
        }
        if (!role) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.user?.id) {
            const { data: prof } = await supabase
              .from("profiles")
              .select("role, full_name")
              .eq("id", session.user.id)
              .single();
            role = (prof?.role || "").toLowerCase().replace(/[\s_]+/g, "");
            if (prof?.full_name) setAdminLabel(prof.full_name);
          }
        }

        if (!["superadmin", "ceo"].includes(role)) {
          router.push("/admin");
          return;
        }
        setAuthorized(true);
      } catch {
        router.push("/");
      } finally {
        setLoadingAuth(false);
      }
    }
    checkRole();
  }, [router]);

  const fetchData = async () => {
    setLoadingData(true);
    try {
      // 1. Fetch legacy subscribers directory
      const { data: unsubList } = await supabase
        .from("contact_inquiries")
        .select("email")
        .in("subject", ["UNSUBSCRIBE_WEEKLY_DIGEST", "UNSUBSCRIBE_FORTNIGHTLY_BRIEFING"]);

      const unsubscribedSet = new Set(
        (unsubList || []).map((u) => (u.email || "").trim().toLowerCase()).filter(Boolean)
      );

      const { data: inquiries } = await supabase
        .from("contact_inquiries")
        .select("*")
        .or("subject.eq.SUBSCRIBE_FORTNIGHTLY_BRIEFING,subject.eq.SUBSCRIBE_JOB_ALERTS,subject.ilike.SUBSCRIBE%")
        .order("created_at", { ascending: false });

      const guestList: Subscriber[] = (inquiries || [])
        .filter((item) => !unsubscribedSet.has((item.email || "").trim().toLowerCase()))
        .map((item) => ({
          ...item,
          sourceType:
            item.subject === "SUBSCRIBE_FORTNIGHTLY_BRIEFING" ? "guest_briefing" : "guest_alerts",
        }));

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, username, email, phone, role, created_at")
        .not("email", "is", null);

      const existingEmails = new Set(guestList.map((g) => (g.email || "").trim().toLowerCase()));
      const registeredList: Subscriber[] = (profiles || [])
        .filter((p) => {
          const em = (p.email || "").trim().toLowerCase();
          return (
            em &&
            em.includes("@") &&
            !em.endsWith(".invalid") &&
            !em.endsWith(".local") &&
            !unsubscribedSet.has(em) &&
            !existingEmails.has(em)
          );
        })
        .map((p) => ({
          id: p.id,
          name: p.full_name || p.username || "Registered Architect",
          email: p.email,
          phone: p.phone || undefined,
          subject: "REGISTERED_PROFILE_BRIEFING",
          message: `Registered Account (${p.role || "Architect"}). Receives 1st & 15th Fortnightly Briefing.`,
          created_at: p.created_at || new Date().toISOString(),
          sourceType: "registered_user",
        }));

      setSubscribers([...guestList, ...registeredList]);

      // 2. Fetch structured plans & user_subscriptions
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch("/api/admin/subscriptions", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data = await res.json();
      if (data?.success) {
        setNeedsMigration(Boolean(data.needsMigration));
        setPlans(data.plans || DEFAULT_SUBSCRIPTION_PLANS);
        setUserSubs(data.subscriptions || []);
        setJobsList(data.jobs || []);
        setCompaniesList(data.companies || []);
        const priceDraft: Record<string, string> = {};
        (data.plans || DEFAULT_SUBSCRIPTION_PLANS).forEach((p: SubscriptionPlan) => {
          priceDraft[p.key] = formatPlanPrice(p.price_label) || "";
        });
        setEditingPrice(priceDraft);
      }
    } catch (err) {
      console.error("Error fetching admin subscriptions:", err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authorized) fetchData();
  }, [authorized]);

  const runSubAction = async (payload: Record<string, any>, note: string) => {
    setBusyId(payload.id || payload.key || "action");
    setActionMsg("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...payload, activated_by: adminLabel }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setActionMsg(data?.error || "Action failed.");
      } else {
        setActionMsg(note);
        await fetchData();
      }
    } catch {
      setActionMsg("Network error.");
    } finally {
      setBusyId(null);
    }
  };

  const filteredSubscribers = useMemo(() => {
    return subscribers.filter((s) => {
      if (subFilter === "briefing" && s.subject !== "SUBSCRIBE_FORTNIGHTLY_BRIEFING") return false;
      if (subFilter === "registered" && s.sourceType !== "registered_user") return false;
      if (subFilter === "alerts" && s.sourceType !== "guest_alerts") return false;
      if (!subSearch.trim()) return true;
      const q = subSearch.toLowerCase();
      return (
        (s.name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q) ||
        (s.message || "").toLowerCase().includes(q)
      );
    });
  }, [subscribers, subSearch, subFilter]);

  const handleExportCSV = () => {
    if (subscribers.length === 0) return;
    const headers = ["ID", "Name", "Email", "Phone", "Type", "Preferences", "Date"];
    const rows = filteredSubscribers.map((s) => [
      `"${s.id}"`,
      `"${(s.name || "").replace(/"/g, '""')}"`,
      `"${s.email || ""}"`,
      `"${s.phone || ""}"`,
      `"${s.sourceType === "registered_user" ? "Registered Account" : s.subject}"`,
      `"${(s.message || "").replace(/"/g, '""')}"`,
      `"${new Date(s.created_at).toLocaleDateString()}"`,
    ].join(","));
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `subscribers_export_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const activeSubsCount = userSubs.filter((s) => s.status === "active").length;
  const pendingSubsCount = userSubs.filter((s) => s.status === "pending").length;
  const briefingSubscribers = subscribers.filter((s) => s.subject === "SUBSCRIBE_FORTNIGHTLY_BRIEFING").length;
  const registeredSubscribers = subscribers.filter((s) => s.sourceType === "registered_user").length;
  const alertSubscribers = subscribers.filter((s) => s.sourceType === "guest_alerts").length;

  const renderCategoryTable = (cat: SubscriptionCategory) => {
    const catPlans = plans.filter((p) => p.category === cat);
    const catSubs = userSubs.filter((s) => s.category === cat);

    return (
      <div className="space-y-5">
        {/* Plans in this category */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
            Plans under {CATEGORY_META[cat].label}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {catPlans.map((p) => {
              const theme = getPlanTheme(p.key);
              const activeCount = catSubs.filter((s) => s.plan_key === p.key && s.status === "active").length;
              const pendingCount = catSubs.filter((s) => s.plan_key === p.key && s.status === "pending").length;
              return (
                <div key={p.key} className={`rounded-xl border ${theme.cardBorder} ${theme.cardBg} overflow-hidden`}>
                  <div className={`h-1 w-full ${theme.accentBar}`} />
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{p.title}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${theme.badge}`}>
                        {formatPlanPrice(p.price_label) || "Price not set"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{p.audience}</p>
                    <div className="flex items-center gap-2 pt-1 text-[11px] font-bold">
                      <span className="text-emerald-700">{activeCount} Active</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-amber-700">{pendingCount} Pending</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Subscriptions List */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              {CATEGORY_META[cat].label} Subscribers ({catSubs.length})
            </h3>
          </div>

          {catSubs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No {CATEGORY_META[cat].shortLabel.toLowerCase()} subscription requests yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-4">Subscriber</th>
                    <th className="py-3 px-4">Plan &amp; Duration</th>
                    {cat === "employer" && <th className="py-3 px-4">Target Job / Company</th>}
                    <th className="py-3 px-4">Status &amp; Expiry</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {catSubs.map((sub) => {
                    const isBusy = busyId === sub.id;
                    const needsJobLink =
                      sub.plan_key === "employer_featured_job" || sub.plan_key === "employer_quick_hire";
                    const needsCompanyLink = sub.plan_key === "employer_featured_company";
                    const selectedTarget =
                      targetOverrides[sub.id] ??
                      (needsJobLink ? sub.target_job_id || "" : sub.target_company_id || "");

                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{sub.user_name || "Subscriber"}</div>
                          <div className="text-slate-600">{sub.user_email}</div>
                          {sub.user_phone && <div className="text-emerald-700 font-medium">{sub.user_phone}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{sub.plan_title}</div>
                          <div className="text-slate-500">{sub.duration_days} days</div>
                          {sub.metadata?.notes && (
                            <div className="text-[11px] text-slate-500 mt-0.5 italic">{sub.metadata.notes}</div>
                          )}
                        </td>
                        {cat === "employer" && (
                          <td className="py-3.5 px-4">
                            {needsJobLink && (
                              <select
                                value={selectedTarget}
                                onChange={(e) =>
                                  setTargetOverrides((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                }
                                className="max-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px]"
                              >
                                <option value="">Select Job to Feature...</option>
                                {jobsList.map((j) => (
                                  <option key={j.id} value={j.id}>
                                    {j.position} — {j.firm_name}
                                  </option>
                                ))}
                              </select>
                            )}
                            {needsCompanyLink && (
                              <select
                                value={selectedTarget}
                                onChange={(e) =>
                                  setTargetOverrides((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                }
                                className="max-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px]"
                              >
                                <option value="">Select Company to Feature...</option>
                                {companiesList.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name} ({c.city || "India"})
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                        )}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              sub.status === "active"
                                ? "bg-emerald-100 text-emerald-800"
                                : sub.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {sub.status}
                          </span>
                          {sub.expires_at && (
                            <div className="text-[11px] text-slate-500 mt-1">
                              Expires {new Date(sub.expires_at).toLocaleDateString("en-GB")}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {sub.status !== "active" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runSubAction(
                                  {
                                    action: "activate",
                                    id: sub.id,
                                    duration_days: sub.duration_days,
                                    target_job_id: needsJobLink ? selectedTarget || null : undefined,
                                    target_company_id: needsCompanyLink ? selectedTarget || null : undefined,
                                  },
                                  `Activated ${sub.plan_title}!`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 size={12} />
                              <span>{cat === "employer" ? "Activate & Feature" : "Activate"}</span>
                            </button>
                          )}
                          {sub.status === "active" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runSubAction(
                                  { action: "extend", id: sub.id, extra_days: 15 },
                                  `Extended ${sub.plan_title} by 15 days.`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer"
                            >
                              <Clock size={12} />
                              <span>+15d</span>
                            </button>
                          )}
                          {sub.status !== "cancelled" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runSubAction(
                                  { action: "cancel", id: sub.id },
                                  `Cancelled ${sub.plan_title}.`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                            >
                              <XCircle size={12} />
                              <span>Cancel</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] text-slate-500 text-sm font-medium">
        Verifying Admin Credentials...
      </div>
    );
  }
  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 p-4 sm:p-6 md:p-8" {...swipeHandlers}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60 mb-1">
                <Bell size={12} className="text-emerald-600" />
                <span>Subscriptions Control Center</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Subscriptions
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Manage every subscription category, activate Featured Jobs &amp; Studios, and configure plan pricing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchData}
              disabled={loadingData}
              className="p-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl transition shadow-xs cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw size={16} className={loadingData ? "animate-spin text-slate-400" : ""} />
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={subscribers.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Download size={15} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* MIGRATION BANNER IF NEEDED */}
        {needsMigration && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
            <p className="font-extrabold">One-Time Setup Needed in Supabase SQL Editor:</p>
            <p>
              Run <code>supabase/migrations/20270102_create_subscriptions.sql</code> in Supabase to enable live plan price editing and subscription activation tracking.
            </p>
          </div>
        )}

        {actionMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
            <Check size={15} />
            <span>{actionMsg}</span>
          </div>
        )}

        {/* KPI SUMMARY STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase text-slate-500">Pending Requests</span>
            <div className="text-2xl font-black text-amber-600 mt-1">{pendingSubsCount}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">Awaiting activation</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase text-slate-500">Active Passes</span>
            <div className="text-2xl font-black text-emerald-700 mt-1">{activeSubsCount}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">Across all 4 categories</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase text-slate-500">Briefing Audience</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {briefingSubscribers + registeredSubscribers}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {briefingSubscribers} guest + {registeredSubscribers} accounts
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase text-slate-500">Alert Leads</span>
            <div className="text-2xl font-black text-indigo-700 mt-1">{alertSubscribers}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">WhatsApp &amp; Email alert leads</p>
          </div>
        </div>

        {/* 5 CATEGORY TABS */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          {[
            { id: "overview", label: "Overview & Plans", icon: <Layers size={14} /> },
            { id: "exams", label: "Exam Passes", icon: <GraduationCap size={14} /> },
            { id: "alerts", label: "Job Alerts & Briefing", icon: <MessageCircle size={14} /> },
            { id: "career", label: "Career Pro / VIP", icon: <Award size={14} /> },
            { id: "employer", label: "Featured Jobs & Studios", icon: <Building2 size={14} /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as AdminSubTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === t.id
                  ? "bg-black text-white shadow-xs"
                  : "bg-white text-slate-600 hover:text-black border border-slate-200"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW & PLAN CATALOG */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {(["exams", "alerts", "career", "employer"] as SubscriptionCategory[]).map((cat) => {
              const catPlans = plans.filter((p) => p.category === cat);
              return (
                <div key={cat} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        {CATEGORY_META[cat].label}
                      </h2>
                      <p className="text-xs text-slate-500">{CATEGORY_META[cat].description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab(cat)}
                      className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Manage Subscribers →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {catPlans.map((plan) => {
                      const theme = getPlanTheme(plan.key);
                      return (
                      <div key={plan.key} className={`border ${theme.cardBorder} ${theme.cardBg} rounded-xl overflow-hidden flex flex-col justify-between`}>
                        <div className={`h-1.5 w-full ${theme.accentBar}`} />
                        <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-slate-900">{plan.title}</span>
                            <button
                              type="button"
                              disabled={needsMigration || busyId === plan.key}
                              onClick={() =>
                                runSubAction(
                                  { action: "update_plan", key: plan.key, is_active: !plan.is_active },
                                  `${plan.title} marked ${!plan.is_active ? "Active" : "Hidden"}.`
                                )
                              }
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase cursor-pointer ${
                                plan.is_active
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {plan.is_active ? "Active" : "Hidden"}
                            </button>
                          </div>
                          <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${theme.badge}`}>
                            {plan.audience}
                          </span>
                          <p className="text-[11px] text-slate-600 mt-1.5">Req: {plan.requirement_label}</p>
                        </div>

                        {openEditKey === plan.key ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editingPrice[plan.key] ?? ""}
                                onChange={(e) =>
                                  setEditingPrice((prev) => ({ ...prev, [plan.key]: e.target.value }))
                                }
                                placeholder="Enter price (e.g. ₹149 / mo)"
                                autoFocus
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={needsMigration || busyId === plan.key}
                                onClick={async () => {
                                  await runSubAction(
                                    {
                                      action: "update_plan",
                                      key: plan.key,
                                      price_label: (editingPrice[plan.key] || "").trim(),
                                    },
                                    `Saved price for ${plan.title}.`
                                  );
                                  setOpenEditKey(null);
                                }}
                                className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                              >
                                Save Price
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenEditKey(null);
                                  setEditingPrice((prev) => ({
                                    ...prev,
                                    [plan.key]: formatPlanPrice(plan.price_label) || "",
                                  }));
                                }}
                                className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : confirmEditKey === plan.key ? (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 space-y-2">
                            <p className="text-[11px] font-bold text-amber-900">
                              Confirm editing price for {plan.title}?
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmEditKey(null);
                                  setOpenEditKey(plan.key);
                                }}
                                className="flex-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Yes, Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmEditKey(null)}
                                className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                            <div>
                              <div className="text-[10px] font-bold uppercase text-slate-400">Price</div>
                              <div className="text-xs font-extrabold text-slate-900">
                                {formatPlanPrice(plan.price_label) || "Not set yet"}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={needsMigration}
                              onClick={() => setConfirmEditKey(plan.key)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                            >
                              <Pencil size={12} />
                              <span>Edit</span>
                            </button>
                          </div>
                        )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: EXAM PASSES */}
        {activeTab === "exams" && renderCategoryTable("exams")}

        {/* TAB 3: JOB ALERTS & BRIEFING */}
        {activeTab === "alerts" && (
          <div className="space-y-6">
            {renderCategoryTable("alerts")}

            {/* Legacy / Briefing Subscribers Directory */}
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search briefing & alert leads..."
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: "all", label: `All (${subscribers.length})` },
                    { id: "briefing", label: `Briefing (${briefingSubscribers})` },
                    { id: "registered", label: `Registered (${registeredSubscribers})` },
                    { id: "alerts", label: `Alert Leads (${alertSubscribers})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSubFilter(f.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        subFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Subscriber</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Preferences / Notes</th>
                        <th className="py-3 px-4 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredSubscribers.slice(0, 100).map((sub) => (
                        <tr key={sub.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{sub.name}</div>
                            <div className="text-slate-600">{sub.email}</div>
                            {sub.phone && <div className="text-emerald-700">{sub.phone}</div>}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                              {sub.sourceType === "registered_user"
                                ? "Registered Account"
                                : sub.subject === "SUBSCRIBE_FORTNIGHTLY_BRIEFING"
                                ? "Fortnightly Briefing"
                                : "Job Alert Lead"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 max-w-md truncate">{sub.message}</td>
                          <td className="py-3 px-4 text-right text-slate-500 whitespace-nowrap">
                            {new Date(sub.created_at).toLocaleDateString("en-GB")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CAREER PRO / VIP */}
        {activeTab === "career" && renderCategoryTable("career")}

        {/* TAB 5: FEATURED JOBS & COMPANIES */}
        {activeTab === "employer" && renderCategoryTable("employer")}
      </div>
    </div>
  );
}
