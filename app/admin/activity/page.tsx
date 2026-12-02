"use client";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { useState, useEffect, useMemo } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/utils/formatDate";
import {
  ChevronDown,
  ChevronUp,
  Share2,
  Download,
  MessageCircle,
  Copy,
  Check,
  Printer,
  X,
  Briefcase,
  FileText,
  Bookmark,
  Clock,
  IndianRupee
} from "lucide-react";

interface ShareReportData {
  adminId: string;
  adminName: string;
  adminEmail: string;
  adminRole: string;
  adminPhone: string;
  periodLabel: string;
  ratePerPost: number;
  publishedCount: number;
  formsSubmittedCount: number;
  earnings: number;
  draftsCount: number;
  scheduledCount: number;
  jobsList: any[];
}

const escapeHtml = (str: string) =>
  String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatShortDate = (dateStr: string) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

export default function AdminActivityPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userRole, setUserRole] = useState("");
  
  const [admins, setAdmins] = useState<any[]>([]);
  const [adminJobsMap, setAdminJobsMap] = useState<Record<string, any[]>>({});
  const [expandedAdmin, setExpandedAdmin] = useState<string | null>(null);

  // Date range and config
  const [datePreset, setDatePreset] = useState("this_month");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split("T")[0]; // first of current month
  });
  const [endDate, setEndDate] = useState("");
  const [rupeesPerPost, setRupeesPerPost] = useState(10); // Global config fallback
  
  // CEO Filter & Share Modal
  const [selectedAdminId, setSelectedAdminId] = useState<string>("all");
  const [shareReport, setShareReport] = useState<ShareReportData | null>(null);
  const [copiedReportText, setCopiedReportText] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
    if (!stored) {
      router.push("/");
      return;
    }

    const lookupField = stored.username ? "username" : "email";
    const lookupValue = stored.username || stored.email;
    if (!lookupValue) {
      router.push("/");
      return;
    }

    const { data: realProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq(lookupField, lookupValue)
      .single();

    if (!realProfile) {
      router.push("/");
      return;
    }

    const roleStr = (realProfile.role || "").toLowerCase().replace(/[\s_]+/g, "");
    if (!["superadmin", "admin", "ceo", "jobadmin"].includes(roleStr)) {
      router.push("/");
      return;
    }
    setCurrentUser(realProfile);
    setUserRole(roleStr);
    fetchData(realProfile, roleStr, startDate, endDate);
  };

  const fetchData = async (user: any, role: string, start?: string, end?: string) => {
    setLoading(true);
    
    const { data: settingsData } = await supabase.from("site_settings").select("*").single();
    if (settingsData && settingsData.rupees_per_post) {
      setRupeesPerPost(settingsData.rupees_per_post);
    }

    const isCEO = role === "ceo";

    let profilesQuery = supabase.from("profiles").select("*");
    const { data: profilesData } = await profilesQuery.order("created_at", { ascending: false });
    
    if (profilesData) {
      const allAdmins = profilesData.filter(p => ["admin", "superadmin", "ceo", "jobadmin"].includes((p.role || "").toLowerCase().replace(/[\s_]+/g, "")));
      setAdmins(allAdmins);

      // Fetch all jobs, we will filter by date in JS to properly handle different date columns
      let jobsQuery = supabase.from("jobs").select("*");
      
      const { data: rawJobsData } = await jobsQuery;
      
      let jobsData = rawJobsData || [];
      
      const jobsMap: Record<string, any[]> = {};
      jobsData.forEach((job: any) => {
        const id = job.author_id || "unknown";
        
        // Draft visibility rule: Creator + CEO only
        if (job.status === 'draft' && !isCEO && id !== user.id) {
          return;
        }
        
        if (!jobsMap[id]) jobsMap[id] = [];
        jobsMap[id].push(job);
      });
      setAdminJobsMap(jobsMap);
    }
    setLoading(false);
  };

  const filterByDate = (jobs: any[]) => {
    return jobs.filter(job => {
      let jobDate = "";
      if (job.status === "published") {
        jobDate = (job.posted_date || "").split("T")[0].split(" ")[0];
      } else if (job.status === "scheduled") {
        jobDate = (job.scheduled_date || "").split("T")[0].split(" ")[0];
      } else if (job.status === "draft") {
        jobDate = (job.posted_date || job.created_at || "").split("T")[0].split(" ")[0]; 
      }
      
      if (!jobDate) return true; // If we can't find a date, include it

      if (startDate && jobDate < startDate) return false;
      if (endDate && jobDate > endDate) return false;
      return true;
    });
  };

  
  useEffect(() => {
    if (datePreset === "custom") return;
    if (!currentUser || !userRole) return;
    
    const now = new Date();
    let start = "";
    let end = "";
    
    if (datePreset === "this_month") {
      start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    } else if (datePreset === "previous_month") {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
      end = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
    } else if (datePreset === "last_3_months") {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().split('T')[0];
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    } else if (datePreset === "last_6_months") {
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString().split('T')[0];
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    } else if (datePreset === "last_1_year") {
      start = new Date(now.getFullYear() - 1, now.getMonth() + 1, 1).toISOString().split('T')[0];
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    } else if (datePreset === "lifetime") {
      start = "";
      end = "";
    }
    
    setStartDate(start);
    setEndDate(end);
    fetchData(currentUser, userRole, start, end);
  }, [datePreset]);

  const handleSubmitDateRange = () => {
    if (currentUser && userRole) {
      fetchData(currentUser, userRole, startDate, endDate);
    }
  };

  const [editingRateAdminId, setEditingRateAdminId] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState("");

  const handleUpdateIndividualRate = async (adminId: string, newRate: number) => {
    // Graceful fail if column doesn't exist yet
    try {
      await supabase.from("profiles").update({ rupees_per_post: newRate }).eq("id", adminId);
      setAdmins(admins.map(a => a.id === adminId ? { ...a, rupees_per_post: newRate } : a));
      setEditingRateAdminId(null);
    } catch(e) {}
  };
  const updateRupeesPerPost = async (val: number) => {
    setRupeesPerPost(val);
    if (userRole === "ceo") {
      await supabase.from("site_settings").update({ rupees_per_post: val }).eq("id", 1);
    }
  };

  const displayAdmins = useMemo(() => {
    if (userRole !== "ceo") return admins.filter(a => a.id === currentUser?.id);
    if (selectedAdminId === "all") return admins;
    return admins.filter(a => a.id === selectedAdminId);
  }, [admins, selectedAdminId, userRole, currentUser]);

  const getPeriodLabel = () => {
    const presetNames: Record<string, string> = {
      this_month: "This Month",
      previous_month: "Previous Month",
      last_3_months: "Last 3 Months",
      last_6_months: "Last 6 Months",
      last_1_year: "Last 1 Year",
      lifetime: "Lifetime (All Time)",
    };
    if (datePreset === "lifetime") return "Lifetime (All Time)";
    if (startDate && endDate) {
      return `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
    }
    if (startDate) return `From ${formatShortDate(startDate)}`;
    return presetNames[datePreset] || "Selected Period";
  };

  const buildReportSummaryText = (r: ShareReportData) => {
    return [
      `*Trapped Into Architecture — Admin Activity Report*`,
      ``,
      `*Administrator:* ${r.adminName} (${r.adminRole})`,
      `*Period:* ${r.periodLabel}`,
      `*Rate:* ₹${r.ratePerPost} per single post (50% per multi-position slot)`,
      ``,
      `• *Jobs Posted:* ${r.publishedCount}`,
      `• *Job Forms Submitted:* ${r.formsSubmittedCount}`,
      `• *Drafts Saved:* ${r.draftsCount}`,
      `• *Jobs Scheduled:* ${r.scheduledCount}`,
      ``,
      `*Total Amount Earned: ₹${r.earnings}*`,
    ].join("\n");
  };

  const generateReportPngBlob = (r: ShareReportData): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const width = 920;
      const height = 560;
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.scale(scale, scale);

      // Outer background
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, width, height);

      // Card container
      drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 24);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();

      // Dark Header Banner
      ctx.save();
      drawRoundedRect(ctx, 24, 24, width - 48, 134, 24);
      ctx.clip();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(24, 24, width - 48, 134);
      ctx.restore();
      // Square off bottom of header
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(24, 128, width - 48, 30);

      // Brand header text
      ctx.fillStyle = "#34d399";
      ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
      ctx.fillText("TRAPPED INTO ARCHITECTURE  •  MONTHLY PAYOUT REPORT", 56, 62);

      // Admin Name
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(r.adminName, 56, 102);

      // Admin Email / Role
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${r.adminRole.replace(/_/g, " ")}  •  ${r.adminEmail || "Admin"}`, 56, 130);

      // Period pill on right side of header
      const periodText = r.periodLabel;
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      const pWidth = Math.min(320, ctx.measureText(periodText).width + 32);
      drawRoundedRect(ctx, width - 56 - pWidth, 62, pWidth, 34, 10);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.fillText(periodText, width - 56 - pWidth / 2, 84);
      ctx.textAlign = "left";

      // Rate label on right
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 12px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`Base Rate: ₹${r.ratePerPost}/post`, width - 56, 126);
      ctx.textAlign = "left";

      // Hero Payout Banner (Emerald)
      drawRoundedRect(ctx, 56, 184, width - 112, 112, 18);
      ctx.fillStyle = "#ecfdf5";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#a7f3d0";
      ctx.stroke();

      ctx.fillStyle = "#065f46";
      ctx.font = "bold 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("TOTAL AMOUNT EARNED", 84, 220);

      ctx.fillStyle = "#047857";
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Verified payout for ${r.publishedCount} published job(s) across ${r.formsSubmittedCount} form(s)`, 84, 248);

      ctx.fillStyle = "#065f46";
      ctx.font = "800 44px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`₹${r.earnings}`, width - 84, 256);
      ctx.textAlign = "left";

      // 4 Metric Boxes Row
      const boxes = [
        { label: "JOBS POSTED", val: String(r.publishedCount), bg: "#eff6ff", border: "#bfdbfe", labelCol: "#1d4ed8", valCol: "#1e3a8a" },
        { label: "JOB FORMS SUBMITTED", val: String(r.formsSubmittedCount), bg: "#eef2ff", border: "#c7d2fe", labelCol: "#4338ca", valCol: "#312e81" },
        { label: "DRAFTS SAVED", val: String(r.draftsCount), bg: "#fffbeb", border: "#fde68a", labelCol: "#b45309", valCol: "#78350f" },
        { label: "JOBS SCHEDULED", val: String(r.scheduledCount), bg: "#f0f9ff", border: "#bae6fd", labelCol: "#0369a1", valCol: "#0c4a6e" },
      ];

      const boxGap = 16;
      const totalBoxesW = width - 112;
      const boxW = (totalBoxesW - boxGap * 3) / 4;
      const boxY = 318;
      const boxH = 128;

      boxes.forEach((b, idx) => {
        const bx = 56 + idx * (boxW + boxGap);
        drawRoundedRect(ctx, bx, boxY, boxW, boxH, 16);
        ctx.fillStyle = b.bg;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = b.border;
        ctx.stroke();

        ctx.fillStyle = b.labelCol;
        ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(b.label, bx + boxW / 2, boxY + 38);

        ctx.fillStyle = b.valCol;
        ctx.font = "800 38px system-ui, -apple-system, sans-serif";
        ctx.fillText(b.val, bx + boxW / 2, boxY + 94);
      });
      ctx.textAlign = "left";

      // Footer line
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(56, 476);
      ctx.lineTo(width - 56, 476);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.font = "500 12px system-ui, -apple-system, sans-serif";
      ctx.fillText("Generated via Trapped Into Architecture Admin Panel", 56, 504);

      ctx.textAlign = "right";
      ctx.fillText(`Generated on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`, width - 56, 504);
      ctx.textAlign = "left";

      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const handleDownloadReportPng = async () => {
    if (!shareReport) return;
    setSharingImage(true);
    try {
      const blob = await generateReportPngBlob(shareReport);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = shareReport.adminName.replace(/[^a-z0-9]+/gi, "_");
      a.href = url;
      a.download = `TIA_Report_${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setSharingImage(false);
    }
  };

  const handleNativeSharePng = async () => {
    if (!shareReport) return;
    setSharingImage(true);
    try {
      const blob = await generateReportPngBlob(shareReport);
      if (!blob) return;
      const safeName = shareReport.adminName.replace(/[^a-z0-9]+/gi, "_");
      const file = new File([blob], `TIA_Report_${safeName}.png`, { type: "image/png" });
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${shareReport.adminName} — Activity Report`,
          text: buildReportSummaryText(shareReport),
          files: [file],
        });
      } else {
        // Fallback to direct download if native file share isn't supported on desktop browser
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `TIA_Report_${safeName}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      // Ignore user cancel
    } finally {
      setSharingImage(false);
    }
  };

  const handleCopyReportText = async () => {
    if (!shareReport) return;
    try {
      await navigator.clipboard.writeText(buildReportSummaryText(shareReport));
      setCopiedReportText(true);
      setTimeout(() => setCopiedReportText(false), 2500);
    } catch (err) {}
  };

  const handleSendWhatsApp = () => {
    if (!shareReport) return;
    const text = encodeURIComponent(buildReportSummaryText(shareReport));
    const digits = (shareReport.adminPhone || "").replace(/[^0-9]/g, "");
    const url = digits
      ? `https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handlePrintStatement = () => {
    if (!shareReport) return;
    const sortedJobs = [...shareReport.jobsList].sort(
      (a, b) => new Date(b.posted_date || b.created_at || 0).getTime() - new Date(a.posted_date || a.created_at || 0).getTime()
    );
    const rowsHtml = sortedJobs
      .map((job, idx) => {
        const dt = job.posted_date || job.scheduled_date || job.created_at;
        const dtStr = dt ? formatShortDate(dt) : "-";
        const statusLabel =
          job.status === "published" ? "Published" : job.status === "draft" ? "Saved Draft" : "Scheduled";
        const creditStr = job.creditedAmount > 0 ? `₹${job.creditedAmount}` : "-";
        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(job.position || "-")}</strong></td>
            <td>${escapeHtml(job.firm_name || "-")}</td>
            <td>${escapeHtml(job.city || "-")}</td>
            <td>${statusLabel}</td>
            <td>${dtStr}</td>
            <td style="text-align:right;font-weight:700;color:${job.creditedAmount > 0 ? "#047857" : "#94a3b8"}">${creditStr}</td>
          </tr>
        `;
      })
      .join("");

    const win = window.open("", "_blank", "width=960,height=800");
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Payout Statement - ${escapeHtml(shareReport.adminName)}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; background: #fff; }
            .header { background: #0f172a; color: #fff; padding: 24px 28px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; }
            .brand { color: #34d399; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 6px; }
            .name { font-size: 24px; font-weight: 800; margin: 0; }
            .sub { color: #cbd5e1; font-size: 13px; margin-top: 4px; }
            .period { background: rgba(255,255,255,0.12); padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; text-align: right; }
            .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin: 20px 0 28px; }
            .kpi { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; text-align: center; background: #f8fafc; }
            .kpi.earn { background: #ecfdf5; border-color: #a7f3d0; }
            .kpi-label { font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; }
            .kpi-val { font-size: 22px; font-weight: 800; margin-top: 6px; color: #0f172a; }
            .kpi.earn .kpi-val { color: #047857; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th { text-align: left; padding: 10px 12px; background: #f1f5f9; border-bottom: 2px solid #cbd5e1; font-size: 11px; text-transform: uppercase; color: #475569; }
            td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
            .footer { margin-top: 24px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
            @media print { body { margin: 16px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="brand">Trapped Into Architecture • Monthly Admin Payout Statement</div>
              <h1 class="name">${escapeHtml(shareReport.adminName)}</h1>
              <div class="sub">${escapeHtml(shareReport.adminRole)} • ${escapeHtml(shareReport.adminEmail)} • Base Rate: ₹${shareReport.ratePerPost}/post</div>
            </div>
            <div class="period">${escapeHtml(shareReport.periodLabel)}</div>
          </div>

          <div class="grid">
            <div class="kpi earn"><div class="kpi-label">Amount Earned</div><div class="kpi-val">₹${shareReport.earnings}</div></div>
            <div class="kpi"><div class="kpi-label">Jobs Posted</div><div class="kpi-val">${shareReport.publishedCount}</div></div>
            <div class="kpi"><div class="kpi-label">Job Forms</div><div class="kpi-val">${shareReport.formsSubmittedCount}</div></div>
            <div class="kpi"><div class="kpi-label">Drafts Saved</div><div class="kpi-val">${shareReport.draftsCount}</div></div>
            <div class="kpi"><div class="kpi-label">Scheduled</div><div class="kpi-val">${shareReport.scheduledCount}</div></div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Position</th>
                <th>Firm / Studio</th>
                <th>City</th>
                <th>Status</th>
                <th>Date</th>
                <th style="text-align:right">Credit</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:24px;">No job records in this period.</td></tr>'}
            </tbody>
          </table>

          <div class="footer">
            <span>Trapped Into Architecture • Admin Activity Center</span>
            <span>Printed on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <main className="min-h-screen bg-gray-50 text-black flex flex-col">
      <Navbar />
      <section className="flex-1 w-full px-6 lg:px-12 py-10 max-w-[1400px] mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold">Admin Activity</h1>
            <p className="text-gray-600 mt-2">
              {currentUser?.display_name || currentUser?.full_name || currentUser?.username}
            </p>
          </div>
          <AdminQuickMenu />
        </div>

        {loading ? (
          <div className="text-center py-20">Loading data...</div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-wrap gap-6 items-end justify-between">
              
              <div className="flex flex-wrap gap-4 items-end w-full lg:w-auto">
                {userRole === "ceo" && (
                  <div className="w-full sm:w-auto">
                    <label className="block text-sm text-gray-800 md:text-gray-500 mb-1">Administrator:</label>
                    <select
                      value={selectedAdminId}
                      onChange={(e) => setSelectedAdminId(e.target.value)}
                      className="w-full sm:w-auto border border-gray-300 rounded-lg px-4 py-2 bg-white"
                    >
                      <option value="all">All Administrators —</option>
                      {admins.map(a => (
                        <option key={a.id} value={a.id}>{a.display_name || a.full_name || a.username}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="w-full sm:w-auto">
                  <label className="block text-sm text-gray-800 md:text-gray-500 mb-1">Period:</label>
                  <select
                    value={datePreset}
                    onChange={(e) => setDatePreset(e.target.value)}
                    className="w-full sm:w-auto border border-gray-300 rounded-lg px-4 py-2 bg-white"
                  >
                    <option value="this_month">This Month</option>
                    <option value="previous_month">Previous Month</option>
                    <option value="last_3_months">Last 3 Months</option>
                    <option value="last_6_months">Last 6 Months</option>
                    <option value="last_1_year">Last 1 Year</option>
                    <option value="lifetime">Lifetime</option>
                    <option value="custom">Custom Date Range</option>
                  </select>
                </div>
                {datePreset === "custom" && (
                  <>
                    <div className="w-full sm:w-auto">
                      <label className="block text-sm text-gray-800 md:text-gray-500 mb-1">From:</label>
                      <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full sm:w-auto border border-gray-300 rounded-lg px-4 py-2" />
                    </div>
                    <div className="w-full sm:w-auto">
                      <label className="block text-sm text-gray-800 md:text-gray-500 mb-1">To:</label>
                      <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full sm:w-auto border border-gray-300 rounded-lg px-4 py-2" />
                    </div>
                    <button 
                      onClick={handleSubmitDateRange}
                      className="w-full sm:w-auto bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition"
                    >
                      Apply
                    </button>
                  </>
                )}
              </div>

              
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayAdmins.map((admin, i) => {
                const allAdminJobs = adminJobsMap[admin.id] || [];
                // Filter only jobs that fall in the date range
                const filteredAdminJobs = filterByDate(allAdminJobs);
                
                // Strictly use the filtered date range jobs for counts
                const draftsCount = filteredAdminJobs.filter(j => j.status === 'draft').length;
                const scheduledCount = filteredAdminJobs.filter(j => j.status === 'scheduled').length;
                const publishedJobs = filteredAdminJobs.filter(j => j.status === 'published');
                const publishedCount = publishedJobs.length;
                const formsSubmittedCount = new Set(
                  publishedJobs.map(j => {
                    if (j.admin_post_id) return j.admin_post_id;
                    if (j.image && typeof j.image === 'string' && j.image.trim()) return j.image.trim();
                    const dateKey = (j.posted_date || '').split('T')[0];
                    return `${(j.firm_name || '').trim().toLowerCase()}_${dateKey || j.id}`;
                  })
                ).size;
                  
                  const price = admin.rupees_per_post ?? rupeesPerPost ?? 10;
                  let earnings = 0;

                  const jobsList = filteredAdminJobs.map(job => {
                    const groupJobs = filteredAdminJobs.filter(fj => {
                      const fjTime = Math.floor(new Date(fj.created_at).getTime() / 10000);
                      const fjKey = fj.admin_post_id || (fj.firm_name + "_" + fjTime);
                      const uJobTime = Math.floor(new Date(job.created_at).getTime() / 10000);
                      const uJobKey = job.admin_post_id || (job.firm_name + "_" + uJobTime);
                      return fjKey === uJobKey;
                    });
                    
                    const pubCount = groupJobs.filter(j => j.status === 'published').length;
                    let creditedAmount = 0;
                    
                    if (job.status === 'published') {
                      if (pubCount === 1) {
                        creditedAmount = price;
                      } else if (pubCount > 1) {
                        creditedAmount = price * 0.5;
                      }
                      earnings += creditedAmount;
                    }
                    
                    return { ...job, creditedAmount };
                  });
                
                const isExpanded = expandedAdmin === admin.id;
                const resolvedDisplayName = (() => {
                  const displayName = admin.display_name || admin.full_name || admin.username;
                  if (userRole !== "ceo" && admin.id !== currentUser.id) {
                    const pRole = (admin.role || "").toLowerCase().replace(/[\s_]+/g, "");
                    if (pRole === "ceo") return "CEO";
                    if (pRole === "superadmin") return "Super Admin";
                    return "Admin";
                  }
                  return displayName;
                })();
                const periodLabel = getPeriodLabel();

                return (
                  <div key={i} className="bg-white rounded-3xl shadow-sm border border-slate-200/90 overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                    {/* DARK EXECUTIVE HEADER */}
                    <div className="bg-slate-900 text-white p-5 sm:p-6 flex flex-col gap-4">
                      <div className="flex justify-between items-start gap-3">
                        <div className="min-w-0">
                          <h3 className="text-xl font-bold text-white truncate">
                            {resolvedDisplayName}
                          </h3>
                          {(userRole === "ceo" || admin.id === currentUser.id) && admin.email && (
                            <div className="text-xs text-slate-300 truncate mt-0.5">{admin.email}</div>
                          )}
                          <span className="inline-block bg-white/10 text-slate-200 border border-white/15 text-[11px] px-2.5 py-0.5 rounded-full capitalize font-semibold mt-2">
                            {(admin.role || "").replace(/_/g, " ")}
                          </span>
                        </div>

                        {userRole === "ceo" && (
                          <button
                            type="button"
                            onClick={() =>
                              setShareReport({
                                adminId: admin.id,
                                adminName: resolvedDisplayName,
                                adminEmail: admin.email || "",
                                adminRole: (admin.role || "").replace(/_/g, " "),
                                adminPhone: admin.whatsapp_number || admin.phone || "",
                                periodLabel,
                                ratePerPost: price,
                                publishedCount,
                                formsSubmittedCount,
                                earnings,
                                draftsCount,
                                scheduledCount,
                                jobsList,
                              })
                            }
                            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-sm cursor-pointer"
                            title="Share Monthly Activity Report"
                          >
                            <Share2 size={14} />
                            <span>Share</span>
                          </button>
                        )}
                      </div>

                      {userRole === "ceo" && (
                        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold uppercase tracking-wider">Rate Per Post</span>
                          {editingRateAdminId === admin.id ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-white font-bold">₹</span>
                              <input
                                type="number"
                                value={editingRateValue}
                                onChange={e => setEditingRateValue(e.target.value)}
                                className="w-16 px-2 py-1 text-xs bg-white text-black rounded font-semibold"
                              />
                              <button
                                onClick={() => handleUpdateIndividualRate(admin.id, parseInt(editingRateValue) || 0)}
                                className="text-xs bg-emerald-500 text-slate-950 font-bold px-2.5 py-1 rounded hover:bg-emerald-400 cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">
                                ₹{price}
                              </span>
                              <button
                                onClick={() => {
                                  setEditingRateAdminId(admin.id);
                                  setEditingRateValue(price.toString());
                                }}
                                className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 underline cursor-pointer"
                              >
                                Edit
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* STRUCTURED 3-TIER COLOR-ACCENTED METRICS */}
                    <div className="p-5 bg-slate-50/80 space-y-3 flex-1">
                      {/* TIER 1: HERO AMOUNT EARNED */}
                      <div className="bg-gradient-to-r from-emerald-50 to-teal-50/70 p-4 rounded-2xl border border-emerald-200/80 flex items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                            <IndianRupee size={13} />
                            <span>Amount Earned</span>
                          </div>
                          <div className="text-[11px] text-emerald-700/80 font-medium mt-0.5">
                            {periodLabel}
                          </div>
                        </div>
                        <div className="text-3xl font-black text-emerald-700 tracking-tight">
                          ₹{earnings}
                        </div>
                      </div>

                      {/* TIER 2: JOBS POSTED & JOB FORMS SUBMITTED */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-blue-50/80 p-3.5 rounded-2xl border border-blue-200/70 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-blue-700 mb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider">Jobs Posted</span>
                            <Briefcase size={14} className="text-blue-500 shrink-0" />
                          </div>
                          <div className="text-2xl font-extrabold text-blue-950">{publishedCount}</div>
                        </div>

                        <div className="bg-indigo-50/80 p-3.5 rounded-2xl border border-indigo-200/70 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-indigo-700 mb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider">Job Forms</span>
                            <FileText size={14} className="text-indigo-500 shrink-0" />
                          </div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-extrabold text-indigo-950">{formsSubmittedCount}</span>
                            <span className="text-[11px] font-semibold text-indigo-600">submitted</span>
                          </div>
                        </div>
                      </div>

                      {/* TIER 3: DRAFTS & SCHEDULED */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-amber-50/70 px-3.5 py-2.5 rounded-xl border border-amber-200/70 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-amber-800">
                            <Bookmark size={13} className="text-amber-600 shrink-0" />
                            <span className="text-xs font-semibold">Drafts</span>
                          </div>
                          <span className="text-base font-bold text-amber-950">{draftsCount}</span>
                        </div>

                        <div className="bg-sky-50/70 px-3.5 py-2.5 rounded-xl border border-sky-200/70 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-sky-800">
                            <Clock size={13} className="text-sky-600 shrink-0" />
                            <span className="text-xs font-semibold">Scheduled</span>
                          </div>
                          <span className="text-base font-bold text-sky-950">{scheduledCount}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setExpandedAdmin(isExpanded ? null : admin.id)}
                      className="w-full px-5 py-3.5 text-center text-xs sm:text-sm font-semibold text-slate-700 hover:text-black bg-white hover:bg-slate-50 transition border-t border-slate-200/80 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{isExpanded ? "Hide Details" : "Activity History"}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
                        {jobsList.length}
                      </span>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>

                    {isExpanded && (
                      <div className="p-5 bg-white border-t border-slate-100 max-h-[300px] overflow-y-auto">
                        <div className="flex justify-between items-center mb-3">
                          <h4 className="font-semibold text-sm text-gray-900">Activity History</h4>
                          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider w-16 text-right pr-1">Credit</div>
                        </div>
                        {jobsList.length > 0 ? (
                          <div className="space-y-2.5">
                            {[...jobsList]
                              .sort((a, b) => new Date(b.posted_date || b.scheduled_date || b.created_at || 0).getTime() - new Date(a.posted_date || a.scheduled_date || a.created_at || 0).getTime())
                              .map((job, j) => (
                                <div key={j} className="flex justify-between items-center text-sm p-3 rounded-xl border border-slate-100 bg-slate-50">
                                  <div className="flex-1 min-w-0 pr-4">
                                    <div className="font-medium text-gray-800 truncate">{job.position}</div>
                                    <div className="text-xs text-gray-500 truncate mt-0.5">{job.firm_name}</div>
                                  </div>
                                  <div className="text-right flex items-center gap-3 flex-shrink-0">
                                    <div className="flex flex-col items-end">
                                      <div className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize inline-block mb-1 ${job.status === 'published' ? 'bg-green-100 text-green-800' : job.status === 'draft' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                                        {job.status === 'published' ? 'Published' : job.status === 'draft' ? 'Saved Draft' : 'Scheduled'}
                                      </div>
                                      <div className="text-gray-500 text-[11px]">
                                        {(job.posted_date || job.scheduled_date || job.created_at)
                                          ? new Date(job.posted_date || job.scheduled_date || job.created_at).toLocaleDateString('en-GB', {
                                              day: '2-digit', month: 'short', year: 'numeric'
                                            })
                                          : ''}
                                      </div>
                                    </div>
                                    <div className="w-14 text-right">
                                      {job.creditedAmount > 0 ? (
                                        <div className="font-bold text-green-600 text-sm">₹{job.creditedAmount}</div>
                                      ) : (
                                        <div className="text-gray-400 text-xs">-</div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                          </div>
                        ) : (
                          <div className="text-center text-gray-500 text-sm py-4">No activity in this period.</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* CEO SHARE REPORT MODAL */}
      {shareReport && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  CEO Share Report
                </div>
                <h3 className="text-lg font-bold text-white">
                  {shareReport.adminName} — Monthly Payout Card
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShareReport(null);
                  setCopiedReportText(false);
                }}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Clean Visual Preview of the Shareable Report */}
            <div className="p-6 space-y-5 bg-slate-50">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                      Trapped Into Architecture
                    </div>
                    <div className="text-lg font-extrabold text-white mt-0.5">
                      {shareReport.adminName}
                    </div>
                    <div className="text-xs text-slate-300">
                      {shareReport.adminRole} • Rate: ₹{shareReport.ratePerPost}/post
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs font-semibold text-white">
                    {shareReport.periodLabel}
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Total Amount Earned
                      </div>
                      <div className="text-xs text-emerald-700 mt-0.5">
                        {shareReport.publishedCount} published job(s) across {shareReport.formsSubmittedCount} form(s)
                      </div>
                    </div>
                    <div className="text-3xl font-black text-emerald-700">
                      ₹{shareReport.earnings}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5 text-center">
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-blue-700">Jobs Posted</div>
                      <div className="text-lg font-extrabold text-blue-950 mt-0.5">{shareReport.publishedCount}</div>
                    </div>
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-indigo-700">Job Forms</div>
                      <div className="text-lg font-extrabold text-indigo-950 mt-0.5">{shareReport.formsSubmittedCount}</div>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-amber-700">Drafts</div>
                      <div className="text-lg font-extrabold text-amber-950 mt-0.5">{shareReport.draftsCount}</div>
                    </div>
                    <div className="bg-sky-50 border border-sky-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-sky-700">Scheduled</div>
                      <div className="text-lg font-extrabold text-sky-950 mt-0.5">{shareReport.scheduledCount}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadReportPng}
                  disabled={sharingImage}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Download size={16} />
                  <span>{sharingImage ? "Generating PNG..." : "Download Report Image (PNG)"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer"
                >
                  <MessageCircle size={16} />
                  <span>Send Summary on WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleNativeSharePng}
                  disabled={sharingImage}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  <Share2 size={15} />
                  <span>Share Card via Device</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyReportText}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  {copiedReportText ? (
                    <>
                      <Check size={15} className="text-emerald-600" />
                      <span className="text-emerald-600 font-bold">Summary Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={15} />
                      <span>Copy Report Text</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={handlePrintStatement}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Printer size={15} />
                <span>Print / Save Full Itemized PDF Statement ({shareReport.jobsList.length} records)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}




