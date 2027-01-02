"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { trackEvent } from "@/utils/analytics";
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
  GraduationCap,
  MapPin,
  MessageCircle,
  Radio,
  ShieldCheck,
  Sparkles,
  Star,
  X,
  Zap,
} from "lucide-react";

const CATEGORIES: SubscriptionCategory[] = ["exams", "alerts", "career", "employer"];

const CATEGORY_ICONS: Record<SubscriptionCategory, React.ReactNode> = {
  exams: <GraduationCap size={16} />,
  alerts: <MessageCircle size={16} />,
  career: <Award size={16} />,
  employer: <Building2 size={16} />,
};

function SubscriptionsContent() {
  const searchParams = useSearchParams();

  const sectionParam = searchParams.get("section") || searchParams.get("category") || "";
  const examParam = (searchParams.get("exam") || "").toLowerCase();
  const cityParam = searchParams.get("city") || searchParams.get("state") || searchParams.get("location") || "";
  const jobIdParam = searchParams.get("jobId") || "";
  const companyIdParam = searchParams.get("companyId") || "";

  const initialSection: SubscriptionCategory = useMemo(() => {
    if (sectionParam === "exams" || sectionParam === "alerts" || sectionParam === "career" || sectionParam === "employer") {
      return sectionParam;
    }
    if (examParam) return "exams";
    if (jobIdParam || companyIdParam) return "employer";
    if (cityParam) return "alerts";
    return "exams";
  }, [sectionParam, examParam, jobIdParam, companyIdParam, cityParam]);

  const [activeTab, setActiveTab] = useState<SubscriptionCategory>(initialSection);

  useEffect(() => {
    setActiveTab(initialSection);
  }, [initialSection]);

  const swipeHandlers = useSwipeTabs({
    tabs: CATEGORIES,
    activeTab,
    onChangeTab: setActiveTab,
  });

  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [mySubscriptions, setMySubscriptions] = useState<UserSubscription[]>([]);
  const [userJobs, setUserJobs] = useState<any[]>([]);
  const [userCompanies, setUserCompanies] = useState<any[]>([]);

  // Checkout / Request Modal
  const [modalPlan, setModalPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<number>(30);
  const [role, setRole] = useState("Architect");
  const [experience, setExperience] = useState("0-2 Years");
  const [location, setLocation] = useState(cityParam || "Tamil Nadu");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [targetJobId, setTargetJobId] = useState(jobIdParam);
  const [targetCompanyId, setTargetCompanyId] = useState(companyIdParam);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (cityParam) setLocation(decodeURIComponent(cityParam));
  }, [cityParam]);

  useEffect(() => {
    const loadAll = async () => {
      let currentUser: any = null;
      try {
        const stored = localStorage.getItem("currentUser");
        if (stored) currentUser = JSON.parse(stored);
      } catch {}

      if (!currentUser?.id) {
        const { data } = await supabase.auth.getUser();
        if (data?.user) {
          currentUser = { id: data.user.id, email: data.user.email };
        }
      }

      if (currentUser?.id) {
        setUser(currentUser);
        const [profRes, jobsRes, compRes] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", currentUser.id).maybeSingle(),
          supabase
            .from("jobs")
            .select("id, position, firm_name, city, status")
            .eq("posted_by", currentUser.id)
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("companies")
            .select("id, name, city")
            .or(`claimed_by.eq.${currentUser.id},created_by.eq.${currentUser.id}`)
            .limit(20),
        ]);

        if (profRes.data) {
          setProfile(profRes.data);
          setWhatsapp(profRes.data.whatsapp_number || profRes.data.phone || "");
          setEmail(profRes.data.email || currentUser.email || "");
        } else if (currentUser.email) {
          setEmail(currentUser.email);
        }

        if (jobsRes.data) {
          setUserJobs(jobsRes.data);
          if (!targetJobId && jobsRes.data.length > 0) {
            setTargetJobId(jobsRes.data[0].id);
          }
        }
        if (compRes.data) {
          setUserCompanies(compRes.data);
          if (!targetCompanyId && compRes.data.length > 0) {
            setTargetCompanyId(compRes.data[0].id);
          }
        }
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        const res = await fetch("/api/subscriptions", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const data = await res.json();
        if (data?.success && Array.isArray(data.plans)) {
          setPlans(data.plans.filter((p: SubscriptionPlan) => p.is_active !== false));
        }
        if (data?.mySubscriptions) {
          setMySubscriptions(data.mySubscriptions);
        }
      } catch {}
    };

    loadAll();
  }, []);

  const openPlanModal = (plan: SubscriptionPlan) => {
    trackEvent("subscribe_alert_click", {
      plan: plan.title,
      category: plan.category,
      plan_key: plan.key,
    });

    if (!user) {
      window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }));
      return;
    }

    setModalPlan(plan);
    setSelectedDuration(plan.duration_options?.[0] || 30);
    setSubmitSuccess(false);
    setSubmitError("");
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPlan) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setSubmitting(false);
        window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }));
        return;
      }

      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          user_name: profile?.full_name || user?.full_name || user?.username || "Subscriber",
          user_email: email || user?.email || null,
          user_phone: whatsapp || null,
          plan_key: modalPlan.key,
          duration_days: selectedDuration,
          target_job_id:
            modalPlan.key === "employer_featured_job" || modalPlan.key === "employer_quick_hire"
              ? targetJobId || null
              : null,
          target_company_id:
            modalPlan.key === "employer_featured_company" ? targetCompanyId || null : null,
          metadata: {
            role,
            experience,
            location,
            notes,
            price_label: modalPlan.price_label,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSubmitError(data?.error || "Could not submit subscription request.");
      } else {
        setSubmitSuccess(true);
        if (data.subscription) {
          setMySubscriptions((prev) => [data.subscription, ...prev]);
        }
        trackEvent("subscribe_alert_success", {
          plan: modalPlan.title,
          category: modalPlan.category,
        });
      }
    } catch {
      setSubmitError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  };

  const categoryPlans = useMemo(
    () => plans.filter((p) => p.category === activeTab),
    [plans, activeTab]
  );

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans">
      <Navbar />

      {/* HERO SECTION */}
      <section className="bg-white border-b border-slate-200/80 pt-10 pb-10 px-6 text-center">
        <div className="max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>TI2A Subscriptions &amp; Feature Passes</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Plans for Students, Architects &amp; Studios
          </h1>

          <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Choose the exact pass built for your stage—from NATA &amp; GATE exam prep to WhatsApp Job Alerts, Career Pro directory spotlight, and Featured Jobs &amp; Studios.
          </p>
        </div>
      </section>

      <div className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full space-y-8" {...swipeHandlers}>
        {/* MY ACTIVE / PENDING SUBSCRIPTIONS */}
        {mySubscriptions.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <ShieldCheck size={17} className="text-emerald-600" />
                <span>My Subscriptions ({mySubscriptions.length})</span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Live status updates automatically when activated
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {mySubscriptions.slice(0, 6).map((sub) => (
                <div
                  key={sub.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">{sub.plan_title}</div>
                    <div className="text-[11px] text-slate-500">
                      {sub.duration_days} days
                      {sub.expires_at ? ` • Expires ${new Date(sub.expires_at).toLocaleDateString("en-GB")}` : ""}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                      sub.status === "active"
                        ? "bg-emerald-100 text-emerald-800"
                        : sub.status === "pending"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4 CATEGORY TABS */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-b border-slate-200 pb-4">
          {CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isActive = activeTab === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveTab(cat)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
                }`}
              >
                {CATEGORY_ICONS[cat]}
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        {/* SECTION HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {CATEGORY_META[activeTab].label}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {CATEGORY_META[activeTab].description}
            </p>
          </div>
          {activeTab === "alerts" && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold self-start">
              <MapPin size={13} />
              <span>Filter pre-set: {location}</span>
            </div>
          )}
        </div>

        {/* PLANS GRID */}
        <div
          className={`grid gap-6 ${
            categoryPlans.length === 1
              ? "grid-cols-1 max-w-xl mx-auto"
              : categoryPlans.length === 2
              ? "grid-cols-1 md:grid-cols-2"
              : "grid-cols-1 md:grid-cols-3"
          }`}
        >
          {categoryPlans.map((plan) => {
            const theme = getPlanTheme(plan.key);
            const isHighlighted =
              (examParam && plan.key.includes(examParam)) ||
              plan.key === "alert_instant" ||
              plan.key === "employer_quick_hire" ||
              plan.key === "exam_green";

            return (
              <div
                key={plan.key}
                className={`${theme.cardBg} rounded-2xl overflow-hidden flex flex-col justify-between transition border ${
                  theme.cardBorder
                } ${isHighlighted ? "shadow-md ring-1 ring-slate-900/10" : "shadow-xs hover:shadow-md"}`}
              >
                <div className={`h-1.5 w-full ${theme.accentBar}`} />
                <div className="p-6 flex flex-col flex-1 justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                            theme.badge
                          }`}
                        >
                          {plan.audience}
                        </span>
                        <h3 className="text-lg sm:text-xl font-extrabold text-[#0f172a] mt-2.5 leading-snug">{plan.title}</h3>
                      </div>
                      <div className={`w-10 h-10 rounded-xl ${theme.iconBox} flex items-center justify-center shrink-0 shadow-xs`}>
                        {plan.category === "exams" ? (
                          <GraduationCap size={18} />
                        ) : plan.category === "alerts" ? (
                          plan.key === "alert_instant" ? <Zap size={18} /> : <Bell size={18} />
                        ) : plan.category === "career" ? (
                          <Award size={18} />
                        ) : plan.key === "employer_quick_hire" ? (
                          <Radio size={18} />
                        ) : (
                          <Star size={18} />
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-[#334155] leading-relaxed">
                      {plan.description}
                    </p>

                    {/* Pricing & Duration Strip */}
                    {(() => {
                      const displayPrice = formatPlanPrice(plan.price_label);
                      return (
                        <div className={`${theme.stripBg} border rounded-xl p-3.5 flex items-center justify-between gap-2`}>
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                              Durations
                            </div>
                            <div className="text-sm font-extrabold text-[#0f172a] mt-0.5">
                              {(plan.duration_options || [30]).map((d) => `${d} Days`).join(" / ")}
                            </div>
                          </div>
                          {displayPrice && (
                            <div className="text-right">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                                Price
                              </div>
                              <div className="text-sm font-extrabold text-[#0f172a] mt-0.5">
                                {displayPrice}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Features */}
                    <ul className="space-y-2.5 text-sm text-[#334155] pt-1">
                      {(plan.features || []).map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <Check size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Requirement pill */}
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155] bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
                        <ShieldCheck size={14} className="text-[#475569] shrink-0" />
                        <span>Req: {plan.requirement_label}</span>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPlanModal(plan)}
                    className={`mt-6 w-full py-2.5 px-4 ${theme.button} font-bold rounded-xl transition text-xs sm:text-sm cursor-pointer shadow-xs`}
                  >
                    Request / Activate Plan
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* FREE FORTNIGHTLY BRIEFING CALLOUT */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <Sparkles size={13} />
              <span>Always Free for Registered Members</span>
            </div>
            <h3 className="text-lg font-extrabold">Fortnightly Architecture Briefing (1st &amp; 15th)</h3>
            <p className="text-xs text-slate-300">
              Registered TI2A profiles automatically receive curated openings and studio updates twice a month.
            </p>
          </div>
          <Link
            href="/jobs"
            className="px-4 py-2.5 rounded-xl bg-white text-slate-900 font-bold text-xs shrink-0 hover:bg-slate-100 transition"
          >
            Browse Open Jobs
          </Link>
        </div>
      </div>

      {/* REQUEST / ACTIVATION MODAL */}
      {modalPlan && (
        <div
          className="fixed inset-0 z-[200] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalPlan(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  {CATEGORY_META[modalPlan.category].label}
                </div>
                <h3 className="text-base font-extrabold">{modalPlan.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalPlan(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {submitSuccess ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={24} />
                </div>
                <h4 className="text-lg font-extrabold text-slate-900">Request Submitted!</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Your request for <strong>{modalPlan.title}</strong> ({selectedDuration} days) has been logged. Our team will verify and activate your plan shortly—you can track its live status under <strong>My Subscriptions</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setModalPlan(null)}
                  className="mt-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequest} className="p-5 space-y-4">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1.5">
                    Select Duration
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(modalPlan.duration_options || [30]).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setSelectedDuration(days)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          selectedDuration === days
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <Clock size={12} className="inline mr-1" />
                        {days} Days
                      </button>
                    ))}
                  </div>
                </div>

                {(modalPlan.key === "employer_featured_job" || modalPlan.key === "employer_quick_hire") && (
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                      Select Your Job Post
                    </label>
                    {userJobs.length > 0 ? (
                      <select
                        value={targetJobId}
                        onChange={(e) => setTargetJobId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        {userJobs.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.position} — {j.firm_name} ({j.city || "India"})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                        No posted jobs found on your account yet. Submit a job first or add the job title below.
                      </div>
                    )}
                  </div>
                )}

                {modalPlan.key === "employer_featured_company" && (
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                      Select Your Claimed Company
                    </label>
                    {userCompanies.length > 0 ? (
                      <select
                        value={targetCompanyId}
                        onChange={(e) => setTargetCompanyId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        {userCompanies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.city || "India"})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                        No claimed studio found yet. Claim your studio on <Link href="/companies" className="underline font-bold">/companies</Link> or mention your firm name below.
                      </div>
                    )}
                  </div>
                )}

                {(modalPlan.category === "alerts" || modalPlan.category === "career") && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                        Preferred Role
                      </label>
                      <input
                        type="text"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                        City / State
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                      WhatsApp Number
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="+91..."
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Experience level, exam date, or firm name..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>

                {submitError && (
                  <p className="text-xs font-semibold text-red-600">{submitError}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-black text-white text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? "Submitting..."
                    : formatPlanPrice(modalPlan.price_label)
                    ? `Submit Request (${formatPlanPrice(modalPlan.price_label)})`
                    : "Submit Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}

export default function SubscriptionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-semibold text-slate-500">
          Loading Subscriptions...
        </div>
      }
    >
      <SubscriptionsContent />
    </Suspense>
  );
}
