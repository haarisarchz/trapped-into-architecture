"use client";

import React, { useMemo, useState } from "react";
import SectionAnalyticsShell, { StatBarList } from "./SectionAnalyticsShell";

export default function ButtonsAndInquiriesTab({
  siteInspection,
  conversions,
  verificationStats,
  onBackToOverview,
}: {
  siteInspection: any;
  conversions: any;
  verificationStats?: {
    phoneRequests?: number;
    phonesVerifiedTotal?: number;
    phonesVerifiedPeriod?: number;
    emailsVerifiedPeriod?: number;
  };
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
  const vStats = verificationStats || {};

  const funnels = conversions?.funnels || {};
  const postJob = funnels.postJob || {};
  const subs = funnels.subscriptions || {};

  const totalServiceSubmits = useMemo(
    () => (contactServices.services || []).reduce((sum: number, s: any) => sum + Number(s.formSubmits || 0), 0),
    [contactServices.services]
  );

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
      title="Buttons, Actions & Inquiries (Group-Wise Summary)"
      subtitle="Clear group-wise totals: Job Posting flow, Phone & Email verifications, Studio Claims, Contact Services, Alerts & Site Navigation"
      areaName="Buttons & Inquiries"
      siteInspection={siteInspection}
      onBackToOverview={onBackToOverview}
    >
      {/* 1. GROUP-WISE SUMMARY CARDS */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-[#14171d] px-4 py-3 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-gray-100">📊 Group-Wise Actions &amp; Verifications</h3>
            <p className="text-xs text-gray-300 mt-0.5">
              Grouped outcomes for job posting scripts, phone/email verifications, studio onboarding, inquiries &amp; navigation
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-100">
            {summary.totalTrackedEvents || 0} tracked UI clicks
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Group 1: Job Posting Group */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase">📌 Job Posting Group</p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">{postJob.published || 0}</span>
                <span className="text-xs text-gray-600">jobs published</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">{postJob.blockedUnauth || 0} login gate</span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">{postJob.blockedTier || 0} tier gate</span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">{postJob.blockedNoCompany || 0} no studio</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">{postJob.formUnlocked || 0} unlocked</span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex justify-between">
              <span>{postJob.totalInterest || 0} button clicks · {postJob.submits || 0} submits</span>
              <span className="font-mono font-semibold text-gray-900">{postJob.dropOffRate || 0}% drop</span>
            </div>
          </div>

          {/* Group 2: Phone & Email Verifications */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase">📱 Phone &amp; Email Verifications</p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">{vStats.phonesVerifiedPeriod || 0}</span>
                <span className="text-xs text-gray-600">phones verified in period</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {vStats.phonesVerifiedTotal || 0} total verified phones
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">
                  {vStats.phoneRequests || 0} OTP / verification requests
                </span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex justify-between">
              <span>Verified studio emails (period)</span>
              <span className="font-mono font-semibold text-gray-900">{vStats.emailsVerifiedPeriod || 0}</span>
            </div>
          </div>

          {/* Group 3: Practice & Studio Claims */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase">🏢 Practice &amp; Studio Claims</p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">
                  {(claimStudio.verifiedCount || 0) + (registerPractice.createdCount || 0)}
                </span>
                <span className="text-xs text-gray-600">claimed / registered</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">{claimStudio.verifiedCount || 0} studio claims</span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">{registerPractice.createdCount || 0} practices registered</span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">{claimStudio.loggedOutPrompts || 0} auth prompt</span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
              Claim clicks: {claimStudio.claimClicks || 0} · Register views: {registerPractice.pageViews || 0}
            </div>
          </div>

          {/* Group 4: Contact Services & Admin Chat */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase">📞 Contact Services &amp; Admin Chat</p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">
                  {totalServiceSubmits +
                    (contactServices.directMailClicks || 0) +
                    (contactServices.directPhoneClicks || 0) +
                    (contactServices.directWhatsAppClicks || 0) +
                    (community.chatOpens || 0)}
                </span>
                <span className="text-xs text-gray-600">inquiries &amp; direct contacts</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-2.5 text-xs text-gray-700 font-mono">
                <span>📋 {totalServiceSubmits} forms</span>
                <span>✉️ {contactServices.directMailClicks || 0}</span>
                <span>📞 {contactServices.directPhoneClicks || 0}</span>
                <span>💬 {contactServices.directWhatsAppClicks || 0} WA</span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600">
              Admin Chat: {community.chatOpens || 0} opens · {community.chatLeads || 0} leads · {community.chatMessages || 0} msgs
            </div>
          </div>

          {/* Group 5: Job Alerts & Navigation */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between md:col-span-2 lg:col-span-2">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase">🔔 Job Alerts &amp; Site Navigation Group</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-2.5 text-xs">
                <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                  <p className="text-gray-500">Subscribers</p>
                  <p className="text-lg font-semibold font-mono text-gray-900">{subs.completedSubscriptions || 0}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                  <p className="text-gray-500">Navbar Clicks</p>
                  <p className="text-lg font-semibold font-mono text-gray-900">{summary.navClicks || 0}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                  <p className="text-gray-500">Footer Links</p>
                  <p className="text-lg font-semibold font-mono text-gray-900">{summary.footerClicks || 0}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                  <p className="text-gray-500">Home CTAs</p>
                  <p className="text-lg font-semibold font-mono text-gray-900">{summary.homeCtaClicks || 0}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                  <p className="text-gray-500">Portfolio &amp; Social</p>
                  <p className="text-lg font-semibold font-mono text-gray-900">
                    {(summary.outboundClicks || 0) + (summary.portfolioClicks || 0)}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex flex-wrap justify-between gap-2">
              <span>Alert clicks: {subs.alertClicks || 0} · Alert cards: {community.alertCardClicks || 0}</span>
              <span>Portfolio builder clicks: {summary.portfolioClicks || 0}</span>
            </div>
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
