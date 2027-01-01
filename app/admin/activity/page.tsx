"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/utils/formatDate";
import { decodeUuid } from "@/utils/jobUrl";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import {
  ChevronDown,
  ChevronUp,
  Share2,
  Download,
  MessageCircle,
  Copy,
  Check,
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
  prevLabel?: string | null;
  ratePerPost: number;
  publishedCount: number;
  prevPublishedCount?: number | null;
  formsSubmittedCount: number;
  prevFormsSubmittedCount?: number | null;
  earnings: number;
  prevEarnings?: number | null;
  viewsNew: number;
  prevViewsNew?: number | null;
  viewsOlder: number;
  prevViewsOlder?: number | null;
  viewsCombined: number;
  prevViewsCombined?: number | null;
}

const computeTrend = (
  currentVal: number,
  prevVal: number | null | undefined,
  suffix = ""
): { text: string; isUp: boolean } | null => {
  if (prevVal === null || prevVal === undefined) return null;
  const diff = currentVal - prevVal;
  if (diff === 0 && prevVal === 0) return null;
  const pct =
    prevVal === 0
      ? currentVal > 0
        ? 100
        : 0
      : Math.round((diff / prevVal) * 100);
  const isUp = diff >= 0;
  const arrow = isUp ? "▲" : "▼";
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  return {
    text: `${arrow} ${sign}${Math.abs(pct)}%${suffix}`,
    isUp,
  };
};

const toLocalYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatShortDate = (dateStr: string) => {
  if (!dateStr) return "";
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const d = ymdMatch
    ? new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]))
    : new Date(dateStr);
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
    return toLocalYMD(new Date(d.getFullYear(), d.getMonth(), 1)); // first of current month (local)
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    return toLocalYMD(new Date(d.getFullYear(), d.getMonth() + 1, 0)); // end of current month (local)
  });
  const [rupeesPerPost, setRupeesPerPost] = useState(10); // Global config fallback
  
  // CEO Filter & Share Modal
  const [selectedAdminId, setSelectedAdminId] = useState<string>("all");
  const [shareReport, setShareReport] = useState<ShareReportData | null>(null);
  const [cachedReportBlob, setCachedReportBlob] = useState<Blob | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [sharingImage, setSharingImage] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);

  useEffect(() => {
    checkAccess();
  }, []);

  useEffect(() => {
    let active = true;
    if (!shareReport) {
      setCachedReportBlob(null);
      return;
    }
    generateReportPngBlob(shareReport).then((blob) => {
      if (active) setCachedReportBlob(blob);
    });
    return () => {
      active = false;
    };
  }, [shareReport]);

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
    const isCEO = role === "ceo";

    try {
      const [settingsRes, profilesRes, jobsRes, visitsRes] = await Promise.all([
        supabase.from("site_settings").select("*").single(),
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("jobs").select("*"),
        supabase
          .from("page_visits")
          .select("page_path, created_at")
          .or("page_path.like./jobs/%,page_path.like./j/%")
          .limit(10000),
      ]);

      if (settingsRes.data && settingsRes.data.rupees_per_post) {
        setRupeesPerPost(settingsRes.data.rupees_per_post);
      }

      if (profilesRes.data) {
        const allAdmins = profilesRes.data.filter((p) =>
          ["admin", "superadmin", "ceo", "jobadmin"].includes(
            (p.role || "").toLowerCase().replace(/[\s_]+/g, "")
          )
        );
        setAdmins(allAdmins);

        const jobsData = jobsRes.data || [];
        const jobByIdMap = new Map<string, any>();
        const jobsMap: Record<string, any[]> = {};
        jobsData.forEach((job: any) => {
          if (job.id) jobByIdMap.set(String(job.id), job);
          const id = job.author_id || "unknown";

          // Draft visibility rule: Creator + CEO only
          if (job.status === "draft" && !isCEO && id !== user.id) {
            return;
          }

          if (!jobsMap[id]) jobsMap[id] = [];
          jobsMap[id].push(job);
        });
        setAdminJobsMap(jobsMap);

        // Map page_visits to job IDs (by UUID or short encoded slug)
        const visitsByJob: Record<string, string[]> = {};
        (visitsRes.data || []).forEach((v: any) => {
          const cleanPath = String(v.page_path || "").split("?")[0].replace(/\/+$/, "");
          if (!cleanPath || cleanPath === "/jobs" || cleanPath === "/j") return;
          if (cleanPath.startsWith("/jobs/city/") || cleanPath.startsWith("/jobs/state/")) return;

          let seg = "";
          if (cleanPath.startsWith("/jobs/")) seg = cleanPath.slice(6).split("/")[0].trim();
          else if (cleanPath.startsWith("/j/")) seg = cleanPath.slice(3).split("/")[0].trim();
          if (!seg) return;

          let matchedId: string | null = null;
          const uuidMatch = seg.match(
            /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
          );
          if (uuidMatch && jobByIdMap.has(uuidMatch[0])) {
            matchedId = uuidMatch[0];
          } else {
            const decoded = decodeUuid(seg);
            if (decoded && jobByIdMap.has(decoded)) {
              matchedId = decoded;
            } else {
              const lastDash = seg.lastIndexOf("-");
              if (lastDash !== -1) {
                const decodedTail = decodeUuid(seg.slice(lastDash + 1));
                if (decodedTail && jobByIdMap.has(decodedTail)) matchedId = decodedTail;
              }
            }
          }
          if (!matchedId && jobByIdMap.has(seg)) matchedId = seg;
          if (!matchedId || !v.created_at) return;

          const parsed = new Date(v.created_at);
          if (isNaN(parsed.getTime())) return;
          const ymd = toLocalYMD(parsed);
          if (!visitsByJob[matchedId]) visitsByJob[matchedId] = [];
          visitsByJob[matchedId].push(ymd);
        });
        setJobPageVisitsMap(visitsByJob);
      }
    } finally {
      setLoading(false);
    }
  };

  const filterByDateRange = (jobs: any[], sDate: string, eDate: string) => {
    const toLocalDateKey = (raw?: string | null) => {
      if (!raw) return "";
      const str = String(raw).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
      const parsed = new Date(str);
      if (!isNaN(parsed.getTime())) return toLocalYMD(parsed);
      return str.split("T")[0].split(" ")[0];
    };

    return jobs.filter(job => {
      let jobDate = "";
      if (job.status === "published") {
        jobDate = toLocalDateKey(job.posted_date);
      } else if (job.status === "scheduled") {
        jobDate = toLocalDateKey(job.scheduled_date);
      } else if (job.status === "draft") {
        jobDate = toLocalDateKey(job.posted_date || job.created_at);
      }

      if (!jobDate) return true;
      if (sDate && jobDate < sDate) return false;
      if (eDate && jobDate > eDate) return false;
      return true;
    });
  };

  const filterByDate = (jobs: any[]) => filterByDateRange(jobs, startDate, endDate);

  const getPreviousPeriodRange = (): { prevStart: string; prevEnd: string; prevLabel: string } | null => {
    if (datePreset === "lifetime") return null;
    const now = new Date();
    if (datePreset === "this_month") {
      return {
        prevStart: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        prevEnd: toLocalYMD(new Date(now.getFullYear(), now.getMonth(), 0)),
        prevLabel: "previous month",
      };
    }
    if (datePreset === "previous_month") {
      return {
        prevStart: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 2, 1)),
        prevEnd: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 1, 0)),
        prevLabel: "month before last",
      };
    }
    if (datePreset === "last_3_months") {
      return {
        prevStart: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 5, 1)),
        prevEnd: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 2, 0)),
        prevLabel: "prior 3 months",
      };
    }
    if (datePreset === "last_6_months") {
      return {
        prevStart: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 11, 1)),
        prevEnd: toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 5, 0)),
        prevLabel: "prior 6 months",
      };
    }
    if (datePreset === "last_1_year") {
      return {
        prevStart: toLocalYMD(new Date(now.getFullYear() - 2, now.getMonth() + 1, 1)),
        prevEnd: toLocalYMD(new Date(now.getFullYear() - 1, now.getMonth() + 1, 0)),
        prevLabel: "prior 12 months",
      };
    }
    if (datePreset === "custom" && startDate && endDate) {
      const s = new Date(startDate + "T00:00:00");
      const e = new Date(endDate + "T00:00:00");
      const spanDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000)) + 1);
      const pEnd = new Date(s.getTime() - 24 * 60 * 60 * 1000);
      const pStart = new Date(pEnd.getTime() - (spanDays - 1) * 24 * 60 * 60 * 1000);
      return {
        prevStart: toLocalYMD(pStart),
        prevEnd: toLocalYMD(pEnd),
        prevLabel: `prior ${spanDays}-day period`,
      };
    }
    return null;
  };

  const computePeriodStats = (allJobs: any[], sDate: string, eDate: string, price: number) => {
    const rangedJobs = filterByDateRange(allJobs, sDate, eDate);
    const pubJobs = rangedJobs.filter((j) => j.status === "published");
    const publishedCount = pubJobs.length;
    const formsSubmittedCount = new Set(
      pubJobs.map((j) => {
        if (j.admin_post_id) return j.admin_post_id;
        if (j.image && typeof j.image === "string" && j.image.trim()) return j.image.trim();
        const dateKey = (j.posted_date || "").split("T")[0];
        return `${(j.firm_name || "").trim().toLowerCase()}_${dateKey || j.id}`;
      })
    ).size;

    let earnings = 0;
    const jobsList = rangedJobs.map((job) => {
      const groupJobs = rangedJobs.filter((fj) => {
        const fjTime = Math.floor(new Date(fj.created_at).getTime() / 10000);
        const fjKey = fj.admin_post_id || fj.firm_name + "_" + fjTime;
        const uJobTime = Math.floor(new Date(job.created_at).getTime() / 10000);
        const uJobKey = job.admin_post_id || job.firm_name + "_" + uJobTime;
        return fjKey === uJobKey;
      });
      const pubCount = groupJobs.filter((j) => j.status === "published").length;
      let creditedAmount = 0;
      if (job.status === "published") {
        if (pubCount === 1) creditedAmount = price;
        else if (pubCount > 1) creditedAmount = price * 0.5;
        earnings += creditedAmount;
      }
      return { ...job, creditedAmount };
    });

    // Views calculation (strictly scoped to selected period sDate..eDate)
    const inPeriodIds = new Set(pubJobs.map((j) => String(j.id)));
    let viewsNew = 0;
    let viewsOlder = 0;

    allJobs.forEach((j) => {
      if (j.status !== "published") return;
      const jobTotalViews = Number(j.view_count || j.views || 0);

      const visits = jobPageVisitsMap[String(j.id)] || [];
      const rangeVisitCount = visits.filter((ymd) => {
        if (sDate && ymd < sDate) return false;
        if (eDate && ymd > eDate) return false;
        return true;
      }).length;

      if (inPeriodIds.has(String(j.id))) {
        viewsNew += !sDate && !eDate ? jobTotalViews : rangeVisitCount;
      } else if (sDate) {
        const postRaw = j.posted_date || j.created_at;
        const postParsed = postRaw ? new Date(postRaw) : null;
        const postYmd = postParsed && !isNaN(postParsed.getTime()) ? toLocalYMD(postParsed) : "";
        if (!postYmd || postYmd < sDate) {
          viewsOlder += rangeVisitCount;
        }
      }
    });

    const viewsCombined = viewsNew + viewsOlder;

    return {
      rangedJobs,
      draftsCount: rangedJobs.filter((j) => j.status === "draft").length,
      scheduledCount: rangedJobs.filter((j) => j.status === "scheduled").length,
      publishedCount,
      formsSubmittedCount,
      earnings,
      jobsList,
      viewsNew,
      viewsOlder,
      viewsCombined,
    };
  };

  
  useEffect(() => {
    if (datePreset === "custom") return;
    if (!currentUser || !userRole) return;
    
    const now = new Date();
    let start = "";
    let end = "";
    
    if (datePreset === "this_month") {
      start = toLocalYMD(new Date(now.getFullYear(), now.getMonth(), 1));
      end = toLocalYMD(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (datePreset === "previous_month") {
      start = toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      end = toLocalYMD(new Date(now.getFullYear(), now.getMonth(), 0));
    } else if (datePreset === "last_3_months") {
      start = toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 2, 1));
      end = toLocalYMD(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (datePreset === "last_6_months") {
      start = toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 5, 1));
      end = toLocalYMD(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (datePreset === "last_1_year") {
      start = toLocalYMD(new Date(now.getFullYear() - 1, now.getMonth() + 1, 1));
      end = toLocalYMD(new Date(now.getFullYear(), now.getMonth() + 1, 0));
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
  const [openTipKey, setOpenTipKey] = useState<string | null>(null);
  const [jobPageVisitsMap, setJobPageVisitsMap] = useState<Record<string, string[]>>({});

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

  const generateReportPngBlob = (r: ShareReportData): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const width = 920;
      const height = 640;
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
      ctx.font = "800 42px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`₹${r.earnings}`, width - 84, 240);

      const earnTrend = computeTrend(r.earnings, r.prevEarnings, " vs prev");
      if (earnTrend) {
        ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
        const pillW = ctx.measureText(earnTrend.text).width + 20;
        drawRoundedRect(ctx, width - 84 - pillW, 254, pillW, 24, 12);
        ctx.fillStyle = earnTrend.isUp ? "#d1fae5" : "#fee2e2";
        ctx.fill();
        ctx.fillStyle = earnTrend.isUp ? "#065f46" : "#991b1b";
        ctx.textAlign = "center";
        ctx.fillText(earnTrend.text, width - 84 - pillW / 2, 270);
      }
      ctx.textAlign = "left";

      // Row 1: 2 Metric Boxes (Jobs Posted & Job Forms)
      const boxes = [
        {
          label: "JOBS POSTED",
          val: String(r.publishedCount),
          trend: computeTrend(r.publishedCount, r.prevPublishedCount),
          bg: "#eff6ff",
          border: "#bfdbfe",
          labelCol: "#1d4ed8",
          valCol: "#1e3a8a",
        },
        {
          label: "JOB FORMS",
          val: String(r.formsSubmittedCount),
          trend: computeTrend(r.formsSubmittedCount, r.prevFormsSubmittedCount),
          bg: "#eef2ff",
          border: "#c7d2fe",
          labelCol: "#4338ca",
          valCol: "#312e81",
        },
      ];

      const boxGap = 14;
      const totalBoxesW = width - 112;
      const boxW = (totalBoxesW - boxGap) / 2;
      const boxY = 314;
      const boxH = 112;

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
        ctx.fillText(b.label, bx + boxW / 2, boxY + 30);

        ctx.fillStyle = b.valCol;
        ctx.font = "800 34px system-ui, -apple-system, sans-serif";
        ctx.fillText(b.val, bx + boxW / 2, boxY + 72);

        if (b.trend) {
          ctx.fillStyle = b.trend.isUp ? "#047857" : "#dc2626";
          ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
          ctx.fillText(b.trend.text, bx + boxW / 2, boxY + 96);
        }
      });

      // Row 2: 3 Job Views Reach Boxes
      const viewBoxes = [
        {
          label: "NEW JOBS VIEWS",
          sub: "Posted in period",
          val: (r.viewsNew || 0).toLocaleString(),
          trend: computeTrend(r.viewsNew, r.prevViewsNew),
          bg: "#f8fafc",
          border: "#cbd5e1",
          labelCol: "#475569",
          valCol: "#0f172a",
          subCol: "#64748b",
          dark: false,
        },
        {
          label: "OLDER JOBS VIEWS",
          sub: "Views in period",
          val: (r.viewsOlder || 0).toLocaleString(),
          trend: computeTrend(r.viewsOlder, r.prevViewsOlder),
          bg: "#f0f9ff",
          border: "#bae6fd",
          labelCol: "#0369a1",
          valCol: "#0c4a6e",
          subCol: "#0284c7",
          dark: false,
        },
        {
          label: "OVERALL VIEWS",
          sub: "All-time reach",
          val: (r.viewsCombined || 0).toLocaleString(),
          trend: computeTrend(r.viewsCombined, r.prevViewsCombined),
          bg: "#0f172a",
          border: "#0f172a",
          labelCol: "#94a3b8",
          valCol: "#ffffff",
          subCol: "#cbd5e1",
          dark: true,
        },
      ];
      const vBoxW = (totalBoxesW - boxGap * 2) / 3;
      const vBoxY = 442;
      const vBoxH = 114;

      viewBoxes.forEach((vb, idx) => {
        const bx = 56 + idx * (vBoxW + boxGap);
        drawRoundedRect(ctx, bx, vBoxY, vBoxW, vBoxH, 16);
        ctx.fillStyle = vb.bg;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = vb.border;
        ctx.stroke();

        ctx.fillStyle = vb.labelCol;
        ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(vb.label, bx + vBoxW / 2, vBoxY + 28);

        ctx.fillStyle = vb.valCol;
        ctx.font = "800 32px system-ui, -apple-system, sans-serif";
        ctx.fillText(vb.val, bx + vBoxW / 2, vBoxY + 68);

        if (vb.trend) {
          ctx.fillStyle = vb.dark
            ? vb.trend.isUp
              ? "#34d399"
              : "#f87171"
            : vb.trend.isUp
            ? "#047857"
            : "#dc2626";
          ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
          ctx.fillText(vb.trend.text, bx + vBoxW / 2, vBoxY + 92);
        } else {
          ctx.fillStyle = vb.subCol;
          ctx.font = "500 11px system-ui, -apple-system, sans-serif";
          ctx.fillText(vb.sub, bx + vBoxW / 2, vBoxY + 92);
        }
      });
      ctx.textAlign = "left";

      // Footer line
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(56, 574);
      ctx.lineTo(width - 56, 574);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.font = "500 12px system-ui, -apple-system, sans-serif";
      ctx.fillText("Generated via Trapped Into Architecture Admin Panel", 56, 598);

      ctx.textAlign = "right";
      ctx.fillText(`Generated on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`, width - 56, 598);
      ctx.textAlign = "left";

      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadReportPng = async () => {
    if (!shareReport) return;
    setSharingImage(true);
    try {
      const blob = cachedReportBlob || (await generateReportPngBlob(shareReport));
      if (!blob) return;
      const safeName = shareReport.adminName.replace(/[^a-z0-9]+/gi, "_");
      downloadBlob(blob, `TIA_Report_${safeName}.png`);
    } finally {
      setSharingImage(false);
    }
  };

  const buildSummaryText = (r: ShareReportData) => {
    const periodViews = (r.viewsNew || 0) + (r.viewsOlder || 0);
    const earnDiff = r.prevEarnings !== null && r.prevEarnings !== undefined ? r.earnings - r.prevEarnings : null;
    const earnPct = r.prevEarnings && r.prevEarnings > 0 && earnDiff !== null
      ? Math.round((earnDiff / r.prevEarnings) * 100)
      : earnDiff !== null && r.earnings > 0
      ? 100
      : 0;
    const trendNote = earnDiff !== null
      ? ` (${earnDiff >= 0 ? "▲ +" : "▼ -"}${Math.abs(earnPct)}% vs ${r.prevLabel || "previous period"})`
      : "";
    return [
      `*Trapped Into Architecture — Admin Activity Report*`,
      `Admin: ${r.adminName} (${r.adminRole})`,
      `Period: ${r.periodLabel}`,
      `Jobs Posted: ${r.publishedCount} | Job Forms: ${r.formsSubmittedCount}`,
      `Total Earned: ₹${r.earnings}${trendNote}`,
      `Combined Activity: ${r.viewsCombined.toLocaleString()} (New: ${r.viewsNew.toLocaleString()}, Older: ${r.viewsOlder.toLocaleString()})`,
    ].join("\n");
  };

  const handleShareButtonClick = async () => {
    if (!shareReport) return;
    setShareNotice(null);

    const isMobile =
      typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    // On mobile, directly open native share sheet with the PNG image
    if (isMobile) {
      setSharingImage(true);
      try {
        const blob = cachedReportBlob || (await generateReportPngBlob(shareReport));
        if (blob) {
          const safeName = shareReport.adminName.replace(/[^a-z0-9]+/gi, "_");
          const file = new File([blob], `TIA_Report_${safeName}.png`, { type: "image/png" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${shareReport.adminName} — Activity Report`,
              files: [file],
            });
            return;
          }
        }
      } catch {
        // User cancelled or fallback to submenu
      } finally {
        setSharingImage(false);
      }
    }

    // On desktop (or fallback), toggle clean share submenu
    setShareMenuOpen((prev) => !prev);
  };

  const handleCopyReportImage = async () => {
    if (!shareReport) return;
    setSharingImage(true);
    setShareNotice(null);
    setShareMenuOpen(false);
    try {
      const blob = cachedReportBlob || (await generateReportPngBlob(shareReport));
      if (!blob) return;

      if (typeof ClipboardItem !== "undefined" && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setShareNotice("Image copied! Paste (Ctrl+V) in WhatsApp, Facebook, or anywhere.");
      } else {
        const safeName = shareReport.adminName.replace(/[^a-z0-9]+/gi, "_");
        downloadBlob(blob, `TIA_Report_${safeName}.png`);
        setShareNotice("Clipboard image copy isn't supported here — downloaded PNG instead.");
      }
    } catch {
      setShareNotice("Could not copy image to clipboard. Use Download Image instead.");
    } finally {
      setSharingImage(false);
    }
  };

  const handleSubmenuWhatsApp = () => {
    if (!shareReport) return;
    setShareMenuOpen(false);
    const digits = (shareReport.adminPhone || "").replace(/[^0-9]/g, "");
    const fullPhone = digits ? (digits.length === 10 ? "91" + digits : digits) : "";
    const text = encodeURIComponent(buildSummaryText(shareReport));
    const url = fullPhone
      ? `https://wa.me/${fullPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleSubmenuFacebook = () => {
    if (!shareReport) return;
    setShareMenuOpen(false);
    const text = encodeURIComponent(buildSummaryText(shareReport));
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("https://trappedintoarchitecture.com")}&quote=${text}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleSubmenuSystemShare = async () => {
    if (!shareReport) return;
    setShareMenuOpen(false);
    setSharingImage(true);
    try {
      const blob = cachedReportBlob || (await generateReportPngBlob(shareReport));
      if (!blob) return;
      const safeName = shareReport.adminName.replace(/[^a-z0-9]+/gi, "_");
      const file = new File([blob], `TIA_Report_${safeName}.png`, { type: "image/png" });
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${shareReport.adminName} — Activity Report`,
          files: [file],
        });
      }
    } catch {
      // Ignore user cancel
    } finally {
      setSharingImage(false);
    }
  };

  return (
    <div className="text-black flex flex-col">
      <section className="flex-1 w-full px-6 lg:px-12 py-10 max-w-[1400px] mx-auto">
        <div className="flex justify-between items-center mb-8 gap-3">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold">Admin Activity</h1>
              <p className="text-gray-600 mt-1">
                {currentUser?.display_name || currentUser?.full_name || currentUser?.username}
              </p>
            </div>
          </div>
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
                const price = admin.rupees_per_post ?? rupeesPerPost ?? 10;
                const currentStats = computePeriodStats(allAdminJobs, startDate, endDate, price);
                const {
                  rangedJobs: filteredAdminJobs,
                  draftsCount,
                  scheduledCount,
                  publishedCount,
                  formsSubmittedCount,
                  earnings,
                  jobsList,
                  viewsNew,
                  viewsOlder,
                  viewsCombined,
                } = currentStats;

                const prevRange = getPreviousPeriodRange();
                const prevStats = prevRange
                  ? computePeriodStats(allAdminJobs, prevRange.prevStart, prevRange.prevEnd, price)
                  : null;

                const renderTrendPill = (
                  tipId: string,
                  currentVal: number,
                  prevVal: number | null | undefined,
                  unitPrefix: string,
                  metricLabel: string,
                  compact = false
                ) => {
                  if (prevVal === null || prevVal === undefined || !prevRange) return null;
                  const diff = currentVal - prevVal;
                  if (diff === 0 && prevVal === 0) return null;
                  const pct =
                    prevVal === 0
                      ? currentVal > 0
                        ? 100
                        : 0
                      : Math.round((diff / prevVal) * 100);
                  const isUp = diff >= 0;
                  const arrow = isUp ? "▲" : "▼";
                  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
                  const absDiff = Math.abs(diff).toLocaleString();
                  const absPct = Math.abs(pct);
                  const explanation = isUp
                    ? `You had ${unitPrefix}${absDiff} (${absPct}%) more ${metricLabel} than the ${prevRange.prevLabel} (${unitPrefix}${prevVal.toLocaleString()}).`
                    : `You had ${unitPrefix}${absDiff} (${absPct}%) less ${metricLabel} than the ${prevRange.prevLabel} (${unitPrefix}${prevVal.toLocaleString()}).`;
                  const isOpen = openTipKey === tipId;

                  if (compact) {
                    return (
                      <div className="relative inline-flex items-center mt-1 group">
                        <button
                          type="button"
                          onClick={() => setOpenTipKey(isOpen ? null : tipId)}
                          title={explanation}
                          className={`text-[11px] font-extrabold cursor-pointer hover:underline ${
                            isUp ? "text-emerald-700" : "text-red-600"
                          }`}
                        >
                          {arrow} {sign}{absPct}%
                        </button>
                        <div
                          className={`${
                            isOpen ? "block" : "hidden group-hover:block"
                          } absolute left-0 top-5 z-30 w-52 p-2.5 rounded-xl bg-slate-900 text-slate-50 text-[10px] leading-snug shadow-xl border border-slate-700 text-left`}
                        >
                          {explanation}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="relative inline-flex items-center group">
                      <button
                        type="button"
                        onClick={() => setOpenTipKey(isOpen ? null : tipId)}
                        title={explanation}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold border cursor-pointer ${
                          isUp
                            ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                            : "bg-red-100 text-red-800 border-red-300"
                        }`}
                      >
                        <span>{arrow}</span>
                        <span>
                          {sign}{unitPrefix}{absDiff} ({sign}{absPct}%)
                        </span>
                      </button>
                      <div
                        className={`${
                          isOpen ? "block" : "hidden group-hover:block"
                        } absolute right-0 top-6 z-30 w-60 p-2.5 rounded-xl bg-slate-900 text-slate-50 text-[11px] leading-snug shadow-xl border border-slate-700 text-left`}
                      >
                        {explanation}
                      </div>
                    </div>
                  );
                };
                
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
                            onClick={() => {
                              setShareNotice(null);
                              setShareMenuOpen(false);
                              setShareReport({
                                adminId: admin.id,
                                adminName: resolvedDisplayName,
                                adminEmail: admin.email || "",
                                adminRole: (admin.role || "").replace(/_/g, " "),
                                adminPhone: admin.whatsapp_number || admin.phone || "",
                                periodLabel,
                                prevLabel: prevRange?.prevLabel || null,
                                ratePerPost: price,
                                publishedCount,
                                prevPublishedCount: prevStats ? prevStats.publishedCount : null,
                                formsSubmittedCount,
                                prevFormsSubmittedCount: prevStats ? prevStats.formsSubmittedCount : null,
                                earnings,
                                prevEarnings: prevStats ? prevStats.earnings : null,
                                viewsNew,
                                prevViewsNew: prevStats ? prevStats.viewsNew : null,
                                viewsOlder,
                                prevViewsOlder: prevStats ? prevStats.viewsOlder : null,
                                viewsCombined,
                                prevViewsCombined: prevStats ? prevStats.viewsCombined : null,
                              });
                            }}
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
                        <div className="text-right space-y-1">
                          <div className="text-3xl font-black text-emerald-700 tracking-tight">
                            ₹{earnings}
                          </div>
                          {renderTrendPill(`earn-${admin.id}`, earnings, prevStats?.earnings, "₹", "earnings")}
                        </div>
                      </div>

                      {/* TIER 2: JOBS POSTED & JOB FORMS SUBMITTED */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-blue-50/80 p-3.5 rounded-2xl border border-blue-200/70 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-blue-700 mb-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider">Jobs Posted</span>
                            <Briefcase size={14} className="text-blue-500 shrink-0" />
                          </div>
                          <div className="text-2xl font-extrabold text-blue-950">{publishedCount}</div>
                          {renderTrendPill(`jobs-${admin.id}`, publishedCount, prevStats?.publishedCount, "", "jobs posted", true)}
                        </div>

                        <div className="bg-indigo-50/80 p-3.5 rounded-2xl border border-indigo-200/70 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-indigo-700 mb-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider">Job Forms</span>
                            <FileText size={14} className="text-indigo-500 shrink-0" />
                          </div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-extrabold text-indigo-950">{formsSubmittedCount}</span>
                            <span className="text-[11px] font-semibold text-indigo-600">submitted</span>
                          </div>
                          {renderTrendPill(`forms-${admin.id}`, formsSubmittedCount, prevStats?.formsSubmittedCount, "", "job forms", true)}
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

                      {/* TIER 4: JOB POST VIEWS & REACH */}
                      <div className="pt-1">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5 px-0.5">
                          Job Post Views &amp; Reach
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                            <div className="text-[10px] font-bold uppercase text-slate-500">New Jobs</div>
                            <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                              {viewsNew.toLocaleString()}
                            </div>
                            {renderTrendPill(`vnew-${admin.id}`, viewsNew, prevStats?.viewsNew, "", "views on new posts", true)}
                          </div>

                          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                            <div className="text-[10px] font-bold uppercase text-slate-500">Older Jobs</div>
                            <div className="text-lg font-extrabold text-sky-700 tabular-nums mt-0.5">
                              {viewsOlder.toLocaleString()}
                            </div>
                            {renderTrendPill(`vold-${admin.id}`, viewsOlder, prevStats?.viewsOlder, "", "views on older posts", true)}
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900 text-white">
                            <div className="text-[10px] font-bold uppercase text-slate-400">Combined Activity</div>
                            <div className="text-lg font-extrabold tabular-nums mt-0.5">
                              {viewsCombined.toLocaleString()}
                            </div>
                            {renderTrendPill(`vcomb-${admin.id}`, viewsCombined, prevStats?.viewsCombined, "", "combined period views", true)}
                          </div>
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
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-visible animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white rounded-t-3xl flex items-center justify-between">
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
                  setShareNotice(null);
                  setShareMenuOpen(false);
                }}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Clean Visual Preview of the Shareable Report */}
            <div className="p-6 space-y-5 bg-slate-50 rounded-b-3xl">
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
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Total Amount Earned
                      </div>
                      <div className="text-xs text-emerald-700 mt-0.5">
                        {shareReport.publishedCount} published job(s) across {shareReport.formsSubmittedCount} form(s)
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="text-3xl font-black text-emerald-700">
                        ₹{shareReport.earnings}
                      </div>
                      {(() => {
                        const t = computeTrend(shareReport.earnings, shareReport.prevEarnings, " vs prev");
                        if (!t) return null;
                        return (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            t.isUp ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                          }`}>
                            {t.text}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-blue-700">Jobs Posted</div>
                      <div className="text-lg font-extrabold text-blue-950 mt-0.5">{shareReport.publishedCount}</div>
                      {(() => {
                        const t = computeTrend(shareReport.publishedCount, shareReport.prevPublishedCount);
                        return t ? (
                          <div className={`text-[11px] font-extrabold mt-0.5 ${t.isUp ? "text-emerald-700" : "text-red-600"}`}>
                            {t.text}
                          </div>
                        ) : null;
                      })()}
                    </div>
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-indigo-700">Job Forms</div>
                      <div className="text-lg font-extrabold text-indigo-950 mt-0.5">{shareReport.formsSubmittedCount}</div>
                      {(() => {
                        const t = computeTrend(shareReport.formsSubmittedCount, shareReport.prevFormsSubmittedCount);
                        return t ? (
                          <div className={`text-[11px] font-extrabold mt-0.5 ${t.isUp ? "text-emerald-700" : "text-red-600"}`}>
                            {t.text}
                          </div>
                        ) : null;
                      })()}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-slate-600">New Jobs Views</div>
                      <div className="text-base font-extrabold text-slate-900 mt-0.5">
                        {(shareReport.viewsNew || 0).toLocaleString()}
                      </div>
                      {(() => {
                        const t = computeTrend(shareReport.viewsNew, shareReport.prevViewsNew);
                        return t ? (
                          <div className={`text-[11px] font-extrabold mt-0.5 ${t.isUp ? "text-emerald-700" : "text-red-600"}`}>
                            {t.text}
                          </div>
                        ) : null;
                      })()}
                    </div>
                    <div className="bg-sky-50 border border-sky-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-sky-700">Older Jobs Views</div>
                      <div className="text-base font-extrabold text-sky-950 mt-0.5">
                        {(shareReport.viewsOlder || 0).toLocaleString()}
                      </div>
                      {(() => {
                        const t = computeTrend(shareReport.viewsOlder, shareReport.prevViewsOlder);
                        return t ? (
                          <div className={`text-[11px] font-extrabold mt-0.5 ${t.isUp ? "text-emerald-700" : "text-red-600"}`}>
                            {t.text}
                          </div>
                        ) : null;
                      })()}
                    </div>
                    <div className="bg-slate-900 text-white rounded-xl p-2.5">
                      <div className="text-[10px] font-bold uppercase text-slate-300">Overall Views</div>
                      <div className="text-base font-extrabold mt-0.5">
                        {(shareReport.viewsCombined || 0).toLocaleString()}
                      </div>
                      {(() => {
                        const t = computeTrend(shareReport.viewsCombined, shareReport.prevViewsCombined);
                        return t ? (
                          <div className={`text-[11px] font-extrabold mt-0.5 ${t.isUp ? "text-emerald-400" : "text-red-400"}`}>
                            {t.text}
                          </div>
                        ) : null;
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {shareNotice && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  <Check size={15} className="text-emerald-600 shrink-0" />
                  <span>{shareNotice}</span>
                </div>
              )}

              {/* Action Buttons: Download Image + Simple Share (submenu on desktop, native share on mobile) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative">
                <button
                  type="button"
                  onClick={handleDownloadReportPng}
                  disabled={sharingImage}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Download size={16} />
                  <span>{sharingImage ? "Generating..." : "Download Image"}</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={handleShareButtonClick}
                    disabled={sharingImage}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Share2 size={16} />
                    <span>{sharingImage ? "Preparing..." : "Share"}</span>
                  </button>

                  {/* Desktop Share Submenu */}
                  {shareMenuOpen && (
                    <div className="absolute right-0 bottom-full mb-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 text-sm">
                      <button
                        type="button"
                        onClick={handleCopyReportImage}
                        className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-slate-800 hover:bg-slate-50 font-semibold transition cursor-pointer"
                      >
                        <Copy size={15} className="text-indigo-600" />
                        <span>Copy Image</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSubmenuWhatsApp}
                        className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-slate-800 hover:bg-emerald-50 font-semibold transition cursor-pointer"
                      >
                        <MessageCircle size={15} className="text-emerald-600" />
                        <span>WhatsApp</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSubmenuFacebook}
                        className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-slate-800 hover:bg-blue-50 font-semibold transition cursor-pointer"
                      >
                        <Share2 size={15} className="text-blue-600" />
                        <span>Facebook</span>
                      </button>

                      {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                        <button
                          type="button"
                          onClick={handleSubmenuSystemShare}
                          className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 font-medium border-t border-slate-100 mt-1 pt-2.5 transition cursor-pointer"
                        >
                          <Share2 size={14} className="text-slate-500" />
                          <span>More Apps...</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




