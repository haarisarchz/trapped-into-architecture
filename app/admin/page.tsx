"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { RefreshCw, ExternalLink, PlusCircle } from "lucide-react";

interface TopicMetric {
  label: string;
  value: string | number;
  numClass: string;
  sub: string;
}

interface TopicAction {
  label: string;
  href: string;
  primary?: boolean;
}

interface TopicBand {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
  metrics: TopicMetric[];
  actions: TopicAction[];
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userRole, setUserRole] = useState<string>("");

  const [stats, setStats] = useState({
    totalJobs: 0,
    activeJobs: 0,
    outdatedJobs: 0,
    draftsCount: 0,
    scheduledCount: 0,
    totalInternships: 0,
    activeInternships: 0,
    outdatedInternships: 0,
    expiredTotal: 0,

    totalCompanies: 0,
    pendingClaims: 0,
    sentMails: 0,
    sentWhatsapp: 0,

    totalUsers: 0,
    staffCount: 0,
    verifiedUsers: 0,
    pendingPhoneVerifications: 0,

    unreadInquiries: 0,
    totalInquiries: 0,

    catalogCount: 0,
    quizzesCount: 0,
    institutionsCount: 0,
    subscribersCount: 0,
  });

  const fetchOverviewCounts = useCallback(async (roleOverride?: string, isManual = false) => {
    const activeRole = roleOverride || userRole;
    if (!activeRole) return;
    const isCEO = activeRole === "ceo";
    const isCeoOrSuper = activeRole === "ceo" || activeRole === "superadmin";
    const isGeneralAdmin = activeRole === "ceo" || activeRole === "superadmin" || activeRole === "admin";

    if (isManual) setRefreshing(true);
    try {
      const now = new Date();
      const thirtyDaysAgo = new Date(now);
      thirtyDaysAgo.setDate(now.getDate() - 30);

      const [
        jobsRes,
        companiesRes,
        claimsRes,
        mailsRes,
        waRes,
        profilesRes,
        inquiriesUnreadRes,
        inquiriesTotalRes,
        catalogRes,
        quizzesRes,
        institutionsRes,
        subsRes,
      ] = await Promise.all([
        supabase
          .from("jobs")
          .select("category, status, posted_date, application_deadline, scheduled_at"),
        supabase.from("companies").select("id", { count: "exact", head: true }),
        supabase
          .from("company_claim_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        isGeneralAdmin
          ? supabase
              .from("contact_inquiries")
              .select("id", { count: "exact", head: true })
              .ilike("subject", "%OUTREACH%")
          : Promise.resolve({ count: 0 }),
        isGeneralAdmin
          ? supabase
              .from("contact_inquiries")
              .select("id", { count: "exact", head: true })
              .ilike("subject", "%WHATSAPP%")
          : Promise.resolve({ count: 0 }),
        isCEO
          ? supabase.from("profiles").select("role, phone, phone_verified, is_verified")
          : Promise.resolve({ data: [] as any[] }),
        isGeneralAdmin
          ? supabase
              .from("contact_inquiries")
              .select("id", { count: "exact", head: true })
              .eq("is_read", false)
              .not("subject", "ilike", "%OUTREACH%")
              .not("subject", "ilike", "%WHATSAPP%")
              .not("subject", "ilike", "%NEW_USER_REGISTERED%")
          : Promise.resolve({ count: 0 }),
        isGeneralAdmin
          ? supabase
              .from("contact_inquiries")
              .select("id", { count: "exact", head: true })
              .not("subject", "ilike", "%OUTREACH%")
              .not("subject", "ilike", "%WHATSAPP%")
              .not("subject", "ilike", "%NEW_USER_REGISTERED%")
          : Promise.resolve({ count: 0 }),
        isCEO
          ? supabase.from("architecture_catalog").select("id", { count: "exact", head: true })
          : Promise.resolve({ count: 0 }),
        isCEO
          ? supabase.from("quizzes").select("id", { count: "exact", head: true })
          : Promise.resolve({ count: 0 }),
        isCeoOrSuper
          ? supabase.from("institutions").select("id", { count: "exact", head: true })
          : Promise.resolve({ count: 0 }),
        isCeoOrSuper
          ? supabase.from("job_alert_subscriptions").select("id", { count: "exact", head: true })
          : Promise.resolve({ count: 0 }),
      ]);

      let activeJobs = 0;
      let outdatedJobs = 0;
      let expiredJobs = 0;
      let activeInternships = 0;
      let outdatedInternships = 0;
      let expiredInternships = 0;
      let draftsCount = 0;
      let scheduledCount = 0;

      (jobsRes.data || []).forEach((job: any) => {
        const status = (job.status || "").toLowerCase();
        if (status === "draft") {
          draftsCount++;
          return;
        }
        if (status === "scheduled" || (job.scheduled_at && new Date(job.scheduled_at) > now)) {
          scheduledCount++;
          return;
        }
        if (status === "trash" || status === "deleted") return;

        const isIntern = (job.category || "").toLowerCase().includes("intern");
        const deadline = job.application_deadline ? new Date(job.application_deadline) : null;
        const isExpired = deadline ? deadline < now : false;
        const postedDate = job.posted_date ? new Date(job.posted_date) : null;
        const isOutdated = !isExpired && postedDate ? postedDate < thirtyDaysAgo : false;

        if (isExpired) {
          if (isIntern) expiredInternships++;
          else expiredJobs++;
        } else if (isOutdated) {
          if (isIntern) outdatedInternships++;
          else outdatedJobs++;
        } else {
          if (isIntern) activeInternships++;
          else activeJobs++;
        }
      });

      const profiles = profilesRes.data || [];
      const staffCount = profiles.filter((p: any) =>
        ["superadmin", "admin", "ceo", "jobadmin"].includes(
          (p.role || "").toLowerCase().replace(/[\s_]+/g, "")
        )
      ).length;
      const verifiedUsers = profiles.filter((p: any) => p.is_verified || p.phone_verified).length;
      const pendingPhoneVerifications = profiles.filter(
        (p: any) => p.phone && !p.phone_verified
      ).length;

      setStats({
        totalJobs: activeJobs + outdatedJobs + expiredJobs + draftsCount + scheduledCount,
        activeJobs,
        outdatedJobs,
        draftsCount,
        scheduledCount,
        totalInternships: activeInternships + outdatedInternships + expiredInternships,
        activeInternships,
        outdatedInternships,
        expiredTotal: expiredJobs + expiredInternships,

        totalCompanies: companiesRes.count || 0,
        pendingClaims: claimsRes.count || 0,
        sentMails: mailsRes.count || 0,
        sentWhatsapp: waRes.count || 0,

        totalUsers: profiles.length,
        staffCount,
        verifiedUsers,
        pendingPhoneVerifications,

        unreadInquiries: inquiriesUnreadRes.count || 0,
        totalInquiries: inquiriesTotalRes.count || 0,

        catalogCount: catalogRes.count || 0,
        quizzesCount: quizzesRes.count || 0,
        institutionsCount: institutionsRes.count || 0,
        subscribersCount: subsRes.count || 0,
      });
    } catch (err) {
      console.error("Failed to fetch admin overview counts:", err);
    } finally {
      if (isManual) setRefreshing(false);
    }
  }, [userRole]);

  useEffect(() => {
    const checkAccess = async () => {
      const currentUser = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (!currentUser) {
        router.push("/");
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("username", currentUser.username)
        .single();

      const allowedRoles = ["superadmin", "admin", "ceo", "jobadmin"];
      const normalizedRole = (profile?.role || "").toLowerCase().replace(/[\s_]+/g, "");

      if (error || !profile || !allowedRoles.includes(normalizedRole)) {
        router.push("/");
        return;
      }

      setUserRole(normalizedRole);
      await fetchOverviewCounts(normalizedRole, false);
      setLoading(false);
    };

    checkAccess();
  }, [router]);

  useEffect(() => {
    const onFocus = () => {
      if (userRole) fetchOverviewCounts(userRole, false);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchOverviewCounts, userRole]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-sm font-bold text-slate-600">Loading Admin Overview...</div>
      </div>
    );
  }

  const isCEO = userRole === "ceo";
  const isCeoOrSuper = userRole === "ceo" || userRole === "superadmin";
  const isGeneralAdmin = userRole === "ceo" || userRole === "superadmin" || userRole === "admin";

  const topics: TopicBand[] = [
    {
      id: "jobs",
      title: "Jobs & Vacancies",
      subtitle: "Architecture jobs, internships, drafts, scheduled & employer submissions",
      badge: stats.draftsCount > 0 ? `${stats.draftsCount} Drafts Saved` : "All Clear",
      badgeClass:
        stats.draftsCount > 0
          ? "bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]"
          : "bg-[#e2e8f0] text-[#334155] border border-[#cbd5e1]",
      metrics: [
        {
          label: "Total Jobs",
          value: stats.totalJobs,
          numClass: "text-[#0f172a]",
          sub: `${stats.activeJobs} Active · ${stats.outdatedJobs} Outdated`,
        },
        {
          label: "Internships",
          value: stats.totalInternships,
          numClass: "text-[#4338ca]",
          sub: `${stats.activeInternships} Active · ${stats.outdatedInternships} Outdated`,
        },
        {
          label: "Drafts / Sched",
          value: `${stats.draftsCount} / ${stats.scheduledCount}`,
          numClass: "text-[#b45309]",
          sub: `${stats.expiredTotal} Expired`,
        },
      ],
      actions: [
        { label: "Manage Jobs", href: "/admin/jobs", primary: true },
        { label: "+ Add New Job", href: "/admin/add-job" },
        { label: "Submissions", href: "/admin/jobs?tab=submissions" },
      ],
    },
    {
      id: "companies",
      title: isGeneralAdmin ? "Companies & Studio Outreach" : "Companies",
      subtitle: isGeneralAdmin
        ? "Studio profiles, ownership claims, email & WhatsApp dispatches"
        : "Studio profiles and ownership claim requests",
      badge: stats.pendingClaims > 0 ? `${stats.pendingClaims} Pending Claims` : "Claims Clear",
      badgeClass:
        stats.pendingClaims > 0
          ? "bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]"
          : "bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]",
      metrics: [
        {
          label: "Studios",
          value: stats.totalCompanies,
          numClass: "text-[#0f172a]",
          sub: `${stats.pendingClaims} Claim Requests`,
        },
        ...(isGeneralAdmin
          ? [
              {
                label: "Mail Logs",
                value: stats.sentMails,
                numClass: "text-[#047857]",
                sub: "Outreach & Alerts",
              },
              {
                label: "WA Logs",
                value: stats.sentWhatsapp,
                numClass: "text-[#0369a1]",
                sub: "Studio Dispatches",
              },
            ]
          : []),
      ],
      actions: [
        { label: "Manage Companies", href: "/admin/companies", primary: true },
        ...(isGeneralAdmin
          ? [
              { label: "Dispatched Mails", href: "/admin/mails" },
              { label: "Dispatched WhatsApp", href: "/admin/whatsapp" },
            ]
          : []),
      ],
    },
    ...(isCEO
      ? [
          {
            id: "users",
            title: "Users & Verifications",
            subtitle: "Registered accounts, staff roles, email & WhatsApp phone verifications",
            badge:
              stats.pendingPhoneVerifications > 0
                ? `${stats.pendingPhoneVerifications} Phone Pending`
                : "All Verified",
            badgeClass:
              stats.pendingPhoneVerifications > 0
                ? "bg-[#ffedd5] text-[#9a3412] border border-[#fdba74]"
                : "bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]",
            metrics: [
              {
                label: "Total Users",
                value: stats.totalUsers,
                numClass: "text-[#0f172a]",
                sub: `${stats.staffCount} Admins & Staff`,
              },
              {
                label: "Verified",
                value: stats.verifiedUsers,
                numClass: "text-[#047857]",
                sub: "Email / WhatsApp",
              },
              {
                label: "Pending WA",
                value: stats.pendingPhoneVerifications,
                numClass: "text-[#b45309]",
                sub: "Awaiting Verification",
              },
            ],
            actions: [
              { label: "Manage Users", href: "/admin/users", primary: true },
              { label: "Levels & Verifications", href: "/admin/users?tab=verification" },
            ],
          },
        ]
      : []),
    {
      id: "growth",
      title: isCeoOrSuper ? "Growth, SEO & Subscriptions" : "Analytics",
      subtitle: isCeoOrSuper
        ? "City/State SEO landing pages, WhatsApp alert channels & traffic analytics"
        : "Job board traffic, search queries & performance insights",
      badge: isCeoOrSuper ? "Auto-SEO Active" : "Live Tracking",
      badgeClass: "bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]",
      metrics: [
        ...(isCeoOrSuper
          ? [
              {
                label: "Subscribers",
                value: stats.subscribersCount,
                numClass: "text-[#047857]",
                sub: "Job Alert Signups",
              },
              {
                label: "SEO Pages",
                value: "Auto",
                numClass: "text-[#0f172a]",
                sub: "5+ Jobs City/State Rule",
              },
            ]
          : []),
        {
          label: "Analytics",
          value: "Live",
          numClass: "text-[#4338ca]",
          sub: "Traffic & Clicks",
        },
      ],
      actions: [
        ...(isCeoOrSuper
          ? [{ label: "Subscriptions & SEO", href: "/admin/subscriptions", primary: true }]
          : []),
        { label: "Analytics", href: "/admin/analytics", primary: !isCeoOrSuper },
      ],
    },
    {
      id: "ops",
      title: isGeneralAdmin ? "Team Ops, Feed & Contact" : "Team Ops & News Feed",
      subtitle: isGeneralAdmin
        ? "Monthly admin payouts, news feed approvals & visitor contact inquiries"
        : "Your monthly activity, posted jobs & news feed approvals",
      badge: isGeneralAdmin
        ? stats.unreadInquiries > 0
          ? `${stats.unreadInquiries} Unread Inquiries`
          : "0 Unread Inquiries"
        : "Active",
      badgeClass:
        isGeneralAdmin && stats.unreadInquiries > 0
          ? "bg-[#fee2e2] text-[#991b1b] border border-[#fca5a5]"
          : "bg-[#e2e8f0] text-[#334155] border border-[#cbd5e1]",
      metrics: [
        {
          label: isCEO ? "Payouts" : "My Activity",
          value: "Monthly",
          numClass: "text-[#0f172a]",
          sub: "Jobs + Job Forms",
        },
        ...(isGeneralAdmin
          ? [
              {
                label: "Unread",
                value: stats.unreadInquiries,
                numClass: stats.unreadInquiries > 0 ? "text-[#b91c1c]" : "text-[#0f172a]",
                sub: `${stats.totalInquiries} Total Inquiries`,
              },
            ]
          : []),
        {
          label: "News Feed",
          value: "Live",
          numClass: "text-[#047857]",
          sub: "Submissions & Approvals",
        },
      ],
      actions: [
        { label: "Admin Activity", href: "/admin/activity", primary: true },
        { label: "News Feed", href: "/admin/news-feed" },
        ...(isGeneralAdmin ? [{ label: "Contact Inbox", href: "/admin/contact" }] : []),
      ],
    },
    ...(isGeneralAdmin
      ? [
          {
            id: "database",
            title: isCEO ? "Database & Institutions" : isCeoOrSuper ? "Resources & Institutions" : "Exam Resources",
            subtitle: isCEO
              ? "Architecture catalog, practice quizzes, exam resources & COA colleges"
              : isCeoOrSuper
              ? "Exam study resources & COA institutions directory"
              : "Exam study resources & materials",
            badge: "Directory Live",
            badgeClass: "bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]",
            metrics: [
              ...(isCEO
                ? [
                    {
                      label: "Catalog",
                      value: stats.catalogCount,
                      numClass: "text-[#0f172a]",
                      sub: "Materials & Entries",
                    },
                    {
                      label: "Quizzes",
                      value: stats.quizzesCount,
                      numClass: "text-[#4338ca]",
                      sub: "Practice Assessments",
                    },
                  ]
                : []),
              ...(isCeoOrSuper
                ? [
                    {
                      label: "COA Colleges",
                      value: stats.institutionsCount,
                      numClass: "text-[#047857]",
                      sub: "Institutions Listed",
                    },
                  ]
                : [
                    {
                      label: "Resources",
                      value: "Live",
                      numClass: "text-[#0f172a]",
                      sub: "Study Materials",
                    },
                  ]),
            ],
            actions: [
              ...(isCEO
                ? [
                    { label: "Architecture Catalog", href: "/admin/catalog", primary: true },
                    { label: "Manage Quizzes", href: "/admin/quizzes" },
                  ]
                : []),
              { label: "Exam Resources", href: "/admin/resources", primary: !isCEO },
              ...(isCeoOrSuper ? [{ label: "Institutions", href: "/admin/institutions" }] : []),
            ],
          },
        ]
      : []),
  ];

  return (
    <div className="p-5 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#cbd5e1]">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0f172a]">Admin Overview</h1>
          <p className="text-sm text-[#475569] mt-1">
            Platform-wide sections organized by topic. Buttons open each workspace in a new tab.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchOverviewCounts(userRole, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#0f172a] text-xs font-bold hover:border-[#0f172a] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>

          <a
            href="/admin/add-job"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0f172a] text-[#f8fafc] text-xs font-bold hover:bg-[#1e293b] transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Add New Job</span>
            <ExternalLink className="w-3 h-3 opacity-75" />
          </a>
        </div>
      </div>

      {/* Topic Jump Bar */}
      <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs">
        {topics.map((t, idx) => (
          <a
            key={t.id}
            href={`#band-${t.id}`}
            className="px-3 py-1.5 rounded-lg bg-[#eef2f6] border border-[#cbd5e1] text-[#0f172a] font-bold hover:border-[#0f172a] transition-colors"
          >
            0{idx + 1}. {t.title}
          </a>
        ))}
      </div>

      {/* Horizontal Topic Bands (Option B) */}
      <div className="space-y-4">
        {topics.map((t, idx) => (
          <section
            key={t.id}
            id={`band-${t.id}`}
            className="p-5 rounded-2xl bg-[#f8fafc] border border-[#cbd5e1] grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
          >
            <div className="lg:col-span-4 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-[#64748b]">0{idx + 1}</span>
                <h2 className="text-lg font-extrabold tracking-tight text-[#0f172a]">{t.title}</h2>
              </div>
              <p className="text-xs text-[#475569]">{t.subtitle}</p>
              <div className="pt-1">
                <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-full ${t.badgeClass}`}>
                  {t.badge}
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 gap-3">
              {t.metrics.map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-[#eef2f6] border border-[#cbd5e1]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569] truncate">
                    {m.label}
                  </div>
                  <div className={`text-2xl font-extrabold tracking-tight tabular-nums mt-1 ${m.numClass}`}>
                    {m.value}
                  </div>
                  <div className="text-[11px] text-[#475569] mt-0.5 truncate">{m.sub}</div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-3 flex flex-wrap lg:justify-end gap-2">
              {t.actions.map((a) => (
                <a
                  key={a.label}
                  href={a.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                    a.primary
                      ? "bg-[#0f172a] text-[#f8fafc] hover:bg-[#1e293b]"
                      : "bg-[#eef2f6] border border-[#cbd5e1] text-[#0f172a] hover:border-[#0f172a]"
                  }`}
                >
                  <span>{a.label}</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
