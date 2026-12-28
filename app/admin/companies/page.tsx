"use client";
import React, { Suspense, useEffect, useState, useMemo } from "react";
import PaginationControls from "@/components/PaginationControls";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { calculateCompanyLevel } from "@/utils/companyLevel";
import { formatDate } from "@/utils/formatDate";
import {
  Edit2,
  EyeOff,
  Eye,
  Trash2,
  Search,
  X,
  AlertCircle,
  Building2,
  Award,
  ShieldCheck,
  MailCheck,
  PhoneCall,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Edit,
  Filter,
  RefreshCw,
  Sparkles,
  MessageCircle,
  Star,
  Settings,
  Share2,
  Copy,
  Check,
} from "lucide-react";
import Link from "next/link";
import FeaturedPostModal from "@/components/admin/FeaturedPostModal";
import FeaturedBadge from "@/components/FeaturedBadge";
import { canManageFeatured, isActiveFeatured } from "@/utils/featured";

function AdminCompaniesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlFilter = searchParams.get("filter");
  const urlTab = searchParams.get("tab");

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Main Tabs: "all" | "badges" | "claims" | "submissions"
  const [activeMainTab, setActiveMainTab] = useState<"all" | "badges" | "claims" | "submissions" | "trash">(
    urlTab === "badges" ? "badges" : urlTab === "claims" ? "claims" : urlTab === "submissions" ? "submissions" : urlTab === "trash" ? "trash" : "all"
  );

  useEffect(() => {
    if (urlTab === "badges") setActiveMainTab("badges");
    else if (urlTab === "claims") setActiveMainTab("claims");
    else if (urlTab === "submissions") setActiveMainTab("submissions");
    else if (urlTab === "trash") setActiveMainTab("trash");
    else if (urlTab === "all") setActiveMainTab("all");
  }, [urlTab]);

  const handleTabSwitch = (tab: "all" | "badges" | "claims" | "submissions" | "trash") => {
    setActiveMainTab(tab);
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("tab", tab);
    window.history.replaceState({}, "", newUrl.toString());
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Companies Data
  const [companies, setCompanies] = useState<any[]>([]);

  // Claims Data
  const [claims, setClaims] = useState<any[]>([]);
  const [claimsLoading, setClaimsLoading] = useState(false);

  // Tab 1 (All Companies) Filters & Sorting
  const [filterMode, setFilterMode] = useState<"all" | "missing-logo" | "all-missing-logos">(
    urlFilter === "missing-logo" ? "missing-logo" : "all"
  );
  const [verificationFilter, setVerificationFilter] = useState<
    "all" | "claimed" | "email_verified" | "phone_verified" | "whatsapp_verified"
  >("all");
  const [contactFilter, setContactFilter] = useState<string>(searchParams.get("contact") || "all");
  const [showMobileCoverage, setShowMobileCoverage] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<string>("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [syncingViews, setSyncingViews] = useState(false);

  const handleSyncHistoricalViews = async () => {
    if (syncingViews) return;
    setSyncingViews(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const storedUser = JSON.parse(localStorage.getItem("currentUser") || "null");
      const headers: Record<string, string> = {};
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;
      if (storedUser?.id) headers["x-admin-id"] = String(storedUser.id);
      if (storedUser?.email) headers["x-admin-email"] = String(storedUser.email);

      let totalJobsUpdated = 0;
      let totalCompaniesUpdated = 0;
      let gaConnected = false;

      for (let pass = 0; pass < 15; pass++) {
        const res = await fetch("/api/admin/sync-view-counts", {
          method: "POST",
          headers,
        });
        const rawText = await res.text();
        let data: any = null;
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error(`Server returned status ${res.status}: ${rawText.slice(0, 140)}`);
        }
        if (!res.ok) {
          throw new Error(data?.error || `Sync failed (status ${res.status})`);
        }
        totalJobsUpdated += Number(data.jobsUpdated || 0);
        totalCompaniesUpdated += Number(data.companiesUpdated || 0);
        gaConnected = Boolean(data.gaConnected);
        if (!data.remaining || data.remaining <= 0) break;
      }

      alert(
        `Synced historical views!\nCompanies updated: ${totalCompaniesUpdated}\nJobs updated: ${totalJobsUpdated}\nGA4 connected: ${gaConnected ? "Yes" : "No (used page_visits only)"}`
      );
      await fetchAllData();
    } catch (e: any) {
      alert(e?.message || "Failed to sync historical views.");
    } finally {
      setSyncingViews(false);
    }
  };

  // Tab 2 (Badges) Filters & Pagination
  const [badgesSearch, setBadgesSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [creatorVerifiedMap, setCreatorVerifiedMap] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState("all");
  const [badgesPage, setBadgesPage] = useState(1);
  const [badgesPerPage, setBadgesPerPage] = useState(20);

  // Tab 3 (Claims) Pagination
  const [claimsSubTab, setClaimsSubTab] = useState<"active" | "trash">("active");
  const [claimsPage, setClaimsPage] = useState(1);
  const [claimsPerPage, setClaimsPerPage] = useState(20);

  // Tab 4 (Submissions) Pagination
  const [submissionsPage, setSubmissionsPage] = useState(1);
  const [submissionsPerPage, setSubmissionsPerPage] = useState(20);

  // Tab 5 (Trash) Pagination
  const [trashPage, setTrashPage] = useState(1);
  const [trashPerPage, setTrashPerPage] = useState(20);

  // Merge modal state
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState("");
  const [featuredTargetCompany, setFeaturedTargetCompany] = useState<any>(null);
  const [callerRole, setCallerRole] = useState<string>("");

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("currentUser") || "null");
    if (!user) {
      router.push("/");
      return;
    }
    setCurrentUser(user);
    setCallerRole(user.role || "");

    const lookupField = user.id ? "id" : user.username ? "username" : null;
    const lookupVal = user.id || user.username;
    if (lookupField && lookupVal) {
      supabase
        .from("profiles")
        .select("role")
        .eq(lookupField, lookupVal)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.role) setCallerRole(data.role);
        });
    }

    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([fetchCompaniesData(), fetchClaimsData()]);
    setLoading(false);
  };

  const fetchCompaniesData = async () => {
    setError(null);
    try {
      // 1-3. Fetch companies, jobs, and profiles in parallel
      const [
        { data: companiesData, error: compErr },
        { data: jobsData },
        { data: profilesData },
      ] = await Promise.all([
        supabase.from("companies").select("*").order("created_at", { ascending: false }),
        supabase
          .from("jobs")
          .select("id, firm_name, company_id, city, state, organization_type, status, posted_date, author_id"),
        supabase.from("profiles").select("id, display_name, full_name, username, role, email"),
      ]);

      if (compErr) console.warn("companies table error:", compErr.message);

      const profilesMap: Record<string, any> = {};
      if (profilesData) {
        profilesData.forEach((p) => {
          profilesMap[p.id] = p;
        });
      }

      // 4. Build grouped map
      const grouped: Record<string, any> = {};

      if (companiesData && companiesData.length > 0) {
        companiesData.forEach((comp) => {
          if (!comp.firm_name) return;
          grouped[comp.firm_name] = {
            ...comp,
            totalJobs: 0,
            activeJobs: 0,
            creatorProfile: comp.created_by ? profilesMap[comp.created_by] : null,
            modifierProfile: comp.updated_by ? profilesMap[comp.updated_by] : null,
            isFromCompaniesTable: true,
          };
        });
      }

      if (jobsData) {
        jobsData.forEach((job: any) => {
          const name = job.firm_name;
          if (!name) return;

          // Match by company_id first or by firm_name
          let targetComp = null;
          if (job.company_id) {
            targetComp = Object.values(grouped).find((c: any) => c.id === job.company_id);
          }
          if (!targetComp && grouped[name]) {
            targetComp = grouped[name];
          }

          if (targetComp) {
            targetComp.totalJobs += 1;
            if (job.status === "published") {
              targetComp.activeJobs += 1;
            }
          }
          // Do NOT create ghost companies if not in companies table!
        });
      }

      setCompanies(Object.values(grouped));
    } catch (err: any) {
      console.error("fetchCompaniesData error:", err);
      setError("Failed to load companies: " + (err.message || "Unknown error"));
    }
  };

  const fetchClaimsData = async () => {
    setClaimsLoading(true);
    try {
      const { data, error } = await supabase
        .from("company_claim_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setClaims([]);
      } else {
        setClaims(data || []);
      }
    } catch (e) {
      setClaims([]);
    } finally {
      setClaimsLoading(false);
    }
  };

  // Helper resolvers
  function resolveModifiedBy(company: any): string {
    const profile = company.modifierProfile;
    if (!profile) return "--";
    return profile.display_name || profile.full_name || profile.username || "--";
  }

  function resolveCreatedBy(company: any): string {
    const profile = company.creatorProfile;
    if (!profile) return "—";

    const myRoleNorm = (currentUser?.role || "").toLowerCase().replace(/[\s_]+/g, "");
    if (myRoleNorm === "ceo") return profile.display_name || profile.full_name || profile.username || "Admin";
    if (currentUser?.username && profile.username === currentUser.username) return profile.display_name || profile.full_name || profile.username || "Admin";

    const pRoleNorm = (profile.role || "").toLowerCase().replace(/[\s_]+/g, "");
    if (pRoleNorm === "ceo") return "CEO";
    if (pRoleNorm === "superadmin") return "Super Admin";
    if (pRoleNorm === "jobadmin") return "Job Admin";
    return "Admin";
  }

  // Hide / Unhide
  const handleToggleHide = async (company: any) => {
    if (!company.id) {
      alert("This company was auto-detected from a job post. Visibility can be managed through the job itself.");
      return;
    }

    const msg = !company.is_active
      ? "Unhide this company? It will become visible in public listings again."
      : "Hide this company? Existing job records will not be deleted.";

    if (confirm(msg)) {
      const { error } = await supabase
        .from("companies")
        .update({ is_active: !company.is_active })
        .eq("id", company.id);

      if (!error) {
        fetchCompaniesData();
      } else {
        alert("Error updating visibility: " + error.message);
      }
    }
  };

  // Soft-Delete (Move to 7-Day Trash)
  const handleDeleteCompany = async (company: any) => {
    if (!company.id) {
      alert("Cannot delete this company record.");
      return;
    }

    if (!confirm(`Move "${company.firm_name}" to Trash? It will be safely held in the Recycle Bin for 7 days before permanent deletion.`)) return;

    const { error } = await supabase
      .from("companies")
      .update({
        status: "trash",
        is_active: false,
        deleted_at: new Date().toISOString(),
        deleted_by: currentUser?.id || null,
      })
      .eq("id", company.id);

    if (!error) {
      showToast(`Studio "${company.firm_name}" moved to Trash.`);
      fetchCompaniesData();
    } else if (
      error.message?.includes("deleted_at") ||
      error.message?.includes("deleted_by") ||
      error.message?.includes("status") ||
      error.message?.includes("schema cache")
    ) {
      if (confirm(`Trash columns (status/deleted_at) are not in the database schema. Permanently delete "${company.firm_name}" instead?`)) {
        const { data: delData, error: delErr } = await supabase
          .from("companies")
          .delete()
          .eq("id", company.id)
          .select("id");
        if (delErr) {
          alert("Error deleting company: " + delErr.message);
        } else if (!delData || delData.length === 0) {
          alert("Delete blocked by Supabase RLS (0 rows removed). Please run the SQL policy in supabase/migrations/20261209_allow_admin_delete_companies.sql in your Supabase SQL Editor.");
        } else {
          showToast(`Studio "${company.firm_name}" permanently deleted.`);
          fetchCompaniesData();
        }
      }
    } else {
      alert("Error moving company to Trash: " + error.message);
    }
  };

  const handleRestoreCompany = async (company: any) => {
    const { error } = await supabase
      .from("companies")
      .update({
        status: "published",
        is_active: true,
        deleted_at: null,
        deleted_by: null,
      })
      .eq("id", company.id);

    if (!error) {
      showToast(`Studio "${company.firm_name}" restored to active directory.`);
      fetchCompaniesData();
    } else if (
      error.message?.includes("deleted_at") ||
      error.message?.includes("deleted_by") ||
      error.message?.includes("status") ||
      error.message?.includes("schema cache")
    ) {
      const { error: fbErr } = await supabase
        .from("companies")
        .update({ is_active: true })
        .eq("id", company.id);
      if (!fbErr) {
        showToast(`Studio "${company.firm_name}" restored to active directory.`);
        fetchCompaniesData();
      } else {
        alert("Error restoring company: " + fbErr.message);
      }
    } else {
      alert("Error restoring company: " + error.message);
    }
  };

  const handlePermanentDeleteCompany = async (company: any) => {
    if (!confirm(`Are you sure you want to PERMANENTLY delete "${company.firm_name}"? This action cannot be undone.`)) return;
    const { data: delData, error } = await supabase
      .from("companies")
      .delete()
      .eq("id", company.id)
      .select("id");
    if (error) {
      alert("Error permanently deleting: " + error.message);
    } else if (!delData || delData.length === 0) {
      alert("Delete blocked by Supabase RLS (0 rows removed). Please run the SQL policy in supabase/migrations/20261209_allow_admin_delete_companies.sql in your Supabase SQL Editor.");
    } else {
      showToast(`Studio "${company.firm_name}" permanently deleted.`);
      fetchCompaniesData();
    }
  };

  const handleMergeStudios = async () => {
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) {
      alert("Please select two distinct studios to merge.");
      return;
    }
    const source = companies.find((c) => c.id === mergeSourceId);
    const target = companies.find((c) => c.id === mergeTargetId);
    if (!source || !target) return;

    if (!confirm(`Merge "${source.firm_name}" into "${target.firm_name}"?\n\nAll associated jobs will be reassigned to "${target.firm_name}" and the duplicate "${source.firm_name}" will be deleted.`)) return;

    try {
      // 1. Move all jobs
      const { error: jobErr } = await supabase
        .from("jobs")
        .update({
          company_id: target.id,
          firm_name: target.firm_name,
        })
        .or(`company_id.eq.${source.id},firm_name.eq.${source.firm_name}`);

      if (jobErr) console.warn("Job merge update warning:", jobErr.message);

      // 2. Delete source duplicate
      const { error: compErr } = await supabase.from("companies").delete().eq("id", source.id);
      if (compErr) throw compErr;

      showToast(`Successfully merged "${source.firm_name}" into "${target.firm_name}"!`);
      setIsMergeModalOpen(false);
      setMergeSourceId("");
      setMergeTargetId("");
      fetchCompaniesData();
    } catch (err: any) {
      alert("Failed to merge studios: " + (err.message || "Unknown error"));
    }
  };

  // Badges & VIP Controls
  const handleToggleBadge = async (companyId: string, field: "is_claimed" | "email_verified" | "phone_verified", currentVal: boolean) => {
    const newVal = !currentVal;
    const fieldLabel = field === "is_claimed" ? "Claimed" : field === "email_verified" ? "Email Verified" : "Phone Verified";
    const actionWord = newVal ? "mark as" : "remove";
    if (!window.confirm(`Are you sure you want to ${actionWord} "${fieldLabel}" for this studio?`)) {
      return;
    }
    try {
      let payload: any = { [field]: newVal, updated_at: new Date().toISOString() };
      if (field === "email_verified") {
        payload.is_verified = newVal;
      }

      let { error } = await supabase
        .from("companies")
        .update(payload)
        .eq("id", companyId);

      // Graceful fallback if custom column is not yet migrated in Supabase
      if (error && error.message.includes("schema cache")) {
        if (field === "email_verified") {
          const fb = await supabase.from("companies").update({ is_verified: newVal }).eq("id", companyId);
          error = fb.error;
        } else {
          alert("Notice: Please run the SQL migration in your Supabase SQL Editor to enable " + field);
          return;
        }
      }

      if (error) throw error;

      setCompanies((prev) =>
        prev.map((c) => (c.id === companyId ? { ...c, [field]: newVal, ...(field === "email_verified" ? { is_verified: newVal } : {}) } : c))
      );
      showToast("Studio badge updated successfully.");
    } catch (err: any) {
      alert("Failed to update badge: " + err.message);
    }
  };

  // VIP Badge toggle for Diamond level studios
  const handleToggleVip = async (companyId: string, currentVal: boolean) => {
    const newVal = !currentVal;
    try {
      const { error } = await supabase
        .from("companies")
        .update({ is_vip: newVal, updated_at: new Date().toISOString() })
        .eq("id", companyId);

      if (error) {
        if (error.message.includes("is_vip") || error.message.includes("schema cache")) {
          alert("Notice: The 'is_vip' column is not yet in your Supabase schema. Please run the SQL migration snippet in your Supabase SQL Editor to enable VIP storage.");
          return;
        }
        throw error;
      }

      setCompanies((prev) =>
        prev.map((c) => (c.id === companyId ? { ...c, is_vip: newVal } : c))
      );
      showToast(newVal ? "⭐ VIP Badge granted to studio!" : "VIP Badge removed.");
    } catch (err: any) {
      alert("Failed to toggle VIP badge: " + err.message);
    }
  };


  // 1-Click WhatsApp Claim Invite for Studios
  const handleInviteStudioWhatsApp = (company: any) => {
    let phone = String(company.whatsapp || company.phone || "").replace(/\D/g, "");
    if (!phone) {
      const entered = window.prompt(`Enter WhatsApp contact number for "${company.firm_name}" (with or without +91):`);
      if (!entered || !entered.trim()) return;
      phone = entered.replace(/\D/g, "");
    }
    const fullPhone = phone.length === 10 ? `91${phone}` : phone;
    const siteUrl = "https://trappedintoarchitecture.com";
    const slug = company.slug || company.firm_name?.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const claimUrl = `${siteUrl}/companies/${slug}`;

    const text = `Hello ${company.firm_name} Team! 👋\n\nYour studio directory listing is live on Trapped Into Architecture (Ti2A):\n👉 ${claimUrl}\n\nYou can claim your studio profile for free to publish vacancies, showcase your latest architectural projects, and hire verified architects directly.\n\nClaim your studio profile here:\n👉 ${claimUrl}\n\nWarm regards,\nTrapped Into Architecture Team`;

    window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`, "_blank");
  };
  // Claims Approval
  const handleApproveClaim = async (claim: any) => {
    try {
      const { error: claimErr } = await supabase
        .from("company_claim_requests")
        .update({
          status: "approved",
          reviewed_by: currentUser?.id || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", claim.id);

      if (claimErr) throw claimErr;

      if (claim.company_id || claim.company_slug) {
        let q = supabase
          .from("companies")
          .update({
            is_claimed: true,
            claimed_by: claim.user_id || null,
            claimed_at: new Date().toISOString(),
            email_verified: true,
            badge_tier: "gold",
          });

        if (claim.company_id) {
          await q.eq("id", claim.company_id);
        } else {
          await q.eq("slug", claim.company_slug);
        }
      }

      setClaims((prev) =>
        prev.map((c) => (c.id === claim.id ? { ...c, status: "approved" } : c))
      );
      await fetchCompaniesData();
      showToast("Claim approved! Studio is now marked Claimed & Gold Level.");
    } catch (err: any) {
      alert("Error approving claim: " + err.message);
    }
  };

  const handleDeleteClaim = async (claim: any) => {
    if (!confirm(`Delete claim request for "${claim.company_name}"?`)) return;
    try {
      const { data: delData, error } = await supabase
        .from("company_claim_requests")
        .delete()
        .eq("id", claim.id)
        .select("id");

      if (error) throw error;
      if (!delData || delData.length === 0) {
        alert("Delete blocked by Supabase RLS (0 rows removed). Please run the SQL policy in supabase/migrations/20261210_allow_admin_delete_claims.sql in your Supabase SQL Editor.");
        return;
      }

      setClaims((prev) => prev.filter((c) => c.id !== claim.id));
      showToast("Claim request deleted.");
    } catch (err: any) {
      alert("Error deleting claim request: " + err.message);
    }
  };

  const handleRestoreClaim = async (claimId: string) => {
    try {
      const { error } = await supabase
        .from("company_claim_requests")
        .update({ status: "pending", reviewed_at: null })
        .eq("id", claimId);
      if (error) throw error;
      setClaims((prev) =>
        prev.map((c) => (c.id === claimId ? { ...c, status: "pending", reviewed_at: null } : c))
      );
      showToast("Claim request restored to pending queue.");
    } catch (err: any) {
      alert("Error restoring claim request: " + err.message);
    }
  };

  const handleRejectClaim = async (claimId: string) => {
    try {
      const { error } = await supabase
        .from("company_claim_requests")
        .update({
          status: "rejected",
          reviewed_by: currentUser?.id || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", claimId);

      if (error) throw error;

      setClaims((prev) =>
        prev.map((c) => (c.id === claimId ? { ...c, status: "rejected" } : c))
      );
      showToast("Claim request rejected.");
    } catch (err: any) {
      alert("Error rejecting claim: " + err.message);
    }
  };

  useEffect(() => {
    const ids = Array.from(new Set(companies.filter((c) => c.is_active === false && c.created_by).map((c) => c.created_by)));
    if (ids.length === 0) return;
    supabase
      .from("profiles")
      .select("id, email_verified, phone_verified")
      .in("id", ids)
      .then(({ data }) => {
        if (!data) return;
        const map: Record<string, boolean> = {};
        data.forEach((p: any) => {
          map[p.id] = Boolean(p.email_verified && p.phone_verified);
        });
        setCreatorVerifiedMap(map);
      });
  }, [companies]);

  // New Studio Submission Verification (2-Tier Approve / Reject)
  const handleApproveSubmission = async (comp: any) => {
    try {
      let isCreatorSilverPlus = true;
      let creatorEmail = comp.email || "";
      if (comp.created_by) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("email, email_verified, phone_verified")
          .eq("id", comp.created_by)
          .maybeSingle();
        if (prof) {
          isCreatorSilverPlus = Boolean(prof.email_verified && prof.phone_verified);
          if (prof.email) creatorEmail = prof.email;
        }
      }

      if (!isCreatorSilverPlus) {
        await supabase
          .from("companies")
          .update({
            is_active: false,
            is_verified: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", comp.id);

        if (creatorEmail) {
          await fetch("/api/admin/send-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              to: creatorEmail,
              subject: `Studio Approved (Verification Needed): ${comp.firm_name}`,
              html: `<p>Hello,</p><p>Your studio <strong>${comp.firm_name}</strong> has been approved by our Admin Team!</p><p>However, your personal user profile is not yet verified to <strong>Silver Tier</strong>. Please verify your <strong>personal Email and Phone/WhatsApp</strong> on Trapped Into Architecture so our Admin Team can publish your studio live.</p><p>Best regards,<br/>Admin Team — Trapped Into Architecture</p>`,
              emailType: "action_needed",
              companyName: comp.firm_name,
            }),
          }).catch(() => {});
        }

        showToast(`"${comp.firm_name}" approved (Tier 1), held from public until user verifies Email & Phone.`);
        alert(`⚠️ "${comp.firm_name}" approved (Tier 1), but held from public because the creator's personal Email & Phone are not verified yet.\n\nA notification email has been sent to ${creatorEmail || "the user"}.`);
        await fetchCompaniesData();
        return;
      }

      const { error } = await supabase
        .from("companies")
        .update({
          is_active: true,
          is_verified: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", comp.id);

      if (error) throw error;

      showToast(`Studio "${comp.firm_name}" approved and published live!`);
      await fetchCompaniesData();
    } catch (err: any) {
      alert("Failed to approve studio: " + err.message);
    }
  };

  const handleRejectSubmission = async (comp: any) => {
    if (!confirm(`Reject and remove studio submission for "${comp.firm_name}"?`)) return;
    try {
      const { data: delData, error } = await supabase
        .from("companies")
        .delete()
        .eq("id", comp.id)
        .select("id");

      if (error) throw error;

      if (!delData || delData.length === 0) {
        alert("Delete blocked by Supabase RLS (0 rows removed). Please run the SQL policy in supabase/migrations/20261209_allow_admin_delete_companies.sql in your Supabase SQL Editor.");
        return;
      }

      showToast(`Studio "${comp.firm_name}" rejected and removed.`);
      await fetchCompaniesData();
    } catch (err: any) {
      alert("Failed to reject submission: " + err.message);
    }
  };

  const isCeoOrSuperAdmin = canManageFeatured(callerRole || currentUser?.role);
  const pendingClaimsCount = useMemo(() => {
    return claims.filter((c) => c.status === "pending").length;
  }, [claims]);

  const pendingSubmissions = useMemo(() => {
    return companies.filter(
      (c) => c.status === "pending_verification" || (c.is_active === false && c.status !== "trash" && c.status !== "rejected")
    );
  }, [companies]);

  const myMissingLogosCount = useMemo(() => {
    if (!currentUser) return 0;
    const myUid = currentUser.id;
    const myUsername = currentUser.username;
    return companies.filter((c) => {
      const isMissing = !c.logo_url || c.logo_url.trim() === "";
      if (!isMissing) return false;
      return (
        (myUid && c.created_by === myUid) ||
        (myUsername && c.creatorProfile?.username === myUsername)
      );
    }).length;
  }, [companies, currentUser]);

  const contactCoverage = useMemo(() => {
    const active = companies.filter((c) => c.status !== "pending_verification" && c.status !== "trash");
    let withEmail = 0;
    let domainEmails = 0;
    let gmailEmails = 0;
    let withWhatsapp = 0;
    let withWebsite = 0;
    let withInstagram = 0;

    let emailAndWa = 0;
    let emailOnly = 0;
    let waOnly = 0;
    let webOrIgOnly = 0;
    let noContact = 0;

    active.forEach((c) => {
      const emailStr = (c.email || "").trim().toLowerCase();
      const hasEmail = Boolean(emailStr);
      const isGmail = hasEmail && (emailStr.endsWith("@gmail.com") || emailStr.endsWith("@googlemail.com"));
      const hasWa = Boolean((c.whatsapp || c.phone || "").replace(/\D/g, "").length >= 7);
      const hasWeb = Boolean((c.website || "").trim());
      const hasIg = Boolean((c.instagram || "").trim());

      if (hasEmail) {
        withEmail++;
        if (isGmail) gmailEmails++;
        else domainEmails++;
      }
      if (hasWa) withWhatsapp++;
      if (hasWeb) withWebsite++;
      if (hasIg) withInstagram++;

      if (hasEmail && hasWa) emailAndWa++;
      else if (hasEmail && !hasWa) emailOnly++;
      else if (!hasEmail && hasWa) waOnly++;
      else if (hasWeb || hasIg) webOrIgOnly++;
      else noContact++;
    });

    return {
      total: active.length,
      withEmail,
      domainEmails,
      gmailEmails,
      withWhatsapp,
      withWebsite,
      withInstagram,
      emailAndWa,
      emailOnly,
      waOnly,
      webOrIgOnly,
      noContact,
    };
  }, [companies]);

  // Filtered for Tab 1 (All Companies)
  const filteredCompaniesTab1 = useMemo(() => {
    let list = [...companies].filter((c) => c.is_active !== false && c.status !== "pending_verification" && c.status !== "trash");

    if (contactFilter !== "all") {
      list = list.filter((c) => {
        const emailStr = (c.email || "").trim().toLowerCase();
        const hasEmail = Boolean(emailStr);
        const isGmail = hasEmail && (emailStr.endsWith("@gmail.com") || emailStr.endsWith("@googlemail.com"));
        const hasWa = Boolean((c.whatsapp || c.phone || "").replace(/\D/g, "").length >= 7);
        const hasWeb = Boolean((c.website || "").trim());
        const hasIg = Boolean((c.instagram || "").trim());

        switch (contactFilter) {
          case "email":
            return hasEmail;
          case "domain_email":
            return hasEmail && !isGmail;
          case "gmail":
            return isGmail;
          case "whatsapp":
            return hasWa;
          case "website":
            return hasWeb;
          case "instagram":
            return hasIg;
          case "claimed":
            return Boolean(c.is_claimed);
          case "email_wa":
            return hasEmail && hasWa;
          case "email_only":
            return hasEmail && !hasWa;
          case "wa_only":
            return !hasEmail && hasWa;
          case "web_ig_only":
            return !hasEmail && !hasWa && (hasWeb || hasIg);
          case "no_contact":
            return !hasEmail && !hasWa && !hasWeb && !hasIg;
          default:
            return true;
        }
      });
    }

    if (filterMode === "all-missing-logos") {
      list = list.filter((c) => !c.logo_url || c.logo_url.trim() === "");
    }

    if (verificationFilter === "claimed") {
      list = list.filter((c) => Boolean(c.is_claimed));
    } else if (verificationFilter === "email_verified") {
      list = list.filter((c) => Boolean(c.email_verified));
    } else if (verificationFilter === "phone_verified") {
      list = list.filter((c) => Boolean(c.phone_verified));
    } else if (verificationFilter === "whatsapp_verified") {
      list = list.filter((c) => Boolean(c.whatsapp && String(c.whatsapp).trim()));
    }

    if (filterMode === "missing-logo") {
      list = list.filter((c) => {
        const isMissing = !c.logo_url || c.logo_url.trim() === "";
        if (!isMissing) return false;
        return (
          (currentUser?.id && c.created_by === currentUser.id) ||
          (currentUser?.username && c.creatorProfile?.username === currentUser.username)
        );
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (c) =>
          (c.firm_name && c.firm_name.toLowerCase().includes(q)) ||
          (c.city && c.city.toLowerCase().includes(q)) ||
          (c.state && c.state.toLowerCase().includes(q))
      );
    }

    return list;
  }, [companies, filterMode, contactFilter, verificationFilter, searchQuery, currentUser]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const getSortedCompanies = (list: any[]) => {
    return [...list].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (sortField === "created_by") {
        valA = resolveCreatedBy(a);
        valB = resolveCreatedBy(b);
      } else if (sortField === "created_at") {
        valA = a.created_at ? new Date(a.created_at).getTime() : 0;
        valB = b.created_at ? new Date(b.created_at).getTime() : 0;
      } else if (sortField === "updated_by") {
        valA = resolveModifiedBy(a);
        valB = resolveModifiedBy(b);
      } else if (sortField === "updated_at") {
        valA = a.updated_at ? new Date(a.updated_at).getTime() : 0;
        valB = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      } else if (sortField === "location") {
        valA = [a.city, a.state].filter(Boolean).join(", ") || "";
        valB = [b.city, b.state].filter(Boolean).join(", ") || "";
      } else if (sortField === "jobs") {
        valA = a.totalJobs || 0;
        valB = b.totalJobs || 0;
      } else if (sortField === "view_count") {
        valA = Number(a.view_count || 0);
        valB = Number(b.view_count || 0);
      }

      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  };

  const sortedCompanies = getSortedCompanies(filteredCompaniesTab1);
  const totalPages = Math.ceil(sortedCompanies.length / itemsPerPage);
  const currentCompanies = sortedCompanies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Filtered for Tab 2 (Badges)
  const filteredBadgesCompanies = useMemo(() => {
    return companies
      .filter((c) => c.is_active !== false && c.status !== "pending_verification" && c.status !== "trash")
      .filter((c) => {
        const matchesSearch =
          !badgesSearch ||
          c.firm_name?.toLowerCase().includes(badgesSearch.toLowerCase()) ||
          c.city?.toLowerCase().includes(badgesSearch.toLowerCase());

        const level = calculateCompanyLevel(c);
        const matchesTier = tierFilter === "all" || level.tier === tierFilter;

        let matchesStatus = true;
        if (statusFilter === "claimed") matchesStatus = Boolean(c.is_claimed);
        else if (statusFilter === "unclaimed") matchesStatus = !c.is_claimed;
        else if (statusFilter === "email_verified") matchesStatus = Boolean(c.email_verified || c.is_verified);
        else if (statusFilter === "phone_verified") matchesStatus = Boolean(c.phone_verified);

        let matchesContact = true;
        if (contactFilter !== "all") {
          const email = (c.email || c.contact_email || "").trim().toLowerCase();
          const hasEmail = email.includes("@");
          const isGmail = hasEmail && (email.endsWith("@gmail.com") || email.endsWith("@yahoo.com") || email.endsWith("@yahoo.co.in"));
          const hasWa = Boolean((c.whatsapp && c.whatsapp.trim().length > 5) || (c.phone && c.phone.trim().length > 5));
          const hasWeb = Boolean((c.website && c.website.trim().length > 4) || (c.website_link && c.website_link.trim().length > 4));
          const hasIg = Boolean(c.instagram && c.instagram.trim().length > 2);

          if (contactFilter === "claimed") matchesContact = Boolean(c.is_claimed);
          else if (contactFilter === "domain_email") matchesContact = hasEmail && !isGmail;
          else if (contactFilter === "gmail") matchesContact = isGmail;
          else if (contactFilter === "whatsapp") matchesContact = hasWa;
          else if (contactFilter === "website") matchesContact = hasWeb;
          else if (contactFilter === "instagram") matchesContact = hasIg;
          else if (contactFilter === "email_wa") matchesContact = hasEmail && hasWa;
          else if (contactFilter === "email_only") matchesContact = hasEmail && !hasWa;
          else if (contactFilter === "wa_only") matchesContact = !hasEmail && hasWa;
          else if (contactFilter === "web_ig_only") matchesContact = !hasEmail && !hasWa && (hasWeb || hasIg);
          else if (contactFilter === "no_contact") matchesContact = !hasEmail && !hasWa && !hasWeb && !hasIg;
        }

        return matchesSearch && matchesTier && matchesStatus && matchesContact;
      });
  }, [companies, badgesSearch, tierFilter, statusFilter, contactFilter]);

  // Tab 2, 3, 4 Slicing & Pagination
  const totalBadgesPages = Math.ceil(filteredBadgesCompanies.length / badgesPerPage);
  const paginatedBadgesCompanies = useMemo(() => {
    return filteredBadgesCompanies.slice(
      (badgesPage - 1) * badgesPerPage,
      badgesPage * badgesPerPage
    );
  }, [filteredBadgesCompanies, badgesPage, badgesPerPage]);

  const activeClaims = useMemo(() => claims.filter((c) => c.status === "pending" || c.status === "otp_sent"), [claims]);
  const rejectedClaims = useMemo(() => {
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return claims.filter((c) => {
      if (c.status !== "rejected") return false;
      const ts = new Date(c.updated_at || c.created_at || 0).getTime();
      return !ts || now - ts < sevenDaysMs;
    });
  }, [claims]);

  const totalClaimsPages = Math.ceil(activeClaims.length / claimsPerPage);
  const paginatedClaims = useMemo(() => {
    return activeClaims.slice(
      (claimsPage - 1) * claimsPerPage,
      claimsPage * claimsPerPage
    );
  }, [activeClaims, claimsPage, claimsPerPage]);

  const totalSubmissionsPages = Math.ceil(pendingSubmissions.length / submissionsPerPage);
  const paginatedSubmissions = useMemo(() => {
    return pendingSubmissions.slice(
      (submissionsPage - 1) * submissionsPerPage,
      submissionsPage * submissionsPerPage
    );
  }, [pendingSubmissions, submissionsPage, submissionsPerPage]);

  const trashCompanies = useMemo(() => {
    return companies.filter((c) => c.status === "trash");
  }, [companies]);

  const totalTrashPages = Math.ceil(trashCompanies.length / trashPerPage);
  const paginatedTrashCompanies = useMemo(() => {
    return trashCompanies.slice(
      (trashPage - 1) * trashPerPage,
      trashPage * trashPerPage
    );
  }, [trashCompanies, trashPage, trashPerPage]);

  const tierColors: Record<string, { bg: string; text: string; icon: string }> = {
    bronze: { bg: "bg-orange-100 border border-orange-300", text: "text-orange-900", icon: "🥉" },
    silver: { bg: "bg-slate-200 border border-slate-300", text: "text-slate-800", icon: "🥈" },
    gold: { bg: "bg-yellow-300 border border-yellow-500", text: "text-yellow-950", icon: "🥇" },
    platinum: { bg: "bg-cyan-100", text: "text-cyan-800", icon: "💎" },
    diamond: { bg: "bg-purple-200", text: "text-purple-900", icon: "👑" },
  };

  return (
    <div className="text-black flex flex-col">

      <section className="flex-1 w-full px-6 lg:px-10 py-6 max-w-[1400px] mx-auto">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-start gap-3">
            <div className="mt-1">
              <AdminQuickMenu />
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                Manage Companies
              </h1>
              <p className="text-gray-600 mt-1 text-sm sm:text-base">
                Oversee the architecture practice directory, assign studio levels, approve claim requests, and review new submissions.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleSyncHistoricalViews}
              disabled={syncingViews}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap disabled:opacity-60"
              title="Backfill past view counts from Google Analytics & page_visits"
            >
              <span>{syncingViews ? "Syncing Views..." : "🔄 Sync Historical Views"}</span>
            </button>
            <Link
              href="/companies/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition shadow-xs whitespace-nowrap"
            >
              <span>+ Add Company</span>
            </Link>
            <button
              onClick={() => setIsMergeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap"
              title="Merge duplicate studios into a single master profile"
            >
              <span>🔀 Merge Studios</span>
            </button>
            <Link
              href="/companies/new"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition shadow-xs whitespace-nowrap"
            >
              <Building2 size={14} />
              <span>+ Add / Register Studio</span>
            </Link>
          </div>
        </div>

        {/* TOAST MESSAGE */}
        {toastMessage && (
          <div className="mb-6 bg-gray-900 text-white px-5 py-3 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg animate-in fade-in duration-150">
            <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-5 py-3 rounded-2xl text-sm">
            {error}
          </div>
        )}

        {/* COMPANY CONTACT & OUTREACH COVERAGE */}
        <div className="space-y-2.5 mb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowMobileCoverage(!showMobileCoverage)}
              className="md:hidden w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#f8fafc] border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <span>Contact Coverage · {contactCoverage.total} Studios</span>
              <span>{showMobileCoverage ? "▲ Hide" : "▼ Show"}</span>
            </button>

            <div className="hidden md:flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
              <span className="w-2 h-2 rounded-full bg-slate-900" />
              <span>Company Contact &amp; Outreach Coverage</span>
            </div>
            {contactFilter !== "all" && (
              <button
                type="button"
                onClick={() => {
                  setContactFilter("all");
                  setCurrentPage(1);
                }}
                className="text-xs font-bold text-slate-700 hover:text-black underline cursor-pointer"
              >
                Clear Contact Filter ({filteredCompaniesTab1.length} shown)
              </button>
            )}
          </div>

          <div className={`space-y-3 ${showMobileCoverage ? "block" : "hidden md:block"}`}>
            {/* ROW 1: STUDIO & TIER OVERVIEW (7 EVEN CARDS) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 sm:gap-2">
              {(() => {
                const activeCompanies = companies.filter((c: any) => c.is_active !== false && c.status !== "pending_verification" && c.status !== "trash");
                const tierCounts = activeCompanies.reduce(
                  (acc: Record<string, number>, c: any) => {
                    const t = calculateCompanyLevel(c).tier;
                    acc[t] = (acc[t] || 0) + 1;
                    return acc;
                  },
                  { bronze: 0, silver: 0, gold: 0, platinum: 0, diamond: 0 }
                );
                return [
                  { key: "all", label: "Studios", value: activeCompanies.length, sub: "Active", color: "text-slate-900", mode: "contact" },
                  { key: "claimed", label: "Claimed", value: activeCompanies.filter((c: any) => Boolean(c.is_claimed)).length, sub: "Studios", color: "text-emerald-700", mode: "contact" },
                  { key: "bronze", label: "🥉 Bronze", value: tierCounts.bronze, sub: "0–44%", color: "text-amber-800", mode: "tier" },
                  { key: "silver", label: "🥈 Silver", value: tierCounts.silver, sub: "45–65%", color: "text-slate-700", mode: "tier" },
                  { key: "gold", label: "🥇 Gold", value: tierCounts.gold, sub: "66–80%", color: "text-yellow-700", mode: "tier" },
                  { key: "platinum", label: "💎 Platinum", value: tierCounts.platinum, sub: "81–90%", color: "text-cyan-700", mode: "tier" },
                  { key: "diamond", label: "👑 Diamond", value: tierCounts.diamond, sub: "91–100%", color: "text-purple-700", mode: "tier" },
                ];
              })().map((item) => {
                const active =
                  item.mode === "contact"
                    ? contactFilter === item.key && item.key !== "all"
                    : activeMainTab === "badges" && tierFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (item.mode === "tier") {
                        handleTabSwitch("badges");
                        setTierFilter(tierFilter === item.key ? "all" : item.key);
                      } else {
                        const next = contactFilter === item.key ? "all" : item.key;
                        setContactFilter(next);
                        if (activeMainTab !== "all") handleTabSwitch("all");
                        setCurrentPage(1);
                      }
                    }}
                    className={`p-2 sm:p-3 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white border-slate-300 hover:border-slate-900"
                    }`}
                  >
                    <div className={`text-[10px] font-bold uppercase truncate ${active ? "text-slate-300" : "text-slate-500"}`}>
                      {item.label}
                    </div>
                    <div className={`text-2xl font-extrabold tabular-nums mt-0.5 ${active ? "text-white" : item.color}`}>
                      {item.value}
                    </div>
                    <div className={`text-[10px] mt-0.5 truncate ${active ? "text-slate-300" : "text-slate-500"}`}>
                      {item.sub}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ROW 2: CHANNELS (LEFT) & REACHABILITY (RIGHT) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
              {/* Channels (5 compact cards) */}
              <div className="xl:col-span-6 bg-[#f8fafc] border border-slate-200 rounded-2xl p-2.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1">
                  Channels
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { key: "domain_email", label: "Domain", value: contactCoverage.domainEmails, sub: "Emails", color: "text-emerald-700" },
                    { key: "gmail", label: "Gmail", value: contactCoverage.gmailEmails, sub: "Free mail", color: "text-amber-700" },
                    { key: "whatsapp", label: "WA/Phone", value: contactCoverage.withWhatsapp, sub: "Number", color: "text-sky-700" },
                    { key: "website", label: "Website", value: contactCoverage.withWebsite, sub: "Site", color: "text-indigo-700" },
                    { key: "instagram", label: "Instagram", value: contactCoverage.withInstagram, sub: "Handle", color: "text-pink-700" },
                  ].map((item) => {
                    const active = contactFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = contactFilter === item.key ? "all" : item.key;
                          setContactFilter(next);
                          if (activeMainTab !== "all") handleTabSwitch("all");
                          setCurrentPage(1);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 hover:border-slate-900"
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase truncate ${active ? "text-slate-300" : "text-slate-500"}`}>
                          {item.label}
                        </div>
                        <div className={`text-xl font-extrabold tabular-nums mt-0.5 ${active ? "text-white" : item.color}`}>
                          {item.value}
                        </div>
                        <div className={`text-[10px] mt-0.5 truncate ${active ? "text-slate-300" : "text-slate-500"}`}>
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reachability (5 compact cards) */}
              <div className="xl:col-span-6 bg-[#eef2f6] border border-slate-200 rounded-2xl p-2.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1">
                  Reachability
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { key: "email_wa", label: "Email + WA", value: contactCoverage.emailAndWa, sub: "Both", color: "text-emerald-700" },
                    { key: "email_only", label: "Email Only", value: contactCoverage.emailOnly, sub: "No WA", color: "text-slate-900" },
                    { key: "wa_only", label: "WA Only", value: contactCoverage.waOnly, sub: "No Email", color: "text-sky-700" },
                    { key: "web_ig_only", label: "Web / IG", value: contactCoverage.webOrIgOnly, sub: "No Direct", color: "text-amber-700" },
                    { key: "no_contact", label: "No Contact", value: contactCoverage.noContact, sub: "Missing", color: "text-red-600" },
                  ].map((item) => {
                    const active = contactFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = contactFilter === item.key ? "all" : item.key;
                          setContactFilter(next);
                          if (activeMainTab !== "all") handleTabSwitch("all");
                          setCurrentPage(1);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 hover:border-slate-900"
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase truncate ${active ? "text-slate-300" : "text-slate-600"}`}>
                          {item.label}
                        </div>
                        <div className={`text-xl font-extrabold tabular-nums mt-0.5 ${active ? "text-white" : item.color}`}>
                          {item.value}
                        </div>
                        <div className={`text-[10px] mt-0.5 truncate ${active ? "text-slate-300" : "text-slate-500"}`}>
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 MAIN TABS */}
        <div className="flex items-center gap-2 border-b border-gray-200 mb-5 overflow-x-auto pb-px">
          <button
            onClick={() => handleTabSwitch("all")}
            className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeMainTab === "all"
                ? "border-black text-black font-extrabold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            <Building2 size={16} />
            <span>All Companies ({companies.length - pendingSubmissions.length})</span>
          </button>

          <button
            onClick={() => handleTabSwitch("badges")}
            className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeMainTab === "badges"
                ? "border-black text-black font-extrabold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            <Award size={16} />
            <span>Studio Levels & Badges</span>
          </button>

          {isCeoOrSuperAdmin && (
            <>
              <button
                onClick={() => handleTabSwitch("claims")}
                className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                  activeMainTab === "claims"
                    ? "border-black text-black font-extrabold"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                <Clock size={16} />
                <span>Claim Requests Queue</span>
                {pendingClaimsCount > 0 && (
                  <span className="bg-amber-100 text-amber-800 text-xs font-extrabold px-2 py-0.5 rounded-full">
                    {pendingClaimsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => handleTabSwitch("submissions")}
                className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                  activeMainTab === "submissions"
                    ? "border-black text-black font-extrabold"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                <Sparkles size={16} />
                <span>New Studio Submissions</span>
                {pendingSubmissions.length > 0 && (
                  <span className="bg-blue-100 text-blue-800 text-xs font-extrabold px-2 py-0.5 rounded-full">
                    {pendingSubmissions.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => handleTabSwitch("trash")}
                className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                  activeMainTab === "trash"
                    ? "border-red-600 text-red-600 font-extrabold"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                <Trash2 size={16} />
                <span>Recycle Bin ({trashCompanies.length})</span>
              </button>
            </>
          )}
        </div>

        {/* ======================================================== */}
        {/* TAB 1: ALL COMPANIES (DIRECTORY TABLE)                    */}
        {/* ======================================================== */}
        {activeMainTab === "all" && (
          <div>
            {/* Filter Controls: All Companies vs My Companies Missing Logo + Search */}
            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => {
                    setFilterMode("all");
                    setCurrentPage(1);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    filterMode === "all"
                      ? "bg-black text-white shadow-sm"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  All Active Companies ({companies.length - pendingSubmissions.length})
                </button>

                <button
                  onClick={() => {
                    setFilterMode("missing-logo");
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    filterMode === "missing-logo"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                  }`}
                >
                  <span>⚠️ My Missing Logos</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    filterMode === "missing-logo" ? "bg-white text-amber-800" : "bg-amber-200 text-amber-900"
                  }`}>
                    {myMissingLogosCount}
                  </span>
                </button>

                {isCeoOrSuperAdmin && (
                  <button
                    onClick={() => {
                      setFilterMode("all-missing-logos");
                      setCurrentPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      filterMode === "all-missing-logos"
                        ? "bg-red-600 text-white shadow-sm"
                        : "bg-red-50 text-red-800 border border-red-200 hover:bg-red-100"
                    }`}
                  >
                    <span>All Missing Logos</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      filterMode === "all-missing-logos" ? "bg-white text-red-800" : "bg-red-200 text-red-900"
                    }`}>
                      {companies.filter((c: any) => !c.logo_url || c.logo_url.trim() === "").length}
                    </span>
                  </button>
                )}

                <select
                  value={verificationFilter}
                  onChange={(e) => {
                    setVerificationFilter(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-black cursor-pointer"
                >
                  <option value="all">All Verifications</option>
                  <option value="claimed">Claimed Studios</option>
                  <option value="email_verified">Email Approved</option>
                  <option value="phone_verified">Phone Approved</option>
                  <option value="whatsapp_verified">WhatsApp Approved</option>
                </select>
              </div>

              {/* Search box */}
              <div className="relative min-w-[240px] max-w-sm flex-1 sm:flex-initial">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search companies by name or city..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 pr-9 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black focus:bg-white transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Active missing logo banner */}
            {filterMode === "missing-logo" && (
              <div className="mb-6 bg-amber-50 border border-amber-200 text-amber-900 px-5 py-3.5 rounded-2xl text-sm flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <AlertCircle size={18} className="text-amber-600 shrink-0" />
                  <span>
                    <strong>Filter Active:</strong> Showing {filteredCompaniesTab1.length} {filteredCompaniesTab1.length === 1 ? "company" : "companies"} created by you that are missing logos. Click <strong>Edit (✎)</strong> to upload a logo.
                  </span>
                </div>
                <button
                  onClick={() => setFilterMode("all")}
                  className="text-xs font-bold text-amber-900 px-3 py-1.5 bg-white hover:bg-amber-100/50 rounded-xl border border-amber-300 transition cursor-pointer"
                >
                  Show All Companies
                </button>
              </div>
            )}

            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-visible">
              <div className="overflow-x-auto md:overflow-visible min-h-[240px]">
                <table className="w-full text-left min-w-[1000px]">
                  <thead className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("firm_name")}>
                        Company {sortField === "firm_name" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("location")}>
                        Location {sortField === "location" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("created_by")}>
                        Created By {sortField === "created_by" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("created_at")}>
                        Created On {sortField === "created_at" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("updated_by")}>
                        Modified By {sortField === "updated_by" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("updated_at")}>
                        Modified On {sortField === "updated_at" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("jobs")}>
                        Jobs (Total / Active) {sortField === "jobs" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("view_count")}>
                        Views {sortField === "view_count" && (sortOrder === "asc" ? "↑" : "↓")}
                      </th>
                      <th className="px-6 py-4">Visibility</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={10} className="px-6 py-12 text-center text-gray-500">
                          Loading companies...
                        </td>
                      </tr>
                    ) : currentCompanies.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-6 py-12 text-center text-gray-500">
                          No companies found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      currentCompanies.map((c: any) => (
                        <tr key={c.firm_name} className="hover:bg-gray-50/70 transition">
                          <td className="px-6 py-4 font-semibold text-gray-900">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
                                {c.logo_url ? (
                                  <img src={c.logo_url} alt={c.firm_name} className="w-full h-full object-cover" />
                                ) : (
                                  <Building2 size={16} className="text-gray-400" />
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>{c.firm_name}</span>
                                  {isActiveFeatured(c) && <FeaturedBadge compact />}
                                </div>
                                <span className="block text-[11px] font-normal text-gray-500">
                                  {c.organization_type || "Architecture Firm"}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-gray-600">
                            {[c.city, c.state].filter(Boolean).join(", ") || "--"}
                          </td>
                          <td className="px-6 py-4 text-gray-600">{resolveCreatedBy(c)}</td>
                          <td className="px-6 py-4 text-gray-600">{formatDate(c.created_at)}</td>
                          <td className="px-6 py-4 text-gray-600">{resolveModifiedBy(c)}</td>
                          <td className="px-6 py-4 text-gray-600">{formatDate(c.updated_at)}</td>
                          <td className="px-6 py-4 text-gray-700 font-medium">
                            {c.totalJobs} / <span className="text-emerald-600 font-bold">{c.activeJobs}</span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                              <Eye size={12} className="text-slate-500" />
                              <span>{Number(c.view_count || 0).toLocaleString()}</span>
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <button
                              onClick={() => handleToggleHide(c)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                c.is_active !== false
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-gray-100 text-gray-500 border border-gray-200"
                              }`}
                            >
                              {c.is_active !== false ? <Eye size={12} /> : <EyeOff size={12} />}
                              <span>{c.is_active !== false ? "Visible" : "Hidden"}</span>
                            </button>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <CompanyActionMenu
                              company={c}
                              canFeature={canManageFeatured(callerRole || currentUser?.role)}
                              onFeature={() => setFeaturedTargetCompany(c)}
                              onInviteWhatsApp={() => handleInviteStudioWhatsApp(c)}
                              onDelete={() => handleDeleteCompany(c)}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            <PaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              itemsPerPage={itemsPerPage}
              totalItems={sortedCompanies.length}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              pageSizeOptions={[20, 50, 100]}
              itemLabel="companies"
              className="mt-6"
            />
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: STUDIO LEVELS & BADGES                             */}
        {/* ======================================================== */}
        {activeMainTab === "badges" && (
          <div>
            {/* Filter controls */}
            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px] max-w-sm">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search studios..."
                    value={badgesSearch}
                    onChange={(e) => {
                      setBadgesSearch(e.target.value);
                      setBadgesPage(1);
                    }}
                    className="w-full pl-10 pr-9 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black focus:bg-white transition"
                  />
                </div>

                <select
                  value={tierFilter}
                  onChange={(e) => {
                    setTierFilter(e.target.value);
                    setBadgesPage(1);
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                >
                  <option value="all">All Tiers (Bronze–Diamond)</option>
                  <option value="bronze">Bronze Level</option>
                  <option value="silver">Silver Level</option>
                  <option value="gold">Gold Level</option>
                  <option value="platinum">Platinum Level</option>
                  <option value="diamond">Diamond Level</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setBadgesPage(1);
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                >
                  <option value="all">All Badges</option>
                  <option value="claimed">Claimed Studios Only</option>
                  <option value="unclaimed">Unclaimed Studios</option>
                  <option value="email_verified">Email Verified Only</option>
                  <option value="phone_verified">Phone Verified Only</option>
                </select>
              </div>

              <div className="text-xs text-gray-500 font-semibold">
                Showing {filteredBadgesCompanies.length} of {companies.length} studios
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-visible">
              <div className="overflow-x-auto md:overflow-visible min-h-[240px]">
                <table className="w-full text-left min-w-[900px]">
                  <thead className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-4">Studio / Practice</th>
                      <th className="px-6 py-4">Location</th>
                      <th className="px-6 py-4">Studio Level</th>
                      <th className="px-6 py-4 text-center">Claimed</th>
                      <th className="px-6 py-4 text-center">Email Verified</th>
                      <th className="px-6 py-4 text-center">Phone Verified</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                    {paginatedBadgesCompanies.map((c: any) => {
                      const tier = (c.badge_tier || "bronze").toLowerCase();
                      const tierStyle = tierColors[tier] || tierColors.bronze;

                      return (
                        <tr key={c.id || c.firm_name} className="hover:bg-gray-50/70 transition">
                          <td className="px-6 py-4 font-semibold text-gray-900">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
                                {c.logo_url ? (
                                  <img src={c.logo_url} alt={c.firm_name} className="w-full h-full object-cover" />
                                ) : (
                                  <Building2 size={16} className="text-gray-400" />
                                )}
                              </div>
                              <div>
                                <span>{c.firm_name}</span>
                                {c.slug && (
                                  <span className="block text-[11px] text-gray-400 font-normal">
                                    /companies/{c.slug}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4 text-gray-600">
                            {[c.city, c.state].filter(Boolean).join(", ") || "--"}
                          </td>

                          {/* AUTOMATIC STUDIO LEVEL & VIP TOGGLE */}
                          <td className="px-6 py-4">
                            {(() => {
                              const level = calculateCompanyLevel(c);
                              return (
                                <div className="flex flex-col gap-1 items-start">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${level.bg} ${level.text} ${level.border}`}
                                    title={`Profile Completion: ${level.score}% (${level.missingFields.length ? "Missing: " + level.missingFields.slice(0, 3).join(", ") : "Complete profile"})`}
                                  >
                                    <span>{level.icon}</span>
                                    <span>{level.label}</span>
                                    <span className="text-[10px] opacity-75 font-semibold">({level.score}%)</span>
                                  </span>

                                  {/* VIP Badge Option: Only available when Diamond Level */}
                                  {level.tier === "diamond" && (
                                    <button
                                      onClick={() => handleToggleVip(c.id, Boolean(c.is_vip))}
                                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer border ${
                                        c.is_vip
                                          ? "bg-amber-100 text-amber-900 border-amber-300 shadow-xs"
                                          : "bg-white hover:bg-amber-50 text-amber-700 border-amber-300"
                                      }`}
                                      title={c.is_vip ? "VIP Active (Click to toggle)" : "Click to grant VIP Badge to this Diamond Studio"}
                                    >
                                      <span>⭐</span>
                                      <span>{c.is_vip ? "VIP Active" : "Grant VIP"}</span>
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </td>

                          {/* BADGE TOGGLES */}
                          <td className="px-6 py-4 text-center">
                            {c.id ? (
                              <button
                                onClick={() => handleToggleBadge(c.id, "is_claimed", Boolean(c.is_claimed))}
                                className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                  c.is_claimed
                                    ? "bg-blue-100 text-blue-800 border border-blue-300"
                                    : "bg-gray-100 text-gray-400 border border-gray-200"
                                }`}
                              >
                                {c.is_claimed ? "✓ Claimed" : "Unclaimed"}
                              </button>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>

                          <td className="px-6 py-4 text-center">
                            {c.id ? (
                              <button
                                onClick={() => handleToggleBadge(c.id, "email_verified", Boolean(c.email_verified || c.is_verified))}
                                className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                  c.email_verified || c.is_verified
                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                    : "bg-gray-100 text-gray-400 border border-gray-200"
                                }`}
                              >
                                {c.email_verified || c.is_verified ? "✓ Verified" : "Unverified"}
                              </button>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>

                          <td className="px-6 py-4 text-center">
                            {c.id ? (
                              <button
                                onClick={() => handleToggleBadge(c.id, "phone_verified", Boolean(c.phone_verified))}
                                className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                  c.phone_verified
                                    ? "bg-indigo-100 text-indigo-800 border border-indigo-300"
                                    : "bg-gray-100 text-gray-400 border border-gray-200"
                                }`}
                              >
                                {c.phone_verified ? "✓ Verified" : "Unverified"}
                              </button>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>

                          <td className="px-6 py-4 text-right">
                            <CompanyActionMenu
                              company={c}
                              canFeature={canManageFeatured(callerRole || currentUser?.role)}
                              onFeature={() => setFeaturedTargetCompany(c)}
                              onInviteWhatsApp={() => handleInviteStudioWhatsApp(c)}
                              onDelete={() => handleDeleteCompany(c)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination Controls */}
            <PaginationControls
              currentPage={badgesPage}
              totalPages={totalBadgesPages}
              itemsPerPage={badgesPerPage}
              totalItems={filteredBadgesCompanies.length}
              onPageChange={setBadgesPage}
              onItemsPerPageChange={setBadgesPerPage}
              pageSizeOptions={[20, 50, 100]}
              itemLabel="studios"
              className="mt-6"
            />
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: CLAIM REQUESTS QUEUE                              */}
        {/* ======================================================== */}
        {activeMainTab === "claims" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">
                  Studio Claim Requests Queue
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Review claims submitted by architects and practice representatives claiming existing directory listings.
                </p>
              </div>
              <button
                onClick={fetchClaimsData}
                className="px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <RefreshCw size={13} className={claimsLoading ? "animate-spin" : ""} />
                <span>Refresh Claims</span>
              </button>
            </div>

            <div className="flex items-center gap-2 mb-6">
              <button
                type="button"
                onClick={() => setClaimsSubTab("active")}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  claimsSubTab === "active"
                    ? "bg-black text-white border-black"
                    : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                }`}
              >
                Active Queue ({activeClaims.length})
              </button>
              <button
                type="button"
                onClick={() => setClaimsSubTab("trash")}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                  claimsSubTab === "trash"
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-white text-red-600 border-red-200 hover:bg-red-50"
                }`}
              >
                <Trash2 size={13} />
                <span>Recycle Bin ({rejectedClaims.length})</span>
              </button>
            </div>

            {claimsSubTab === "trash" ? (
              rejectedClaims.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-200">
                  <Trash2 size={40} className="text-gray-300 mx-auto mb-3" />
                  <h3 className="text-lg font-bold text-gray-800 mb-1">Claims Recycle Bin is Empty</h3>
                  <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                    Rejected claim requests will appear here so you can restore or permanently delete them.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {rejectedClaims.map((claim: any) => (
                    <div
                      key={claim.id}
                      className="bg-white rounded-3xl p-5 border border-red-200 bg-red-50/10 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-base text-gray-900">{claim.company_name}</h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-red-100 text-red-700">
                            Rejected Claim
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Requester: <strong>{claim.requester_name || "Unknown"}</strong> • {claim.work_email || "--"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRestoreClaim(claim.id)}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                        >
                          Restore to Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClaim(claim)}
                          className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs rounded-xl transition cursor-pointer"
                        >
                          Delete Permanently
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeClaims.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-200">
                <Clock size={40} className="text-gray-300 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-gray-800 mb-1">No Claim Requests in Queue</h3>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                  When representatives click &quot;Claim this Studio&quot; on public pages, their verification details will appear here for 1-click review.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {paginatedClaims.map((claim: any) => {
                    const isPending = claim.status === "pending";

                  return (
                    <div
                      key={claim.id}
                      className={`bg-white rounded-3xl p-6 border transition flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xs ${
                        isPending ? "border-amber-200 bg-amber-50/20" : "border-gray-200"
                      }`}
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold text-gray-900">
                            {claim.company_name}
                          </h3>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                              claim.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : claim.status === "rejected"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {claim.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1.5 text-xs text-gray-600">
                          <div>
                            <span className="font-semibold text-gray-400 block">Requester:</span>
                            <span className="font-bold text-gray-900">{claim.requester_name || "—"}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-gray-400 block">Work Email:</span>
                            <a href={`mailto:${claim.work_email}`} className="text-blue-600 hover:underline">
                              {claim.work_email}
                            </a>
                          </div>
                          <div>
                            <span className="font-semibold text-gray-400 block">Phone:</span>
                            <span>{claim.phone_number || "—"}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-gray-400 block">Designation:</span>
                            <span className="font-bold text-gray-800">{claim.designation || "Representative"}</span>
                          </div>
                        </div>

                        {claim.verification_notes && (
                          <div className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-200/70 text-xs text-gray-700">
                            <span className="font-bold text-gray-500 block text-[10px] uppercase tracking-wider mb-0.5">
                              Verification Notes:
                            </span>
                            <p>{claim.verification_notes}</p>
                          </div>
                        )}
                      </div>

                      {/* ACTIONS */}
                      <div className="flex items-center gap-2 shrink-0">
                        {isPending ? (
                          <>
                            <button
                              onClick={() => handleApproveClaim(claim)}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                            >
                              <CheckCircle2 size={14} />
                              <span>Approve & Verify</span>
                            </button>
                            <button
                              onClick={() => handleRejectClaim(claim.id)}
                              className="px-3 py-2 bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-700 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle size={14} />
                              <span>Reject</span>
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400 italic">
                              Reviewed on {formatDate(claim.reviewed_at)}
                            </span>
                            {claim.status === "rejected" && (
                              <button
                                type="button"
                                onClick={() => handleApproveClaim(claim)}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 size={13} />
                                <span>Approve</span>
                              </button>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteClaim(claim)}
                          className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                          title="Delete Claim Request"
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              <PaginationControls
                currentPage={claimsPage}
                totalPages={totalClaimsPages}
                itemsPerPage={claimsPerPage}
                totalItems={activeClaims.length}
                onPageChange={setClaimsPage}
                onItemsPerPageChange={setClaimsPerPage}
                pageSizeOptions={[20, 50, 100]}
                itemLabel="claim requests"
                className="mt-6"
              />
            </>
          )}
        </div>
      )}

        {/* ======================================================== */}
        {/* TAB 4: NEW STUDIO SUBMISSIONS (VERIFICATION QUEUE)       */}
        {/* ======================================================== */}
        {activeMainTab === "submissions" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">
                  New Studio Submissions Queue
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Practices submitted from &quot;Register your Practice&quot; awaiting administrative review before being published.
                </p>
              </div>
              <button
                onClick={fetchCompaniesData}
                className="px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                <span>Refresh Queue</span>
              </button>
            </div>

            {pendingSubmissions.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-200">
                <CheckCircle2 size={40} className="text-emerald-500 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-gray-800 mb-1">All Studio Submissions Reviewed!</h3>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                  There are no pending new studio profiles waiting for verification. When an architect submits via &quot;Register your Practice&quot;, it will appear here.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {paginatedSubmissions.map((comp: any) => (
                  <div
                    key={comp.id}
                    className="bg-white rounded-3xl p-6 border border-blue-200 bg-blue-50/15 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                  >
                    <div className="flex items-start gap-4 flex-1">
                      <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                        {comp.logo_url ? (
                          <img src={comp.logo_url} alt={comp.firm_name} className="w-full h-full object-cover" />
                        ) : (
                          <Building2 size={24} className="text-gray-400" />
                        )}
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold text-gray-900 leading-tight">
                            {comp.firm_name}
                          </h3>
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            comp.is_verified
                              ? "bg-purple-100 text-purple-800 border-purple-200"
                              : "bg-blue-100 text-blue-800 border-blue-200"
                          }`}>
                            {comp.is_verified ? "✓ Tier 1 Approved (Waiting User)" : "Pending Verification"}
                          </span>
                          {comp.created_by && creatorVerifiedMap[comp.created_by] === false && (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              ⚠️ Personal Profile Unverified (Bronze)
                            </span>
                          )}
                          {comp.created_by && creatorVerifiedMap[comp.created_by] === true && (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ✅ Personal Profile Verified (Silver+)
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                          <span className="font-semibold text-gray-800">{comp.organization_type}</span>
                          <span>•</span>
                          <span>{[comp.city, comp.state].filter(Boolean).join(", ") || "Location not set"}</span>
                          {comp.website && (
                            <>
                              <span>•</span>
                              <a
                                href={comp.website.startsWith("http") ? comp.website : `https://${comp.website}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline flex items-center gap-1"
                              >
                                <span>Website</span>
                                <ExternalLink size={10} />
                              </a>
                            </>
                          )}
                        </div>

                        <div className="text-xs text-gray-500 pt-1 flex flex-wrap gap-4">
                          <span>
                            Submitted By:{" "}
                            <strong className="text-gray-800">
                              {comp.creatorProfile?.full_name || comp.creatorProfile?.display_name || comp.creatorProfile?.username || "Community User"}
                            </strong>
                          </span>
                          <span>
                            Submitter Email:{" "}
                            <strong className="text-gray-800">
                              {comp.creatorProfile?.email || comp.email || comp.contact_email || "—"}
                            </strong>
                          </span>
                          {comp.created_at && (
                            <span>
                              Submitted:{" "}
                              <strong className="text-gray-800">
                                {new Date(comp.created_at).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </strong>
                            </span>
                          )}
                          {comp.phone && <span>Phone: <strong className="text-gray-800">{comp.phone}</strong></span>}
                          {comp.principal_architect && <span>Principal: <strong className="text-gray-800">{comp.principal_architect}</strong></span>}
                        </div>

                        {comp.company_description && (
                          <p className="text-xs text-gray-600 line-clamp-2 mt-2 bg-white/70 p-2.5 rounded-xl border border-gray-200/60 leading-relaxed">
                            {comp.company_description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* APPROVAL / REJECTION BUTTONS */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleApproveSubmission(comp)}
                        disabled={Boolean(comp.is_verified && comp.created_by && creatorVerifiedMap[comp.created_by] === false)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          {comp.is_verified && comp.created_by && creatorVerifiedMap[comp.created_by] === false
                            ? "Waiting User Verification"
                            : "Approve & Publish"}
                        </span>
                      </button>

                      <Link
                        href={`/admin/companies/edit/${comp.id}?ai=true`}
                        className="px-3.5 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 font-bold text-xs rounded-xl transition flex items-center gap-1 shadow-2xs"
                      >
                        <Edit2 size={13} />
                        <span>Edit & Enrich</span>
                      </Link>

                      <button
                        onClick={() => handleRejectSubmission(comp)}
                        className="px-3 py-2 bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-700 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle size={14} />
                        <span>Reject</span>
                      </button>

                      <CompanyActionMenu
                        company={comp}
                        canFeature={canManageFeatured(callerRole || currentUser?.role)}
                        onFeature={() => setFeaturedTargetCompany(comp)}
                        onInviteWhatsApp={() => handleInviteStudioWhatsApp(comp)}
                        onDelete={() => handleDeleteCompany(comp)}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination Controls */}
              <PaginationControls
                currentPage={submissionsPage}
                totalPages={totalSubmissionsPages}
                itemsPerPage={submissionsPerPage}
                totalItems={pendingSubmissions.length}
                onPageChange={setSubmissionsPage}
                onItemsPerPageChange={setSubmissionsPerPage}
                pageSizeOptions={[20, 50, 100]}
                itemLabel="submissions"
                className="mt-6"
              />
            </>
          )}
        </div>
      )}
        {/* ======================================================== */}
        {/* TAB 5: RECYCLE BIN (7-DAY TRASH)                         */}
        {/* ======================================================== */}
        {activeMainTab === "trash" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">
                  Studios Recycle Bin (7-Day Trash)
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Deleted studios are kept here for 7 days before permanent deletion. You can restore them anytime.
                </p>
              </div>
            </div>

            {trashCompanies.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-200">
                <Trash2 size={40} className="text-gray-300 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-gray-800 mb-1">Recycle Bin is Empty</h3>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                  No studios currently in trash. When you delete a studio, it will appear here safely for 7 days.
                </p>
              </div>
            ) : (
              <>
                {trashCompanies.length > 0 && (
                  <>
                    <div className="space-y-4">
                  {paginatedTrashCompanies.map((comp: any) => {
                    const deletedDate = comp.deleted_at ? new Date(comp.deleted_at) : new Date();
                    const daysRemaining = Math.max(
                      0,
                      7 - Math.floor((Date.now() - deletedDate.getTime()) / (1000 * 60 * 60 * 24))
                    );

                    return (
                      <div
                        key={comp.id}
                        className="bg-white rounded-3xl p-6 border border-red-200 bg-red-50/15 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                      >
                        <div className="flex items-start gap-4 flex-1">
                          <div className="w-12 h-12 rounded-2xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
                            {comp.logo_url ? (
                              <img src={comp.logo_url} alt={comp.firm_name} className="w-full h-full object-cover" />
                            ) : (
                              <Building2 size={20} className="text-gray-400" />
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-extrabold text-gray-900">
                                {comp.firm_name}
                              </h3>
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
                                {daysRemaining} days left before auto-purge
                              </span>
                            </div>

                            <p className="text-xs text-gray-500">
                              {[comp.city, comp.state].filter(Boolean).join(", ") || "Location not set"} • Deleted on {formatDate(comp.deleted_at)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleRestoreCompany(comp)}
                            className="px-4 py-2 bg-black hover:bg-gray-800 text-white font-bold text-xs rounded-xl transition shadow-xs cursor-pointer flex items-center gap-1.5"
                          >
                            <RefreshCw size={13} />
                            <span>Restore Studio</span>
                          </button>
                          <button
                            onClick={() => handlePermanentDeleteCompany(comp)}
                            className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition shadow-xs cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 size={13} />
                            <span>Delete Permanently</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <PaginationControls
                  currentPage={trashPage}
                  totalPages={totalTrashPages}
                  itemsPerPage={trashPerPage}
                  totalItems={trashCompanies.length}
                  onPageChange={setTrashPage}
                  onItemsPerPageChange={setTrashPerPage}
                  pageSizeOptions={[20, 50, 100]}
                  itemLabel="studios in trash"
                  className="mt-6"
                />
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* MERGE STUDIOS MODAL */}
        {isMergeModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-extrabold text-gray-900">🔀 Merge Duplicate Studios</h3>
                <button
                  onClick={() => setIsMergeModalOpen(false)}
                  className="text-gray-400 hover:text-black p-1 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-gray-600 mb-6 leading-relaxed">
                Combine two duplicate studio profiles into one. All job posts attached to the duplicate studio will be safely reassigned to the master profile.
              </p>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-bold text-red-600 uppercase tracking-wider mb-1.5">
                    1. Duplicate Studio to Remove (Jobs will be moved)
                  </label>
                  <select
                    value={mergeSourceId}
                    onChange={(e) => setMergeSourceId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-black"
                  >
                    <option value="">-- Select Duplicate Studio --</option>
                    {companies
                      .filter((c) => c.status !== "trash")
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.firm_name} ({[c.city, c.state].filter(Boolean).join(", ") || "No location"}) [ID: {c.id}]
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1.5">
                    2. Master Studio to Keep (Receives all jobs)
                  </label>
                  <select
                    value={mergeTargetId}
                    onChange={(e) => setMergeTargetId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-black"
                  >
                    <option value="">-- Select Master Studio to Keep --</option>
                    {companies
                      .filter((c) => c.status !== "trash" && c.id !== mergeSourceId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.firm_name} ({[c.city, c.state].filter(Boolean).join(", ") || "No location"}) [ID: {c.id}]
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleMergeStudios}
                  disabled={!mergeSourceId || !mergeTargetId}
                  className="flex-1 py-3 px-4 bg-black hover:bg-gray-800 disabled:opacity-40 text-white font-bold rounded-xl text-sm transition shadow-sm cursor-pointer disabled:cursor-not-allowed"
                >
                  Confirm & Merge Studios
                </button>
                <button
                  onClick={() => setIsMergeModalOpen(false)}
                  className="py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-sm transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <FeaturedPostModal
        isOpen={Boolean(featuredTargetCompany)}
        onClose={() => setFeaturedTargetCompany(null)}
        entityType="company"
        item={featuredTargetCompany}
        onSaved={(updated) => {
          setCompanies((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
          showToast(
            updated.is_featured
              ? "Company marked as Featured!"
              : "Removed Featured status from company."
          );
        }}
      />
    </div>
  );
}

function CompanyActionMenu({
  company,
  canFeature,
  onFeature,
  onInviteWhatsApp,
  onDelete,
}: {
  company: any;
  canFeature: boolean;
  onFeature: () => void;
  onInviteWhatsApp: () => void;
  onDelete: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const liveUrl =
    typeof window !== "undefined" && company.slug
      ? `${window.location.origin}/companies/${company.slug}`
      : `https://www.trappedintoarchitecture.com/companies/${company.slug || ""}`;

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className="p-2 rounded-full hover:bg-gray-200 transition text-gray-800 cursor-pointer"
        title="Company Actions"
      >
        <Settings strokeWidth={2.2} size={19} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-52 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 overflow-hidden py-1.5">
          {company.slug && (
            <Link
              href={`/companies/${company.slug}`}
              target="_blank"
              onClick={() => setIsOpen(false)}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition flex items-center gap-3 font-medium text-gray-700"
            >
              <Eye size={15} className="text-gray-400" /> View
            </Link>
          )}

          <Link
            href={company.slug ? `/companies/${company.slug}?edit=1` : `/admin/companies/edit/${company.id || "new"}?name=${encodeURIComponent(company.firm_name)}`}
            onClick={() => setIsOpen(false)}
            className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition flex items-center gap-3 font-medium text-gray-700"
          >
            <Edit2 size={15} className="text-blue-500" /> Edit
          </Link>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition flex items-center gap-3 font-medium text-gray-700 cursor-pointer"
          >
            {copied ? <Check size={15} className="text-emerald-600" /> : <Share2 size={15} className="text-gray-400" />}
            <span>{copied ? "Copied Link!" : "Share / Copy Link"}</span>
          </button>

          {!company.is_claimed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInviteWhatsApp();
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-emerald-50 transition flex items-center gap-3 font-medium text-emerald-700 cursor-pointer"
            >
              <MessageCircle size={15} className="text-emerald-600" /> Invite to Claim
            </button>
          )}

          {canFeature && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFeature();
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-amber-50 transition flex items-center gap-3 font-semibold text-amber-800 cursor-pointer"
            >
              <Star size={15} className="text-amber-500 fill-amber-400" />
              <span>{isActiveFeatured(company) ? "Featured Settings" : "Make Featured"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
              setIsOpen(false);
            }}
            className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 transition flex items-center gap-3 font-medium border-t border-gray-100 mt-1 cursor-pointer"
          >
            <Trash2 size={15} className="text-red-500" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminCompaniesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500 font-bold">Loading Manage Companies...</div>}>
      <AdminCompaniesContent />
    </Suspense>
  );
}
