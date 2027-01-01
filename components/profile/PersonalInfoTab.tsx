"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
  MessageSquare,
  Globe,
  EyeOff,
  MessageCircle,
  X,
  ExternalLink,
  Copy,
  Check,
  Info,
  Clock,
  RotateCcw,
  HelpCircle,
  Mail,
} from "lucide-react";
import { LinkedInBrandIcon, InstagramBrandIcon } from "@/components/icons/BrandIcons";
import MultiChipSelector, { ChipOption } from "./MultiChipSelector";
import InlinePrivacyToggle from "./InlinePrivacyToggle";
import { safeUpdateCurrentUser } from "@/utils/currentUserStorage";

interface PersonalInfoTabProps {
  user: any;
  isOwner: boolean;
  onUserUpdate: (updated: any) => void;
  isUploadingDoc?: boolean;
}

function FieldInfoTooltip({ text, title }: { text: string; title?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center ml-1.5 align-middle select-none">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(!open);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="text-gray-400 hover:text-black transition cursor-pointer p-0.5 rounded-full hover:bg-gray-200/70 inline-flex items-center justify-center"
        aria-label="Info"
      >
        <HelpCircle size={13} />
      </button>

      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-gray-900 text-white text-[11px] font-normal normal-case rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed animate-in fade-in zoom-in-95 duration-150">
          {title && <span className="font-bold text-amber-300 block mb-1 text-xs">{title}</span>}
          <span>{text}</span>
          <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-gray-900" />
        </span>
      )}
    </span>
  );
}

export const PROFILE_TRACK_OPTIONS: ChipOption[] = [
  { value: "job_seeker", label: "🎯 Job Seeker / Candidate", desc: "Applying for architecture & design jobs" },
  { value: "internship_seeker", label: "📐 Internship Seeker", desc: "Seeking semester practical training & internships" },
  { value: "student", label: "🎓 Architecture Student (Studies & Thesis)", desc: "Exploring syllabus, thesis & college papers" },
  { value: "exam_aspirant", label: "📝 Exam Aspirant (GATE / NATA / UPSC / CPWD)", desc: "Practicing exam question papers & test prep" },
  { value: "quiz_player", label: "🧠 Quiz Competitor / Trivia Player", desc: "Playing architecture quizzes & climbing leaderboards" },
  { value: "firm_owner", label: "🏢 Firm Owner / Practice Principal", desc: "Managing firm profile, projects & company presence" },
  { value: "recruiter", label: "👔 Recruiter / Talent Scout", desc: "Posting jobs & scouting architecture candidates" },
  { value: "freelancer", label: "💼 Freelancer / Design Consultant", desc: "Open to freelance 3D, BIM, drafting & project gigs" },
  { value: "collaborator", label: "🤝 Design Collaborator / Joint Ventures", desc: "Seeking project associations with other firms" },
  { value: "academician", label: "🏛️ Academician / Researcher / Educator", desc: "Faculty networking, research papers & pedagogy" },
  { value: "institution_rep", label: "🏫 College / Institution Representative", desc: "Managing college profile, admissions & faculty" },
  { value: "juror_mentor", label: "🌟 Design Juror / Thesis Mentor / Speaker", desc: "Available for design juries, guest lectures & reviews" },
  { value: "writer", label: "📰 Architectural Writer / Critic / Journalist", desc: "Publishing design stories, news & firm features" },
  { value: "explorer", label: "☕ Casual Explorer / Architecture Reader", desc: "Browsing news feeds, trending projects & articles" },
];

export const PROFESSION_OPTIONS: ChipOption[] = [
  { value: "Assistant Professor", label: "Assistant Professor", desc: "Teaching & research faculty in architecture college" },
  { value: "Associate Professor", label: "Associate Professor", desc: "Senior academic teaching & studio mentor" },
  { value: "Professor", label: "Professor", desc: "Senior professorship / design chair" },
  { value: "Dean / Director / HOD", label: "Dean / Director / HOD", desc: "Head of architecture department or school" },
  { value: "Visiting Faculty", label: "Visiting Faculty / Juror", desc: "Visiting design instructor / external juror" },
  { value: "Principal Architect", label: "Principal Architect / Partner", desc: "Founder, partner or head of architecture firm" },
  { value: "Practising Architect", label: "Practising Architect", desc: "Practicing / Licensed architect actively executing projects" },
  { value: "Project Architect", label: "Project Architect / Senior Architect", desc: "Leading project delivery, client & site coordination" },
  { value: "Junior Architect", label: "Junior Architect", desc: "Entry-level architect, drafting & design development" },
  { value: "Landscape Architect", label: "Landscape Architect", desc: "Specialist in outdoor public & private landscapes" },
  { value: "Urban Designer / Planner", label: "Urban Designer / Urban Planner", desc: "City planning, masterplanning & urban spaces" },
  { value: "Interior Architect / Designer", label: "Interior Architect / Designer", desc: "Interior spaces, spatial styling & detail design" },
  { value: "BIM Coordinator / Architect", label: "BIM Coordinator / Computational Designer", desc: "Revit, BIM management & computational modeling" },
  { value: "Architectural Visualizer", label: "Architectural Visualizer / 3D Artist", desc: "3D rendering, animation & CGI visualization" },
  { value: "Conservation Architect", label: "Conservation / Heritage Architect", desc: "Historic preservation & architectural restoration" },
  { value: "Architecture Student", label: "Architecture Student", desc: "Enrolled in B.Arch / M.Arch / Diploma degree" },
  { value: "Research Scholar", label: "Research Scholar / PhD Candidate", desc: "Doctoral researcher in architectural studies" },
  { value: "Freelance Architect", label: "Freelance Architect / Consultant", desc: "Independent design consultant" },
];

const SALUTATION_OPTIONS = [
  "Ar.",
  "Dr.",
  "Prof.",
  "Er.",
  "Mr.",
  "Ms.",
  "Mrs.",
];

const GENDER_OPTIONS = [
  "Male",
  "Female",
  "Non-Binary",
  "Prefer not to say",
];

const QUALIFICATION_LEVELS = [
  "PhD / Doctorate",
  "Postgraduate (Masters / M.Arch)",
  "Undergraduate (Bachelors / B.Arch)",
  "Diploma",
  "High School / Secondary",
];

