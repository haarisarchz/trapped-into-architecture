"use client";

import React, { useMemo, useState } from "react";
import SectionAnalyticsShell, { StatBarList } from "./SectionAnalyticsShell";

export default function ButtonsAndInquiriesTab({
  siteInspection,
  conversions,
  onBackToOverview,
}: {
  siteInspection: any;
  conversions: any;
  onBackToOverview: () => void;
}) {
  const [navFilter, setNavFilter] = useState<"all" | "desktop" | "mobile">("all");

  const summary = siteInspection?.summary || {};
  const navbarBreakdown = siteInspection?.navbarBreakdown || [];
  const footerBreakdown = siteInspection?.footerBreakdown || [];
  const homeCtaBreakdown = siteInspection?.homeCtaBreakdown || [];
  const outboundBreakdown = siteInspection?.outboundBreakdown || [];
  const contactServices = siteInspection?.contactServices || {};
  const registerPractice = siteInspection?.registerPracticeFunnel || {};
  const claimStudio = siteInspection?.claimStudioFunnel || {};
  const community = siteInspection?.chatAndCommunity || {};

  const funnels = conversions?.funnels || {};
  const postJob = funnels.postJob || {};
  const subs = funnels.subscriptions || {};

  const filteredNavItems = useMemo(() => {
    return (navbarBreakdown || [])
      .map((item: any) => ({
        ...item,
        displayCount:
          navFilter === "desktop" ? item.desktop : navFilter === "mobile" ? item.mobile : item.total,
      }))
      .filter((i: any) => i.displayCount > 0)
      .sort((a: any, b: any) => b.displayCount - a.displayCount);
  }, [navbarBreakdown, navFilter]);

  return (
    <SectionAnalyticsShell
      emoji="🖱️"
      title="Buttons, Navigation & Inquiries"
      subtitle="Post a Job gates, Job Alerts, Contact & Services, Practice/Claim CTAs, Navbar, Footer & Outbound clicks"
      areaName="Buttons & Inquiries"
      siteInspection={siteInspection}
      onBackToOverview={onBackToOverview}
    >
      {/* 1. CONVERSION BUTTONS & GATES */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Post a Job Funnel */}
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase">📌 Post a Job Funnel</p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-semibold font-mono text-gray-900">{postJob.published || 0}</span>
              <span className="text-xs text-gray-600">published</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-800">{postJob.blockedUnauth || 0} unauth</span>
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-800">{postJob.blockedTier || 0} tier gate</span>
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-800">{postJob.blockedNoCompany || 0} no studio</span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">{postJob.formUnlocked || 0} unlocked</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex justify-between">
            <span>{postJob.totalInterest || 0} clicks · {postJob.submits || 0} submits</span>
            <span className="font-mono font-semibold text-gray-900">{postJob.dropOffRate || 0}% drop</span>
          </div>
        </div>

        {/* Job Alerts & Subscriptions */}
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase">🔔 Alerts &amp; Subscriptions</p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-semibold font-mono text-gray-900">{subs.completedSubscriptions || 0}</span>
              <span className="text-xs text-gray-600">subscribers</span>
            </div>
            <div className="mt-2.5 text-xs text-gray-600">
              Alert card clicks: <span className="font-mono font-semibold text-gray-900">{community.alertCardClicks || 0}</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex justify-between">
            <span>{subs.alertClicks || 0} subscribe clicks</span>
            <span className="font-mono font-semibold text-gray-900">{subs.dropOffRate || 0}% drop</span>
          </div>
        </div>

        {/* Claim & Register Practice CTAs */}
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase">🛡️ Studio Claim &amp; Register</p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-semibold font-mono text-gray-900">
                {(claimStudio.claimClicks || 0) + (registerPractice.pageViews || 0)}
              </span>
              <span className="text-xs text-gray-600">CTA interactions</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-800">{claimStudio.verifiedCount || 0} claimed</span>
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-800">{registerPractice.createdCount || 0} registered</span>
              <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-800">{claimStudio.loggedOutPrompts || 0} auth prompt</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
            Silver gate: {registerPractice.tierBlocked || 0} · Dup firm: {registerPractice.duplicateMatch || 0}
          </div>
        </div>

        {/* Direct Contacts & Chat */}
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase">💬 Contact &amp; Admin Chat</p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-semibold font-mono text-gray-900">
                {(contactServices.directMailClicks || 0) +
                  (contactServices.directPhoneClicks || 0) +
                  (contactServices.directWhatsAppClicks || 0) +
                  (community.chatOpens || 0)}
              </span>
              <span className="text-xs text-gray-600">direct touchpoints</span>
            </div>
            <div className="flex flex-wrap gap-2 mt-2.5 text-xs text-gray-700 font-mono">
              <span>✉️ {contactServices.directMailClicks || 0}</span>
              <span>📞 {contactServices.directPhoneClicks || 0}</span>
              <span>💬 {contactServices.directWhatsAppClicks || 0} WA</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
            Chat opens: {community.chatOpens || 0} · Leads: {community.chatLeads || 0} · Msgs: {community.chatMessages || 0}
          </div>
        </div>
      </div>

      {/* 2. SERVICE INQUIRIES BREAKDOWN */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">📋 Contact &amp; Service Inquiry Flows</h3>
            <p className="text-xs text-gray-500 mt-0.5">Feature Job, Spotlight Studio, Portfolio Critique, Software Tutor &amp; Freelance inquiries</p>
          </div>
          <span className="text-xs font-mono text-gray-600">{(contactServices.services || []).length} active services</span>
        </div>
        <div className="p-4">
          {(contactServices.services || []).length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-4">
              No service inquiry submissions logged in this period yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {contactServices.services.map((svc: any) => (
                <div key={svc.service} className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs">
                  <p className="font-semibold text-gray-900 truncate capitalize">{String(svc.service).replace(/-/g, " ")}</p>
                  <p className="text-lg font-semibold font-mono text-gray-900 mt-0.5">{svc.formSubmits}</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {svc.ctaClicks} CTA · {svc.formOpens} form opens
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. TOP NAVBAR, FOOTER, HOMEPAGE CTAS & OUTBOUND LINKS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">🧭 Top Navbar Clicks ({summary.navClicks || 0})</h3>
              <p className="text-xs text-gray-500 mt-0.5">Desktop vs Mobile menu links</p>
            </div>
            <div className="flex bg-white border border-gray-300 p-0.5 rounded-lg text-xs">
              {(["all", "desktop", "mobile"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setNavFilter(mode)}
                  className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                    navFilter === mode ? "bg-gray-900 text-white" : "text-gray-600 hover:text-black"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div className="p-4">
            <StatBarList
              items={filteredNavItems}
              labelKey="label"
              countKey="displayCount"
              emptyText="No navbar clicks tracked in this period yet."
              barColor="bg-gray-900"
              renderSub={(item) => (
                <span className="text-[11px] text-gray-500 font-mono">
                  Laptop: {item.desktop || 0} · Mobile: {item.mobile || 0}
                </span>
              )}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">🦶 Bottom Footer Links ({summary.footerClicks || 0})</h3>
              <p className="text-xs text-gray-500 mt-0.5">Links clicked in the footer section</p>
            </div>
          </div>
          <div className="p-4">
            <StatBarList
              items={footerBreakdown}
              labelKey="label"
              countKey="total"
              emptyText="No footer link clicks tracked yet."
              barColor="bg-gray-700"
              renderSub={(item) =>
                item.targetPath ? <span className="text-[11px] text-gray-500 font-mono">{item.targetPath}</span> : null
              }
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">🏠 Homepage Buttons &amp; Cards ({summary.homeCtaClicks || 0})</h3>
              <p className="text-xs text-gray-500 mt-0.5">Hero buttons, quick cards &amp; homepage service links</p>
            </div>
          </div>
          <div className="p-4">
            <StatBarList
              items={homeCtaBreakdown}
              labelKey="label"
              countKey="total"
              emptyText="No homepage button clicks recorded yet."
              barColor="bg-gray-900"
              renderSub={(item) =>
                item.targetPath ? <span className="text-[11px] text-gray-500 font-mono">→ {item.targetPath}</span> : null
              }
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
          <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                ↗ External &amp; Portfolio Builder ({summary.outboundClicks || 0})
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Social channels + {summary.portfolioClicks || 0} Portfolio Builder clicks
              </p>
            </div>
          </div>
          <div className="p-4">
            <StatBarList
              items={outboundBreakdown}
              labelKey="label"
              countKey="total"
              emptyText="No external link clicks recorded yet."
              barColor="bg-gray-700"
              renderSub={(item) => <span className="text-[11px] text-gray-500">{item.source}</span>}
            />
          </div>
        </div>
      </div>
    </SectionAnalyticsShell>
  );
}
