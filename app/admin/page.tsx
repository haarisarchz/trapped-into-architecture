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
    expiredJobs: 0,
    draftsCount: 0,
    scheduledCount: 0,
    pendingSubmissions: 0,

    totalInternships: 0,
    activeInternships: 0,
    outdatedInternships: 0,
    expiredInternships: 0,

    totalCompanies: 0,
    companyDomainEmails: 0,
    companyGmailEmails: 0,
    companyWithWhatsapp: 0,
    pendingClaims: 0,
    sentMails: 0,
    sentWhatsapp: 0,

    totalUsers: 0,
    staffCount: 0,
    verifiedUsers: 0,
    pendingPhoneVerifications: 0,

    unreadInquiries: 0,
    totalInquiries: 0,
    newsFeedCount: 0,

    catalogCount: 0,
    quizzesCount: 0,
    institutionsCount: 0,
    resourcesCount: 0,
    subscribersCount: 0,
  });

  const fetchOverviewCounts = useCallback(
    async (roleOverride?: string, isManual = false) => {
      const activeRole = roleOverride || userRole;
      if (!activeRole) return;
      const isCEO = activeRole === "ceo";
      const isCeoOrSuper = activeRole === "ceo" || activeRole === "superadmin";
      const isGeneralAdmin =
        activeRole === "ceo" || activeRole === "superadmin" || activeRole === "admin";

      if (isManual) setRefreshing(true);
      try {
        const todayStr = new Date().toISOString().split("T")[0];
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

        const [
          jobsRes,
          companiesRes,
          claimsRes,
          inquiriesRes,
          profilesRes,
          newsFeedRes,
          catalogRes,
          quizzesRes,
          institutionsRes,
          resourcesRes,
          subsRes,
        ] = await Promise.all([
          supabase.from("jobs").select("*"),
          supabase.from("companies").select("email, whatsapp, phone, status"),
          supabase
            .from("company_claim_requests")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending"),
          isGeneralAdmin
            ? supabase.from("contact_inquiries").select("id, subject, is_read")
            : Promise.resolve({ data: [] as any[] }),
          isCeoOrSuper
            ? supabase.from("profiles").select("role, phone, phone_verified, verified")
            : Promise.resolve({ data: [] as any[] }),
          supabase.from("news_feed_posts").select("id", { count: "exact", head: true }),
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
            ? supabase.from("exam_resources").select("id", { count: "exact", head: true })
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
        let pendingSubmissions = 0;

        (jobsRes.data || []).forEach((job: any) => {
          const status = (job.status || "").toLowerCase();
          if (status === "trash") return;
          if (status === "pending_review") {
            pendingSubmissions++;
            return;
          }
          if (status === "draft") {
            draftsCount++;
            return;
          }
          if (status === "scheduled") {
            scheduledCount++;
            return;
          }
          if (status !== "published") return;

          const isIntern =
            (job.employment_type || "").toLowerCase().includes("intern") ||
            (job.position || "").toLowerCase().includes("intern") ||
            (job.category || "").toLowerCase().includes("intern");
          const isExpired = Boolean(job.post_expiry_date && job.post_expiry_date < todayStr);
          const isOutdated =
            !isExpired && Boolean(job.posted_date && new Date(job.posted_date) < thirtyDaysAgo);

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

        let sentMails = 0;
        let sentWhatsapp = 0;
        let unreadInquiries = 0;
        let totalInquiries = 0;

        (inquiriesRes.data || []).forEach((item: any) => {
          const subj = (item.subject || "").toUpperCase();
          if (subj.includes("WHATSAPP")) {
            sentWhatsapp++;
          } else if (
            subj.includes("OUTREACH") ||
            subj.includes("COMPANY_JOB_EMAIL") ||
            subj.includes("VERIFICATION") ||
            subj.includes("DIRECT")
          ) {
            sentMails++;
          } else if (!subj.includes("NEW_USER_REGISTERED")) {
            totalInquiries++;
            if (!item.is_read) unreadInquiries++;
          }
        });

        const profiles = profilesRes.data || [];
        const staffCount = profiles.filter((p: any) =>
          ["superadmin", "admin", "ceo", "jobadmin"].includes(
            (p.role || "").toLowerCase().replace(/[\s_]+/g, "")
          )
        ).length;
        const verifiedUsers = profiles.filter((p: any) => p.verified || p.phone_verified).length;
        const pendingPhoneVerifications = profiles.filter(
          (p: any) => p.phone && !p.phone_verified
        ).length;

        let totalCompanies = 0;
        let companyDomainEmails = 0;
        let companyGmailEmails = 0;
        let companyWithWhatsapp = 0;

        (companiesRes.data || []).forEach((c: any) => {
          if (c.status === "pending_verification" || c.status === "trash") return;
          totalCompanies++;
          const emailStr = (c.email || "").trim().toLowerCase();
          if (emailStr) {
            if (emailStr.endsWith("@gmail.com") || emailStr.endsWith("@googlemail.com")) {
              companyGmailEmails++;
            } else {
              companyDomainEmails++;
            }
          }
          if ((c.whatsapp || c.phone || "").replace(/\D/g, "").length >= 7) {
            companyWithWhatsapp++;
          }
        });

        setStats({
          totalJobs: activeJobs + outdatedJobs + expiredJobs + draftsCount + scheduledCount,
          activeJobs,
          outdatedJobs,
          expiredJobs,
          draftsCount,
          scheduledCount,
          pendingSubmissions,

          totalInternships: activeInternships + outdatedInternships + expiredInternships,
          activeInternships,
          outdatedInternships,
          expiredInternships,

          totalCompanies,
          companyDomainEmails,
          companyGmailEmails,
          companyWithWhatsapp,
          pendingClaims: claimsRes.count || 0,
          sentMails,
          sentWhatsapp,

          totalUsers: profiles.length,
          staffCount,
          verifiedUsers,
          pendingPhoneVerifications,

          unreadInquiries,
          totalInquiries,
          newsFeedCount: newsFeedRes.count || 0,

          catalogCount: catalogRes.count || 0,
          quizzesCount: quizzesRes.count || 0,
          institutionsCount: institutionsRes.count || 0,
          resourcesCount: resourcesRes.count || 0,
          subscribersCount: subsRes.count || 0,
        });
      } catch (err) {
        console.error("Failed to fetch admin overview counts:", err);
      } finally {
        if (isManual) setRefreshing(false);
      }
    },
    [userRole]
  );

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
  const isGeneralAdmin =
    userRole === "ceo" || userRole === "superadmin" || userRole === "admin";

  const topics: TopicBand[] = [
    {
      id: "jobs",
      title: "Jobs",
      subtitle: "Architecture jobs, drafts, scheduled posts & employer submissions",
      badge:
        stats.pendingSubmissions > 0
          ? `${stats.pendingSubmissions} Submissions Pending`
          : stats.draftsCount > 0
          ? `${stats.draftsCount} Drafts Saved`
          : "All Clear",
      badgeClass:
        stats.pendingSubmissions > 0 || stats.draftsCount > 0
          ? "bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]"
          : "bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]",
      metrics: [
        {
          label: "Total Jobs",
          value: stats.totalJobs,
          numClass: "text-[#0f172a]",
          sub: `${stats.expiredJobs} Expired`,
        },
        {
          label: "Active / Out",
          value: `${stats.activeJobs} / ${stats.outdatedJobs}`,
          numClass: "text-[#047857]",
          sub: "<30d / >30d",
        },
        {
          label: "Drafts / Sched",
          value: `${stats.draftsCount} / ${stats.scheduledCount}`,
          numClass: "text-[#b45309]",
          sub: `${stats.pendingSubmissions} Submissions`,
        },
      ],
      actions: [
        { label: "Manage Jobs", href: "/admin/jobs", primary: true },
        { label: "+ Add New Job", href: "/admin/add-job" },
        { label: "Submissions", href: "/admin/jobs?tab=submissions" },
      ],
    },
    {
      id: "internships",
      title: "Internships",
      subtitle: "Architecture internship openings across active, outdated & expired stages",
      badge: `${stats.activeInternships} Active`,
      badgeClass: "bg-[#e0e7ff] text-[#3730a3] border border-[#a5b4fc]",
      metrics: [
        {
          label: "Total Interns",
          value: stats.totalInternships,
          numClass: "text-[#3730a3]",
          sub: "All Published",
        },
        {
          label: "Active",
          value: stats.activeInternships,
          numClass: "text-[#047857]",
          sub: "< 30 days",
        },
        {
          label: "Outdated / Exp",
          value: `${stats.outdatedInternships} / ${stats.expiredInternships}`,
          numClass: "text-[#b45309]",
          sub: ">30d / Deadline",
        },
      ],
      actions: [
        { label: "Manage Internships", href: "/admin/jobs?type=internship", primary: true },
        { label: "+ Add New Job", href: "/admin/add-job" },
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
        {
          label: "With Email",
          value: stats.companyDomainEmails + stats.companyGmailEmails,
          numClass: "text-[#047857]",
          sub: `${stats.companyDomainEmails} Domain · ${stats.companyGmailEmails} Gmail`,
        },
        {
          label: "WA / Phone",
          value: stats.companyWithWhatsapp,
          numClass: "text-[#0369a1]",
          sub: isGeneralAdmin ? `${stats.sentMails} Mails · ${stats.sentWhatsapp} WA` : "Direct Contact",
        },
      ],
      actions: [
        { label: "Manage Companies", href: "/admin/companies", primary: true },
        ...(stats.pendingClaims > 0
          ? [{ label: `Claims Queue (${stats.pendingClaims})`, href: "/admin/companies?tab=claims" }]
          : []),
        ...(isGeneralAdmin
          ? [
              { label: "Dispatched Mails", href: "/admin/mails" },
              { label: "Dispatched WhatsApp", href: "/admin/whatsapp" },
            ]
          : []),
      ],
    },
    ...(isCeoOrSuper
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
      title: isCeoOrSuper ? "Subscriptions, SEO & Analytics" : "Analytics",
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
      title: isGeneralAdmin ? "Team Activity, News Feed & Contact" : "Team Activity & News Feed",
      subtitle: isGeneralAdmin
        ? "Monthly admin payouts, news feed posts & visitor contact inquiries"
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
        {
          label: "News Feed",
          value: stats.newsFeedCount,
          numClass: "text-[#047857]",
          sub: "Total Feed Posts",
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
      ],
      actions: [
        { label: "Admin Activity", href: "/admin/activity", primary: true },
        { label: "News Feed", href: "/admin/news-feed" },
        ...(isGeneralAdmin ? [{ label: "Contact & Messages", href: "/admin/contact" }] : []),
      ],
    },
    ...(isCeoOrSuper
      ? [
          {
            id: "database",
            title: "Quizzes, Institutions, Exam Resources & Catalog",
            subtitle: isCEO
              ? "Monitor quizzes, COA institutions, exam study resources & architecture catalog"
              : "Monitor COA institutions & exam study resources",
            badge: "Directory Live",
            badgeClass: "bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]",
            metrics: [
              ...(isCEO
                ? [
                    {
                      label: "Quizzes",
                      value: stats.quizzesCount,
                      numClass: "text-[#4338ca]",
                      sub: "Practice Quizzes",
                    },
                    {
                      label: "Catalog",
                      value: stats.catalogCount,
                      numClass: "text-[#0f172a]",
                      sub: "Materials & Entries",
                    },
                  ]
                : []),
              {
                label: "Institutions",
                value: stats.institutionsCount,
                numClass: "text-[#047857]",
                sub: "COA Colleges",
              },
              {
                label: "Resources",
                value: stats.resourcesCount,
                numClass: "text-[#0369a1]",
                sub: "Exam Prep Guides",
              },
            ],
            actions: [
              ...(isCEO
                ? [
                    { label: "Manage Quizzes", href: "/admin/quizzes", primary: true },
                    { label: "Architecture Catalog", href: "/admin/catalog" },
                  ]
                : []),
              { label: "Institutions", href: "/admin/institutions", primary: !isCEO },
              { label: "Exam Resources", href: "/admin/resources" },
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
            Monitor every accessible platform section in one place. Buttons open each workspace in a new tab.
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

            <div
              className={`lg:col-span-5 grid gap-3 ${
                t.metrics.length === 4
                  ? "grid-cols-2 sm:grid-cols-4"
                  : t.metrics.length === 2
                  ? "grid-cols-2"
                  : t.metrics.length === 1
                  ? "grid-cols-1"
                  : "grid-cols-3"
              }`}
            >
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