export default function PersonalInfoTab({
  user,
  isOwner,
  onUserUpdate,
  isUploadingDoc = false,
}: PersonalInfoTabProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({ ...user });
  const [saving, setSaving] = useState(false);
  const [hasDraftAvailable, setHasDraftAvailable] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Helper to parse comma-separated or JSON string to chip array
  const parseToChips = (val: any): string[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val.filter(Boolean);
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch (e) {}
      return val.split(",").map((s) => s.trim()).filter(Boolean);
    }
    return [];
  };

  const [selectedTracks, setSelectedTracks] = useState<string[]>(() =>
    parseToChips(user?.user_track || "")
  );
  const [selectedProfessions, setSelectedProfessions] = useState<string[]>(() =>
    parseToChips(user?.profession || "")
  );
  const [selectedSkills, setSelectedSkills] = useState<string[]>(() =>
    parseToChips(user?.software_skills || [])
  );
  const [customSkill, setCustomSkill] = useState("");

  // Sync state when user prop updates
  React.useEffect(() => {
    setSelectedTracks(parseToChips(user?.user_track || ""));
    setSelectedProfessions(parseToChips(user?.profession || ""));
    setSelectedSkills(parseToChips(user?.software_skills || []));
    setFormData({ ...user });
  }, [user]);

  // Check for saved local draft on mount
  React.useEffect(() => {
    if (!user?.id) return;
    try {
      const rawDraft = localStorage.getItem(`ti2a_profile_draft_${user.id}`);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft);
        if (parsed && parsed.data) {
          const isDifferent = Object.keys(parsed.data).some(
            (k) => parsed.data[k] !== user[k] && parsed.data[k] !== undefined
          );
          if (isDifferent) {
            setHasDraftAvailable(true);
            if (parsed.timestamp) {
              setDraftSavedAt(
                new Date(parsed.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              );
            }
          }
        }
      }
    } catch (e) {}
  }, [user]);

  // Auto-save draft when editing
  React.useEffect(() => {
    if (isEditing && user?.id) {
      try {
        localStorage.setItem(
          `ti2a_profile_draft_${user.id}`,
          JSON.stringify({
            data: {
              ...formData,
              user_track: selectedTracks.join(", "),
              profession: selectedProfessions.join(", "),
            },
            timestamp: Date.now(),
          })
        );
      } catch (e) {}
    }
  }, [formData, selectedTracks, selectedProfessions, isEditing, user?.id]);

  const handleResumeDraft = () => {
    try {
      const rawDraft = localStorage.getItem(`ti2a_profile_draft_${user.id}`);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft);
        if (parsed && parsed.data) {
          setFormData(parsed.data);
          if (parsed.data.user_track) setSelectedTracks(parseToChips(parsed.data.user_track));
          if (parsed.data.profession) setSelectedProfessions(parseToChips(parsed.data.profession));
          setIsEditing(true);
          setHasDraftAvailable(false);
        }
      }
    } catch (e) {}
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(`ti2a_profile_draft_${user.id}`);
      setSelectedTracks(parseToChips(user?.user_track || ""));
      setSelectedProfessions(parseToChips(user?.profession || ""));
      setHasDraftAvailable(false);
    } catch (e) {}
  };

  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [waMessageSent, setWaMessageSent] = useState(false);
  const [phoneVerifyError, setPhoneVerifyError] = useState("");
  const [phoneRequestSaved, setPhoneRequestSaved] = useState(false);

  // Email Verification Modal State
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [emailVerifyError, setEmailVerifyError] = useState("");
  const [emailVerifySuccess, setEmailVerifySuccess] = useState(false);
  const [emailResendCooldown, setEmailResendCooldown] = useState(0);
  const [resendingEmailOtp, setResendingEmailOtp] = useState(false);

  useEffect(() => {
    if (emailResendCooldown <= 0) return;
    const t = setTimeout(() => setEmailResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [emailResendCooldown]);

  const handleVerifyEmail = async () => {
    if (!user.email) {
      alert("Please enter and save your email address first.");
      return;
    }
    setVerifyingEmail(true);
    setEmailVerifyError("");
    setEmailVerifySuccess(false);
    setEmailOtpInput("");
    try {
      const res = await fetch("/api/auth/send-verification-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          fullName: user.full_name || user.username,
          userId: user.id,
          isExistingUser: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send verification code.");
      }

      setEmailResendCooldown(60);
      setEmailModalOpen(true);
    } catch (e: any) {
      alert(e.message || "Failed to send verification code. Please try again.");
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleConfirmEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOtpInput.trim() || emailOtpInput.trim().length !== 6) {
      setEmailVerifyError("Please enter the 6-digit verification code sent to your email.");
      return;
    }
    setVerifyingEmail(true);
    setEmailVerifyError("");
    try {
      const verifyRes = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          userId: user.id,
          code: emailOtpInput.trim(),
        }),
      });
      const verifyData = await verifyRes.json();
      if (verifyRes.ok && verifyData.success) {
        setEmailVerifySuccess(true);
        const updatedUser = { ...user, email_verified: true, verified: true };
        setFormData((prev: any) => ({ ...prev, email_verified: true, verified: true }));
        if (typeof onUserUpdate === "function") {
          onUserUpdate(updatedUser);
        }
        setTimeout(() => {
          setEmailModalOpen(false);
        }, 1600);
      } else {
        setEmailVerifyError(verifyData.error || "Incorrect or expired verification code. Please try again.");
      }
    } catch (e: any) {
      setEmailVerifyError(e.message || "Failed to verify code. Please try again.");
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleResendEmailOtp = async () => {
    if (!user.email || emailResendCooldown > 0) return;
    setResendingEmailOtp(true);
    setEmailVerifyError("");
    try {
      const res = await fetch("/api/auth/send-verification-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          fullName: user.full_name || user.username,
          userId: user.id,
          isExistingUser: true,
          isResend: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to resend code.");
      setEmailResendCooldown(60);
    } catch (e: any) {
      setEmailVerifyError(e.message || "Could not resend code.");
    } finally {
      setResendingEmailOtp(false);
    }
  };

  const [phoneVerifyTarget, setPhoneVerifyTarget] = useState<{ number: string; field: "phone" | "whatsapp_number" }>({ number: "", field: "phone" });

  const handleStartPhoneVerification = async (overrideField?: "phone" | "whatsapp_number") => {
    const useWhatsappField =
      overrideField === "whatsapp_number" ||
      (!overrideField && !user.whatsapp_same_as_phone && Boolean(formData.whatsapp_number || user.whatsapp_number));
    const targetField: "phone" | "whatsapp_number" = useWhatsappField ? "whatsapp_number" : "phone";
    const targetPhone = (
      targetField === "whatsapp_number"
        ? (formData.whatsapp_number || user.whatsapp_number || formData.phone || user.phone || "")
        : (formData.phone || user.phone || "")
    ).trim();

    if (!targetPhone) {
      alert("Please enter and save your contact phone/WhatsApp number in your profile first.");
      return;
    }
    setPhoneVerifyTarget({ number: targetPhone, field: targetField });
    setWaMessageSent(false);
    setPhoneVerifyError("");
    setPhoneRequestSaved(false);
    setPhoneModalOpen(true);

    try {
      const res = await fetch("/api/auth/phone-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          userId: user.id,
          phone: targetPhone,
          field: targetField,
          fullName: user.full_name || user.username,
          username: user.username,
          email: user.email,
        }),
      });
      if (res.ok) {
        setPhoneRequestSaved(true);
      }
    } catch (e) {
      console.warn("Could not register phone verification request:", e);
    }
  };

  const handlePhoneChange = (val: string) => {
    const updated: any = { ...formData, phone: val };
    if (formData.whatsapp_same_as_phone) {
      updated.whatsapp_number = val;
    }
    setFormData(updated);
  };

  const handleSameAsPhoneToggle = (checked: boolean) => {
    setFormData({
      ...formData,
      whatsapp_same_as_phone: checked,
      whatsapp_number: checked ? (formData.phone || "") : (formData.whatsapp_number || ""),
    });
  };

  const handlePrivacyToggle = (field: string, newValue: boolean) => {
    setFormData((prev: any) => ({ ...prev, [field]: newValue }));
    onUserUpdate({ ...user, [field]: newValue });
  };

  const handleSave = async () => {
    if (isUploadingDoc) {
      alert("A document is currently uploading. Please wait for the upload to complete before saving your profile.");
      return;
    }

    if (!formData.salutation || String(formData.salutation).trim() === "") {
      alert("Salutation (e.g. Ar., Dr., Prof.) is a required field.");
      return;
    }

    if (!formData.fullName || formData.fullName.trim() === "") {
      alert("Full Name is a required field.");
      return;
    }

    if (selectedProfessions.length === 0) {
      alert("Please select or enter at least one Profession. It is required.");
      return;
    }

    if (selectedTracks.length === 0) {
      alert("Please select at least one Profile Track.");
      return;
    }

    const userTrackString = selectedTracks.join(", ");
    const professionString = selectedProfessions.join(", ");

    setSaving(true);
    try {
      const payload: any = {
        salutation: formData.salutation || null,
        full_name: formData.fullName,
        display_name: formData.displayName,
        username: formData.username,
        email: formData.email,
        phone: formData.phone || null,
        whatsapp_number: formData.whatsapp_same_as_phone ? (formData.phone || null) : (formData.whatsapp_number || null),
        whatsapp_same_as_phone: Boolean(formData.whatsapp_same_as_phone),
        linkedin_url: formData.linkedin_url || null,
        instagram_url: formData.instagram_url || null,
        facebook_url: formData.facebook_url || null,
        portfolio_url: formData.portfolio_url || null,
        twitter_url: formData.twitter_url || null,
        dob: formData.dob || null,
        profession: professionString,
        education: formData.education || null,
        bio: formData.bio || null,
        tagline: formData.tagline || null,
        gender: formData.gender || null,
        highest_qualification: formData.highest_qualification || null,
        completion_year: formData.completion_year || null,
        user_track: userTrackString || null,
        coa_number: formData.coa_number || null,
        coa_valid_until: formData.coa_valid_until || null,
        coa_is_active: Boolean(formData.coa_is_active),
        software_skills: selectedSkills,
      };

      let dbPayload = { ...payload };
      let { data: updatedRows, error } = await supabase
        .from("profiles")
        .update(dbPayload)
        .eq("id", user.id)
        .select("id");

      // Automatically strip any missing optional column and retry if schema lags behind
      for (let attempt = 0; attempt < 3 && error; attempt++) {
        const match =
          error.message?.match(/Could not find the '([^']+)' column/i) ||
          error.message?.match(/column (?:[a-z0-9_]+\.)?([a-z0-9_]+) does not exist/i);
        const missingCol = match?.[1];
        if (missingCol && missingCol in dbPayload) {
          delete dbPayload[missingCol];
          const retry = await supabase
            .from("profiles")
            .update(dbPayload)
            .eq("id", user.id)
            .select("id");
          updatedRows = retry.data;
          error = retry.error;
        } else if (error.message?.includes("coa_valid_until")) {
          delete dbPayload.coa_valid_until;
          const retry = await supabase
            .from("profiles")
            .update(dbPayload)
            .eq("id", user.id)
            .select("id");
          updatedRows = retry.data;
          error = retry.error;
        } else {
          break;
        }
      }

      if (error) {
        alert(error.message);
        return;
      }

      if (!updatedRows || updatedRows.length === 0) {
        // Fallback to server-side update when client-side auth.uid() session is missing/expired
        const fallbackRes = await fetch("/api/profile/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, payload: dbPayload }),
        });
        const fallbackData = await fallbackRes.json();
        if (!fallbackRes.ok || !fallbackData?.success) {
          alert(fallbackData?.error || "Unable to save changes. Please log out and log back in, then try again.");
          return;
        }
      }

      const updatedUser = {
        ...user,
        ...formData,
        ...payload,
      };

      safeUpdateCurrentUser({
        id: user.id,
        username: user.username,
        salutation: updatedUser.salutation,
        full_name: updatedUser.full_name,
        fullName: updatedUser.full_name,
        display_name: updatedUser.display_name,
        displayName: updatedUser.display_name,
        profession: updatedUser.profession,
        email: updatedUser.email,
        role: updatedUser.role,
      });

      // Clear draft on successful save
      if (user?.id) {
        try {
          localStorage.removeItem(`ti2a_profile_draft_${user.id}`);
          setHasDraftAvailable(false);
        } catch (e) {}

        // Auto-sync badge_tier & notify CEO on tier upgrade
        supabase.auth.getSession().then(({ data: s }) => {
          const token = s?.session?.access_token;
          fetch("/api/profile/sync-tier", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ userId: user.id }),
          }).catch(() => {});
        }).catch(() => {});
      }

      onUserUpdate(updatedUser);
      setIsEditing(false);
      alert("Personal & contact details saved successfully!");
    } catch (err: any) {
      console.error("Save error:", err);
      alert(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs">
      {/* UNSAVED DRAFT ALERT BANNER */}
      {hasDraftAvailable && isOwner && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Clock size={16} />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-900">Unsaved Profile Draft Available</p>
              <p className="text-[11px] text-amber-700">
                You have unsaved profile changes from your previous session {draftSavedAt ? `(${draftSavedAt})` : ""}.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleResumeDraft}
              className="text-xs font-bold px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw size={12} />
              <span>Resume Draft</span>
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="text-xs font-semibold px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-xl transition cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center">
            <span>Personal &amp; Credentials</span>
            <FieldInfoTooltip
              title="Personal & Credentials"
              text="Your core identity, contact details, profession, and COA credentials. Complete these to boost your profile score and visibility in the Professionals Directory."
            />
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Identity, Council of Architecture registration, contact info, and portfolio
          </p>
        </div>

        {isOwner && (
          <button
            onClick={() => {
              if (isEditing) {
                handleSave();
              } else {
                setFormData({ ...user });
                setIsEditing(true);
              }
            }}
            disabled={saving || isUploadingDoc}
            className={`bg-black hover:bg-gray-800 text-white px-6 py-2.5 rounded-xl font-semibold transition text-sm cursor-pointer shadow-sm ${
              isUploadingDoc ? "opacity-60 cursor-not-allowed" : ""
            }`}
          >
            {saving
              ? "Saving..."
              : isUploadingDoc
              ? "Uploading File... Please Wait"
              : isEditing
              ? "Save Changes"
              : "Edit Details"}
          </button>
        )}
      </div>

      {isOwner && !user.salutation && !formData.salutation && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-xs font-semibold text-amber-900">
            Action Required: Please select your <strong>Salutation</strong> (Ar., Dr., Prof., etc.) — it is required for your Professionals directory profile.
          </p>
          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-900 text-white hover:bg-amber-800 transition cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Add Salutation
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* SALUTATION + FULL NAME */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Salutation &amp; Full Name <span className="text-red-500">*</span></span>
            <FieldInfoTooltip
              title="Salutation & Full Name"
              text="Your salutation (Ar., Dr., Prof., etc.) and official full name used on the Professionals directory, smart-apply emails, and verification records."
            />
          </label>
          {isEditing ? (
            <div className="flex gap-2">
              <select
                required
                value={formData.salutation || ""}
                onChange={(e) => setFormData({ ...formData, salutation: e.target.value })}
                className="w-28 shrink-0 border border-gray-300 rounded-xl px-3 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm font-semibold"
              >
                <option value="">Title *</option>
                {SALUTATION_OPTIONS.map((sal) => (
                  <option key={sal} value={sal}>{sal}</option>
                ))}
              </select>
              <input
                type="text"
                value={formData.fullName || ""}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="flex-1 min-w-0 border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
                placeholder="Your official full name"
              />
            </div>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-white p-3.5 rounded-xl border border-gray-100">
              {user.salutation ? `${user.salutation} ` : ""}
              {user.fullName || "Not provided"}
            </p>
          )}
        </div>

        {/* DISPLAY NAME */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Display Name</span>
            <FieldInfoTooltip
              title="Display Name"
              text="Your public short name displayed across jobs, discussions, and your public profile (e.g. Ar. Haaris)."
            />
          </label>
          {isEditing ? (
            <input
              type="text"
              value={formData.displayName || ""}
              onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
              placeholder="Short public name"
            />
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-white p-3.5 rounded-xl border border-gray-100">
              {user.displayName || user.fullName || "Not added"}
            </p>
          )}
        </div>

        {/* TAGLINE / HEADLINE */}
        <div className="md:col-span-2">
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Professional Tagline / Headline</span>
            <FieldInfoTooltip
              title="Professional Tagline"
              text="A one-line professional headline highlighting your primary expertise or dual roles (e.g. Principal Architect at Studio X | Associate Professor at College Y)."
            />
          </label>
          {isEditing ? (
            <input
              type="text"
              value={formData.tagline || ""}
              onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
              placeholder="e.g. Senior Project Architect | Sustainable Design Specialist | LEED AP"
            />
          ) : (
            <p className="text-base font-medium text-gray-800 bg-white p-3.5 rounded-xl border border-gray-100">
              {user.tagline || "No headline added yet"}
            </p>
          )}
        </div>

        {/* USER TRACK */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Profile Track</span>
            <FieldInfoTooltip
              title="Profile Track (Platform Intent)"
              text="Your goals on TI2A (select up to 3): Tells firms and the community what you are here to do (e.g. actively seeking jobs, playing quizzes, preparing for exams, hiring for a firm, or casually reading)."
            />
          </label>
          {isEditing ? (
            <MultiChipSelector
              selected={selectedTracks}
              onChange={setSelectedTracks}
              maxItems={3}
              options={PROFILE_TRACK_OPTIONS}
              fieldLabel="Profile Tracks"
              placeholder="Search or select intent (e.g. Quiz Player, Exam Aspirant)..."
              allowCustom={false}
            />
          ) : (
            <div className="flex flex-wrap gap-2 p-2 bg-white rounded-xl border border-gray-100 min-h-[48px] items-center">
              {selectedTracks.length > 0 ? (
                selectedTracks.map((tr) => {
                  const opt = PROFILE_TRACK_OPTIONS.find(
                    (o) => o.value.toLowerCase() === tr.toLowerCase()
                  );
                  return (
                    <span
                      key={tr}
                      className="inline-flex items-center px-3 py-1 bg-gray-100 text-gray-900 rounded-lg text-xs font-bold border border-gray-200"
                    >
                      {opt ? opt.label : tr}
                    </span>
                  );
                })
              ) : (
                <span className="text-gray-400 text-sm italic">Not specified</span>
              )}
            </div>
          )}
        </div>

        {/* PROFESSION */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Profession</span>
            <span className="text-red-500 ml-0.5">*</span>
            <FieldInfoTooltip
              title="Profession (Industry Identity)"
              text="Your clear-cut vocational title in the architecture community (select up to 2, e.g. Assistant Professor, Principal Architect, Architect, Student)."
            />
          </label>
          {isEditing ? (
            <MultiChipSelector
              selected={selectedProfessions}
              onChange={setSelectedProfessions}
              maxItems={2}
              options={PROFESSION_OPTIONS}
              fieldLabel="Professions"
              placeholder="Search or type profession (e.g. Assistant Professor)..."
              allowCustom={true}
            />
          ) : (
            <div className="flex flex-wrap gap-2 p-2 bg-white rounded-xl border border-gray-100 min-h-[48px] items-center">
              {selectedProfessions.length > 0 ? (
                selectedProfessions.map((prof) => (
                  <span
                    key={prof}
                    className="inline-flex items-center px-3 py-1 bg-gray-100 text-gray-900 rounded-lg text-xs font-bold border border-gray-200"
                  >
                    {prof}
                  </span>
                ))
              ) : (
                <span className="text-gray-400 text-sm italic">Not specified</span>
              )}
            </div>
          )}
        </div>

        {/* HIGHEST QUALIFICATION */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Highest Qualification</span>
            <FieldInfoTooltip
              title="Highest Qualification"
              text="Select your highest academic level (High School / 12th, UG, PG, or PhD). This determines how your Education & Experience sections are scored."
            />
          </label>
          {isEditing ? (
            <select
              value={formData.highest_qualification || ""}
              onChange={(e) => setFormData({ ...formData, highest_qualification: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
            >
              <option value="">Select Highest Level</option>
              {QUALIFICATION_LEVELS.map((q) => (
                <option key={q} value={q}>{q}</option>
              ))}
            </select>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-white p-3.5 rounded-xl border border-gray-100">
              {user.highest_qualification || "Not specified"}
            </p>
          )}
        </div>

        {/* COMPLETION YEAR */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Completion / Expected Year</span>
            <FieldInfoTooltip
              title="Completion Year"
              text="Year you completed (or expect to complete) your Highest Qualification. Used to calculate your career timeline and experience."
            />
          </label>
          {isEditing ? (
            <input
              type="number"
              min={1960}
              max={2035}
              placeholder="e.g. 2023"
              value={formData.completion_year || ""}
              onChange={(e) => setFormData({ ...formData, completion_year: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
            />
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-white p-3.5 rounded-xl border border-gray-100">
              {user.completion_year || "Not specified"}
            </p>
          )}
        </div>

        {/* GENDER */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Gender</span>
            <FieldInfoTooltip
              title="Gender"
              text="Select your gender (Male, Female, or Other / Prefer not to say) for demographic profile completeness."
            />
          </label>
          {isEditing ? (
            <select
              value={formData.gender || ""}
              onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
            >
              <option value="">Select Gender</option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-white p-3.5 rounded-xl border border-gray-100">
              {user.gender || "Not added"}
            </p>
          )}
        </div>

        {/* DATE OF BIRTH */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Date of Birth
            </label>
            {isOwner && (
              <InlinePrivacyToggle
                userId={user.id}
                field="hide_dob"
                isHidden={Boolean(user.hide_dob)}
                onToggle={handlePrivacyToggle}
              />
            )}
          </div>
          {isEditing ? (
            <input
              type="date"
              value={formData.dob || ""}
              onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
            />
          ) : (!isOwner && user.hide_dob) ? (
            <p className="text-sm font-medium text-gray-400 bg-gray-50 p-3.5 rounded-xl border border-gray-200 italic">
              Hidden by user
            </p>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              {user.dob || "Not added"}
            </p>
          )}
        </div>

        {/* EMAIL */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Email Address
            </label>
            {isOwner && (
              <InlinePrivacyToggle
                userId={user.id}
                field="hide_email"
                isHidden={Boolean(user.hide_email)}
                onToggle={handlePrivacyToggle}
              />
            )}
          </div>
          {isEditing ? (
            <input
              type="email"
              value={formData.email || ""}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
            />
          ) : (!isOwner && user.hide_email) ? (
            <p className="text-sm font-medium text-gray-400 bg-gray-50 p-3.5 rounded-xl border border-gray-200 italic">
              Hidden by user
            </p>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              {user.email || "Not added"}
            </p>
          )}
          <div className="flex items-center justify-between mt-2 px-1">
            {user.email_verified || user.is_email_verified ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md font-semibold border border-emerald-200">
                <CheckCircle2 size={11} /> Email Verified (+5% earned)
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold border border-amber-200">
                  <AlertCircle size={11} /> Unverified (Verify for +5%)
                </span>
                {isOwner && user.email && (
                  <button
                    type="button"
                    onClick={handleVerifyEmail}
                    disabled={verifyingEmail}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer disabled:opacity-50"
                  >
                    {verifyingEmail ? "Sending..." : "Verify Email"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* PHONE NUMBER */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Phone Number
            </label>
            {isOwner && (
              <InlinePrivacyToggle
                userId={user.id}
                field="hide_phone"
                isHidden={Boolean(user.hide_phone)}
                onToggle={handlePrivacyToggle}
              />
            )}
          </div>
          {isEditing ? (
            <input
              type="text"
              value={formData.phone || ""}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
            />
          ) : (!isOwner && user.hide_phone) ? (
            <p className="text-sm font-medium text-gray-400 bg-gray-50 p-3.5 rounded-xl border border-gray-200 italic">
              Hidden by user
            </p>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              {user.phone || "Not added"}
            </p>
          )}
          <div className="flex items-center justify-between mt-2 px-1">
            {user.phone_verified || user.is_phone_verified ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md font-semibold border border-emerald-200">
                <CheckCircle2 size={11} /> Phone Verified (+5% earned)
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold border border-amber-200">
                  <AlertCircle size={11} /> Unverified (Verify for Silver)
                </span>
                {isOwner && user.phone && (
                  <button
                    type="button"
                    onClick={() => handleStartPhoneVerification("phone")}
                    disabled={verifyingPhone}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer disabled:opacity-50"
                  >
                    {verifyingPhone ? "Verifying..." : user.whatsapp_same_as_phone || !user.whatsapp_number ? "Verify Phone & WhatsApp (+5%)" : "Verify Phone"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* WHATSAPP NUMBER & "SAME AS PHONE NUMBER" */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
              WhatsApp Number
            </label>
            {isOwner && (
              <InlinePrivacyToggle
                userId={user.id}
                field="hide_whatsapp"
                isHidden={Boolean(user.hide_whatsapp)}
                onToggle={handlePrivacyToggle}
              />
            )}
          </div>
          {isEditing ? (
            <div className="space-y-2">
              <input
                type="text"
                disabled={formData.whatsapp_same_as_phone}
                value={formData.whatsapp_same_as_phone ? (formData.phone || "") : (formData.whatsapp_number || "")}
                onChange={(e) => setFormData({ ...formData, whatsapp_number: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm disabled:bg-gray-100"
              />
              <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={Boolean(formData.whatsapp_same_as_phone)}
                  onChange={(e) => handleSameAsPhoneToggle(e.target.checked)}
                  className="w-4 h-4 text-black rounded"
                />
                <span className="text-xs font-semibold text-gray-700">Same as phone number</span>
              </label>
            </div>
          ) : (!isOwner && user.hide_whatsapp) ? (
            <p className="text-sm font-medium text-gray-400 bg-gray-50 p-3.5 rounded-xl border border-gray-200 italic">
              Hidden by user
            </p>
          ) : (
            <p className="text-base font-semibold text-gray-900 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
              {user.whatsapp_same_as_phone
                ? `${user.phone || "Not added"} (Same as phone)`
                : user.whatsapp_number || "Not added"}
            </p>
          )}
          {!user.whatsapp_same_as_phone && user.whatsapp_number && (
            <div className="flex items-center justify-between mt-2 px-1">
              {user.whatsapp_verified ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md font-semibold border border-emerald-200">
                  <CheckCircle2 size={11} /> WhatsApp Verified
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold border border-amber-200">
                    <AlertCircle size={11} /> WhatsApp Unverified (Required for Silver)
                  </span>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleStartPhoneVerification("whatsapp_number")}
                      disabled={verifyingPhone}
                      className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer disabled:opacity-50"
                    >
                      {verifyingPhone ? "Verifying..." : "Verify WhatsApp"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* SOCIAL & PORTFOLIO LINKS SECTION */}
        <div className="md:col-span-2 bg-white border border-gray-200/80 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Globe className="text-gray-700" size={18} />
            <h3 className="font-bold text-gray-900 text-sm md:text-base">
              Social Media Accounts & Portfolio Links
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            {/* LinkedIn */}
            <div>
              <label className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1.5">
                <LinkedInBrandIcon size={14} />
                <span>LinkedIn Profile URL</span>
              </label>
              {isEditing ? (
                <input
                  type="url"
                  value={formData.linkedin_url || ""}
                  onChange={(e) => setFormData({ ...formData, linkedin_url: e.target.value })}
                  placeholder="https://linkedin.com/in/username"
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-xs bg-white"
                />
              ) : user.linkedin_url ? (
                <a
                  href={user.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 font-semibold hover:underline block truncate bg-gray-50 p-2.5 rounded-xl border border-gray-100"
                >
                  {user.linkedin_url}
                </a>
              ) : (
                <p className="text-xs text-gray-400 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  Not added
                </p>
              )}
            </div>

            {/* Instagram */}
            <div>
              <label className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1.5">
                <InstagramBrandIcon size={14} />
                <span>Instagram Profile URL</span>
              </label>
              {isEditing ? (
                <div className="flex items-center border border-gray-300 rounded-xl bg-white overflow-hidden focus-within:ring-2 focus-within:ring-black">
                  <span className="px-2.5 py-2.5 bg-gray-100 text-gray-500 text-xs font-medium border-r border-gray-200 select-none shrink-0">
                    instagram.com/
                  </span>
                  <input
                    type="text"
                    value={(formData.instagram_url || "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      const clean = raw.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "");
                      setFormData({
                        ...formData,
                        instagram_url: clean ? `https://instagram.com/${clean}` : "",
                      });
                    }}
                    placeholder="username"
                    className="w-full px-3 py-2.5 text-xs bg-white focus:outline-none"
                  />
                </div>
              ) : user.instagram_url ? (
                <a
                  href={user.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-pink-600 font-semibold hover:underline block truncate bg-gray-50 p-2.5 rounded-xl border border-gray-100"
                >
                  {user.instagram_url}
                </a>
              ) : (
                <p className="text-xs text-gray-400 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  Not added
                </p>
              )}
            </div>

            {/* Facebook */}
            <div>
              <label className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1.5">
                <Globe size={14} className="text-blue-700" />
                <span>Facebook Profile URL</span>
              </label>
              {isEditing ? (
                <div className="flex items-center border border-gray-300 rounded-xl bg-white overflow-hidden focus-within:ring-2 focus-within:ring-black">
                  <span className="px-2.5 py-2.5 bg-gray-100 text-gray-500 text-xs font-medium border-r border-gray-200 select-none shrink-0">
                    facebook.com/
                  </span>
                  <input
                    type="text"
                    value={(formData.facebook_url || "").replace(/^https?:\/\/(www\.)?facebook\.com\//i, "")}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      const clean = raw.replace(/^https?:\/\/(www\.)?facebook\.com\//i, "");
                      setFormData({
                        ...formData,
                        facebook_url: clean ? `https://facebook.com/${clean}` : "",
                      });
                    }}
                    placeholder="username"
                    className="w-full px-3 py-2.5 text-xs bg-white focus:outline-none"
                  />
                </div>
              ) : user.facebook_url ? (
                <a
                  href={user.facebook_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-700 font-semibold hover:underline block truncate bg-gray-50 p-2.5 rounded-xl border border-gray-100"
                >
                  {user.facebook_url}
                </a>
              ) : (
                <p className="text-xs text-gray-400 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  Not added
                </p>
              )}
            </div>

            {/* Portfolio / Website */}
            <div>
              <label className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1.5">
                <Globe size={14} className="text-emerald-600" />
                <span>Portfolio / Behance / Website</span>
              </label>
              {isEditing ? (
                <input
                  type="url"
                  value={formData.portfolio_url || ""}
                  onChange={(e) => setFormData({ ...formData, portfolio_url: e.target.value })}
                  placeholder="https://behance.net/... or personal site"
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-xs bg-white"
                />
              ) : user.portfolio_url ? (
                <a
                  href={user.portfolio_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-emerald-600 font-semibold hover:underline block truncate bg-gray-50 p-2.5 rounded-xl border border-gray-100"
                >
                  {user.portfolio_url}
                </a>
              ) : (
                <p className="text-xs text-gray-400 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  Not added
                </p>
              )}
            </div>
          </div>
        </div>

        {/* COA SECTION (Council of Architecture) */}
        <div className="md:col-span-2 bg-blue-50/60 border border-blue-200/80 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="text-blue-600" size={20} />
            <h3 className="font-bold text-gray-900 text-base">
              Council of Architecture (COA) Registration
            </h3>
            <span className="text-[11px] font-bold text-blue-800 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-full ml-auto">
              +15% High Trust
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-600 flex items-center">
                  <span>COA Number</span>
                  <FieldInfoTooltip
                    title="Council of Architecture (COA)"
                    text="Your CA/YYYY/XXXXX registration number issued by COA India. Validates your official registration as an architect."
                  />
                </label>
                {isOwner && (
                  <InlinePrivacyToggle
                    userId={user.id}
                    field="hide_coa"
                    isHidden={Boolean(user.hide_coa)}
                    onToggle={handlePrivacyToggle}
                  />
                )}
              </div>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.coa_number || ""}
                  onChange={(e) => setFormData({ ...formData, coa_number: e.target.value })}
                  placeholder="CA/YYYY/XXXXX"
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 bg-white text-sm"
                />
              ) : (!isOwner && user.hide_coa) ? (
                <p className="text-sm font-semibold text-gray-900 bg-white p-2.5 rounded-xl border border-blue-100 italic">
                  {user.coa_number ? "COA Verified (Number Hidden)" : "Not registered / Not added"}
                </p>
              ) : (
                <p className="text-sm font-semibold text-gray-900 bg-white p-2.5 rounded-xl border border-blue-100">
                  {user.coa_number || "Not registered / Not added"}
                </p>
              )}
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5 block">
                Validity Until / Expiry Date <span className="text-gray-400 font-normal lowercase">(optional)</span>
              </label>
              {isEditing ? (
                <input
                  type="date"
                  value={formData.coa_valid_until || ""}
                  onChange={(e) => setFormData({ ...formData, coa_valid_until: e.target.value })}
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 bg-white text-sm"
                />
              ) : (
                <p className="text-sm font-semibold text-gray-900 bg-white p-2.5 rounded-xl border border-blue-100">
                  {user.coa_valid_until || "Not added"}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* BIO / ABOUT */}
        <div className="md:col-span-2">
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 block">
            About Me / Professional Bio
          </label>
          {isEditing ? (
            <textarea
              rows={4}
              value={formData.bio || ""}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              className="w-full border border-gray-300 rounded-xl p-4 bg-white focus:outline-none focus:ring-2 focus:ring-black text-sm"
              placeholder="Tell other architects, institutions, and recruiters about your design philosophy, areas of practice, and accomplishments..."
            />
          ) : (
            <p className="text-sm text-gray-700 bg-white p-4 rounded-xl border border-gray-100 leading-relaxed whitespace-pre-wrap">
              {user.bio || "No bio added yet."}
            </p>
          )}
        </div>

        {/* TECHNICAL & SOFTWARE SKILLS */}
        <div className="md:col-span-2">
          <label className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center">
            <span>Technical &amp; Software Skills</span>
            <FieldInfoTooltip
              title="Technical & Software Skills"
              text="Select the architecture, BIM, CAD, 3D, and visualization tools you use so recruiters can match you to roles."
            />
          </label>
          {isEditing ? (
            <div className="space-y-3 bg-gray-50/70 border border-gray-200 rounded-xl p-4">
              <div className="flex flex-wrap gap-1.5">
                {[
                  "AutoCAD",
                  "Revit",
                  "Rhino 3D",
                  "Grasshopper",
                  "SketchUp",
                  "V-Ray",
                  "Lumion",
                  "Enscape",
                  "3ds Max",
                  "Photoshop",
                  "Illustrator",
                  "InDesign",
                  "BIM 360",
                  "ArchiCAD",
                  "Twinmotion",
                  "Corona Renderer",
                  "QGIS",
                  "ETABS",
                  "STAAD.Pro",
                ].map((skill) => {
                  const active = selectedSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() =>
                        setSelectedSkills((prev) =>
                          active ? prev.filter((s) => s !== skill) : [...prev, skill]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        active
                          ? "bg-black text-white border-black"
                          : "bg-white text-gray-700 border-gray-300 hover:border-black"
                      }`}
                    >
                      {active ? "✓ " : "+ "}
                      {skill}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && customSkill.trim()) {
                      e.preventDefault();
                      const val = customSkill.trim();
                      if (!selectedSkills.includes(val)) {
                        setSelectedSkills((prev) => [...prev, val]);
                      }
                      setCustomSkill("");
                    }
                  }}
                  placeholder="Add other tool or skill (press Enter)..."
                  className="flex-1 border border-gray-300 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-black"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = customSkill.trim();
                    if (val && !selectedSkills.includes(val)) {
                      setSelectedSkills((prev) => [...prev, val]);
                    }
                    setCustomSkill("");
                  }}
                  className="px-4 py-2 bg-black text-white rounded-xl text-xs font-semibold hover:bg-gray-800 cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 bg-white p-4 rounded-xl border border-gray-100">
              {selectedSkills.length > 0 ? (
                selectedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-lg bg-gray-100 text-gray-800 text-xs font-semibold border border-gray-200"
                  >
                    {skill}
                  </span>
                ))
              ) : (
                <span className="text-sm text-gray-500">No technical skills added yet.</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* PHONE / WHATSAPP VERIFICATION MODAL (NO PIN DISCLOSED ON WEBSITE) */}
      {phoneModalOpen && (
        <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 relative">
            <button
              type="button"
              onClick={() => setPhoneModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-black p-1 rounded-full cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                <MessageCircle size={22} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Verify WhatsApp / Phone
                </h3>
                <p className="text-xs text-gray-500">
                  Unlock +5% Profile Score &amp; Verified Badge
                </p>
              </div>
            </div>

            {/* TARGET PHONE */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  {phoneVerifyTarget.field === "whatsapp_number" ? "Your WhatsApp Number" : "Your Registered Number"}
                </span>
                <span className="text-sm font-extrabold text-gray-900 font-mono">
                  {phoneVerifyTarget.number || formData.phone || user.phone}
                </span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                +5% Score
              </span>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-950 space-y-1.5 leading-relaxed">
              <p className="font-bold text-emerald-900">How verification works:</p>
              <p>
                1. Click below to send a quick message from your WhatsApp number (<strong>{phoneVerifyTarget.number || formData.phone || user.phone}</strong>).
              </p>
              <p>
                2. Once received, our Admin team receives a notification, checks that the message came from your number, and sends your <strong>1-click verification link</strong> (or verifies it directly).
              </p>
            </div>

            {(() => {
              const targetNum = phoneVerifyTarget.number || (formData.phone || user.phone || "").trim();
              const targetMsg = `Hi Ti2A! Please verify my WhatsApp number (${targetNum}) for my profile (@${user.username || user.full_name || "candidate"}).`;
              const encodedMsg = encodeURIComponent(targetMsg);
              const isMobileDevice =
                typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
              const primaryUrl = isMobileDevice
                ? `https://wa.me/918608609661?text=${encodedMsg}`
                : `https://web.whatsapp.com/send?phone=918608609661&text=${encodedMsg}`;
              const appFallbackUrl = `https://wa.me/918608609661?text=${encodedMsg}`;

              return (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      window.open(primaryUrl, "_blank");
                      setWaMessageSent(true);
                    }}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    <MessageCircle size={16} />
                    <span>
                      {isMobileDevice ? "Send Verification Request on WhatsApp" : "Send Verification Request on WhatsApp Web"}
                    </span>
                    <ExternalLink size={13} />
                  </button>
                  {!isMobileDevice && (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          window.open(appFallbackUrl, "_blank");
                          setWaMessageSent(true);
                        }}
                        className="text-[11px] font-semibold text-gray-500 hover:text-gray-800 underline cursor-pointer"
                      >
                        Prefer WhatsApp Desktop App? Open App instead →
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {waMessageSent && (
              <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-xl font-medium leading-relaxed">
                ✓ Request ready! Once you send the message in WhatsApp, Admin will verify your profile or send your verification link on WhatsApp.
              </div>
            )}

            {phoneVerifyError && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-1.5 font-medium">
                <AlertCircle size={14} className="shrink-0" />
                <span>{phoneVerifyError}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[11px] text-gray-400">
              <span>{phoneRequestSaved ? "✓ Request logged for Admin" : "Official Helpline: +91 8608609661"}</span>
              <button
                type="button"
                onClick={() => setPhoneModalOpen(false)}
                className="text-gray-600 hover:text-black font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EMAIL VERIFICATION MODAL (REPLACES BROWSER PROMPT) */}
      {emailModalOpen && (
        <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4 animate-in fade-in zoom-in-95 duration-150 relative">
            <button
              type="button"
              onClick={() => setEmailModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-black p-1 rounded-full cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center shrink-0">
                <Mail size={20} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Verify Your Email
                </h3>
                <p className="text-xs text-gray-500">
                  Unlock +5% Profile Score &amp; Verified Badge
                </p>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 text-xs text-blue-900 leading-relaxed">
              ✉️ We sent a <strong>6-digit verification code</strong> and a <strong>1-click link</strong> to{" "}
              <strong className="break-all">{user.email}</strong>. Please check your Inbox or Spam folder.
            </div>

            <form onSubmit={handleConfirmEmailOtp} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Enter 6-Digit Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={emailOtpInput}
                  onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="• • • • • •"
                  className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-center text-xl font-black tracking-[10px] font-mono bg-gray-50 outline-none focus:border-black focus:bg-white transition"
                />
              </div>

              {emailVerifyError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-1.5 font-medium">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{emailVerifyError}</span>
                </div>
              )}

              {emailVerifySuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-1.5 font-bold">
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                  <span>🎉 Email verified! +5% profile score unlocked.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingEmail || emailVerifySuccess || emailOtpInput.length !== 6}
                className="w-full py-3 bg-black hover:bg-gray-800 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-xs cursor-pointer"
              >
                {verifyingEmail ? "Verifying..." : "Verify Email (+5% Score)"}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
              <button
                type="button"
                disabled={resendingEmailOtp || emailResendCooldown > 0}
                onClick={handleResendEmailOtp}
                className="font-semibold underline underline-offset-4 hover:text-black cursor-pointer disabled:opacity-50 disabled:no-underline"
              >
                {resendingEmailOtp
                  ? "Sending..."
                  : emailResendCooldown > 0
                  ? `Resend in ${emailResendCooldown}s`
                  : "Resend Code"}
              </button>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING EDIT / SAVE PILL (Mobile & Desktop) */}
      {isOwner && (
        <button
          type="button"
          onClick={() => {
            if (isEditing) {
              handleSave();
            } else {
              setFormData({ ...user });
              setIsEditing(true);
            }
          }}
          disabled={saving || isUploadingDoc}
          className={`fixed bottom-20 right-5 z-40 flex items-center gap-2 px-5 py-3 rounded-full font-bold text-xs shadow-xl border transition-all cursor-pointer ${
            isEditing
              ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500"
              : "bg-black hover:bg-gray-800 text-white border-gray-700"
          } ${isUploadingDoc ? "opacity-60 cursor-not-allowed" : ""}`}
        >
          {saving ? (
            <span>Saving...</span>
          ) : isUploadingDoc ? (
            <span>Uploading...</span>
          ) : isEditing ? (
            <>
              <Check size={15} />
              <span>Save Changes</span>
            </>
          ) : (
            <span>✏️ Edit Details</span>
          )}
        </button>
      )}
    </div>
  );
}
