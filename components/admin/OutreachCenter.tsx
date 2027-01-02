"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getAdminAuthHeaders, verifyClientAdminSession } from "@/components/admin/AdminRouteGuard";
import { GENERAL_ADMIN_ROLES } from "@/lib/adminRoles";
import { calculateCompanyLevel } from "@/utils/companyLevel";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import {
  Mail,
  Send,
  Search,
  RefreshCw,
  Trash2,
  CheckCircle2,
  ExternalLink,
  Building2,
  ShieldCheck,
  X,
  Sparkles,
  AlertCircle,
  MessageSquare,
  MessageCircle,
  Check,
  Copy,
  Phone,
} from "lucide-react";
import Link from "next/link";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";

interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface WhatsAppStudio {
  id: string;
  firmName: string;
  rawPhone: string;
  fullPhone: string;
  slug: string;
  claimUrl: string;
  city?: string | null;
  state?: string | null;
  logoUrl?: string | null;
  inviteText: string;
  waUrl: string;
  allPhones?: string[];
  whatsappMessage?: string;
}

interface DispatchedRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

function parseOutreachDetails(item: ContactInquiry) {
  const msg = item.message || "";
  let jobs: string[] = [];

  const jobsMatch = msg.match(/jobs?:\s*([^\.\n]+)/i);
  if (jobsMatch && jobsMatch[1]) {
    jobs = jobsMatch[1].split(",").map((s: string) => s.trim()).filter(Boolean);
  }

  if (jobs.length === 0) {
    const jobMatch2 = msg.match(/job\s*"([^"]+)"/i);
    if (jobMatch2 && jobMatch2[1]) {
      jobs = [jobMatch2[1].trim()];
    }
  }

  if (jobs.length === 0) {
    jobs = ["Architecture Role"];
  }

  const claimUrlMatch = msg.match(/Claim link:\s*(https?:\/\/[^\s]+)/i);
  let claimUrl = claimUrlMatch ? claimUrlMatch[1] : "";
  if (!claimUrl) {
    const slug = (item.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    claimUrl = slug ? `/companies/${slug}?claim=true` : `/companies?claim=true`;
  }

  return {
    jobs,
    claimUrl,
  };
}

