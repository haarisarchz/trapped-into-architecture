"use client";
import { createPortal } from "react-dom";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/utils/formatDate";
import { generateJobUrl } from "@/utils/jobUrl";
import PaginationControls from "@/components/PaginationControls";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { verifyClientAdminSession } from "@/components/admin/AdminRouteGuard";
import { ALL_ADMIN_ROLES } from "@/lib/adminRoles";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";


import { Share, Check, Copy, Settings, Eye, Edit2, Trash2, ChevronRight, RefreshCw, CheckCircle2, XCircle, Clock, Building2, User, ExternalLink, AlertCircle, Briefcase, FileText, Star } from "lucide-react";
import { formatWhatsAppPost } from "@/utils/socialFormats";
import FeaturedPostModal from "@/components/admin/FeaturedPostModal";
import FeaturedBadge from "@/components/FeaturedBadge";
import { canManageFeatured, isActiveFeatured } from "@/utils/featured";

function AdminShareButton({ job, allJobs = [] }: { job: any, allJobs?: any[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [batchJobs, setBatchJobs] = useState<any[]>(() => {
    if (allJobs && allJobs.length > 0) {
      const match = allJobs.filter((j: any) =>
        j.firm_name === job.firm_name &&
        ((j.posted_date && job.posted_date && j.posted_date === job.posted_date) || (!j.posted_date && !job.posted_date)) &&
        (j.image === job.image)
      );
      if (match.length > 0) return match;
    }
    return [job];
  });

  useEffect(() => {
    setIsMobile(/Mobi|Android|iPhone/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    async function fetchSiblings() {
      if (!job.firm_name) return;
      try {
        let query = supabase.from("jobs").select("*").eq("firm_name", job.firm_name);
        if (job.posted_date) query = query.eq("posted_date", job.posted_date);
        else query = query.is("posted_date", null);
        if (job.image) query = query.eq("image", job.image);

        const { data } = await query;
        if (data && data.length > 0) {
          setBatchJobs(data);
        }
      } catch (e) {
        console.error("Error fetching siblings", e);
      }
    }
    fetchSiblings();
  }, [job.id, job.firm_name, job.posted_date, job.image]);
  
  const url = "https://www.trappedintoarchitecture.com" + generateJobUrl(job);
  const text = formatWhatsAppPost(batchJobs.length > 0 ? batchJobs : [job], url);

  const copyLink = async (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("input");
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      setIsOpen(false);
    } catch (err) {
      console.warn("Copy link failed", err);
    }
  };

  const copyText = async (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
      setIsOpen(false);
    } catch (err) {
      console.warn("Copy text failed", err);
    }
  };

  const shareText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(url);

  const shareLinks = [
    { name: "WhatsApp", href: `https://api.whatsapp.com/send?text=${shareText}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodeURIComponent((batchJobs.length > 1 ? batchJobs.map(j => j.position).join(', ') : job.position) + ' at ' + job.firm_name + '\n')}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { name: "Telegram", href: `https://t.me/share/url?url=${encodedUrl}&text=${shareText}` }
  ];

  return (
    <div className="relative inline-block text-left" onMouseLeave={() => setIsOpen(false)}>
      <button 
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 transition flex items-center gap-2"
      >
        <Share size={16} /> Share
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-100 rounded-xl shadow-lg z-[99999] overflow-hidden">
          <div className="py-1">
            <button 
              onClick={copyLink} 
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex justify-between items-center"
            >
              <span>{copied ? "Copied Link!" : "Copy Link"}</span>
              {copied && <Check size={14} className="text-green-500" />}
            </button>
            <button 
              onClick={copyText} 
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex justify-between items-center"
            >
              <span>{copiedText ? "Copied with Formatting!" : "Copy with Formatting"}</span>
              {copiedText && <Check size={14} className="text-green-500" />}
            </button>
            <div className="h-px bg-gray-100 my-1"></div>
            {shareLinks.map((link) => (
              <a 
                key={link.name}
                href={link.href}
                target="_blank" rel="noopener noreferrer"
                onClick={e => { e.stopPropagation(); setIsOpen(false); }}
                className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                {link.name}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


function getJobDraftSavedDate(job: any): string | null {
  if (job.updated_at) return job.updated_at;
  if (job.created_at) return job.created_at;

  // Fallback: Check if image filename contains upload timestamp (e.g. smart-upload-1791726754536.jpg)
  if (job.image && typeof job.image === 'string') {
    const match = job.image.match(/(\d{13})/);
    if (match) {
      const ts = parseInt(match[1], 10);
      if (!isNaN(ts) && ts > 1600000000000 && ts < 2200000000000) {
        return new Date(ts).toISOString();
      }
    }
  }

  if (job.posted_date) return job.posted_date;
  return null;
}

function AdminJobsContent() {
  const [highlightId, setHighlightId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hid = params.get("highlight");
    if (hid) {
      setHighlightId(hid);
      setTimeout(() => {
        const el = document.getElementById(`job-${hid}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 500);
      setTimeout(() => setHighlightId(null), 4000);
    }
  }, []);


  const router = useRouter();

  const searchParams = useSearchParams();

const statusFilter = searchParams.get("status");
const typeFilter = searchParams.get("type");
const tabParam = searchParams.get("tab");

  const [activeMainTab, setActiveMainTab] = useState<"main" | "submissions">(
    tabParam === "submissions" ? "submissions" : "main"
  );
  const swipeHandlers = useSwipeTabs({
    tabs: ["main", "submissions"] as const,
    activeTab: activeMainTab,
    onChangeTab: (t) => {
      setActiveMainTab(t);
      router.push(t === "submissions" ? "/admin/jobs?tab=submissions" : "/admin/jobs");
    },
  });
  const [selectedFlyer, setSelectedFlyer] = useState<string | null>(null);
  const [reviewModalJob, setReviewModalJob] = useState<any | null>(null);
  const [showMobileStats, setShowMobileStats] = useState(false);

  const [jobs, setJobs] = useState<any[]>([]);
  const [jobStats, setJobStats] = useState({
    activeJobs: 0,
    outdatedJobs: 0,
    expiredJobs: 0,
    draftJobs: 0,
    scheduledJobs: 0,
    totalJobs: 0,
    activeInternships: 0,
    outdatedInternships: 0,
    expiredInternships: 0,
    totalInternships: 0,
  });
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loggedProfile, setLoggedProfile] = useState<any>(null);
  const [jobToDelete, setJobToDelete] = useState<any>(null);
  const [jobToApprove, setJobToApprove] = useState<any>(null);
  const [approvingMode, setApprovingMode] = useState<"single" | "all" | null>(null);
  const [featuredTargetJob, setFeaturedTargetJob] = useState<any>(null);
  
  const [sortField, setSortField] = useState<string>("posted_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const getFilterUrl = (newStatus?: string | null, newType?: string | null) => {
    const s = newStatus !== undefined ? newStatus : statusFilter;
    const t = newType !== undefined ? newType : typeFilter;
    const params = new URLSearchParams();
    if (s) params.set("status", s);
    if (t) params.set("type", t);
    const qs = params.toString();
    return "/admin/jobs" + (qs ? `?${qs}` : "");
  };

  useEffect(() => {
    const init = async () => {
      const auth = await verifyClientAdminSession(ALL_ADMIN_ROLES);
      if (!auth.ok) {
        router.push("/");
        return;
      }
      setCurrentUser(auth.profile);
      fetchJobs(auth.profile.id);
    };
    init();
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    const fetchJobStats = async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("*");
      if (error) console.error("fetchJobStats error:", error);
      if (!data) return;

      const todayStr = new Date().toISOString().split("T")[0];
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      let activeJobs = 0;
      let outdatedJobs = 0;
      let expiredJobs = 0;
      let draftJobs = 0;
      let scheduledJobs = 0;
      let activeInternships = 0;
      let outdatedInternships = 0;
      let expiredInternships = 0;

      data.forEach((job: any) => {
        if (job.status === "trash" || job.status === "pending_review") return;
        if (job.status === "draft") {
          draftJobs++;
          return;
        }
        if (job.status === "scheduled") {
          scheduledJobs++;
          return;
        }
        if (job.status !== "published") return;

        const isIntern =
          (job.employment_type || "").toLowerCase().includes("intern") ||
          (job.position || "").toLowerCase().includes("intern") ||
          (job.category || "").toLowerCase().includes("intern");
        const isExpired = Boolean(job.post_expiry_date && job.post_expiry_date < todayStr);
        const isOutdated = !isExpired && Boolean(job.posted_date && new Date(job.posted_date) < thirtyDaysAgo);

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

      setJobStats({
        activeJobs,
        outdatedJobs,
        expiredJobs,
        draftJobs,
        scheduledJobs,
        totalJobs: activeJobs + outdatedJobs + expiredJobs + draftJobs + scheduledJobs,
        activeInternships,
        outdatedInternships,
        expiredInternships,
        totalInternships: activeInternships + outdatedInternships + expiredInternships,
      });
    };
    fetchJobStats();
  }, [jobs.length]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const getSortedJobs = (jobsList: any[]) => {
    return [...jobsList].sort((a, b) => {
      let valA, valB;
      switch (sortField) {
        case "position":
          valA = a.position || "";
          valB = b.position || "";
          break;
        case "firm_name":
          valA = a.firm_name || "";
          valB = b.firm_name || "";
          break;
        case "id":
          valA = a.id || 0;
          valB = b.id || 0;
          break;
        case "state":
          valA = a.state || "";
          valB = b.state || "";
          break;
        case "city":
          valA = a.city || "";
          valB = b.city || "";
          break;
        case "view_count":
          valA = Number(a.view_count || 0);
          valB = Number(b.view_count || 0);
          break;
        case "posted_by":
          valA = a.profiles?.display_name || a.profiles?.full_name || a.profiles?.username || "Unknown";
          valB = b.profiles?.display_name || b.profiles?.full_name || b.profiles?.username || "Unknown";
          break;
        case "posted_date": {
          const getJobDateVal = (j: any) => {
            if (j.status === "draft") {
              const d = getJobDraftSavedDate(j);
              return d ? new Date(d).getTime() : 0;
            }
            return j.posted_date ? new Date(j.posted_date).getTime() : 0;
          };
          valA = getJobDateVal(a);
          valB = getJobDateVal(b);
          break;
        }
        case "status":
          valA = a.status || "";
          valB = b.status || "";
          break;
        default:
          valA = 0;
          valB = 0;
      }
      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  };

  /* FETCH JOBS */

const fetchJobs = async (verifiedUserId?: string) => {
    let uid = verifiedUserId;
    if (!uid) {
      const { data: userData } = await supabase.auth.getUser();
      uid = userData?.user?.id;
    }

    let query = supabase.from("jobs").select("*");
    if (statusFilter && !["active", "expired", "outdated"].includes(statusFilter)) {
      query = query.eq("status", statusFilter);
    }

    const [callerRes, jobsRes, profilesRes] = await Promise.all([
      uid
        ? supabase
            .from("profiles")
            .select("id, username, display_name, full_name, role")
            .eq("id", uid)
            .single()
        : Promise.resolve({ data: null }),
      query.order("id", { ascending: false }),
      supabase.from("profiles").select("id, display_name, full_name, username, role"),
    ]);

    const callerProfile = callerRes.data || null;
    setLoggedProfile(callerProfile);

    if (jobsRes.error) console.log(jobsRes.error);
    let filteredJobs = jobsRes.data || [];
    const profilesMap: any = {};
    if (profilesRes.data) {
      profilesRes.data.forEach((p: any) => (profilesMap[p.id] = p));
    }
    const roleStr = (callerProfile?.role || "").toLowerCase().replace(/[\s_]+/g, "");
    filteredJobs = filteredJobs.map((job) => ({
      ...job,
      profiles: job.author_id ? profilesMap[job.author_id] : null
    }));
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    if (statusFilter === "trash") {
      const isTopAdmin = roleStr === "ceo" || roleStr === "superadmin" || roleStr === "admin";
      const myId = callerProfile?.id;
      filteredJobs = filteredJobs.filter(
        (job) => job.status === "trash" && (isTopAdmin || (myId && job.author_id === myId))
      );
    } else {
      // Exclude soft-deleted jobs from all active views
      filteredJobs = filteredJobs.filter((job) => job.status !== "trash");

      if (statusFilter === "active") {
        filteredJobs = filteredJobs.filter((job) => {
          if (job.status !== "published") return false;
          const isExplicitlyExpired = job.post_expiry_date && job.post_expiry_date < todayStr;
          const isOld = job.posted_date && new Date(job.posted_date) < thirtyDaysAgo;
          return !isExplicitlyExpired && !isOld;
        });
      }
      if (statusFilter === "outdated") {
        filteredJobs = filteredJobs.filter((job) => {
          if (job.status !== "published") return false;
          const isExplicitlyExpired = job.post_expiry_date && job.post_expiry_date < todayStr;
          const isOld = job.posted_date && new Date(job.posted_date) < thirtyDaysAgo;
          return isOld && !isExplicitlyExpired;
        });
      }
      if (statusFilter === "expired") {
        filteredJobs = filteredJobs.filter(
          (job) => job.status === "published" && job.post_expiry_date && job.post_expiry_date < todayStr
        );
      }
    }

    setJobs(filteredJobs);
  };

  /* DELETE JOB MODAL LOGIC */
  const deleteJob = (job: any) => {
    setJobToDelete(job);
  };

  const executeDelete = async (mode: "single" | "all" | "permanent_single" | "permanent_all") => {
    if (!jobToDelete) return;

    try {
      let err: any = null;

      if (mode === "permanent_single") {
        const { error } = await supabase.from("jobs").delete().eq("id", jobToDelete.id);
        err = error;
      } else if (mode === "permanent_all") {
        let query = supabase
          .from("jobs")
          .delete()
          .eq("firm_name", jobToDelete.firm_name)
          .eq("status", jobToDelete.status);
        if (jobToDelete.posted_date) query = query.eq("posted_date", jobToDelete.posted_date);
        if (jobToDelete.image) query = query.eq("image", jobToDelete.image);
        const { error } = await query;
        err = error;
      } else if (mode === "single") {
        const { error } = await supabase
          .from("jobs")
          .update({ status: "trash" })
          .eq("id", jobToDelete.id);
        err = error;
      } else {
        let query = supabase
          .from("jobs")
          .update({ status: "trash" })
          .eq("firm_name", jobToDelete.firm_name)
          .eq("status", jobToDelete.status);

        if (jobToDelete.posted_date) query = query.eq("posted_date", jobToDelete.posted_date);
        if (jobToDelete.image) query = query.eq("image", jobToDelete.image);

        const { error } = await query;
        err = error;
      }

      if (err) {
        alert("Failed to delete job: " + (err.message || "Permission or database error."));
        return;
      }

      setJobToDelete(null);
      await fetchJobs();
    } catch (e: any) {
      alert("Failed to delete job: " + (e?.message || "Unexpected error."));
    }
  };

  const handleRestoreJob = async (job: any) => {
    const { error } = await supabase
      .from("jobs")
      .update({ status: "published" })
      .eq("id", job.id);
    if (error) {
      alert("Failed to restore job: " + error.message);
      return;
    }
    fetchJobs();
  };

  const handlePermanentDeleteJob = async (job: any) => {
    if (!confirm(`Permanently delete "${job.position || 'this job'}" at "${job.firm_name}"? This CANNOT be undone.`)) return;
    const { error } = await supabase.from("jobs").delete().eq("id", job.id);
    if (error) {
      alert("Failed to permanently delete job: " + error.message);
      return;
    }
    fetchJobs();
  };

  const handleApproveJob = (job: any) => {
    setJobToApprove(job);
  };

  const getApproveSiblings = (targetJob: any) => {
    if (!targetJob) return [];
    return pendingReviewJobs.filter((j) => {
      if (j.firm_name !== targetJob.firm_name) return false;
      if (targetJob.posted_date && j.posted_date !== targetJob.posted_date) return false;
      if (targetJob.image && j.image !== targetJob.image) return false;
      return true;
    });
  };

  const executeApprove = async (mode: "single" | "all") => {
    if (!jobToApprove || approvingMode) return;
    setApprovingMode(mode);
    try {
      const targets = mode === "all" ? getApproveSiblings(jobToApprove) : [jobToApprove];
      const list = targets.length > 0 ? targets : [jobToApprove];
      const now = new Date().toISOString();

      const results = await Promise.all(
        list.map(async (target) => {
          let updatePayload: any = {
            status: "published",
            posted_date: now,
            review_notes: null,
          };

          if (target.edit_request_payload && typeof target.edit_request_payload === "object") {
            updatePayload = {
              ...updatePayload,
              ...target.edit_request_payload,
              edit_request_payload: null,
            };
          }

          const { error } = await supabase.from("jobs").update(updatePayload).eq("id", target.id);
          if (error) throw error;

          fetch("/api/publish/social", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ job_id: target.id }),
          }).catch((err) => console.error("Social publish error:", err));

          fetch("/api/notify/company-job-published", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ job_id: target.id }),
          }).catch((err) => console.error("Company notification error:", err));

          return target.position || "opening";
        })
      );

      setJobToApprove(null);
      alert(
        results.length === 1
          ? `Opening for "${results[0]}" at "${jobToApprove.firm_name}" is now live and published!`
          : `Approved and published ${results.length} openings at "${jobToApprove.firm_name}"!`
      );
      fetchJobs();
    } catch (e: any) {
      alert("Failed to approve job(s): " + (e?.message || "Unexpected error."));
    } finally {
      setApprovingMode(null);
    }
  };

  const handleRejectJob = async (job: any) => {
    const reason = prompt(`Reason for rejecting "${job.position || 'this opening'}" at "${job.firm_name}" (optional):`);
    if (reason === null) return;
    try {
      const { error } = await supabase.from("jobs").update({
        status: "rejected",
        review_notes: reason || "Rejected by editorial team",
      }).eq("id", job.id);
      if (error) throw error;
      alert("Opening marked as rejected.");
      fetchJobs();
    } catch (e: any) {
      alert("Failed to reject job: " + e.message);
    }
  };


  const pendingReviewJobs = jobs.filter(
    (j) => j.status === "pending_review" || (j.edit_request_payload && Object.keys(j.edit_request_payload).length > 0)
  );

  const mainPlatformJobs = jobs.filter((j) => j.status !== "pending_review");

  const jobsToDisplay = activeMainTab === "submissions" ? pendingReviewJobs : mainPlatformJobs;
  const sortedJobs = getSortedJobs(jobsToDisplay);
  const totalPages = Math.max(1, Math.ceil(sortedJobs.length / itemsPerPage));
  const currentJobs = sortedJobs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

return (
      <div className="text-black">

      <section className="w-full px-6 lg:px-10 py-6" {...swipeHandlers}>

        {/* PAGE TITLE */}

<div className="flex flex-col xl:flex-row justify-between items-stretch gap-6 mb-4">

  <div className="flex-1 min-w-0">

    <div className="flex items-center gap-3">
      <AdminQuickMenu />
      <h1 className="text-3xl sm:text-4xl font-bold">
        Manage Jobs
      </h1>
    </div>

    <p className="text-gray-600 mt-2">
      View, verify, and manage all architectural job listings and employer submissions.
    </p>

    {/* TWO PRIMARY SUB-TABS: Main Platform Jobs vs Submissions & Edit Requests */}
    <div className="flex border-b border-gray-200 mt-8 mb-6 gap-8">
      <button
        onClick={() => {
          setActiveMainTab("main");
          router.push("/admin/jobs");
        }}
        className={`pb-3 text-base font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
          activeMainTab === "main"
            ? "border-black text-black"
            : "border-transparent text-gray-400 hover:text-black"
        }`}
      >
        <Briefcase size={18} />
        <span>Main Platform Jobs</span>
        <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full font-semibold">
          {jobs.filter((j) => j.status !== "pending_review").length}
        </span>
      </button>

      <button
        onClick={() => {
          setActiveMainTab("submissions");
          router.push("/admin/jobs?tab=submissions");
        }}
        className={`pb-3 text-base font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
          activeMainTab === "submissions"
            ? "border-black text-black"
            : "border-transparent text-gray-400 hover:text-black"
        }`}
      >
        <Clock size={18} />
        <span>Submissions &amp; Review Requests</span>
        {jobs.filter((j) => j.status === "pending_review" || j.edit_request_payload).length > 0 && (
          <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded-full font-bold animate-pulse">
            {jobs.filter((j) => j.status === "pending_review" || j.edit_request_payload).length}
          </span>
        )}
      </button>
    </div>

    {/* FILTERS (Visible on Main Jobs tab) */}
{activeMainTab === "main" && (
<div className="mt-4 mb-1 space-y-2.5">
  {/* CATEGORY SWITCHER */}
  <div className="flex flex-wrap items-center gap-2">
    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mr-1">Category:</span>
    <button
      onClick={() => router.push(getFilterUrl(undefined, null))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        !typeFilter
          ? "bg-black text-white border-black"
          : "bg-white text-gray-700 border-gray-200 hover:border-black"
      }`}
    >
      All Categories
    </button>
    <button
      onClick={() => router.push(getFilterUrl(undefined, "job"))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
        typeFilter === "job"
          ? "bg-black text-white border-black"
          : "bg-white text-gray-700 border-gray-200 hover:border-black"
      }`}
    >
      <Briefcase size={13} className={typeFilter === "job" ? "text-white" : "text-blue-600"} />
      <span>Jobs Only</span>
    </button>
    <button
      onClick={() => router.push(getFilterUrl(undefined, "internship"))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
        typeFilter === "internship"
          ? "bg-violet-950 text-white border-violet-950"
          : "bg-white text-gray-700 border-gray-200 hover:border-violet-600"
      }`}
    >
      <Building2 size={13} className={typeFilter === "internship" ? "text-white" : "text-violet-600"} />
      <span>Internships Only</span>
    </button>
  </div>

  {/* STATUS FILTER PILLS */}
  <div className="flex flex-wrap items-center gap-2 pt-1">
    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mr-1">Status:</span>
    <button
      onClick={() => router.push(getFilterUrl(null, undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        !statusFilter
          ? "bg-black text-white border-black"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      All
    </button>

    <button
      onClick={() => router.push(getFilterUrl("active", undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        statusFilter === "active"
          ? "bg-black text-white border-black"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      Active
    </button>

    <button
      onClick={() => router.push(getFilterUrl("draft", undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        statusFilter === "draft"
          ? "bg-black text-white border-black"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      Drafts
    </button>

    <button
      onClick={() => router.push(getFilterUrl("scheduled", undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        statusFilter === "scheduled"
          ? "bg-black text-white border-black"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      Scheduled
    </button>

    <button
      onClick={() => router.push(getFilterUrl("outdated", undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        statusFilter === "outdated"
          ? "bg-black text-white border-black"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      Outdated
    </button>

    <button
      onClick={() => router.push(getFilterUrl("expired", undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
        statusFilter === "expired"
          ? "bg-black text-white border-black"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
      }`}
    >
      Expired
    </button>

    <button
      onClick={() => router.push(getFilterUrl("trash", undefined))}
      className={`px-4 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
        statusFilter === "trash"
          ? "bg-red-600 text-white border-red-600 font-bold shadow-xs"
          : "bg-white hover:bg-red-50 text-red-600 border-red-200"
      }`}
    >
      <Trash2 size={13} />
      <span>Recycle Bin (Trash)</span>
    </button>
  </div>
</div>
)}

  </div>

  {/* MOBILE STATS TOGGLE */}
  <div className="w-full xl:hidden">
    <button
      type="button"
      onClick={() => setShowMobileStats(!showMobileStats)}
      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#f8fafc] border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
    >
      <span>Stats Summary · {jobStats.totalJobs} Jobs · {jobStats.totalInternships} Internships</span>
      <span>{showMobileStats ? "▲ Hide" : "▼ Show"}</span>
    </button>
  </div>

  {/* TOP-RIGHT CORNER: STACKED ARCHITECTURE JOBS & INTERNSHIPS */}
  <div className={`w-full xl:w-[500px] shrink-0 flex-col justify-between gap-3 ${showMobileStats ? "flex" : "hidden xl:flex"}`}>
    {/* ARCHITECTURE JOBS */}
    <div className="bg-[#f8fafc] border border-slate-300 rounded-xl p-3.5 flex-1 flex flex-col justify-center">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
          <span className="w-2 h-2 rounded-full bg-slate-900" />
          <span>Architecture Jobs</span>
        </div>
        <span className="text-[11px] font-medium text-slate-500">Drafts &amp; Sched in Total</span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        <button
          type="button"
          onClick={() => router.push(getFilterUrl("active", "job"))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "active" && typeFilter === "job"
              ? "bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Active</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">{jobStats.activeJobs}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push(getFilterUrl("outdated", "job"))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "outdated" && typeFilter === "job"
              ? "bg-amber-50 border-amber-500 ring-1 ring-amber-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Out</div>
          <div className="text-2xl font-extrabold text-amber-600 tabular-nums mt-0.5">{jobStats.outdatedJobs}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push(getFilterUrl("expired", "job"))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "expired" && typeFilter === "job"
              ? "bg-red-50 border-red-500 ring-1 ring-red-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Exp</div>
          <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-0.5">{jobStats.expiredJobs}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push(getFilterUrl("draft", null))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "draft"
              ? "bg-amber-50 border-amber-500 ring-1 ring-amber-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Draft</div>
          <div className="text-2xl font-extrabold text-amber-600 tabular-nums mt-0.5">{jobStats.draftJobs}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push(getFilterUrl("scheduled", null))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "scheduled"
              ? "bg-blue-50 border-blue-500 ring-1 ring-blue-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Sched</div>
          <div className="text-2xl font-extrabold text-blue-700 tabular-nums mt-0.5">{jobStats.scheduledJobs}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push("/admin/jobs?type=job")}
          className="p-2.5 rounded-lg bg-[#0f172a] text-slate-100 text-left hover:bg-[#1e293b] transition cursor-pointer"
        >
          <div className="text-[11px] font-bold uppercase text-slate-300">Total</div>
          <div className="text-2xl font-extrabold text-white tabular-nums mt-0.5">{jobStats.totalJobs}</div>
        </button>
      </div>
    </div>

    {/* ARCHITECTURE INTERNSHIPS */}
    <div className="bg-[#f8fafc] border border-slate-300 rounded-xl p-3.5 flex-1 flex flex-col justify-center">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-900">
          <span className="w-2 h-2 rounded-full bg-indigo-700" />
          <span>Architecture Internships</span>
        </div>
        <span className="text-[11px] font-medium text-slate-500">Published only</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => router.push(getFilterUrl("active", "internship"))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "active" && typeFilter === "internship"
              ? "bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Active</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">{jobStats.activeInternships}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push(getFilterUrl("outdated", "internship"))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "outdated" && typeFilter === "internship"
              ? "bg-amber-50 border-amber-500 ring-1 ring-amber-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Outdated</div>
          <div className="text-2xl font-extrabold text-amber-600 tabular-nums mt-0.5">{jobStats.outdatedInternships}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push(getFilterUrl("expired", "internship"))}
          className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
            statusFilter === "expired" && typeFilter === "internship"
              ? "bg-red-50 border-red-500 ring-1 ring-red-500"
              : "bg-[#eef2f6] border-slate-300 hover:border-slate-900"
          }`}
        >
          <div className="text-[11px] font-bold uppercase text-slate-600">Expired</div>
          <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-0.5">{jobStats.expiredInternships}</div>
        </button>

        <button
          type="button"
          onClick={() => router.push("/admin/jobs?type=internship")}
          className="p-2.5 rounded-lg bg-indigo-950 text-indigo-50 text-left hover:bg-indigo-900 transition cursor-pointer"
        >
          <div className="text-[11px] font-bold uppercase text-indigo-200">Total</div>
          <div className="text-2xl font-extrabold text-white tabular-nums mt-0.5">{jobStats.totalInternships}</div>
        </button>
      </div>
    </div>
  </div>

</div>
        {/* ACTIVE FILTER INDICATOR */}
        {(statusFilter || typeFilter) && (
          <div className="mb-3 px-4 py-2 rounded-xl bg-[#f8fafc] border border-slate-300 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Filtered view: <strong>{typeFilter || "all types"}</strong> · <strong>{statusFilter || "all statuses"}</strong> ({jobs.length} shown)
            </span>
            <button
              type="button"
              onClick={() => router.push("/admin/jobs")}
              className="font-bold text-slate-900 underline hover:text-black cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* JOBS TABLE */}

        <div className="bg-[#f8fafc] rounded-3xl shadow-sm border border-slate-300 overflow-visible">

          <div className="overflow-x-auto md:overflow-visible">

            <table className="w-full">

              {/* TABLE HEAD */}

              <thead className="bg-white border-b">
  <tr>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('position')}>
      Position {sortField === 'position' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('firm_name')}>
      Firm {sortField === 'firm_name' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('city')}>
      City {sortField === 'city' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('state')}>
      State {sortField === 'state' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('posted_by')}>
      Posted By {sortField === 'posted_by' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('posted_date')}>
      {statusFilter === 'draft' ? 'Draft Saved Date' : (!statusFilter ? 'Posted / Saved On' : (statusFilter === 'scheduled' ? 'Scheduled For' : 'Posted On'))} {sortField === 'posted_date' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('status')}>
      Status {sortField === 'status' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5 cursor-pointer hover:bg-gray-50" onClick={() => handleSort('view_count')}>
      Views {sortField === 'view_count' && (sortOrder === 'asc' ? '↑' : '↓')}
    </th>
    <th className="text-left px-6 py-5">
      Actions
    </th>
  </tr>
</thead>

              {/* TABLE BODY */}

              <tbody>

                {currentJobs.map((job) => {

                  const today = new Date();

                  const isExpired =
                    job.post_expiry_date &&
                    new Date(job.post_expiry_date) < today;

                  return (

                    <tr
  key={job.id}
  className="border-b hover:bg-white transition"
>
                      {/* POSITION */}

                      <td className="px-6 py-5 font-semibold">
                        {job.positions && Array.isArray(job.positions) ? job.positions.map((p: any) => p.position).join(", ") : job.position || "---"}
                      </td>

                      {/* FIRM */}

                      <td className="px-6 py-5">
                        {job.firm_name}
                      </td>

                      {/* CITY */}

                      <td className="px-6 py-5">
                        {job.city}
                      </td>

                        <td className="px-6 py-5">
                          {job.state}
                        </td>

                      {/* POSTED BY */}

                      <td className="px-6 py-5">
                        {(() => {
  if (!job.profiles) return "—";
  const isViewerCEO = (loggedProfile?.role || "").toLowerCase().replace(/[\s_]+/g, "") === "ceo";
    if (isViewerCEO || loggedProfile?.id === job.author_id) {
      return job.profiles.display_name || job.profiles.full_name || job.profiles.username || "Admin";
  }
  const pRole = (job.profiles.role || "").toLowerCase().replace(/[\s_]+/g, "");
  if (pRole === "ceo") return "CEO";
  if (pRole === "superadmin") return "Super Admin";
  if (pRole === "jobadmin") return "Job Admin";
  return "Admin";
})()}
                      </td>

                      {/* POSTED ON / DRAFT SAVED DATE */}

                      <td className="px-6 py-5">
                        {(() => {
                          if (job.status === "draft") {
                            const savedDate = getJobDraftSavedDate(job);
                            if (savedDate) {
                              return (
                                <div className="flex flex-col">
                                  <span className="font-semibold text-gray-900" title={`Draft saved on ${formatDate(savedDate)}`}>
                                    {formatDate(savedDate)}
                                  </span>
                                  {!statusFilter && (
                                    <span className="text-[11px] text-amber-700 font-medium">Draft saved</span>
                                  )}
                                </div>
                              );
                            }
                            return <span className="text-gray-400">-</span>;
                          }
                          return job.posted_date ? formatDate(job.posted_date) : "-";
                        })()}
                      </td>

                      {/* STATUS */}

                      <td className="px-6 py-5">

                        {job.status === "pending_review" ? (

  <span className="bg-amber-100 text-amber-800 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap">
    Pending Review
  </span>

) : job.status === "rejected" ? (

  <span className="bg-red-100 text-red-700 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap">
    Rejected
  </span>

) : job.status === "draft" ? (

  <span className="bg-yellow-100 text-yellow-700 px-4 py-2 rounded-full text-sm">
    Draft
  </span>

) : job.status === "scheduled" ? (

  <span className="bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm">
    Scheduled
  </span>

) : isExpired ? (

  <span className="bg-red-100 text-red-700 px-4 py-2 rounded-full text-sm">
    Expired
  </span>

) : (

  <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full text-sm">
    Active
  </span>

)}

                      </td>

                      {/* VIEWS */}
                      <td className="px-6 py-5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                          <span>👁️</span>
                          <span>{Number(job.view_count || 0).toLocaleString()}</span>
                        </span>
                      </td>

                      {/* ACTIONS */}

                      <td className="px-6 py-5 text-right">
                        {(() => {
                          const myRole = (loggedProfile?.role || currentUser?.role || "").toLowerCase().replace(/[\s_]+/g, "");
                          const isStaffAdmin = ["ceo", "superadmin", "admin", "jobadmin"].includes(myRole);
                          const canEdit = isStaffAdmin || loggedProfile?.id === job.author_id;
                          const canFeature = canManageFeatured(loggedProfile?.role || currentUser?.role);
                          const isPendingReview = job.status === "pending_review" || (job.edit_request_payload && Object.keys(job.edit_request_payload).length > 0);
                          return (
                            <div className="inline-flex items-center gap-2">
                              {isActiveFeatured(job) && <FeaturedBadge compact />}
                              <AdminActionMenu
                                job={job}
                                canEdit={canEdit}
                                deleteJob={deleteJob}
                                loggedProfile={loggedProfile}
                                allJobs={jobs}
                                onFeature={canFeature ? () => setFeaturedTargetJob(job) : undefined}
                                onApprove={isStaffAdmin && isPendingReview ? () => handleApproveJob(job) : undefined}
                                onReject={isStaffAdmin && isPendingReview ? () => handleRejectJob(job) : undefined}
                                onRestore={job.status === "trash" ? async () => {
                                  await handleRestoreJob(job);
                                } : undefined}
                                onPermanentDelete={job.status === "trash" ? async () => {
                                  await handlePermanentDeleteJob(job);
                                } : undefined}
                              />
                            </div>
                          );
                        })()}
                      </td>

                    </tr>

                  );

                })}

              </tbody>

            </table>

          </div>

        
          </div>
          
          {/* Pagination Controls */}
          {jobs.length > 0 && (
            <PaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              itemsPerPage={itemsPerPage}
              totalItems={sortedJobs.length}
              onPageChange={(page) => {
                setCurrentPage(page);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onItemsPerPageChange={(sz) => {
                setItemsPerPage(sz);
                setCurrentPage(1);
              }}
              pageSizeOptions={[20, 50, 100]}
              itemLabel="jobs"
              className="mt-6"
            />
          )}
        </section>

    
      {jobToApprove && (() => {
        const siblings = getApproveSiblings(jobToApprove);
        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-6 sm:p-8 w-full max-w-md text-center shadow-2xl">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={32} />
              </div>
              <h2 className="text-2xl font-bold mb-2">Approve &amp; Publish</h2>
              <p className="mb-4 text-gray-600 text-sm">
                Do you want to approve and publish just <strong>{jobToApprove.position || "this opening"}</strong>, or all{" "}
                <strong>{siblings.length}</strong> pending positions from <strong>{jobToApprove.firm_name}</strong>?
              </p>
              {siblings.length > 1 && (
                <div className="mb-5 text-left bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-700 space-y-1 max-h-36 overflow-y-auto">
                  <div className="font-bold text-gray-500 uppercase tracking-wider text-[10px] mb-1">
                    Positions in this submission ({siblings.length})
                  </div>
                  {siblings.map((s: any) => (
                    <div key={s.id} className="truncate font-medium">
                      • {s.position || "Untitled Position"}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  disabled={!!approvingMode}
                  onClick={() => executeApprove("single")}
                  className="px-5 py-3.5 bg-emerald-50 text-emerald-800 font-bold rounded-xl hover:bg-emerald-100 transition border border-emerald-200 cursor-pointer disabled:opacity-60"
                >
                  {approvingMode === "single" ? "Publishing..." : `Approve One Job (${jobToApprove.position || "This Position"})`}
                </button>

                {siblings.length > 1 && (
                  <button
                    type="button"
                    disabled={!!approvingMode}
                    onClick={() => executeApprove("all")}
                    className="px-5 py-3.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition shadow-md cursor-pointer disabled:opacity-60"
                  >
                    {approvingMode === "all" ? "Publishing All..." : `Approve All ${siblings.length} Jobs in Same Form`}
                  </button>
                )}

                <button
                  type="button"
                  disabled={!!approvingMode}
                  onClick={() => setJobToApprove(null)}
                  className="px-5 py-3.5 border rounded-xl hover:bg-gray-50 mt-1 font-semibold transition text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {jobToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 w-full max-w-md text-center shadow-2xl">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold mb-2">Move to Trash</h2>
            <p className="mb-6 text-gray-600 text-sm">Do you want to move just this position to Trash, or all positions created together in this form? (They can be restored within 7 days).</p>
            <div className="flex flex-col gap-3">
              <button onClick={() => {
                if (window.confirm("Confirm move ONE job to Trash?")) {
                  executeDelete("single");
                }
              }} className="px-5 py-3.5 bg-red-50 text-red-700 font-bold rounded-xl hover:bg-red-100 transition border border-red-100 cursor-pointer">
                Move One Job to Trash
              </button>
              
              <button onClick={() => {
                if (window.confirm("Are you sure you want to move ALL jobs in this form to Trash?")) {
                  executeDelete("all");
                }
              }} className="px-5 py-3.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition shadow-md cursor-pointer">
                Move All Jobs to Trash
              </button>

              <button onClick={() => setJobToDelete(null)} className="px-5 py-3.5 border rounded-xl hover:bg-gray-50 mt-2 font-semibold transition text-gray-700 cursor-pointer">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* FLYER PREVIEW MODAL */}
      {selectedFlyer && (
        <div
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedFlyer(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b mb-4">
              <h3 className="font-bold text-lg text-gray-900">Hiring Flyer Preview</h3>
              <button
                onClick={() => setSelectedFlyer(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 cursor-pointer"
              >
                <XCircle size={20} />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-gray-100 flex items-center justify-center">
              <img src={selectedFlyer} alt="Flyer" className="max-h-[70vh] w-auto object-contain" />
            </div>
          </div>
        </div>
      )}
      <FeaturedPostModal
        isOpen={Boolean(featuredTargetJob)}
        onClose={() => setFeaturedTargetJob(null)}
        entityType="job"
        item={featuredTargetJob}
        onSaved={(updated) => {
          setJobs((prev) => prev.map((j) => (j.id === updated.id ? { ...j, ...updated } : j)));
        }}
      />

    </div>

  );

}


function AdminActionMenu({ job, canEdit, deleteJob, loggedProfile, allJobs = [], onFeature, onApprove, onReject, onRestore, onPermanentDelete }: { job: any, canEdit: boolean, deleteJob: any, loggedProfile: any, allJobs?: any[], onFeature?: () => void, onApprove?: () => void, onReject?: () => void, onRestore?: () => void, onPermanentDelete?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [batchJobs, setBatchJobs] = useState<any[]>(() => {
    if (allJobs && allJobs.length > 0) {
      const match = allJobs.filter((j: any) =>
        j.firm_name === job.firm_name &&
        ((j.posted_date && job.posted_date && j.posted_date === job.posted_date) || (!j.posted_date && !job.posted_date)) &&
        (j.image === job.image)
      );
      if (match.length > 0) return match;
    }
    return [job];
  });
  const menuRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMobile(/Mobi|Android|iPhone/i.test(navigator.userAgent));
    const handleClickOutside = (event: any) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
        setShowShare(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    async function fetchSiblings() {
      if (!job.firm_name) return;
      try {
        let query = supabase.from("jobs").select("*").eq("firm_name", job.firm_name);
        if (job.posted_date) query = query.eq("posted_date", job.posted_date);
        else query = query.is("posted_date", null);
        if (job.image) query = query.eq("image", job.image);

        const { data } = await query;
        if (data && data.length > 0) {
          setBatchJobs(data);
        }
      } catch (e) {
        console.error("Error fetching siblings", e);
      }
    }
    fetchSiblings();
  }, [job.id, job.firm_name, job.posted_date, job.image]);

  const url = "https://www.trappedintoarchitecture.com" + generateJobUrl(job);
  const text = formatWhatsAppPost(batchJobs.length > 0 ? batchJobs : [job], url);
  
  const copyLink = async (e: any) => {
    e.preventDefault(); e.stopPropagation();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("input");
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn("Copy link failed", err);
    }
  };

  const copyText = async (e: any) => {
    e.preventDefault(); e.stopPropagation();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch (err) {
      console.warn("Copy text failed", err);
    }
  };

  const shareText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(url);
  
  const shareLinks = [
    { name: "WhatsApp", href: `https://api.whatsapp.com/send?text=${shareText}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodeURIComponent((batchJobs.length > 1 ? batchJobs.map(j => j.position).join(', ') : job.position) + ' at ' + job.firm_name + '\n')}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { name: "Telegram", href: `https://t.me/share/url?url=${encodedUrl}&text=${shareText}`}
  ];

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button 
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); setShowShare(false); }}
        className="p-2 rounded-full hover:bg-gray-200 transition text-gray-800"
      >
        <Settings strokeWidth={2.5} size={22} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 overflow-hidden py-1">
          {onApprove && (
            <button
              onClick={(e) => { e.stopPropagation(); onApprove(); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-emerald-50 text-emerald-700 transition flex items-center gap-3 font-bold border-b border-gray-100"
            >
              <Check size={16} className="text-emerald-600" /> Approve &amp; Publish
            </button>
          )}

          {onReject && (
            <button
              onClick={(e) => { e.stopPropagation(); onReject(); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-amber-50 text-amber-800 transition flex items-center gap-3 font-bold border-b border-gray-100"
            >
              <AlertCircle size={16} className="text-amber-600" /> Reject Request
            </button>
          )}

          <button 
            onClick={(e) => { e.stopPropagation(); window.open(`/jobs/${job.id}`, "_blank"); setIsOpen(false); }}
            className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition flex items-center gap-3 font-medium text-gray-700"
          >
            <Eye size={16} className="text-gray-400" /> View
          </button>

          {canEdit && (
            <button 
              onClick={(e) => { e.stopPropagation(); window.open(`/admin/add-job?id=${job.id}`, "_blank"); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition flex items-center gap-3 font-medium text-gray-700"
            >
              <Edit2 size={16} className="text-gray-400" /> Edit
            </button>
          )}

          {onFeature && (
            <button
              onClick={(e) => { e.stopPropagation(); onFeature(); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-amber-50 transition flex items-center gap-3 font-semibold text-amber-800"
            >
              <Star size={16} className="text-amber-500 fill-amber-400" />
              {isActiveFeatured(job) ? "Featured Settings" : "Make Featured"}
            </button>
          )}

          <div className="relative">
            <button 
              onClick={(e) => { e.stopPropagation(); setShowShare(!showShare); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition flex items-center justify-between font-medium text-gray-700"
            >
              <div className="flex items-center gap-3"><Share size={16} className="text-gray-400" /> Share</div>
              <ChevronRight size={16} className={`text-gray-400 transition-transform ${showShare ? 'rotate-90 md:rotate-0' : ''}`} />
            </button>

            {showShare && (
              <div className="
                md:absolute md:right-full md:top-0 md:mr-1 md:w-48 md:bg-white md:border md:border-gray-100 md:rounded-2xl md:shadow-xl md:py-2
                bg-gray-50 border-y border-gray-100 py-1
              ">
                <button 
                  onClick={copyLink}
                  className="w-full text-left px-4 py-2 text-xs md:text-sm hover:bg-gray-100 transition flex items-center justify-between text-gray-600 md:pl-4 pl-10"
                >
                  <span className="flex items-center gap-2">
                    {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />} 
                    {copied ? "Copied Link!" : "Copy Link"}
                  </span>
                </button>
                <button 
                  onClick={copyText}
                  className="w-full text-left px-4 py-2 text-xs md:text-sm hover:bg-gray-100 transition flex items-center justify-between text-gray-600 md:pl-4 pl-10"
                >
                  <span className="flex items-center gap-2">
                    {copiedText ? <Check size={14} className="text-green-500" /> : <Copy size={14} />} 
                    {copiedText ? "Copied with Formatting!" : "Copy with Formatting"}
                  </span>
                </button>
                <div className="h-px bg-gray-100 my-1 mx-2" />
                {shareLinks.map((link) => (
                  <a 
                    key={link.name}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full text-left px-4 py-2 text-xs md:text-sm hover:bg-gray-100 transition block text-gray-600 md:pl-4 pl-10"
                  >
                    {link.name}
                  </a>
                ))}
              </div>
            )}
          </div>

          {onRestore && (
            <button
              onClick={(e) => { e.stopPropagation(); onRestore(); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-emerald-50 text-emerald-700 transition flex items-center gap-3 font-semibold border-t border-gray-100 mt-1"
            >
              <RefreshCw size={16} className="text-emerald-600" /> Restore Job
            </button>
          )}

          {onPermanentDelete ? (
            <button
              onClick={(e) => { e.stopPropagation(); onPermanentDelete(); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 transition flex items-center gap-3 font-medium border-t border-gray-100 mt-1"
            >
              <Trash2 size={16} className="text-red-500" /> Delete Permanently
            </button>
          ) : canEdit && (
            <button 
              onClick={(e) => { e.stopPropagation(); deleteJob(job); setIsOpen(false); }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 transition flex items-center gap-3 font-medium border-t border-gray-100 mt-1"
            >
              <Trash2 size={16} className="text-red-500" /> Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminJobsPage() {
  return (
    <Suspense fallback={<div className="p-10">Loading...</div>}>
      <AdminJobsContent />
    </Suspense>
  );
}





