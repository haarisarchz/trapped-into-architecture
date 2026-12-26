"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import SectionAnalyticsShell, { StatBarList, HelpTip } from "./SectionAnalyticsShell";

export default function ButtonsAndInquiriesTab({
  siteInspection,
  conversions,
  verificationStats,
  utmCampaigns = [],
  utmAttributionBreakdown,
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
  utmCampaigns?: Array<{
    source: string;
    medium: string;
    campaign: string;
    clicks: number;
    rawPageViews?: number;
    category?: string;
    topPages?: Array<{ path: string; clicks: number }>;
  }>;
  utmAttributionBreakdown?: {
    outreach?: any[];
    aiReferrals?: any[];
    searchPartners?: any[];
  };
  onBackToOverview: () => void;
}) {
  const [navFilter, setNavFilter] = useState<"all" | "desktop" | "mobile">("all");
  const [showClickLogs, setShowClickLogs] = useState(false);

  const summary = siteInspection?.summary || {};
  const navbarBreakdown = siteInspection?.navbarBreakdown || [];
  const footerBreakdown = siteInspection?.footerBreakdown || [];
  const homeCtaBreakdown = siteInspection?.homeCtaBreakdown || [];
  const outboundBreakdown = siteInspection?.outboundBreakdown || [];
  const contactServices = siteInspection?.contactServices || {};
  const community = siteInspection?.chatAndCommunity || {};
  const vStats = verificationStats || {};

  const funnels = conversions?.funnels || {};
  const reg = funnels.registration || {};
  const postJob = funnels.postJob || {};
  const subs = funnels.subscriptions || {};
  const guestRegClicks = conversions?.guestRegisterClicks || 0;
  const guestPopupViews = conversions?.guestPopupViews || 0;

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
      title="Actions, Conversions & Inquiries"
      subtitle="Single home for Registration, Job Posting, Phone/Email Verifications, Service Inquiries, Alerts & Site Clicks"
      areaName="Buttons & Inquiries"
      siteInspection={siteInspection}
      onBackToOverview={onBackToOverview}
    >
      {/* 1. GROUP-WISE ACTION & CONVERSION CARDS (ZERO OVERLAP WITH OTHER TABS) */}
      <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
        <div className="bg-[#14171d] px-4 py-3 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-gray-100">📊 Group-Wise Actions &amp; Verifications</h3>
            <p className="text-xs text-gray-300 mt-0.5">
              Signups, job posting gates, phone/email verifications, service inquiries, chat &amp; job alerts
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-100">
            {summary.totalTrackedEvents || 0} tracked UI clicks
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Group 1: User Registration & Guest Prompts */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase flex items-center">
                <span>👤 User Registration Group</span>
                <HelpTip text="Candidates signing up via Register buttons or guest prompts on job actions." />
              </p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">{reg.actualProfiles || 0}</span>
                <span className="text-xs text-gray-600">accounts created</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">
                  {guestPopupViews} guest prompts shown
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {guestRegClicks} prompt clicks
                </span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex justify-between">
              <span>{reg.intentClicks || 0} intent · {reg.formSubmits || 0} submits</span>
              <span className="font-mono font-semibold text-gray-900">{reg.dropOffRate || 0}% drop</span>
            </div>
          </div>

          {/* Group 2: Job Posting Group */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase flex items-center">
                <span>📌 Job Posting Group</span>
                <HelpTip text="Employers clicking Post a Job and where they stop (login gate, Silver tier gate, or missing studio)." />
              </p>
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
              <span>{postJob.totalInterest || 0} clicks · {postJob.submits || 0} submits</span>
              <span className="font-mono font-semibold text-gray-900">{postJob.dropOffRate || 0}% drop</span>
            </div>
          </div>

          {/* Group 3: Phone & Email Verifications */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase flex items-center">
                <span>📱 Phone &amp; Email Verifications</span>
                <HelpTip text="Users who verified their phone numbers or studio emails via OTP in the selected period." />
              </p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">{vStats.phonesVerifiedPeriod || 0}</span>
                <span className="text-xs text-gray-600">phones verified in period</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {vStats.phonesVerifiedTotal || 0} total verified phones
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-800">
                  {vStats.phoneRequests || 0} requests
                </span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-600 flex justify-between">
              <span>Verified studio emails (period)</span>
              <span className="font-mono font-semibold text-gray-900">{vStats.emailsVerifiedPeriod || 0}</span>
            </div>
          </div>

          {/* Group 4: Contact Services & Admin Chat */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase flex items-center">
                <span>📞 Contact Services &amp; Admin Chat</span>
                <HelpTip text="Service inquiries (Feature Job, Spotlight Studio, Critique, etc.) plus direct email, phone, WhatsApp & live chat." />
              </p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono text-gray-900">
                  {totalServiceSubmits +
                    (contactServices.directMailClicks || 0) +
                    (contactServices.directPhoneClicks || 0) +
                    (contactServices.directWhatsAppClicks || 0) +
                    (community.chatOpens || 0)}
                </span>
                <span className="text-xs text-gray-600">inquiries &amp; contacts</span>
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

          {/* Group 5: Job Alerts & Navigation Totals */}
          <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-4 flex flex-col justify-between md:col-span-2">
            <div>
              <p className="text-xs font-semibold text-gray-700 uppercase flex items-center">
                <span>🔔 Job Alerts &amp; Navigation Summary</span>
                <HelpTip text="Briefing/alert subscriptions plus combined clicks across Navbar, Footer, Home buttons & Portfolio builder." />
              </p>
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
              <span>Alert clicks: {subs.alertClicks || 0} ({subs.dropOffRate || 0}% drop) · Alert cards: {community.alertCardClicks || 0}</span>
              <span>Portfolio builder clicks: {summary.portfolioClicks || 0}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SERVICE INQUIRIES BREAKDOWN (ONLY SHOWN WHEN DATA EXISTS OR COMPACT EMPTY STATE) */}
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
            <p className="text-xs text-gray-500 text-center py-3">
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

      {/* 3. RARE CLICK BREAKDOWN TOGGLE (NAVBAR / FOOTER / HOME CTAS / OUTBOUND) */}
      <div>
        <button
          type="button"
          onClick={() => setShowClickLogs((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:border-gray-900 text-xs font-medium text-gray-800 cursor-pointer transition shadow-2xs"
        >
          <span>
            🧭 {showClickLogs ? "Hide" : "Show"} Detailed Button &amp; Link Logs (Navbar · Footer · Home CTAs · Outbound)
          </span>
          {showClickLogs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showClickLogs && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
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
        )}
      </div>

      {/* Campaigns, Outreach & AI / Search Attribution Breakdown */}
      {(() => {
        const outreachList = utmAttributionBreakdown?.outreach ?? utmCampaigns;
        const aiList = utmAttributionBreakdown?.aiReferrals ?? [];
        const searchList = utmAttributionBreakdown?.searchPartners ?? [];
        const outreachClicks = outreachList.reduce((acc: number, c: any) => acc + (c.clicks || 0), 0);
        const aiClicks = aiList.reduce((acc: number, c: any) => acc + (c.clicks || 0), 0);
        const partnerClicks = searchList.reduce((acc: number, c: any) => acc + (c.clicks || 0), 0);

        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
              <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                    <span>📣 TI2A Outreach &amp; Campaign Links ({outreachClicks})</span>
                    <HelpTip text="Deduplicated session visits from explicit TI2A Mail, WhatsApp, Social, and Blogger redirect UTM links (excludes untagged AI referrals)." />
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Tracked visits from Mail, WhatsApp, Weekly Digest, Social &amp; Blogger links
                  </p>
                </div>
              </div>
              <div className="p-4">
                <StatBarList
                  items={outreachList.map((c: any) => ({
                    ...c,
                    label:
                      c.campaign && c.campaign !== "(none)"
                        ? `${c.source || "direct"} · ${c.campaign}`
                        : `${c.source || "direct"} · ${c.medium || "untagged"}`,
                  }))}
                  labelKey="label"
                  countKey="clicks"
                  emptyText="No TI2A outreach UTM visits recorded in this timeframe."
                  barColor="bg-black"
                  renderSub={(item: any) => (
                    <span className="text-[11px] text-gray-500 block">
                      utm_source: {item.source} · utm_medium: {item.medium}
                      {item.campaign && item.campaign !== "(none)" ? ` · campaign: ${item.campaign}` : ""}
                      {item.rawPageViews && item.rawPageViews > item.clicks
                        ? ` (${item.rawPageViews} total page views)`
                        : ""}
                    </span>
                  )}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-300 shadow-sm overflow-hidden">
              <div className="bg-gray-100/90 px-4 py-3 border-b border-gray-300 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                    <span>🤖 AI &amp; Job Search Auto-Tagged Referrals ({aiClicks + partnerClicks})</span>
                    <HelpTip text="Organic discovery traffic where AI tools (like ChatGPT automatically appending ?utm_source=chatgpt.com) or Google Jobs linked users to TI2A—not TI2A outreach." />
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    ChatGPT / AI assistant citations &amp; Google Jobs organic tags (original UTM preserved)
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-4">
                <StatBarList
                  items={[...aiList, ...searchList].map((c: any) => ({
                    ...c,
                    label:
                      c.category === "ai_referral"
                        ? `AI Referral · ${c.source}`
                        : `Search Partner · ${c.source}`,
                  }))}
                  labelKey="label"
                  countKey="clicks"
                  emptyText="No AI or Search-tagged visits recorded in this timeframe."
                  barColor="bg-indigo-600"
                  renderSub={(item: any) => (
                    <span className="text-[11px] text-gray-500 block">
                      raw source: {item.source} · medium: {item.medium}
                      {item.topPages?.[0]?.path ? ` · top landing: ${item.topPages[0].path}` : ""}
                    </span>
                  )}
                />
              </div>
            </div>
          </div>
        );
      })()}
    </SectionAnalyticsShell>
  );
}