function AdminMailsContent({ forcedChannel }: { forcedChannel: "email" | "whatsapp" }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const channelMode = forcedChannel;
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const switchChannel = (mode: "email" | "whatsapp") => {
    if (mode === "whatsapp") {
      router.push("/admin/whatsapp");
    } else {
      router.push("/admin/mails");
    }
  };

  // ===================== EMAIL CENTER STATE =====================
  const [emailTab, setEmailTab] = useState<"sent" | "campaign" | "inbox">("sent");
  const emailSwipeHandlers = useSwipeTabs({
    tabs: ["sent", "campaign", "inbox"] as const,
    activeTab: emailTab,
    onChangeTab: setEmailTab,
  });
  const [sentFilter, setSentFilter] = useState<"all" | "outreach" | "claim" | "verification" | "studio_verification" | "action_needed" | "direct">("all");
  const [emailSearchQuery, setEmailSearchQuery] = useState("");
  const [allRecords, setAllRecords] = useState<ContactInquiry[]>([]);
  const [selectedEmailItem, setSelectedEmailItem] = useState<ContactInquiry | null>(null);
  const [modalViewMode, setModalViewMode] = useState<"recipient" | "log">("recipient");

  // Email Compose Modal State
  const [showCompose, setShowCompose] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeName, setComposeName] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // Claim Studio Invitation State
  const [claimStudios, setClaimStudios] = useState<any[]>([]);
  const [claimSearch, setClaimSearch] = useState("");
  const [claimEmailFilter, setClaimEmailFilter] = useState<"all" | "domain" | "gmail">("all");
  const [claimHideInvited, setClaimHideInvited] = useState(true);
  const [claimSubjectTemplate, setClaimSubjectTemplate] = useState(
    "Your jobs are live on Trapped Into Architecture — Claim {{studio_name}}"
  );
  const [claimBodyTemplate, setClaimBodyTemplate] = useState(
    `Hi {{studio_name}} team,\n\nYour {{jobs_count}} active openings are now live on Trapped Into Architecture (Ti2A) — India's architecture careers & studio directory.\n\nClaim your studio in 30 seconds (free) to edit your profile, manage openings, and keep your practice updated for architects & students across India:\n{{claim_link}}\n\nWarm regards,\nAdmin Team\nTrapped Into Architecture`
  );
  const [sendingClaimId, setSendingClaimId] = useState<string | null>(null);
  const [batchClaimSending, setBatchClaimSending] = useState(false);

  // ===================== WHATSAPP CENTER STATE =====================
  const [waTab, setWaTab] = useState<"queue" | "dispatched" | "unavailable">("queue");
  const waSwipeHandlers = useSwipeTabs({
    tabs: ["queue", "dispatched", "unavailable"] as const,
    activeTab: waTab,
    onChangeTab: setWaTab,
  });
  const [waStats, setWaStats] = useState<any>(null);
  const [waNextBatch, setWaNextBatch] = useState<WhatsAppStudio[]>([]);
  const [waDispatchedHistory, setWaDispatchedHistory] = useState<DispatchedRecord[]>([]);
  const [waUnavailableHistory, setWaUnavailableHistory] = useState<DispatchedRecord[]>([]);
  const [waStatusBanner, setWaStatusBanner] = useState<{ text: string; type: "success" | "warning" } | null>(null);
  const [waSearchQuery, setWaSearchQuery] = useState("");

  const showWaBanner = (text: string, type: "success" | "warning" = "success") => {
    setWaStatusBanner({ text, type });
    setTimeout(() => setWaStatusBanner(null), 5000);
  };

  // Stepper Modal State for WhatsApp Rapid Batch
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waCurrentIndex, setWaCurrentIndex] = useState(0);
  const [waDispatchedIds, setWaDispatchedIds] = useState<string[]>([]);
  const [selectedWaDispatchedIds, setSelectedWaDispatchedIds] = useState<string[]>([]);
  const [copiedTextId, setCopiedTextId] = useState<string | null>(null);
  const [editingWaItemId, setEditingWaItemId] = useState<string | null>(null);
  const [editingWaPhone, setEditingWaPhone] = useState("");
  const [savingWaEdit, setSavingWaEdit] = useState(false);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const [editingQueuePhone, setEditingQueuePhone] = useState("");
  const [editingModalPhone, setEditingModalPhone] = useState(false);
  const [modalPhoneInput, setModalPhoneInput] = useState("");

  const handleCopyInviteText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTextId(id);
      setTimeout(() => setCopiedTextId(null), 1800);
    } catch {}
  };

  // Initial Auth & Load
  useEffect(() => {
    let active = true;
    const init = async () => {
      const auth = await verifyClientAdminSession(GENERAL_ADMIN_ROLES);
      if (!active) return;
      if (!auth.ok) {
        router.push(auth.reason === "insufficient_role" ? "/admin" : "/");
        return;
      }
      setCurrentUser(auth.profile);

      if (forcedChannel === "whatsapp") {
        Promise.all([loadWhatsAppQueue(), loadWhatsAppDispatchedLogs()]).finally(() =>
          setLoading(false)
        );
      } else {
        loadEmailData();
        loadCampaignData();
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [router, forcedChannel]);

  // Loaders
  const loadEmailData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("contact_inquiries")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAllRecords(data || []);
    } catch (err: any) {
      console.error("Error loading mail records:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCampaignData = async () => {
    try {
      const [{ data: comps }, { data: jobs }] = await Promise.all([
        supabase
          .from("companies")
          .select("id, firm_name, slug, city, state, email, is_claimed")
          .eq("is_claimed", false),
        supabase
          .from("jobs")
          .select("id, company_id, firm_name, position")
          .eq("status", "published"),
      ]);

      const freeDomains = new Set([
        "gmail.com", "yahoo.com", "yahoo.co.in", "hotmail.com", "outlook.com",
        "rediffmail.com", "icloud.com", "live.com", "aol.com", "protonmail.com",
      ]);

      const list = (comps || [])
        .filter((c: any) => c.email && String(c.email).includes("@"))
        .map((c: any) => {
          const cJobs = (jobs || []).filter(
            (j: any) =>
              j.company_id === c.id ||
              (j.firm_name || "").trim().toLowerCase() === (c.firm_name || "").trim().toLowerCase()
          );
          const dom = String(c.email).trim().toLowerCase().split("@")[1] || "";
          const emailType = dom === "gmail.com" ? "gmail" : freeDomains.has(dom) ? "webmail" : "domain";
          const slug = c.slug || (c.firm_name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
          return {
            id: c.id,
            firm_name: c.firm_name,
            slug,
            city: c.city || "",
            state: c.state || "",
            email: c.email.trim(),
            emailType,
            jobCount: cJobs.length,
            positions: cJobs.map((j: any) => j.position).filter(Boolean),
            claimUrl: `https://www.trappedintoarchitecture.com/companies/${slug}?claim=true`,
          };
        })
        .sort((a: any, b: any) => b.jobCount - a.jobCount);

      setClaimStudios(list);
    } catch (err: any) {
      console.error("Error loading claim studios:", err);
    }
  };

  const renderClaimTemplate = (tpl: string, studio: any) => {
    const titles = studio.positions?.slice(0, 4).join(", ") || "Architecture & Design roles";
    return tpl
      .replace(/\{\{studio_name\}\}/g, studio.firm_name || "Studio")
      .replace(/\{\{jobs_count\}\}/g, String(studio.jobCount || 0))
      .replace(/\{\{job_titles\}\}/g, titles)
      .replace(/\{\{claim_link\}\}/g, studio.claimUrl || "");
  };

  const handleSendClaimInvite = async (studio: any) => {
    setSendingClaimId(studio.id);
    try {
      const subject = renderClaimTemplate(claimSubjectTemplate, studio);
      const body = renderClaimTemplate(claimBodyTemplate, studio);
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/claim-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          companyId: studio.id,
          studioName: studio.firm_name,
          email: studio.email,
          subject,
          body,
          claimUrl: studio.claimUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send");
      await loadEmailData();
    } catch (err: any) {
      alert("Error sending invitation: " + err.message);
    } finally {
      setSendingClaimId(null);
    }
  };

  const handleBatchClaimInvite = async (targets: any[]) => {
    if (targets.length === 0) return;
    if (!confirm(`Send Claim Studio Invitation to ${targets.length} studio(s)?`)) return;
    setBatchClaimSending(true);
    let sent = 0;
    for (const st of targets) {
      try {
        const authHeaders = await getAdminAuthHeaders();
        const res = await fetch("/api/admin/claim-invite", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({
            companyId: st.id,
            studioName: st.firm_name,
            email: st.email,
            subject: renderClaimTemplate(claimSubjectTemplate, st),
            body: renderClaimTemplate(claimBodyTemplate, st),
            claimUrl: st.claimUrl,
          }),
        });
        if (res.ok) sent++;
      } catch {}
    }
    await loadEmailData();
    setBatchClaimSending(false);
    alert(`Sent ${sent} Claim Studio Invitation(s)!`);
  };

  const loadWhatsAppQueue = async () => {
    try {
      const [{ data: comps }, { data: jobs }, { data: waLogs }] = await Promise.all([
        supabase
          .from("companies")
          .select("id, firm_name, slug, city, state, phone, whatsapp, is_claimed")
          .eq("is_claimed", false),
        supabase
          .from("jobs")
          .select("id, company_id, firm_name")
          .eq("status", "published"),
        supabase
          .from("contact_inquiries")
          .select("email, name, subject")
          .in("subject", ["WHATSAPP_STUDIO_INVITE_SENT", "WHATSAPP_NUMBER_UNAVAILABLE"]),
      ]);

      const invitedSet = new Set(
        (waLogs || []).map((l: any) => (l.name || "").trim().toLowerCase())
      );

      const normalizeSinglePhone = (raw: string) => {
        const digits = String(raw || "").replace(/\D/g, "");
        if (digits.length === 10) return "91" + digits;
        if (digits.startsWith("0") && digits.length === 11) return "91" + digits.slice(1);
        return digits;
      };

      const parseAllPhones = (raw: string): string[] => {
        if (!raw) return [];
        const parts = String(raw)
          .split(/[,/;\n|]+/)
          .map((p) => p.trim())
          .filter(Boolean);

        const result: string[] = [];
        for (const p of parts) {
          const digits = p.replace(/\D/g, "");
          if (digits.length >= 20) {
            // Two 10-digit numbers merged without a separator
            const matches = digits.match(/(?:91)?([6-9]\d{9})/g) || digits.match(/\d{10}/g) || [];
            matches.forEach((m) => {
              const norm = normalizeSinglePhone(m);
              if (norm.length >= 10 && !result.includes(norm)) result.push(norm);
            });
          } else {
            const norm = normalizeSinglePhone(p);
            if (norm.length >= 10 && !result.includes(norm)) result.push(norm);
          }
        }
        return result;
      };

      const allWithPhone = (comps || [])
        .filter((c: any) => (c.whatsapp && c.whatsapp.trim()) || (c.phone && c.phone.trim()))
        .map((c: any) => {
          const rawPhone = (c.whatsapp && c.whatsapp.trim()) || (c.phone && c.phone.trim()) || "";
          const allPhones = parseAllPhones(rawPhone);
          const fullPhone = allPhones[0] || "";
          const slug =
            c.slug ||
            (c.firm_name || "")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/(^-|-$)/g, "");
          const jobCount = (jobs || []).filter(
            (j: any) =>
              j.company_id === c.id ||
              (j.firm_name || "").trim().toLowerCase() === (c.firm_name || "").trim().toLowerCase()
          ).length;
          const claimUrl = `https://www.trappedintoarchitecture.com/companies/${slug}?claim=true`;
          const whatsappMessage = `Hi *${c.firm_name}* team 👋\n\nYour *${jobCount} active openings* are live on *Trapped Into Architecture (Ti2A)* — _India's architecture careers & studio directory_ 🏛️\n\n✨ *Claim your studio (free, 30 sec)* to manage your jobs & keep your profile updated across India:\n👉 ${claimUrl}\n\n— *Admin Team, Ti2A*`;

          return {
            id: c.id,
            firmName: c.firm_name,
            slug,
            city: c.city || "",
            state: c.state || "",
            rawPhone,
            allPhones,
            fullPhone,
            isWhatsappConfirmed: Boolean(c.whatsapp && c.whatsapp.trim()),
            jobCount,
            claimUrl,
            whatsappMessage,
            inviteText: whatsappMessage,
            waUrl: `https://wa.me/${fullPhone}?text=${encodeURIComponent(whatsappMessage)}`,
            isAlreadyInvited: invitedSet.has((c.firm_name || "").trim().toLowerCase()),
          };
        })
        .filter((s: any) => s.fullPhone.length >= 10)
        .sort((a: any, b: any) => b.jobCount - a.jobCount);

      const pending = allWithPhone.filter((s: any) => !s.isAlreadyInvited);
      const batch = pending.slice(0, 15);

      setWaStats({
        totalWithWhatsApp: allWithPhone.length,
        alreadyNotifiedCount: allWithPhone.length - pending.length,
        pendingCount: pending.length,
        batchSize: batch.length,
      });
      setWaNextBatch(batch);
    } catch (err: any) {
      console.error("Error loading WhatsApp queue:", err);
    }
  };

  const handleConfirmWhatsApp = async (studio: any, specificPhone?: string): Promise<boolean> => {
    const confirmedPhone = specificPhone || studio.fullPhone || studio.rawPhone;
    const displayNum = String(confirmedPhone || "").replace(/\D/g, "");
    if (
      !window.confirm(
        `Confirm +${displayNum} as the verified WhatsApp number for "${studio.firmName}"?`
      )
    ) {
      return false;
    }
    try {
      const { data: comp } = await supabase
        .from("companies")
        .select("*")
        .eq("id", studio.id)
        .maybeSingle();

      const updatedComp = { ...(comp || {}), whatsapp: confirmedPhone };
      const level = calculateCompanyLevel(updatedComp);

      const { error } = await supabase
        .from("companies")
        .update({
          whatsapp: confirmedPhone,
          completion_percentage: level.score,
          badge_tier: level.tier,
        })
        .eq("id", studio.id);
      if (error) throw error;

      setWaNextBatch((prev) =>
        prev.map((s: any) =>
          s.id === studio.id
            ? {
                ...s,
                isWhatsappConfirmed: true,
                rawPhone: confirmedPhone,
                fullPhone: confirmedPhone,
                allPhones: [confirmedPhone],
                waUrl: `https://wa.me/${confirmedPhone}?text=${encodeURIComponent(s.whatsappMessage || s.inviteText || "")}`,
              }
            : s
        )
      );
      showWaBanner(`✓ Confirmed +${displayNum} as WhatsApp for ${studio.firmName}.`, "success");
      return true;
    } catch (err: any) {
      alert("Failed to confirm WhatsApp number: " + err.message);
      return false;
    }
  };

  const handleRevertWhatsApp = async (studio: any) => {
    try {
      const { data: comp } = await supabase
        .from("companies")
        .select("*")
        .eq("id", studio.id)
        .maybeSingle();

      const updatedComp = { ...(comp || {}), whatsapp: null };
      const level = calculateCompanyLevel(updatedComp);

      const { error } = await supabase
        .from("companies")
        .update({
          whatsapp: null,
          completion_percentage: level.score,
          badge_tier: level.tier,
        })
        .eq("id", studio.id);
      if (error) throw error;

      setWaNextBatch((prev) =>
        prev.map((s: any) => (s.id === studio.id ? { ...s, isWhatsappConfirmed: false } : s))
      );
    } catch (err: any) {
      alert("Failed to revert WhatsApp number: " + err.message);
    }
  };

  const loadWhatsAppDispatchedLogs = async () => {
    try {
      const [{ data: dispatched, error: dispErr }, { data: unavailable, error: unavailErr }] =
        await Promise.all([
          supabase
            .from("contact_inquiries")
            .select("*")
            .eq("subject", "WHATSAPP_STUDIO_INVITE_SENT")
            .order("created_at", { ascending: false }),
          supabase
            .from("contact_inquiries")
            .select("*")
            .eq("subject", "WHATSAPP_NUMBER_UNAVAILABLE")
            .order("created_at", { ascending: false }),
        ]);

      if (dispErr) throw dispErr;
      if (unavailErr) throw unavailErr;
      setWaDispatchedHistory(dispatched || []);
      setWaUnavailableHistory(unavailable || []);
    } catch (err) {
      console.error("Error loading WhatsApp dispatched logs:", err);
    }
  };

  const refreshCurrentView = () => {
    if (channelMode === "email") {
      loadEmailData();
      loadCampaignData();
    } else {
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
    }
  };

  // ===================== EMAIL HANDLERS =====================
  const handleSendComposeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo || !composeSubject || !composeBody) {
      alert("Please fill in recipient, subject and message body.");
      return;
    }
    setSendingEmail(true);
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          to: composeTo,
          name: composeName || composeTo.split("@")[0],
          subject: composeSubject,
          message: composeBody,
          recipientType: "direct",
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("Email sent successfully!");
        setShowCompose(false);
        setComposeTo("");
        setComposeName("");
        setComposeSubject("");
        setComposeBody("");
        loadEmailData();
      } else {
        alert("Failed to send: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Network error: " + err.message);
    } finally {
      setSendingEmail(false);
    }
  };

  const deleteEmailRecord = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this mail log?")) return;
    try {
      const { error } = await supabase.from("contact_inquiries").delete().eq("id", id);
      if (error) throw error;
      setAllRecords((prev) => prev.filter((r) => r.id !== id));
      if (selectedEmailItem?.id === id) setSelectedEmailItem(null);
    } catch (err: any) {
      alert("Error deleting record: " + err.message);
    }
  };

  // Email filtering
  const sentMails = allRecords.filter((item) => {
    const s = (item.subject || "").toUpperCase();
    return (
      s === "NOTIFIED_COMPANY_JOB_POSTING" ||
      s === "COMPANY_JOB_EMAIL_SENT" ||
      s === "CLAIM_STUDIO_INVITE_SENT" ||
      s === "USER_VERIFICATION_SENT" ||
      s === "ADMIN_DIRECT" ||
      s.startsWith("[LIVE ON TI2A]") ||
      s.startsWith("[TI2A ALERT]") ||
      (item.message || "").toLowerCase().includes("dispatched email")
    );
  });

  const inboundAlerts = allRecords.filter((item) => {
    const subj = (item.subject || "").trim();
    const s = subj.toUpperCase();
    const msg = (item.message || "").toLowerCase();
    const isSystemOrOther =
      s === "NOTIFIED_COMPANY_JOB_POSTING" ||
      s === "COMPANY_JOB_EMAIL_SENT" ||
      s === "COMPANY_JOB_EMAIL_PENDING" ||
      s === "USER_VERIFICATION_SENT" ||
      s === "USER_VERIFIED" ||
      s === "ADMIN_DIRECT" ||
      s === "NEW_USER_REGISTERED" ||
      s === "SUBSCRIBE_FORTNIGHTLY_BRIEFING" ||
      s === "SYSTEM EMAIL VERIFICATION TEST" ||
      s.startsWith("[DIRECT CHAT]") ||
      s.startsWith("WHATSAPP_") ||
      s.startsWith("PHONE_") ||
      s.startsWith("USER_") ||
      s.startsWith("COMPANY_") ||
      s.startsWith("NOTIFIED_") ||
      s.startsWith("NEW_") ||
      s.startsWith("[LIVE ON TI2A]") ||
      s.startsWith("[TI2A ALERT]") ||
      msg.includes("verification code") ||
      msg.includes("outreach notification") ||
      msg.includes("claim your studio") ||
      msg.includes("dispatched email to") ||
      msg.includes("new user registered:") ||
      msg.includes("job posted — no company email");
    return !isSystemOrOther;
  });

  const filteredSentMails = sentMails.filter((item) => {
    const s = (item.subject || "").toUpperCase();
    const isOutreach =
      s === "NOTIFIED_COMPANY_JOB_POSTING" ||
      s === "COMPANY_JOB_EMAIL_SENT" ||
      s.startsWith("[LIVE ON TI2A]");
    const isClaim = s === "CLAIM_STUDIO_INVITE_SENT";
    const isVerification = s === "USER_VERIFICATION_SENT";
    const isDirect = s === "ADMIN_DIRECT";

    if (sentFilter === "outreach" && !isOutreach) return false;
    if (sentFilter === "claim" && !isClaim) return false;
    if (sentFilter === "verification" && !isVerification) return false;
    if (sentFilter === "direct" && !isDirect) return false;

    if (emailSearchQuery.trim()) {
      const q = emailSearchQuery.toLowerCase();
      const matchName = (item.name || "").toLowerCase().includes(q);
      const matchEmail = (item.email || "").toLowerCase().includes(q);
      const matchMsg = (item.message || "").toLowerCase().includes(q);
      const matchSubj = (item.subject || "").toLowerCase().includes(q);
      return matchName || matchEmail || matchMsg || matchSubj;
    }
    return true;
  });

  // ===================== WHATSAPP HANDLERS =====================
  const handleSendSingleWhatsApp = async (studio: WhatsAppStudio) => {
    window.open(studio.waUrl, "_blank");
    try {
      const authHeaders = await getAdminAuthHeaders();
      await fetch("/api/admin/whatsapp-outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          companyId: studio.id,
          firmName: studio.firmName,
          phone: studio.fullPhone,
          slug: studio.slug,
        }),
      });
      setWaDispatchedIds((prev) => [...prev, studio.id]);
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
    } catch (e) {
      console.warn("Could not log WhatsApp dispatch:", e);
    }
  };

  // Helper to construct WhatsApp Web invitation URL for a studio record
  const getWaUrlFromDispatchedItem = (item: DispatchedRecord) => {
    const raw = (item.email || "").replace("@whatsapp", "").replace(/\D/g, "");
    const cleanPhone = raw.length === 10 ? `91${raw}` : raw;
    const firmSlug = (item.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const claimUrl = `${siteUrl}/companies/${firmSlug}?claim=true`;
    const inviteText = `Hi *${item.name}* team 👋\n\nYour studio listing is live on *Trapped Into Architecture (Ti2A)* — _India's architecture careers & studio directory_ 🏛️\n\n✨ *Claim your studio (free, 30 sec)* to manage vacancies, showcase projects & hire verified architects:\n👉 ${claimUrl}\n\n_(Reply *CLAIM* if you'd like our team to help set it up!)_`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(inviteText)}`;
  };

  const handleManualDispatchWhatsApp = (item: DispatchedRecord, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const waUrl = getWaUrlFromDispatchedItem(item);
    window.open(waUrl, "_blank");
  };

  const handleMoveBackToQueue = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { error } = await supabase.from("contact_inquiries").delete().eq("id", id);
      if (error) throw error;
      setWaDispatchedHistory((prev) => prev.filter((r) => r.id !== id));
      setSelectedWaDispatchedIds((prev) => prev.filter((item) => item !== id));
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
    } catch (err: any) {
      alert("Error moving record back to queue: " + err.message);
    }
  };

  const handleMarkWaUnavailable = async (
    params: { logId?: string; firmName: string; phone?: string },
    e?: React.MouseEvent
  ): Promise<boolean> => {
    if (e) e.stopPropagation();
    const cleanNum = String(params.phone || "").replace("@whatsapp", "").replace(/\D/g, "");
    if (
      !window.confirm(
        `Mark "${params.firmName}"${cleanNum ? ` (+${cleanNum})` : ""} as Not on WhatsApp?\n\nIt will be moved to the "Not on WA" tab (you can restore it anytime).`
      )
    ) {
      return false;
    }
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/whatsapp-outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          action: "mark_unavailable",
          logId: params.logId,
          firmName: params.firmName,
          phone: params.phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to mark unavailable");

      if (params.logId) {
        setWaDispatchedHistory((prev) => prev.filter((r) => r.id !== params.logId));
        setSelectedWaDispatchedIds((prev) => prev.filter((id) => id !== params.logId));
      }
      showWaBanner(
        `Marked "${params.firmName}" as Not on WhatsApp. Moved to "Not on WA" tab.`,
        "warning"
      );
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
      return true;
    } catch (err: any) {
      alert("Error marking WhatsApp unavailable: " + err.message);
      return false;
    }
  };

  const handleSaveWaNumberEdit = async (item: DispatchedRecord) => {
    if (!editingWaPhone.trim()) return;
    setSavingWaEdit(true);
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/whatsapp-outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          action: "update_number",
          logId: item.id,
          firmName: item.name,
          newPhone: editingWaPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update number");

      setWaDispatchedHistory((prev) =>
        prev.map((r) =>
          r.id === item.id
            ? { ...r, email: data.updatedEmail, message: data.updatedMessage }
            : r
        )
      );
      setEditingWaItemId(null);
      setEditingWaPhone("");
      loadWhatsAppQueue();
    } catch (err: any) {
      alert("Error updating WhatsApp number: " + err.message);
    } finally {
      setSavingWaEdit(false);
    }
  };

  const handleSelectStudioPhone = (studioId: string, chosenPhone: string) => {
    setWaNextBatch((prev) =>
      prev.map((s: any) =>
        s.id === studioId
          ? {
              ...s,
              fullPhone: chosenPhone,
              waUrl: `https://wa.me/${chosenPhone}?text=${encodeURIComponent(s.whatsappMessage || s.inviteText || "")}`,
            }
          : s
      )
    );
  };

  const handleSaveQueuePhoneEdit = async (studio: any, rawInput: string) => {
    if (!rawInput.trim()) return;
    setSavingWaEdit(true);
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch("/api/admin/whatsapp-outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          action: "update_number",
          firmName: studio.firmName,
          newPhone: rawInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update number");

      setEditingQueueId(null);
      setEditingQueuePhone("");
      setEditingModalPhone(false);
      setModalPhoneInput("");
      await loadWhatsAppQueue();
    } catch (err: any) {
      alert("Error updating WhatsApp number: " + err.message);
    } finally {
      setSavingWaEdit(false);
    }
  };

  const handleBatchManualDispatch = () => {
    if (selectedWaDispatchedIds.length === 0) return;
    const selectedItems = waDispatchedHistory.filter((i) => selectedWaDispatchedIds.includes(i.id));
    selectedItems.forEach((item, idx) => {
      setTimeout(() => {
        const url = getWaUrlFromDispatchedItem(item);
        window.open(url, "_blank");
      }, idx * 300);
    });
  };

  const handleBatchMoveBackToQueue = async () => {
    if (selectedWaDispatchedIds.length === 0) return;
    if (!confirm(`Move ${selectedWaDispatchedIds.length} studio(s) back to the pending WhatsApp queue?`)) return;
    try {
      const { error } = await supabase
        .from("contact_inquiries")
        .delete()
        .in("id", selectedWaDispatchedIds);
      if (error) throw error;
      setWaDispatchedHistory((prev) => prev.filter((r) => !selectedWaDispatchedIds.includes(r.id)));
      setSelectedWaDispatchedIds([]);
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
    } catch (err: any) {
      alert("Error moving back to queue: " + err.message);
    }
  };

  const handleBatchDeleteWaLogs = async () => {
    if (selectedWaDispatchedIds.length === 0) return;
    if (!confirm(`Permanently delete ${selectedWaDispatchedIds.length} dispatch logs?`)) return;
    try {
      const { error } = await supabase
        .from("contact_inquiries")
        .delete()
        .in("id", selectedWaDispatchedIds);
      if (error) throw error;
      setWaDispatchedHistory((prev) => prev.filter((r) => !selectedWaDispatchedIds.includes(r.id)));
      setSelectedWaDispatchedIds([]);
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
    } catch (err: any) {
      alert("Error deleting logs: " + err.message);
    }
  };

  const deleteWaDispatchedLog = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this dispatch log?")) return;
    try {
      await supabase.from("contact_inquiries").delete().eq("id", id);
      setWaDispatchedHistory((prev) => prev.filter((r) => r.id !== id));
      setSelectedWaDispatchedIds((prev) => prev.filter((item) => item !== id));
      loadWhatsAppQueue();
      loadWhatsAppDispatchedLogs();
    } catch (err) {
      alert("Error deleting record");
    }
  };

  const filteredWaDispatched = waDispatchedHistory.filter((item) => {
    if (!waSearchQuery.trim()) return true;
    const q = waSearchQuery.toLowerCase();
    return (
      (item.name || "").toLowerCase().includes(q) ||
      (item.email || "").toLowerCase().includes(q) ||
      (item.message || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col text-black">

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 md:py-10" {...(channelMode === "email" ? emailSwipeHandlers : waSwipeHandlers)}>
        {/* TOP LEVEL CHANNEL SWITCHER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
                <span>{channelMode === "email" ? "Dispatched Mails" : "Dispatched WhatsApp"}</span>
                {channelMode === "email" ? (
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Verified Domain
                  </span>
                ) : (
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>100% Free Mode</span>
                  </span>
                )}
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                {channelMode === "email"
                  ? "Studio outreach emails, dispatched logs & alerts routed via Resend verified domain."
                  : "Rapid 1-click WhatsApp studio outreach & dispatched message history."}
              </p>
            </div>
          </div>

          {/* RIGHT ACTION BUTTONS */}
          <div className="flex flex-wrap items-center gap-2.5">
            {channelMode === "email" && (
              <button
                onClick={() => setShowCompose(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Send size={13} />
                <span>+ Compose Email</span>
              </button>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* ===================== VIEW 1: EMAIL CENTER =================== */}
        {/* ============================================================== */}
        {channelMode === "email" && (
          <>
            {/* EMAIL TABS */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3 mb-6">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setEmailTab("sent")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    emailTab === "sent"
                      ? "bg-black text-white shadow-xs"
                      : "bg-white text-gray-600 hover:text-black border border-gray-200"
                  }`}
                >
                  <Send size={13} />
                  <span>Sent Mails</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      emailTab === "sent" ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {sentMails.length}
                  </span>
                </button>

                <button
                  onClick={() => setEmailTab("campaign")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    emailTab === "campaign"
                      ? "bg-black text-white shadow-xs"
                      : "bg-white text-gray-600 hover:text-black border border-gray-200"
                  }`}
                >
                  <Sparkles size={13} className="text-amber-400" />
                  <span>Claim Studio Invitation</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      emailTab === "campaign"
                        ? "bg-white/20 text-white"
                        : "bg-emerald-100 text-emerald-800 font-bold"
                    }`}
                  >
                    {claimStudios.length}
                  </span>
                </button>

                <button
                  onClick={() => setEmailTab("inbox")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    emailTab === "inbox"
                      ? "bg-black text-white shadow-xs"
                      : "bg-white text-gray-600 hover:text-black border border-gray-200"
                  }`}
                >
                  <Mail size={13} />
                  <span>Contact Inquiries</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      emailTab === "inbox" ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {inboundAlerts.length}
                  </span>
                </button>
              </div>

              <button
                onClick={refreshCurrentView}
                className="p-2 bg-white hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-500 hover:text-black transition cursor-pointer"
                title="Refresh"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            {/* TAB: SENT MAILS */}
            {emailTab === "sent" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative w-full sm:w-80">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={emailSearchQuery}
                      onChange={(e) => setEmailSearchQuery(e.target.value)}
                      placeholder="Search sent emails..."
                      className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition shadow-2xs"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                    {(["all", "outreach", "claim", "verification", "studio_verification", "action_needed", "direct"] as const).map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSentFilter(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition cursor-pointer whitespace-nowrap ${
                          sentFilter === cat
                            ? "bg-black text-white shadow-2xs"
                            : "bg-white text-gray-600 hover:text-black border border-gray-200"
                        }`}
                      >
                        {cat === "all"
                          ? `All Sent (${sentMails.length})`
                          : cat === "outreach"
                          ? "Studio Outreach"
                          : cat === "claim"
                          ? "Claim Studio"
                          : cat === "verification"
                          ? "User Verification"
                          : cat === "studio_verification"
                          ? "Studio Verification"
                          : cat === "action_needed"
                          ? "Action Needed"
                          : "Admin Direct"}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredSentMails.length === 0 ? (
                  <div className="p-12 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                    No sent emails found matching your filters.
                  </div>
                ) : (
                  <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                    {filteredSentMails.map((item) => {
                      const isOutreach =
                        item.subject === "NOTIFIED_COMPANY_JOB_POSTING" ||
                        item.subject === "COMPANY_JOB_EMAIL_SENT" ||
                        (item.subject || "").startsWith("[Live on Ti2A]");
                      const isClaim = item.subject === "CLAIM_STUDIO_INVITE_SENT";
                      const isVerif = item.subject === "USER_VERIFICATION_SENT";
                      const isDirect = item.subject === "ADMIN_DIRECT";

                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedEmailItem(item)}
                          className="px-4 py-3 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-[200px] max-w-[240px] shrink-0">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                            <div className="truncate">
                              <span className="font-extrabold text-gray-900 block truncate">{item.name}</span>
                              <span className="text-[11px] text-gray-400 block truncate font-mono">
                                {item.email}
                              </span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 flex items-center gap-2">
                            <span
                              className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                isOutreach
                                  ? "bg-purple-100 text-purple-800"
                                  : isClaim
                                  ? "bg-emerald-100 text-emerald-800"
                                  : isVerif
                                  ? "bg-blue-100 text-blue-800"
                                  : isDirect
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {isOutreach
                                ? "Studio Outreach"
                                : isClaim
                                ? "Claim Studio"
                                : isVerif
                                ? "User Verification"
                                : isDirect
                                ? "Admin Direct"
                                : item.subject}
                            </span>
                            <span className="truncate text-gray-600 text-[11px] font-medium">
                              {item.message}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[11px] text-gray-400 whitespace-nowrap">
                              {new Date(item.created_at).toLocaleDateString("en-GB", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <button
                              onClick={(e) => deleteEmailRecord(item.id, e)}
                              className="p-1 text-gray-400 hover:text-red-600 transition cursor-pointer"
                              title="Delete log"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB: CLAIM STUDIO INVITATION */}
            {emailTab === "campaign" && (() => {
              const invitedEmails = new Set(
                allRecords
                  .filter((r) => (r.subject || "").toUpperCase() === "CLAIM_STUDIO_INVITE_SENT")
                  .map((r) => (r.email || "").trim().toLowerCase())
              );
              const filteredClaimStudios = claimStudios.filter((st) => {
                const isInvited = invitedEmails.has(st.email.toLowerCase());
                if (claimHideInvited && isInvited) return false;
                if (claimEmailFilter === "domain" && st.emailType !== "domain") return false;
                if (claimEmailFilter === "gmail" && st.emailType !== "gmail") return false;
                if (claimSearch.trim()) {
                  const q = claimSearch.toLowerCase();
                  return (
                    (st.firm_name || "").toLowerCase().includes(q) ||
                    (st.city || "").toLowerCase().includes(q) ||
                    (st.email || "").toLowerCase().includes(q)
                  );
                }
                return true;
              });
              const next10 = filteredClaimStudios.slice(0, 10);

              return (
                <div className="space-y-6">
                  {/* Editable Template */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-sm text-gray-900">Claim Studio Invitation Template</h3>
                        <p className="text-[11px] text-gray-500">
                          Placeholders: <code className="bg-gray-100 px-1 rounded">{"{{studio_name}}"}</code>{" "}
                          <code className="bg-gray-100 px-1 rounded">{"{{jobs_count}}"}</code>{" "}
                          <code className="bg-gray-100 px-1 rounded">{"{{claim_link}}"}</code>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={batchClaimSending || next10.length === 0}
                        onClick={() => handleBatchClaimInvite(next10)}
                        className="px-4 py-2 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-50"
                      >
                        {batchClaimSending ? "Sending..." : `Dispatch Next ${next10.length} Invitations`}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={claimSubjectTemplate}
                      onChange={(e) => setClaimSubjectTemplate(e.target.value)}
                      className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs font-semibold outline-none focus:border-black"
                      placeholder="Email Subject"
                    />
                    <textarea
                      rows={6}
                      value={claimBodyTemplate}
                      onChange={(e) => setClaimBodyTemplate(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs leading-relaxed outline-none focus:border-black"
                    />
                  </div>

                  {/* Filters */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative w-full sm:w-72">
                      <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={claimSearch}
                        onChange={(e) => setClaimSearch(e.target.value)}
                        placeholder="Search studio, city, or email..."
                        className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-black"
                      />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {(["all", "domain", "gmail"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setClaimEmailFilter(t)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            claimEmailFilter === t ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200"
                          }`}
                        >
                          {t === "all" ? "All Emails" : t === "domain" ? "Custom Domain" : "Gmail"}
                        </button>
                      ))}
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 ml-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={claimHideInvited}
                          onChange={(e) => setClaimHideInvited(e.target.checked)}
                          className="accent-black"
                        />
                        <span>Hide Already Invited</span>
                      </label>
                    </div>
                  </div>

                  {/* Studios List */}
                  <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                    {filteredClaimStudios.length === 0 ? (
                      <div className="p-10 text-center text-xs text-gray-400">
                        No unclaimed studios match your current filter.
                      </div>
                    ) : (
                      filteredClaimStudios.slice(0, 50).map((st) => {
                        const isInvited = invitedEmails.has(st.email.toLowerCase());
                        return (
                          <div key={st.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-gray-900 truncate">{st.firm_name}</span>
                                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[10px]">
                                  {st.jobCount} Jobs
                                </span>
                                {isInvited && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                    Invited
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-500 truncate mt-0.5">
                                {st.email} • {[st.city, st.state].filter(Boolean).join(", ") || "India"}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <a
                                href={st.claimUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 font-bold text-[11px] hover:bg-gray-100"
                              >
                                Preview
                              </a>
                              <button
                                type="button"
                                disabled={sendingClaimId === st.id}
                                onClick={() => handleSendClaimInvite(st)}
                                className="px-3.5 py-1.5 rounded-lg bg-black hover:bg-gray-800 text-white font-bold text-[11px] transition cursor-pointer disabled:opacity-50"
                              >
                                {sendingClaimId === st.id ? "Sending..." : isInvited ? "Resend" : "Send Invitation"}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}
            {emailTab === "inbox" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-gray-900">Contact Inquiries</h4>
                  <span className="text-xs text-gray-500 font-semibold">{inboundAlerts.length} Total Inquiries</span>
                </div>

                {inboundAlerts.length === 0 ? (
                  <div className="p-12 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                    No contact inquiries found.
                  </div>
                ) : (
                  <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                    {inboundAlerts.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedEmailItem(item)}
                        className="px-4 py-3.5 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-[220px] max-w-[260px] shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
                          <div className="truncate">
                            <span className="font-extrabold text-gray-900 block truncate">{item.name}</span>
                            <span className="text-[11px] text-gray-400 block truncate font-mono">
                              {item.email}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            {item.subject}
                          </span>
                          <span className="truncate text-gray-600 text-[11px]">{item.message}</span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[11px] text-gray-400 whitespace-nowrap">
                            {new Date(item.created_at).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <button
                            onClick={(e) => deleteEmailRecord(item.id, e)}
                            className="p-1 text-gray-400 hover:text-red-600 transition cursor-pointer"
                            title="Delete log"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: NOT ON WHATSAPP (RESTORE ANYTIME) */}
            {waTab === "unavailable" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-gray-900">
                      Not on WhatsApp ({waUnavailableHistory.length})
                    </h4>
                    <p className="text-xs text-gray-500">
                      Studios marked as unavailable on WhatsApp. Click &quot;Restore to Queue&quot; if you want to retry or edit their number.
                    </p>
                  </div>
                </div>

                {waUnavailableHistory.length === 0 ? (
                  <div className="p-12 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                    No studios marked as Not on WhatsApp.
                  </div>
                ) : (
                  <div className="bg-white border border-amber-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                    {waUnavailableHistory.map((item) => (
                      <div
                        key={item.id}
                        className="px-4 py-3 hover:bg-amber-50/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-[220px]">
                          <span className="font-extrabold text-gray-900 block">{item.name}</span>
                          <span className="text-[11px] text-gray-500 font-mono block">{item.email}</span>
                        </div>

                        <div className="flex-1 text-[11px] text-gray-500 truncate">{item.message}</div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await handleMoveBackToQueue(item.id);
                              showWaBanner(`Restored "${item.name}" back to the WhatsApp Queue.`, "success");
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                          >
                            <RefreshCw size={12} />
                            <span>Restore to Queue</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ============================================================== */}
        {/* ==================== VIEW 2: WHATSAPP CENTER ================== */}
        {/* ============================================================== */}
        {channelMode === "whatsapp" && (
          <>
            {/* WHATSAPP TABS */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3 mb-6">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setWaTab("queue")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    waTab === "queue"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white text-gray-600 hover:text-black border border-gray-200"
                  }`}
                >
                  <MessageCircle size={13} />
                  <span>Studio Batch Queue (10-15/batch)</span>
                  {waStats && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        waTab === "queue"
                          ? "bg-white/20 text-white"
                          : "bg-emerald-100 text-emerald-800 font-bold"
                      }`}
                    >
                      {waStats.pendingCount} queued
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setWaTab("dispatched")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    waTab === "dispatched"
                      ? "bg-black text-white shadow-xs"
                      : "bg-white text-gray-600 hover:text-black border border-gray-200"
                  }`}
                >
                  <Check size={13} />
                  <span>Dispatched WhatsApp History</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      waTab === "dispatched" ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {waDispatchedHistory.length}
                  </span>
                </button>

                <button
                  onClick={() => setWaTab("unavailable")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    waTab === "unavailable"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-white text-gray-600 hover:text-black border border-gray-200"
                  }`}
                >
                  <AlertCircle size={13} />
                  <span>Not on WA</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      waTab === "unavailable" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800 font-bold"
                    }`}
                  >
                    {waUnavailableHistory.length}
                  </span>
                </button>
              </div>

              <button
                onClick={refreshCurrentView}
                className="p-2 bg-white hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-500 hover:text-black transition cursor-pointer"
                title="Refresh All"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            {waStatusBanner && (
              <div
                className={`mb-5 px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                  waStatusBanner.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-amber-50 border-amber-200 text-amber-900"
                }`}
              >
                <span>{waStatusBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setWaStatusBanner(null)}
                  className="opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* TAB: WHATSAPP BATCH QUEUE */}
            {waTab === "queue" && (
              <div className="space-y-6">
                {/* STATS OVERVIEW */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
                      Studios With WhatsApp / Phone
                    </span>
                    <span className="text-2xl font-black text-gray-900 mt-1 block">
                      {waStats?.totalWithWhatsApp ?? "..."}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                    <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block">
                      Already Invited
                    </span>
                    <span className="text-2xl font-black text-emerald-700 mt-1 block">
                      {waStats?.alreadyNotifiedCount ?? "..."}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                    <span className="text-xs font-bold text-teal-600 uppercase tracking-wider block">
                      Pending in Queue
                    </span>
                    <span className="text-2xl font-black text-teal-700 mt-1 block">
                      {waStats?.pendingCount ?? "..."}
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-wider block">
                      Current Batch Ready
                    </span>
                    <span className="text-2xl font-black text-blue-700 mt-1 block">
                      {waStats?.batchSize ?? "..."}
                    </span>
                  </div>
                </div>

                {/* ACTION BANNER */}
                <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 rounded-3xl p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-md">
                  <div className="space-y-1">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 block">
                      100% Free WhatsApp Campaign (10–15 Practices / Batch)
                    </span>
                    <h3 className="text-lg sm:text-xl font-black text-white">
                      Next WhatsApp Invite Batch Ready: {waNextBatch.length} Practices
                    </h3>
                    <p className="text-xs text-emerald-100/80 max-w-xl leading-relaxed">
                      Sends 1-click personalized studio invitations with direct claim links to practice owners on WhatsApp. Stays within safe, natural messaging volume at zero cost.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      disabled={loading || (waStats?.pendingCount || 0) === 0 || waNextBatch.length === 0}
                      onClick={() => {
                        setWaCurrentIndex(0);
                        setWaModalOpen(true);
                      }}
                      className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold rounded-xl text-xs transition shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <MessageCircle size={15} />
                      <span>Start Rapid Batch Dispatch ({waNextBatch.length})</span>
                    </button>
                  </div>
                </div>

                {/* BATCH TABLE (10-15 STUDIOS) */}
                <div className="bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-2xs">
                  <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-extrabold text-gray-900">
                        Next {waNextBatch.length} Architecture Practices in Queue
                      </h4>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Click &quot;Send on WhatsApp&quot; individually or launch the rapid batch stepper above.
                      </p>
                    </div>
                    <button
                      onClick={loadWhatsAppQueue}
                      className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition cursor-pointer"
                      title="Refresh Queue"
                    >
                      <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                    </button>
                  </div>

                  {loading ? (
                    <div className="p-12 text-center text-xs text-gray-400">Loading studios in queue...</div>
                  ) : waNextBatch.length === 0 ? (
                    <div className="p-12 text-center text-xs text-gray-500">
                      🎉 All studios with WhatsApp numbers have been invited! No pending studios in queue.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {waNextBatch.map((studio: any, idx: number) => {
                        const isDispatched = waDispatchedIds.includes(studio.id);
                        return (
                          <div
                            key={studio.id}
                            className="px-4 py-3.5 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            {/* NUMBER + FIRM */}
                            <div className="flex items-center gap-3 min-w-[240px] max-w-[300px] shrink-0">
                              <span className="w-6 h-6 rounded-lg bg-gray-100 text-gray-600 font-bold flex items-center justify-center text-[11px] shrink-0">
                                {idx + 1}
                              </span>
                              <div className="truncate">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-extrabold text-gray-900 truncate">{studio.firmName}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] shrink-0">
                                    {studio.jobCount} Jobs
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                  {editingQueueId === studio.id ? (
                                    <div className="flex items-center gap-1.5 mt-1">
                                      <input
                                        type="text"
                                        value={editingQueuePhone}
                                        onChange={(e) => setEditingQueuePhone(e.target.value)}
                                        placeholder="e.g. 9811057600, 9953780600"
                                        className="w-44 px-2 py-1 text-[11px] font-mono border border-gray-300 rounded-lg bg-white outline-none focus:border-black"
                                      />
                                      <button
                                        type="button"
                                        disabled={savingWaEdit}
                                        onClick={() => handleSaveQueuePhoneEdit(studio, editingQueuePhone)}
                                        className="px-2 py-1 bg-black text-white text-[10px] font-bold rounded-lg cursor-pointer disabled:opacity-50"
                                      >
                                        {savingWaEdit ? "..." : "Save"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingQueueId(null);
                                          setEditingQueuePhone("");
                                        }}
                                        className="px-1.5 py-1 text-[10px] text-gray-500 hover:text-black cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      {studio.allPhones && studio.allPhones.length > 1 ? (
                                        <div className="flex items-center gap-1 flex-wrap">
                                          {studio.allPhones.map((ph: string) => (
                                            <button
                                              key={ph}
                                              type="button"
                                              onClick={() => handleSelectStudioPhone(studio.id, ph)}
                                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                                studio.fullPhone === ph
                                                  ? "bg-emerald-600 text-white border-emerald-600 font-bold"
                                                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
                                              }`}
                                              title="Select this number for WhatsApp"
                                            >
                                              +{ph}
                                            </button>
                                          ))}
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-gray-500 font-mono truncate">
                                          +{studio.fullPhone}
                                        </span>
                                      )}
                                      {studio.isWhatsappConfirmed ? (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[9px] uppercase">
                                          WA Confirmed
                                        </span>
                                      ) : (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-bold text-[9px] uppercase">
                                          From Phone
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* LOCATION & SLUG LINK */}
                            <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
                              <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                                {[studio.city, studio.state].filter(Boolean).join(", ") || "India"}
                              </span>
                              <a
                                href={`/companies/${studio.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="truncate text-blue-600 hover:underline font-mono text-[11px]"
                              >
                                /companies/{studio.slug}
                              </a>
                            </div>

                            {/* ACTION */}
                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingQueueId(studio.id);
                                  setEditingQueuePhone(studio.rawPhone || studio.fullPhone || "");
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-gray-200 hover:bg-blue-50 hover:text-blue-700 text-gray-700 font-bold text-[11px] rounded-xl transition cursor-pointer whitespace-nowrap"
                                title="Edit or split WhatsApp phone number"
                              >
                                <span>Edit Number</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyInviteText(studio.id, studio.whatsappMessage || studio.inviteText || "")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 font-bold text-[11px] rounded-xl transition cursor-pointer whitespace-nowrap"
                                title="Copy invitation text for Instagram DM"
                              >
                                {copiedTextId === studio.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                <span>{copiedTextId === studio.id ? "Copied!" : "Copy Text"}</span>
                              </button>
                              {!studio.isWhatsappConfirmed ? (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmWhatsApp(studio, studio.fullPhone)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-700 font-bold text-[11px] rounded-xl transition cursor-pointer whitespace-nowrap"
                                  title="Save selected phone number as verified WhatsApp number"
                                >
                                  <Check size={12} />
                                  <span>Confirm WA</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRevertWhatsApp(studio)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-red-200 hover:bg-red-50 text-red-600 font-bold text-[11px] rounded-xl transition cursor-pointer whitespace-nowrap"
                                  title="Remove WhatsApp number from this studio"
                                >
                                  <X size={12} />
                                  <span>Revert WA</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  handleMarkWaUnavailable({
                                    firmName: studio.firmName,
                                    phone: studio.fullPhone,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] rounded-xl transition cursor-pointer whitespace-nowrap"
                                title="Mark as Not on WhatsApp and remove from queue"
                              >
                                <AlertCircle size={12} />
                                <span>Not on WA</span>
                              </button>
                              {isDispatched ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                                  <Check size={12} />
                                  <span>Dispatched</span>
                                </span>
                              ) : studio.allPhones && studio.allPhones.length > 1 ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      studio.allPhones.forEach((ph: string, i: number) => {
                                        setTimeout(() => {
                                          const url = `https://wa.me/${ph}?text=${encodeURIComponent(studio.whatsappMessage || studio.inviteText || "")}`;
                                          window.open(url, "_blank");
                                        }, i * 350);
                                      });
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl transition shadow-2xs cursor-pointer whitespace-nowrap"
                                    title="Open WhatsApp for all numbers without marking sent yet"
                                  >
                                    <MessageCircle size={13} />
                                    <span>Try Both ({studio.allPhones.length})</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await handleConfirmWhatsApp(studio, studio.fullPhone);
                                      await handleSendSingleWhatsApp(studio);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-2xs cursor-pointer whitespace-nowrap"
                                    title="Confirm the selected number works and mark dispatched"
                                  >
                                    <Check size={13} />
                                    <span>Working &amp; Done</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSendSingleWhatsApp(studio)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-2xs cursor-pointer whitespace-nowrap"
                                >
                                  <MessageCircle size={13} />
                                  <span>Send on WhatsApp</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: WHATSAPP DISPATCHED HISTORY */}
            {waTab === "dispatched" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    {/* SELECT ALL CHECKBOX */}
                    <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-gray-200 shadow-2xs shrink-0">
                      <input
                        type="checkbox"
                        id="select-all-wa"
                        checked={
                          filteredWaDispatched.length > 0 &&
                          filteredWaDispatched.every((i) => selectedWaDispatchedIds.includes(i.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedWaDispatchedIds(filteredWaDispatched.map((i) => i.id));
                          } else {
                            setSelectedWaDispatchedIds([]);
                          }
                        }}
                        className="w-4 h-4 rounded text-black border-gray-300 focus:ring-black cursor-pointer"
                      />
                      <label htmlFor="select-all-wa" className="text-xs text-gray-700 font-semibold cursor-pointer select-none">
                        Select All ({filteredWaDispatched.length})
                      </label>
                    </div>

                    <div className="relative flex-1 sm:w-80">
                      <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={waSearchQuery}
                        onChange={(e) => setWaSearchQuery(e.target.value)}
                        placeholder="Search dispatched studios..."
                        className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition shadow-2xs"
                      />
                    </div>
                  </div>
                  <span className="text-xs text-gray-500 font-semibold">
                    Total WhatsApp Dispatches: {waDispatchedHistory.length}
                  </span>
                </div>

                {/* BATCH ACTION BAR WHEN ITEMS SELECTED */}
                {selectedWaDispatchedIds.length > 0 && (
                  <div className="p-3.5 bg-gray-900 text-white rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md animate-in fade-in duration-150">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px]">
                        {selectedWaDispatchedIds.length}
                      </span>
                      <span>Studio(s) Selected</span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleBatchManualDispatch}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <MessageCircle size={13} />
                        <span>Dispatch Selected on WhatsApp</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleBatchMoveBackToQueue}
                        className="px-3.5 py-1.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer border border-white/20"
                      >
                        <RefreshCw size={12} />
                        <span>Move to Queue ({selectedWaDispatchedIds.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleBatchDeleteWaLogs}
                        className="px-3 py-1.5 bg-red-600/80 hover:bg-red-600 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedWaDispatchedIds([])}
                        className="px-2.5 py-1.5 text-gray-400 hover:text-white text-xs font-semibold cursor-pointer"
                      >
                        Deselect
                      </button>
                    </div>
                  </div>
                )}

                {filteredWaDispatched.length === 0 ? (
                  <div className="p-12 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                    No WhatsApp dispatches match your search.
                  </div>
                ) : (
                  <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                    {filteredWaDispatched.map((item) => {
                      const isSelected = selectedWaDispatchedIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`px-4 py-3.5 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                            isSelected ? "bg-emerald-50/50" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-[220px] max-w-[280px] shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                e.stopPropagation();
                                if (e.target.checked) {
                                  setSelectedWaDispatchedIds((prev) => [...prev, item.id]);
                                } else {
                                  setSelectedWaDispatchedIds((prev) => prev.filter((id) => id !== item.id));
                                }
                              }}
                              className="w-4 h-4 rounded text-black border-gray-300 focus:ring-black cursor-pointer shrink-0"
                            />
                            <div className="truncate flex-1 min-w-0">
                              <span className="font-extrabold text-gray-900 block truncate">{item.name}</span>
                              {editingWaItemId === item.id ? (
                                <div className="flex items-center gap-1.5 mt-1" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="text"
                                    value={editingWaPhone}
                                    onChange={(e) => setEditingWaPhone(e.target.value)}
                                    placeholder="e.g. 919876543210"
                                    className="w-36 px-2 py-1 text-[11px] font-mono border border-gray-300 rounded-lg bg-white outline-none focus:border-black"
                                  />
                                  <button
                                    type="button"
                                    disabled={savingWaEdit}
                                    onClick={() => handleSaveWaNumberEdit(item)}
                                    className="px-2 py-1 bg-black text-white text-[10px] font-bold rounded-lg cursor-pointer disabled:opacity-50"
                                  >
                                    {savingWaEdit ? "..." : "Save"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingWaItemId(null);
                                      setEditingWaPhone("");
                                    }}
                                    className="px-1.5 py-1 text-[10px] text-gray-500 hover:text-black cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-gray-500 block truncate font-mono">
                                  {item.email}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 flex items-center gap-2">
                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                              WhatsApp Sent
                            </span>
                            <span className="truncate text-gray-600 text-[11px]" title={item.message}>
                              {item.message}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleCopyInviteText(item.id, item.message || "")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 font-bold text-[11px] rounded-xl transition cursor-pointer whitespace-nowrap"
                              title="Copy invitation text for Instagram DM"
                            >
                              {copiedTextId === item.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              <span>{copiedTextId === item.id ? "Copied!" : "Copy Text"}</span>
                            </button>
                            <span className="text-[11px] text-gray-400 whitespace-nowrap hidden sm:inline">
                              {new Date(item.created_at).toLocaleDateString("en-GB", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>

                            {/* MANUAL DISPATCH ON WHATSAPP */}
                            <button
                              type="button"
                              onClick={(e) => handleManualDispatchWhatsApp(item, e)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-2xs cursor-pointer"
                              title="Open in WhatsApp Web with pre-filled invitation text"
                            >
                              <MessageCircle size={13} />
                              <span>Dispatch on WhatsApp</span>
                            </button>

                            {/* EDIT NUMBER */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingWaItemId(item.id);
                                setEditingWaPhone((item.email || "").replace("@whatsapp", "").replace(/\D/g, ""));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-blue-50 hover:text-blue-700 text-gray-700 font-semibold text-xs rounded-xl transition border border-gray-200 cursor-pointer"
                              title="Edit WhatsApp number"
                            >
                              <span>Edit Number</span>
                            </button>

                            {/* NOT ON WHATSAPP */}
                            <button
                              type="button"
                              onClick={(e) =>
                                handleMarkWaUnavailable(
                                  { logId: item.id, firmName: item.name, phone: item.email },
                                  e
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-xs rounded-xl transition border border-amber-200 cursor-pointer"
                              title="Mark number as unavailable on WhatsApp and remove from Dispatched History"
                            >
                              <AlertCircle size={12} />
                              <span>Not on WhatsApp</span>
                            </button>

                            {/* MOVE BACK TO QUEUE */}
                            <button
                              type="button"
                              onClick={(e) => handleMoveBackToQueue(item.id, e)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-amber-100 hover:text-amber-800 text-gray-700 font-semibold text-xs rounded-xl transition border border-gray-200 cursor-pointer"
                              title="Unmark from sent and move back to the WhatsApp Queue"
                            >
                              <RefreshCw size={12} />
                              <span>Move to Queue</span>
                            </button>

                            {/* DELETE LOG */}
                            <button
                              type="button"
                              onClick={(e) => deleteWaDispatchedLog(item.id, e)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                              title="Delete log permanently"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB: NOT ON WHATSAPP (RESTORE ANYTIME) */}
            {waTab === "unavailable" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-gray-900">
                      Not on WhatsApp ({waUnavailableHistory.length})
                    </h4>
                    <p className="text-xs text-gray-500">
                      Studios marked as unavailable on WhatsApp. Click &quot;Restore to Queue&quot; if you want to retry or edit their number.
                    </p>
                  </div>
                </div>

                {waUnavailableHistory.length === 0 ? (
                  <div className="p-12 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                    No studios marked as Not on WhatsApp.
                  </div>
                ) : (
                  <div className="bg-white border border-amber-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                    {waUnavailableHistory.map((item) => (
                      <div
                        key={item.id}
                        className="px-4 py-3 hover:bg-amber-50/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-[220px]">
                          <span className="font-extrabold text-gray-900 block">{item.name}</span>
                          <span className="text-[11px] text-gray-500 font-mono block">{item.email}</span>
                        </div>

                        <div className="flex-1 text-[11px] text-gray-500 truncate">{item.message}</div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await handleMoveBackToQueue(item.id);
                              showWaBanner(`Restored "${item.name}" back to the WhatsApp Queue.`, "success");
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                          >
                            <RefreshCw size={12} />
                            <span>Restore to Queue</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ============================================================== */}
      {/* ================= RAPID BATCH STEPPER MODAL ================== */}
      {/* ============================================================== */}
      {waModalOpen && waNextBatch.length > 0 && (() => {
        const currentStudio = waNextBatch[waCurrentIndex] || waNextBatch[0];
        const isLast = waCurrentIndex >= waNextBatch.length - 1;

        const handleStepForward = async (skipOpen = false) => {
          if (!skipOpen) {
            window.open(currentStudio.waUrl, "_blank");
          }

          try {
            const authHeaders = await getAdminAuthHeaders();
            await fetch("/api/admin/whatsapp-outreach", {
              method: "POST",
              headers: { "Content-Type": "application/json", ...authHeaders },
              body: JSON.stringify({
                companyId: currentStudio.id,
                firmName: currentStudio.firmName,
                phone: currentStudio.fullPhone,
                slug: currentStudio.slug,
              }),
            });
            setWaDispatchedIds((prev) => [...prev, currentStudio.id]);
          } catch (e) {
            console.warn("Could not log WhatsApp dispatch:", e);
          }

          if (isLast) {
            setWaModalOpen(false);
            setWaCurrentIndex(0);
            loadWhatsAppQueue();
            loadWhatsAppDispatchedLogs();
          } else {
            setWaCurrentIndex((prev) => prev + 1);
          }
        };

        const handleSkip = () => {
          if (isLast) {
            setWaModalOpen(false);
            setWaCurrentIndex(0);
          } else {
            setWaCurrentIndex((prev) => prev + 1);
          }
        };

        return (
          <div className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 relative">
              <button
                type="button"
                onClick={() => setWaModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-black p-1 rounded-full cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="flex items-center justify-between pr-8">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                    <MessageCircle size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-gray-900">
                      Rapid WhatsApp Dispatcher
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Batch of {waNextBatch.length} Studios • 100% Free
                    </p>
                  </div>
                </div>

                <span className="text-xs font-mono font-bold bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full">
                  {waCurrentIndex + 1} / {waNextBatch.length}
                </span>
              </div>

              {/* PROGRESS BAR */}
              <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full transition-all duration-300"
                  style={{ width: `${((waCurrentIndex + 1) / waNextBatch.length) * 100}%` }}
                />
              </div>

              {/* CURRENT STUDIO CARD */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Target Studio
                    </div>
                    <h4 className="text-lg font-black text-gray-900 leading-snug">
                      {currentStudio.firmName}
                    </h4>
                    <p className="text-xs text-gray-500">
                      {[currentStudio.city, currentStudio.state].filter(Boolean).join(", ") || "India"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      +{currentStudio.fullPhone}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingModalPhone(!editingModalPhone);
                        setModalPhoneInput(currentStudio.rawPhone || currentStudio.fullPhone || "");
                      }}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      {editingModalPhone ? "Cancel Edit" : "Edit Number"}
                    </button>
                  </div>
                </div>

                {currentStudio.allPhones && currentStudio.allPhones.length > 1 && !editingModalPhone && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-200/70">
                    <span className="text-[10px] font-bold text-gray-500 uppercase">Pick Number:</span>
                    {currentStudio.allPhones.map((ph: string) => (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => handleSelectStudioPhone(currentStudio.id, ph)}
                        className={`text-[11px] font-mono px-2 py-0.5 rounded-md border cursor-pointer transition ${
                          currentStudio.fullPhone === ph
                            ? "bg-emerald-600 text-white border-emerald-600 font-bold"
                            : "bg-white text-gray-700 border-gray-300 hover:border-black"
                        }`}
                      >
                        +{ph}
                      </button>
                    ))}
                  </div>
                )}

                {editingModalPhone && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-200/70">
                    <input
                      type="text"
                      value={modalPhoneInput}
                      onChange={(e) => setModalPhoneInput(e.target.value)}
                      placeholder="Comma-separated numbers, e.g. 9811057600, 9953780600"
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-gray-300 rounded-xl bg-white outline-none focus:border-black"
                    />
                    <button
                      type="button"
                      disabled={savingWaEdit}
                      onClick={() => handleSaveQueuePhoneEdit(currentStudio, modalPhoneInput)}
                      className="px-3 py-1.5 bg-black text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      {savingWaEdit ? "Saving..." : "Save"}
                    </button>
                  </div>
                )}
              </div>

              {/* MESSAGE CARD PREVIEW */}
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Prefilled Invitation Message:
                </div>
                <div className="bg-white border border-gray-200 rounded-xl p-3 text-xs text-gray-700 leading-relaxed font-mono whitespace-pre-wrap max-h-36 overflow-y-auto">
                  {currentStudio.inviteText}
                </div>
              </div>

              {/* BUTTONS */}
              <div className="space-y-2 pt-2">
                {currentStudio.allPhones && currentStudio.allPhones.length > 1 ? (
                  <>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.open(currentStudio.waUrl, "_blank")}
                        className="flex-1 py-2.5 px-3 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle size={14} />
                        <span>Open Selected (+{currentStudio.fullPhone})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          (currentStudio.allPhones || []).forEach((ph: string, i: number) => {
                            setTimeout(() => {
                              const url = `https://wa.me/${ph}?text=${encodeURIComponent(currentStudio.whatsappMessage || currentStudio.inviteText || "")}`;
                              window.open(url, "_blank");
                            }, i * 350);
                          });
                        }}
                        className="py-2.5 px-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                      >
                        Open Both ({currentStudio.allPhones.length})
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {waCurrentIndex > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModalPhone(false);
                            setWaCurrentIndex((prev) => Math.max(0, prev - 1));
                          }}
                          className="py-3 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
                          title="Go back to previous company"
                        >
                          ⬅️ Back
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await handleConfirmWhatsApp(currentStudio, currentStudio.fullPhone);
                          if (!ok) return;
                          await handleStepForward(true);
                        }}
                        className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                      >
                        <Check size={15} />
                        <span>{isLast ? "Confirm Working & Finish ✓" : "Confirm Working & Next ➡️"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await handleMarkWaUnavailable({
                            firmName: currentStudio.firmName,
                            phone: currentStudio.fullPhone,
                          });
                          if (!ok) return;
                          if (isLast) {
                            setWaModalOpen(false);
                            setWaCurrentIndex(0);
                          } else {
                            setWaCurrentIndex((prev) => prev + 1);
                          }
                        }}
                        className="py-3 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs rounded-xl transition cursor-pointer"
                      >
                        Not on WhatsApp
                      </button>
                      {!isLast && (
                        <button
                          type="button"
                          onClick={handleSkip}
                          className="py-3 px-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
                        >
                          Skip ⏩
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {waCurrentIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingModalPhone(false);
                          setWaCurrentIndex((prev) => Math.max(0, prev - 1));
                        }}
                        className="py-3 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
                        title="Go back to previous company"
                      >
                        ⬅️ Back
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStepForward(false)}
                      className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                    >
                      <MessageCircle size={15} />
                      <span>{isLast ? "Open in WhatsApp & Finish Batch ✓" : "Open in WhatsApp & Next ➡️"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await handleMarkWaUnavailable({
                          firmName: currentStudio.firmName,
                          phone: currentStudio.fullPhone,
                        });
                        if (!ok) return;
                        if (isLast) {
                          setWaModalOpen(false);
                          setWaCurrentIndex(0);
                        } else {
                          setWaCurrentIndex((prev) => prev + 1);
                        }
                      }}
                      className="py-3 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs rounded-xl transition cursor-pointer"
                      title="WhatsApp said number is not available — exclude from queue"
                    >
                      Not on WhatsApp
                    </button>

                    {!isLast && (
                      <button
                        type="button"
                        onClick={handleSkip}
                        className="py-3 px-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
                      >
                        Skip ⏩
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* ================= EMAIL DETAIL MODAL ========================== */}
      {/* ============================================================== */}
      {selectedEmailItem && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-gray-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 relative">
            <button
              onClick={() => setSelectedEmailItem(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-black p-1 rounded-full cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center justify-between border-b border-gray-100 pb-3 pr-8">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                  {selectedEmailItem.subject}
                </span>
                <h3 className="text-base font-extrabold text-gray-900 mt-1">
                  Recipient: {selectedEmailItem.name}
                </h3>
                <p className="text-xs text-gray-400 font-mono">{selectedEmailItem.email}</p>
              </div>

              <div className="flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setModalViewMode("recipient")}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    modalViewMode === "recipient" ? "bg-white text-black shadow-2xs" : "text-gray-500"
                  }`}
                >
                  Recipient Preview
                </button>
                <button
                  type="button"
                  onClick={() => setModalViewMode("log")}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    modalViewMode === "log" ? "bg-white text-black shadow-2xs" : "text-gray-500"
                  }`}
                >
                  System Log
                </button>
              </div>
            </div>

            {modalViewMode === "recipient" ? (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                {(() => {
                  const details = parseOutreachDetails(selectedEmailItem);
                  return (
                    <div className="space-y-3">
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                          Active Job Roles Notified
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {details.jobs.map((j, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 bg-white border border-slate-200 text-gray-900 rounded-lg text-xs font-bold"
                            >
                              {j}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1">
                        <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                          Personalized Claim Link Sent
                        </div>
                        <a
                          href={details.claimUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-emerald-800 hover:underline break-all flex items-center gap-1"
                        >
                          <span>{details.claimUrl}</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Raw Delivery Message Log
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-gray-700 font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
                  {selectedEmailItem.message}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-400">
              <span>
                Timestamp:{" "}
                {new Date(selectedEmailItem.created_at).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <button
                onClick={(e) => deleteEmailRecord(selectedEmailItem.id, e)}
                className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
              >
                Delete Log Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ================= COMPOSE EMAIL MODAL ======================== */}
      {/* ============================================================== */}
      {showCompose && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 relative">
            <button
              onClick={() => setShowCompose(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-black p-1 rounded-full cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="text-base font-extrabold text-gray-900">Compose Outbound Email</h3>
              <p className="text-xs text-gray-500">
                Directly email candidates, firms, or recruiters from notifications@trappedintoarchitecture.com
              </p>
            </div>

            <form onSubmit={handleSendComposeEmail} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                    Recipient Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="architect@studio.com"
                    className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                    Recipient / Firm Name
                  </label>
                  <input
                    type="text"
                    value={composeName}
                    onChange={(e) => setComposeName(e.target.value)}
                    placeholder="Studio Name / Ar. Name"
                    className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="e.g. Your Architecture Vacancies on Trapped Into Architecture"
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Message Body *
                </label>
                <textarea
                  required
                  rows={6}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Type your message here..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition leading-relaxed resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <span className="text-[11px] text-gray-400">
                  Sends from: <strong className="text-gray-700">notifications@trappedintoarchitecture.com</strong>
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    className="px-4 py-2 border border-gray-200 text-gray-600 hover:text-black rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingEmail}
                    className="bg-black hover:bg-gray-800 text-white px-5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {sendingEmail ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send size={13} />
                        <span>Send Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OutreachCenter({ forcedChannel }: { forcedChannel: "email" | "whatsapp" }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
          Loading {forcedChannel === "email" ? "Dispatched Mails" : "Dispatched WhatsApp"}...
        </div>
      }
    >
      <AdminMailsContent forcedChannel={forcedChannel} />
    </Suspense>
  );
}
