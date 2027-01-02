"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import AdminRouteGuard, { getAdminAuthHeaders } from "@/components/admin/AdminRouteGuard";
import ContentStudioPanel from "@/components/admin/ContentStudioPanel";
import SeoPagesDirectory from "@/components/admin/SeoPagesDirectory";
import SocialAutomationPanel from "@/components/admin/SocialAutomationPanel";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import {
  ArrowLeft,
  BellRing,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  RefreshCw,
  Rocket,
  Share2,
  Sparkles,
} from "lucide-react";

type PostKey = "whatsappJobsPost" | "quizSocialPost" | "linkedinPost" | "communityPost";
type GrowthTab = "autopilot" | "content" | "social" | "seo";

function AdminGrowthHubInner() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("tab");
  const resolvedInitial: GrowthTab =
    initialParam === "content" || initialParam === "seo" || initialParam === "social" ? initialParam : "autopilot";

  const [activeTab, setActiveTab] = useState<GrowthTab>(resolvedInitial);
  useEffect(() => {
    if (initialParam === "content" || initialParam === "seo" || initialParam === "autopilot" || initialParam === "social") {
      setActiveTab(initialParam);
    }
  }, [initialParam]);

  const selectTab = (tab: GrowthTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const nextUrl = tab === "autopilot" ? "/admin/growth" : `/admin/growth?tab=${tab}`;
      window.history.replaceState(null, "", nextUrl);
    }
  };

  const swipeHandlers = useSwipeTabs({
    tabs: ["autopilot", "content", "social", "seo"] as const,
    activeTab,
    onChangeTab: selectTab,
  });

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [posts, setPosts] = useState<Record<PostKey, string>>({
    whatsappJobsPost: "",
    quizSocialPost: "",
    linkedinPost: "",
    communityPost: "",
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string>("");
  const [pingingIndexNow, setPingingIndexNow] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);

  const loadKit = async () => {
    setLoading(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/growth-kit", { headers });
      const data = await res.json();
      if (data?.success) {
        setStats(data.stats);
        setPosts(data.posts);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadKit();
  }, []);

  const handleCopy = async (key: PostKey) => {
    try {
      await navigator.clipboard.writeText(posts[key]);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  const handleIndexNow = async () => {
    setPingingIndexNow(true);
    setActionMsg("");
    try {
      const res = await fetch("/api/admin/growth-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "indexnow" }),
      });
      const data = await res.json();
      setActionMsg(data.message || (data.success ? "IndexNow ping sent!" : "Failed to ping IndexNow."));
    } catch {
      setActionMsg("Failed to ping IndexNow.");
    }
    setPingingIndexNow(false);
  };

  const handleTestReminder = async () => {
    setSendingReminder(true);
    setActionMsg("");
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/growth-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ action: "send_ceo_reminder" }),
      });
      const data = await res.json();
      setActionMsg(data.message || "Reminder triggered.");
    } catch {
      setActionMsg("Failed to send reminder.");
    }
    setSendingReminder(false);
  };

  const cards: Array<{
    key: PostKey;
    title: string;
    subtitle: string;
    shareUrl?: (text: string) => string;
    shareLabel?: string;
  }> = [
    {
      key: "whatsappJobsPost",
      title: "1. Twice-Weekly Jobs Teaser (WhatsApp / Telegram)",
      subtitle: "Reminder sent twice a week (Tue & Fri at 7:30 PM IST) — drives direct clicks to /jobs",
      shareUrl: (t) => `https://wa.me/?text=${encodeURIComponent(t)}`,
      shareLabel: "Share on WhatsApp",
    },
    {
      key: "quizSocialPost",
      title: "2. Daily Quiz Challenge (Instagram / Shorts / WhatsApp)",
      subtitle: "Best posted at 5:30 PM IST — uses today's live quiz question",
      shareUrl: (t) => `https://wa.me/?text=${encodeURIComponent(t)}`,
      shareLabel: "Share on WhatsApp",
    },
    {
      key: "linkedinPost",
      title: "3. LinkedIn Firms & Diamond Architects Spotlight",
      subtitle: "Post 2x/week and tag the firms/architects so they repost to their network",
      shareUrl: (t) =>
        `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(t)}`,
      shareLabel: "Open LinkedIn Post",
    },
    {
      key: "communityPost",
      title: "4. Quora / Reddit / College Placement Reply",
      subtitle: "1-click copy for NATA, GATE AR, college comparisons & internship questions",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8" {...swipeHandlers}>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-black mb-2"
            >
              <ArrowLeft size={14} /> Back to Admin Dashboard
            </Link>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-3">
              <AdminQuickMenu />
              <Rocket size={22} className="text-amber-500" />
              Growth, Content &amp; SEO Hub
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Manage daily Growth Autopilot posts, Micro-Challenge Content Studio, and City &amp; State SEO landing pages in one place.
            </p>
          </div>
          {activeTab === "autopilot" && (
            <button
              type="button"
              onClick={loadKit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh Live Content
            </button>
          )}
        </div>

        {/* 3-Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => selectTab("autopilot")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer ${
              activeTab === "autopilot"
                ? "bg-black text-white shadow-xs"
                : "bg-white text-slate-600 hover:text-black border border-slate-200"
            }`}
          >
            <Rocket size={15} />
            <span>Growth Autopilot</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("content")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer ${
              activeTab === "content"
                ? "bg-black text-white shadow-xs"
                : "bg-white text-slate-600 hover:text-black border border-slate-200"
            }`}
          >
            <Sparkles size={15} />
            <span>Content Studio</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("social")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer ${
              activeTab === "social"
                ? "bg-black text-white shadow-xs"
                : "bg-white text-slate-600 hover:text-black border border-slate-200"
            }`}
          >
            <Share2 size={15} />
            <span>Social Automation</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("seo")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer ${
              activeTab === "seo"
                ? "bg-black text-white shadow-xs"
                : "bg-white text-slate-600 hover:text-black border border-slate-200"
            }`}
          >
            <MapPin size={15} />
            <span>City &amp; State SEO Pages</span>
          </button>
        </div>

        {/* TAB 1: GROWTH AUTOPILOT */}
        {activeTab === "autopilot" && (
          <div className="space-y-6">
            <div className="bg-zinc-900 text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-extrabold">Automatic Search Indexing &amp; CEO Push Reminders</p>
                <p className="text-xs text-zinc-300">
                  IndexNow automatically pings Bing &amp; ChatGPT when jobs or challenges are published. Your phone &amp; desktop receive reminders at <strong>5:30 PM IST daily</strong> (Quiz post) and <strong>Tue &amp; Fri at 7:30 PM IST</strong> (Jobs post).
                </p>
                {actionMsg && (
                  <p className="text-xs font-semibold text-amber-300 pt-1">{actionMsg}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={sendingReminder}
                  onClick={handleTestReminder}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  <BellRing size={14} />
                  {sendingReminder ? "Sending..." : "Send Reminder to My Devices"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <a
                href="https://search.google.com/search-console"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-700 hover:border-slate-400"
              >
                Google Search Console <ExternalLink size={12} />
              </a>
              <a
                href="https://www.bing.com/webmasters"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-700 hover:border-slate-400"
              >
                Bing Webmaster Tools <ExternalLink size={12} />
              </a>
              {stats && (
                <span className="text-slate-500 font-semibold ml-auto">
                  Live Data: {stats.activeJobsCount} active jobs • {stats.recent24hCount} in last 24h
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {cards.map((card) => (
                <div
                  key={card.key}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3 shadow-xs"
                >
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900">{card.title}</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">{card.subtitle}</p>
                  </div>
                  <textarea
                    value={posts[card.key]}
                    onChange={(e) =>
                      setPosts((prev) => ({ ...prev, [card.key]: e.target.value }))
                    }
                    rows={8}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-black"
                  />
                  <div className="flex flex-wrap items-center gap-2 mt-auto">
                    <button
                      type="button"
                      onClick={() => handleCopy(card.key)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
                    >
                      {copiedKey === card.key ? <Check size={14} /> : <Copy size={14} />}
                      {copiedKey === card.key ? "Copied!" : "1-Click Copy"}
                    </button>
                    {card.shareUrl && (
                      <a
                        href={card.shareUrl(posts[card.key])}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <Share2 size={14} />
                        {card.shareLabel}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: CONTENT STUDIO */}
        {activeTab === "content" && <ContentStudioPanel />}

        {/* TAB 3: SOCIAL AUTOMATION */}
        {activeTab === "social" && <SocialAutomationPanel />}

        {/* TAB 4: CITY & STATE SEO PAGES */}
        {activeTab === "seo" && <SeoPagesDirectory />}
      </div>
    </div>
  );
}

export default function AdminGrowthPage() {
  return (
    <AdminRouteGuard>
      <Suspense
        fallback={
          <div className="min-h-[50vh] flex items-center justify-center text-sm font-semibold text-slate-500">
            Loading Growth, Content &amp; SEO Hub...
          </div>
        }
      >
        <AdminGrowthHubInner />
      </Suspense>
    </AdminRouteGuard>
  );
}
