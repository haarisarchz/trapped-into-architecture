"use client";

import React, { useEffect, useState } from "react";
import { getAdminAuthHeaders } from "@/components/admin/AdminRouteGuard";
import {
  Calendar,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { InstagramBrandIcon } from "@/components/icons/BrandIcons";

type CarouselType = "job_summary" | "new_companies" | "resources" | "weekly_quiz";

const CAROUSEL_BUTTONS: { type: CarouselType; label: string; desc: string }[] = [
  { type: "job_summary", label: "Job Summary", desc: "Wed & Sat (since last post)" },
  { type: "new_companies", label: "New Companies", desc: "Mon & Fri (since last post)" },
  { type: "resources", label: "Resources Card", desc: "Tue & Thu (rotating guides)" },
  { type: "weekly_quiz", label: "Weekly Quiz", desc: "Sun 10:00 AM IST" },
];

const WEEK_DAYS = [
  { day: "Sun", time: "10:00 AM", label: "Weekly Quiz", color: "bg-amber-50 text-amber-800 border-amber-200" },
  { day: "Mon", time: "6:30 PM", label: "New Companies", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { day: "Tue", time: "6:30 PM", label: "Resources Card", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { day: "Wed", time: "6:30 PM", label: "Job Summary", color: "bg-red-50 text-red-700 border-red-200" },
  { day: "Thu", time: "6:30 PM", label: "Resources Card", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { day: "Fri", time: "6:30 PM", label: "New Companies", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { day: "Sat", time: "6:30 PM", label: "Job Summary", color: "bg-red-50 text-red-700 border-red-200" },
];

export default function InstagramCarouselStudio() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [singleFeedEnabled, setSingleFeedEnabled] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [preview, setPreview] = useState<{
    type: CarouselType;
    title: string;
    caption: string;
    slideUrls: string[];
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/cron/instagram-carousel", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status" }),
      });
      const data = await res.json();
      if (data?.success) {
        setSingleFeedEnabled(Boolean(data.single_feed_enabled));
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleToggleSingleFeed = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/cron/instagram-carousel", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_single_feed", enabled: !singleFeedEnabled }),
      });
      const data = await res.json();
      if (data?.success) {
        setSingleFeedEnabled(Boolean(data.single_feed_enabled));
        setStatusMsg({
          text: data.single_feed_enabled
            ? "Single-job flyers enabled for both Stories and Feed."
            : "Single-job flyers restricted to Instagram Stories only (Feed reserved for Carousels).",
          ok: true,
        });
      }
    } catch (e: any) {
      setStatusMsg({ text: e?.message || "Failed to update setting.", ok: false });
    }
    setBusy(false);
  };

  const handlePreview = async (type: CarouselType) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/cron/instagram-carousel", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", type }),
      });
      const data = await res.json();
      if (data?.success) {
        setPreview({
          type,
          title: data.title,
          caption: data.caption,
          slideUrls: data.slideUrls || [],
        });
      } else {
        setStatusMsg({ text: data?.error || "Could not generate preview.", ok: false });
      }
    } catch (e: any) {
      setStatusMsg({ text: e?.message || "Preview failed.", ok: false });
    }
    setBusy(false);
  };

  const handlePublishNow = async (type: CarouselType) => {
    if (!confirm(`Publish an automated "${type.replace("_", " ")}" Carousel directly to Instagram Feed right now?`)) {
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/cron/instagram-carousel", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", type }),
      });
      const data = await res.json();
      if (data?.success) {
        setStatusMsg({ text: `Published "${data.entry?.title}" to Instagram Feed!`, ok: true });
        await fetchStatus();
      } else {
        setStatusMsg({ text: data?.error || "Failed to publish carousel.", ok: false });
        await fetchStatus();
      }
    } catch (e: any) {
      setStatusMsg({ text: e?.message || "Publish failed.", ok: false });
    }
    setBusy(false);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shrink-0">
            <InstagramBrandIcon size={20} />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Instagram &amp; Facebook 7-Day Carousel Autopilot
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-generates 1080×1350 branded carousels for Instagram &amp; Facebook using exact cycle windows since the previous post.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={handleToggleSingleFeed}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              singleFeedEnabled
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-emerald-50 border-emerald-300 text-emerald-900"
            }`}
          >
            {singleFeedEnabled
              ? "Single Flyers: Feed + Stories"
              : "Single Flyers: Stories Only ✓"}
          </button>
          <button
            type="button"
            onClick={fetchStatus}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border ${
            statusMsg.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* 7-Day Calendar Strip */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-600 uppercase tracking-wider">
          <Calendar size={13} />
          <span>Weekly Automated Schedule (IST)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {WEEK_DAYS.map((d) => (
            <div key={d.day} className={`border rounded-xl p-2.5 ${d.color}`}>
              <div className="flex items-center justify-between text-[11px] font-black">
                <span>{d.day}</span>
                <span className="opacity-75">{d.time}</span>
              </div>
              <div className="text-xs font-bold mt-1">{d.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Preview / Publish Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {CAROUSEL_BUTTONS.map((item) => (
          <div
            key={item.type}
            className="border border-slate-200 rounded-2xl p-3.5 bg-slate-50/50 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="text-sm font-extrabold text-slate-900">{item.label}</div>
              <div className="text-[11px] font-semibold text-slate-500">{item.desc}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePreview(item.type)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
              >
                <Eye size={13} />
                Preview
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePublishNow(item.type)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-black hover:bg-zinc-800 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                Post Now
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Live Slide Previewer */}
      {preview && (
        <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Slide Preview: {preview.title}
              </h3>
              <p className="text-[11px] text-slate-500">{preview.slideUrls.length} slides (1080×1350)</p>
            </div>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="text-xs font-bold text-slate-500 hover:text-black cursor-pointer"
            >
              Close Preview
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {preview.slideUrls.map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt={`Slide ${idx + 1}`}
                className="w-44 h-55 object-cover rounded-xl border border-slate-200 shrink-0 bg-white"
              />
            ))}
          </div>
          <pre className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl p-3 whitespace-pre-wrap font-sans">
            {preview.caption}
          </pre>
        </div>
      )}

      {/* Tracking History */}
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold text-slate-600 uppercase tracking-wider">
          Automated Publish History ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            No carousel posts logged yet. Scheduled runs or manual triggers will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Date (IST)</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Slides</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.slice(0, 12).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                      {log.date_ist}
                    </td>
                    <td className="py-2.5 px-3 font-bold uppercase text-[10px] text-slate-600">
                      {String(log.type || "").replace("_", " ")}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800 max-w-xs truncate">
                      {log.title}
                      {log.error_message && (
                        <div className="text-[11px] text-rose-600 truncate">{log.error_message}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{log.slide_count}</td>
                    <td className="py-2.5 px-3">
                      {log.status === "published" ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {log.ig_media_id && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <CheckCircle2 size={12} /> IG
                            </span>
                          )}
                          {log.fb_post_id && (
                            <span className="inline-flex items-center gap-1 text-blue-700 font-bold">
                              <CheckCircle2 size={12} /> FB
                            </span>
                          )}
                        </div>
                      ) : log.status === "skipped" ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                          Skipped
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                          <XCircle size={13} /> Failed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
