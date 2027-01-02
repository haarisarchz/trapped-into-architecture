"use client";

import React, { useEffect, useState } from "react";
import { getAdminAuthHeaders } from "@/components/admin/AdminRouteGuard";
import TestFacebookButton from "@/components/admin/TestFacebookButton";
import TestLinkedInButton from "@/components/admin/TestLinkedInButton";
import { RefreshCw, Share2 } from "lucide-react";

interface SwitchesState {
  instagram_story: boolean;
  instagram: boolean;
  carousel_autopilot: boolean;
  facebook: boolean;
  telegram: boolean;
  x: boolean;
  linkedin: boolean;
}

const SWITCH_ITEMS: { key: keyof SwitchesState; title: string; desc: string }[] = [
  {
    key: "instagram_story",
    title: "Instagram Stories (Single Jobs)",
    desc: "Auto-post every published job flyer to Instagram Stories with firm @handle tag.",
  },
  {
    key: "instagram",
    title: "Instagram Feed (Single Jobs)",
    desc: "Auto-post single job flyers to the main Instagram Feed (keep OFF if Feed is Carousel-only).",
  },
  {
    key: "carousel_autopilot",
    title: "7-Day Carousel Autopilot (IG + FB)",
    desc: "Scheduled Sun–Sat carousels (Weekly Quiz, Job Summary, New Companies, Resources).",
  },
  {
    key: "facebook",
    title: "Facebook Page (Single Jobs)",
    desc: "Auto-post full flyer photo + apply link to your Facebook Page on job publish.",
  },
  {
    key: "telegram",
    title: "Telegram Channels (Main + 4 States)",
    desc: "Auto-broadcast new jobs to Main Hub and matching regional Telegram channels.",
  },
  {
    key: "linkedin",
    title: "LinkedIn Company Page",
    desc: "Auto-post new jobs to LinkedIn via LINKEDIN_WEBHOOK_URL or API.",
  },
  {
    key: "x",
    title: "X (Twitter)",
    desc: "Auto-tweet new job alerts to your X account.",
  },
];

export default function SocialAutomationPanel() {
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [switches, setSwitches] = useState<SwitchesState>({
    instagram_story: true,
    instagram: false,
    carousel_autopilot: false,
    facebook: true,
    telegram: true,
    x: true,
    linkedin: true,
  });
  const [connections, setConnections] = useState<any[]>([]);
  const [msg, setMsg] = useState("");

  const loadConfig = async () => {
    setLoading(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/social-automation", { headers });
      const data = await res.json();
      if (data?.success) {
        setSwitches(data.switches);
        setConnections(data.connections || []);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const toggleSwitch = async (key: keyof SwitchesState) => {
    const nextVal = !switches[key];
    const label = SWITCH_ITEMS.find((i) => i.key === key)?.title || key;
    if (!window.confirm(`Are you sure you want to turn ${nextVal ? "ON" : "OFF"} "${label}"?`)) {
      return;
    }
    setSavingKey(key);
    setMsg("");
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/social-automation", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ [key]: nextVal }),
      });
      const data = await res.json();
      if (data?.success) {
        setSwitches(data.switches);
        setMsg(`Updated "${SWITCH_ITEMS.find((i) => i.key === key)?.title}" → ${nextVal ? "ON" : "OFF"}`);
      }
    } catch {}
    setSavingKey(null);
  };

  return (
    <div className="space-y-6">
      {/* 1. Channel ON/OFF Switches */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center shrink-0">
              <Share2 size={18} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Social Automation Switches
              </h2>
              <p className="text-xs text-slate-500">
                Turn automated posting ON or OFF per platform anytime without touching code or GitHub.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadConfig}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {msg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold px-4 py-2.5 rounded-xl">
            {msg}
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {SWITCH_ITEMS.map((item) => {
            const isOn = switches[item.key];
            const isSaving = savingKey === item.key;
            return (
              <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-slate-900">{item.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                </div>
                <button
                  type="button"
                  disabled={isSaving || loading}
                  onClick={() => toggleSwitch(item.key)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition shrink-0 cursor-pointer min-w-[84px] ${
                    isOn
                      ? "bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700"
                      : "bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200"
                  } disabled:opacity-50`}
                >
                  {isSaving ? "..." : isOn ? "ON" : "OFF"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Master API Connections & Test Tools (migrated from /admin/social-config) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Master API Connections</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live connection status from your Vercel Environment Variables &amp; API diagnostic tools.
          </p>
        </div>

        <div className="space-y-3">
          {connections.map((p) => (
            <div key={p.id} className="flex flex-col bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">{p.name}</h3>
                  <p className={`text-xs font-semibold mt-0.5 ${p.configured ? "text-emerald-700" : "text-rose-600"}`}>
                    Status: {p.detail}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    p.configured ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {p.configured ? "Active" : "Configure in Vercel"}
                </span>
              </div>
              {p.id === "facebook" && (
                <div className="bg-white px-4 py-3 border-t border-slate-200">
                  <TestFacebookButton />
                </div>
              )}
              {p.id === "linkedin" && (
                <div className="bg-white px-4 py-3 border-t border-slate-200">
                  <TestLinkedInButton />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
