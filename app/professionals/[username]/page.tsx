// @ts-nocheck
"use client";

import Link from "next/link";
import { useEffect, useState, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  Bookmark,
  BookmarkCheck,
  User as UserIcon,
  Building2,
  Settings as SettingsIcon,
  LogOut,
  GraduationCap,
  Trash2,
  ArrowRight,
  ExternalLink,
  MapPin,
  Trophy,
  Eye,
  Download,
  MessageCircle,
  Copy,
  X,
} from "lucide-react";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { generateJobUrl } from "@/utils/jobUrl";
import {
  buildScorecardCaption,
  buildScorecardChallengeUrl,
  generateScorecardPng,
  shareScorecardViaWebOrWhatsApp,
} from "@/lib/quizScorecard";

import ProfileHero from "@/components/profile/ProfileHero";
import CompletionMeter from "@/components/profile/CompletionMeter";
import PersonalInfoTab from "@/components/profile/PersonalInfoTab";
import EducationSection from "@/components/profile/EducationSection";
import ExperienceSection from "@/components/profile/ExperienceSection";
import ProjectsSection, { ProjectEntry } from "@/components/profile/ProjectsSection";
import ProfileSettingsTab from "@/components/profile/ProfileSettingsTab";
import SmartApplyDocumentsCard from "@/components/profile/SmartApplyDocumentsCard";
import AutomaticMailContentEditor from "@/components/profile/AutomaticMailContentEditor";
import {
  calculateProfileCompletion,
  calculateTotalExperience,
  getTierRank,
  EducationEntry,
  ExperienceEntry,
} from "@/utils/profileCompletion";

export default function ProfilePage() {
  const router = useRouter();
  const params = useParams();
  const username = params.username;

  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTabState] = useState<"details" | "saved" | "companies" | "settings" | "quizzes">("details");

  useEffect(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (
        tabParam === "details" ||
        tabParam === "saved" ||
        tabParam === "companies" ||
        tabParam === "settings" ||
        tabParam === "quizzes"
      ) {
        setActiveTabState(tabParam);
      }
    } catch {}
  }, []);

  const setActiveTab = (nextTab: "details" | "saved" | "companies" | "settings" | "quizzes") => {
    setActiveTabState(nextTab);
    try {
      const url = new URL(window.location.href);
      if (nextTab === "details") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", nextTab);
      }
      window.history.replaceState(null, "", url.toString());
    } catch {}
  };
  const [quizStats, setQuizStats] = useState<{
    rank: number | null;
    totalPlayers: number;
    totalPoints: number;
    quizzesPlayed: number;
    attemptsCount: number;
    avgAccuracy: number;
    scores: any[];
  } | null>(null);

  // Related Sub-data
  const [educations, setEducations] = useState<EducationEntry[]>([]);
  const [experiences, setExperiences] = useState<ExperienceEntry[]>([]);
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [savedJobsData, setSavedJobsData] = useState<any[]>([]);
  const [savedShortlists, setSavedShortlists] = useState<any[]>([]);
  const [savedSubTab, setSavedSubTab] = useState<"jobs" | "colleges">("jobs");
  const [favoriteCompanies, setFavoriteCompanies] = useState<any[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [viewerRank, setViewerRank] = useState(0);
  const [selectedScorecard, setSelectedScorecard] = useState<any | null>(null);
  const [scorecardPreviewUrl, setScorecardPreviewUrl] = useState<string | null>(null);
  const [generatingScorecard, setGeneratingScorecard] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  // Warn if leaving the page during an active upload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isUploadingDoc) {
        e.preventDefault();
        e.returnValue = "A file is currently uploading. If you leave now, the upload will be cancelled.";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isUploadingDoc]);

  const handleTabChange = (tab: "details" | "saved" | "companies" | "settings" | "quizzes") => {
    if (isUploadingDoc && tab !== activeTab) {
      if (!confirm("A document is currently uploading. Switching tabs may interrupt your upload. Are you sure you want to navigate away?")) {
        return;
      }
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true);
      try {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("username", username)
          .single();

        if (error || !profile) {
          router.push("/");
          return;
        }

        const formattedUser = {
          id: profile.id,
          username: profile.username,
          fullName: profile.full_name || "",
          displayName: profile.display_name || "",
          email: profile.email || "",
          phone: profile.phone || "",
          whatsapp_number: profile.whatsapp_number || "",
          whatsapp_same_as_phone: profile.whatsapp_same_as_phone ?? false,
          linkedin_url: profile.linkedin_url || "",
          instagram_url: profile.instagram_url || "",
          portfolio_url: profile.portfolio_url || "",
          twitter_url: profile.twitter_url || "",
          hide_phone: profile.hide_phone ?? false,
          hide_whatsapp: profile.hide_whatsapp ?? false,
          hide_email: profile.hide_email ?? false,
          hide_dob: profile.hide_dob ?? false,
          hide_coa: profile.hide_coa ?? false,
          hide_experience: profile.hide_experience ?? false,
          hide_education: profile.hide_education ?? false,
          role: profile.role || "user",
          bio: profile.bio || "",
          dob: profile.dob || "",
          profession: profile.profession || "",
          education: profile.education || "",
          tagline: profile.tagline || "",
          gender: profile.gender || "",
          avatar_url: profile.avatar_url || "",
          profileImage: profile.avatar_url || "",
          coa_number: profile.coa_number || "",
          coa_registration_date: profile.coa_registration_date || "",
          coa_is_active: profile.coa_is_active ?? true,
          highest_qualification: profile.highest_qualification || "",
          user_track: profile.user_track || "job_seeker",
          badge_tier: profile.badge_tier || "bronze",
          is_vip: profile.is_vip || false,
          likes_count: profile.likes_count || 0,
          email_verified: Boolean(profile.verified || profile.email_verified || profile.is_email_verified),
          phone_verified: Boolean(profile.phone_verified || profile.is_phone_verified),
          // TI2A Smart Apply fields
          resume_url: profile.resume_url || "",
          resume_name: profile.resume_name || "",
          resume_size: profile.resume_size || 0,
          portfolio_file_url: profile.portfolio_file_url || "",
          portfolio_file_name: profile.portfolio_file_name || "",
          portfolio_file_size: profile.portfolio_file_size || 0,
          docs_uploaded_at: profile.docs_uploaded_at || null,
          docs_expires_at: profile.docs_expires_at || null,
          custom_mail_subject: profile.custom_mail_subject || null,
          custom_mail_body: profile.custom_mail_body || null,
        };

        setUser(formattedUser);

        // Check ownership
        const storedUser =
          typeof window !== "undefined"
            ? localStorage.getItem("currentUser")
            : null;
        if (storedUser) {
          const current = JSON.parse(storedUser);
          if (
            current.id === profile.id ||
            current.username === profile.username ||
            current.email === profile.email
          ) {
            setIsOwner(true);
          }
        } else {
          const { data: authData } = await supabase.auth.getUser();
          if (authData?.user?.id === profile.id || authData?.user?.email === profile.email) {
            setIsOwner(true);
            if (authData.user.email_confirmed_at && !profile.email_verified) {
              formattedUser.email_verified = true;
              supabase.from("profiles").update({ email_verified: true }).eq("id", profile.id).then();
            }
          }
        }

        // Fetch Educations
        const { data: eduData } = await supabase
          .from("profile_educations")
          .select("*")
          .eq("user_id", profile.id)
          .order("order_index", { ascending: true });
        if (eduData) {
          setEducations(eduData);
        }

        // Fetch Experiences
        const { data: expData } = await supabase
          .from("profile_experiences")
          .select("*")
          .eq("user_id", profile.id)
          .order("start_date", { ascending: false });
        if (expData) {
          setExperiences(expData);
        }

        // Fetch Projects (Freelance / Independent Works)
        try {
          const { data: projData } = await supabase
            .from("profile_projects")
            .select("*")
            .eq("user_id", profile.id)
            .order("created_at", { ascending: false });
          if (projData) setProjects(projData);
        } catch {}

        // Fetch Saved Jobs
        const { data: savedEntries } = await supabase
          .from("saved_jobs")
          .select("job_id")
          .eq("user_id", profile.id);

        if (savedEntries && savedEntries.length > 0) {
          const ids = savedEntries.map((e) => e.job_id);
          fetchSavedJobs(ids);
        }

        // Fetch Favorite Companies
        const { data: favEntries } = await supabase
          .from("favorite_companies")
          .select("company_slug")
          .eq("user_id", profile.id);

        if (favEntries && favEntries.length > 0) {
          const slugs = favEntries.map((f) => f.company_slug);
          const { data: comps } = await supabase
            .from("companies")
            .select("slug, firm_name, logo_url, city")
            .in("slug", slugs);
          if (comps) setFavoriteCompanies(comps);
        }

        // Fetch Saved College Shortlists
        try {
          const { data: slData } = await supabase
            .from("user_shortlists")
            .select(`
              id,
              shortlist_name,
              created_at,
              shortlist_institutions (
                institution_id,
                institutions (id, coa_code, institution_name, city, state, slug)
              )
            `)
            .eq("user_id", profile.id)
            .order("created_at", { ascending: false });

          if (slData && slData.length > 0) {
            setSavedShortlists(slData);
          } else {
            const local = JSON.parse(localStorage.getItem(`ti2a_shortlists_${profile.id}`) || "[]");
            setSavedShortlists(local);
          }
        } catch (e) {
          const local = JSON.parse(localStorage.getItem(`ti2a_shortlists_${profile.id}`) || "[]");
          setSavedShortlists(local);
        }

        // Fetch Architecture Quiz scores and calculate All-India Standing & Rank
        try {
          const { data: userScores } = await supabase
            .from("quiz_scores")
            .select("id, points, score, total_questions, difficulty, time_taken_seconds, created_at, quiz_id, quizzes(title, slug)")
            .or(`user_id.eq.${profile.id},display_name.eq.${profile.username},display_name.eq.@${profile.username}`)
            .order("created_at", { ascending: false });

          if (userScores && userScores.length > 0) {
            // Fetch all scores to compute relative rank
            const { data: allScores } = await supabase
              .from("quiz_scores")
              .select("user_id, display_name, points");

            const playerPoints = new Map<string, number>();
            for (const s of (allScores || [])) {
              const key = s.user_id 
                ? `user_${s.user_id}` 
                : (s.display_name || "").replace(/^@/, "").toLowerCase();
              playerPoints.set(key, (playerPoints.get(key) || 0) + (s.points || 0));
            }

            const ranked = Array.from(playerPoints.entries()).sort((a, b) => b[1] - a[1]);
            const userKey1 = `user_${profile.id}`;
            const userKey2 = (profile.username || "").toLowerCase();
            const userRankIndex = ranked.findIndex(([k]) => k === userKey1 || k === userKey2);

            let totalPoints = 0;
            let totalCorrect = 0;
            let totalQuestions = 0;
            const uniqueQuizzes = new Set<string>();

            for (const s of userScores) {
              totalPoints += (s.points || 0);
              totalCorrect += (s.score || 0);
              totalQuestions += (s.total_questions || 10);
              if (s.quiz_id) uniqueQuizzes.add(s.quiz_id);
            }

            const avgAcc = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

            setQuizStats({
              rank: userRankIndex >= 0 ? userRankIndex + 1 : null,
              totalPlayers: ranked.length,
              totalPoints,
              quizzesPlayed: uniqueQuizzes.size || userScores.length,
              attemptsCount: userScores.length,
              avgAccuracy: avgAcc,
              scores: userScores,
            });
          }
        } catch (e) {
          console.warn("Error fetching quiz stats for profile:", e);
        }
      } catch (err) {
        console.error("Error loading full profile:", err);
      } finally {
        setLoading(false);
      }
    };

    if (username) {
      loadProfile();
    }
  }, [username, router]);

  const fetchSavedJobs = async (ids: string[]) => {
    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .in("id", ids);

    if (!error && data) {
      setSavedJobsData(
        data.map((job) => ({
          ...job,
          isSaved: true,
        }))
      );
    }
  };

  const handleDeleteShortlist = async (shortlistId: string) => {
    if (!confirm("Are you sure you want to delete this saved college shortlist?")) return;
    try {
      await supabase.from("user_shortlists").delete().eq("id", shortlistId);
    } catch (e) {}
    setSavedShortlists(savedShortlists.filter((s) => s.id !== shortlistId));
    if (user?.id) {
      const local = JSON.parse(localStorage.getItem(`ti2a_shortlists_${user.id}`) || "[]");
      const filtered = local.filter((s: any) => s.id !== shortlistId);
      localStorage.setItem(`ti2a_shortlists_${user.id}`, JSON.stringify(filtered));
    }
  };

  const handleAvatarUpdate = async (newUrl: string) => {
    if (!user) return;
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: newUrl })
        .eq("id", user.id);

      if (error) throw error;

      const updated = {
        ...user,
        avatar_url: newUrl,
        profileImage: newUrl,
      };
      setUser(updated);

      const stored = localStorage.getItem("currentUser");
      if (stored) {
        const curr = JSON.parse(stored);
        localStorage.setItem(
          "currentUser",
          JSON.stringify({ ...curr, avatar_url: newUrl, profileImage: newUrl })
        );
      }
      alert("Profile picture updated!");
    } catch (e: any) {
      console.error("Error saving avatar:", e);
      alert(e.message || "Failed to save profile picture");
    }
  };

  const handleUserUpdate = (updated: any) => {
    setUser(updated);
  };

  const toggleSavedJob = async (jobId: string) => {
    const storedUser =
      typeof window !== "undefined"
        ? localStorage.getItem("currentUser")
        : null;
    const currentUser = storedUser ? JSON.parse(storedUser) : null;
    if (!currentUser) return;

    const job = savedJobsData.find((j) => j.id === jobId);
    if (!job) return;

    if (job.isSaved) {
      await supabase
        .from("saved_jobs")
        .delete()
        .eq("user_id", user.id)
        .eq("job_id", jobId);

      setSavedJobsData(savedJobsData.filter((j) => j.id !== jobId));
    } else {
      await supabase
        .from("saved_jobs")
        .insert({ user_id: user.id, job_id: jobId });

      setSavedJobsData(
        savedJobsData.map((j) => (j.id === jobId ? { ...j, isSaved: true } : j))
      );
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("currentUser");
    supabase.auth.signOut().then(() => {
      router.push("/");
    });
  };

  const completion = useMemo(() => {
    return calculateProfileCompletion(user, educations, experiences);
  }, [user, educations, experiences]);

  const totalExp = useMemo(() => {
    return calculateTotalExperience(experiences);
  }, [experiences]);

  // Automatically sync live badge_tier & is_vip to Supabase & localStorage when tier upgrades
  useEffect(() => {
    if (!isOwner || !user?.id || !completion?.badgeTier) return;
    if (user.badge_tier !== completion.badgeTier || Boolean(user.is_vip) !== Boolean(completion.isVip)) {
      const updatedFields = {
        badge_tier: completion.badgeTier,
        is_vip: completion.isVip,
      };
      supabase
        .from("profiles")
        .update(updatedFields)
        .eq("id", user.id)
        .then(({ error }) => {
          if (!error) {
            setUser((prev: any) => (prev ? { ...prev, ...updatedFields } : prev));
            try {
              const stored = localStorage.getItem("currentUser");
              if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed.id === user.id) {
                  localStorage.setItem("currentUser", JSON.stringify({ ...parsed, ...updatedFields }));
                }
              }
            } catch {}
          }
        });
    }
  }, [isOwner, user?.id, user?.badge_tier, user?.is_vip, completion?.badgeTier, completion?.isVip]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-100 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center py-20 text-gray-500 text-sm font-semibold">
          Loading profile details...
        </div>
        <Footer />
      </main>
    );
  }

  if (!user) return null;

  if (!isOwner && viewerRank < 2) {
    return (
      <main className="min-h-screen bg-gray-200/70 text-black flex flex-col">
        <Navbar />
        <section className="flex-1 relative py-6 md:py-8 px-4 md:px-8 overflow-hidden">
          {/* Blurred background preview */}
          <div className="max-w-7xl mx-auto space-y-6 blur-md pointer-events-none select-none opacity-60">
            <div className="bg-white rounded-3xl p-8 h-48 border border-gray-200" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-3xl p-8 h-72 border border-gray-200" />
              <div className="lg:col-span-7 bg-white rounded-3xl p-8 h-72 border border-gray-200" />
            </div>
          </div>

          {/* Centered Lock Popup (scoped to center section so Navbar & Footer stay crisp) */}
          <div className="absolute inset-0 z-20 bg-black/25 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white border border-gray-200 rounded-3xl p-8 text-center shadow-2xl space-y-4">
              <div className="text-3xl">🔒</div>
              <h1 className="text-xl font-extrabold text-gray-900">
                {viewerRank === 0
                  ? "Sign In or Register to View Profile"
                  : "Upgrade to Silver Tier (35%+)"}
              </h1>
              <p className="text-sm text-gray-600">
                {viewerRank === 0
                  ? "Create a free account or sign in to view this architect's full profile."
                  : "Bronze members can browse the Professionals directory. Update your profile to Silver Tier (35%+) to unlock full profiles."}
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                {viewerRank === 0 ? (
                  <>
                    <Link
                      href="/login"
                      className="px-5 py-2.5 bg-black text-white rounded-xl text-xs font-bold hover:bg-gray-800 transition"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      className="px-5 py-2.5 bg-white text-black border border-gray-300 rounded-xl text-xs font-bold hover:bg-gray-50 transition"
                    >
                      Register
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/professionals"
                    className="px-5 py-2.5 bg-black text-white rounded-xl text-xs font-bold hover:bg-gray-800 transition"
                  >
                    Back to Professionals
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-200/70 text-black flex flex-col">
      <Navbar />

      <section className="flex-1 py-6 md:py-8 px-4 md:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* PROFILE HERO HEADER */}
          <ProfileHero
            user={user}
            isOwner={isOwner}
            totalExpFormatted={totalExp.formatted}
            badgeTier={completion.badgeTier}
            isVip={completion.isVip}
            quizStats={quizStats}
            onTabChange={handleTabChange}
            onAvatarUpdate={handleAvatarUpdate}
          />

          {/* PROFILE COMPLETION METER (Visible to Profile Owner) */}
          {isOwner && (
            <CompletionMeter
              completion={completion}
              emailVerified={Boolean(user.email_verified || user.verified)}
              phoneVerified={Boolean(user.phone_verified)}
            />
          )}

          {/* FOUR MAIN TABS: Profile Details, Saved Jobs, Favourite Companies, Settings */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 flex gap-2 flex-wrap">
            {/* TAB 1: Profile Details */}
            <button
              onClick={() => handleTabChange("details")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition text-sm cursor-pointer ${
                activeTab === "details"
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100"
              }`}
            >
              <UserIcon size={16} />
              <span>Profile Details</span>
            </button>

            {/* TAB 2: Saved Jobs */}
            <button
              onClick={() => handleTabChange("saved")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition text-sm cursor-pointer ${
                activeTab === "saved"
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100"
              }`}
            >
              <Bookmark size={16} />
              <span>Saved Jobs</span>
              {savedJobsData.length > 0 && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    activeTab === "saved"
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {savedJobsData.length}
                </span>
              )}
            </button>

            {/* TAB 3: Favourite Companies */}
            <button
              onClick={() => handleTabChange("companies")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition text-sm cursor-pointer ${
                activeTab === "companies"
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100"
              }`}
            >
              <Building2 size={16} />
              <span>Favourite Companies</span>
              {favoriteCompanies.length > 0 && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    activeTab === "companies"
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {favoriteCompanies.length}
                </span>
              )}
            </button>

            {/* TAB: Quizzes & Leaderboard Rank */}
            <button
              onClick={() => handleTabChange("quizzes")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition text-sm cursor-pointer ${
                activeTab === "quizzes"
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100"
              }`}
            >
              <Trophy size={16} className={activeTab === "quizzes" ? "text-amber-400" : "text-amber-500"} />
              <span>Quizzes &amp; Rank</span>
              {quizStats?.rank && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-black ${
                    activeTab === "quizzes"
                      ? "bg-amber-400 text-black"
                      : "bg-amber-100 text-amber-900 border border-amber-300"
                  }`}
                >
                  #{quizStats.rank}
                </span>
              )}
            </button>

            {/* TAB: Settings (Owner Only) */}
            {isOwner && (
              <button
                onClick={() => handleTabChange("settings")}
                className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition text-sm cursor-pointer ${
                  activeTab === "settings"
                    ? "bg-black text-white shadow-sm"
                    : "text-gray-600 hover:text-black hover:bg-gray-100"
                }`}
              >
                <SettingsIcon size={16} />
                <span>Settings</span>
              </button>
            )}
          </div>

          {/* TAB 1 CONTENT: PROFILE DETAILS (2-Column Monochrome Layout) */}
          {activeTab === "details" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN ON DESKTOP (5 cols), SECOND ON MOBILE: Smart Apply, Work Experience, Education */}
              <div className="lg:col-span-5 space-y-6 order-2 lg:order-1">
                <SmartApplyDocumentsCard
                  user={{ ...user, badge_tier: completion.badgeTier }}
                  isOwner={isOwner}
                  onUserUpdate={handleUserUpdate}
                  onUploadStateChange={setIsUploadingDoc}
                />

                {/* Work Experience with cumulative duration & roles (or Private Notice) */}
                {(!isOwner && user.hide_experience) ? (
                  <div className="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">Work Experience</h3>
                      <p className="text-xs text-gray-500 mt-1">Kept private by user</p>
                    </div>
                    <span className="text-xs font-bold text-white bg-black px-3 py-1.5 rounded-xl">
                      Private
                    </span>
                  </div>
                ) : (
                  <ExperienceSection
                    userId={user.id}
                    isOwner={isOwner}
                    experiences={experiences}
                    onExperiencesChange={setExperiences}
                    onUploadStateChange={setIsUploadingDoc}
                    badgeTier={completion.badgeTier}
                  />
                )}

                {/* Education Details with separate university & college (or Private Notice) */}
                {(!isOwner && user.hide_education) ? (
                  <div className="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">Education Details</h3>
                      <p className="text-xs text-gray-500 mt-1">Kept private by user</p>
                    </div>
                    <span className="text-xs font-bold text-white bg-black px-3 py-1.5 rounded-xl">
                      Private
                    </span>
                  </div>
                ) : (
                  <EducationSection
                    userId={user.id}
                    isOwner={isOwner}
                    educations={educations}
                    onEducationsChange={setEducations}
                  />
                )}

                {/* Projects & Freelance Works (Gold+ or Owner) */}
                {isOwner || viewerRank >= 3 ? (
                  <ProjectsSection
                    userId={user.id}
                    isOwner={isOwner}
                    projects={projects}
                    onProjectsChange={setProjects}
                  />
                ) : (
                  <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center">
                    <p className="text-sm font-bold text-gray-900">🔒 Projects &amp; Freelance Works</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Reach Gold Tier (55%+) to view this architect&apos;s projects.
                    </p>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN ON DESKTOP (7 cols), FIRST ON MOBILE: Personal & Credentials + Automatic Mail Content */}
              <div className="lg:col-span-7 space-y-6 order-1 lg:order-2">
                <PersonalInfoTab
                  user={
                    isOwner
                      ? user
                      : {
                          ...user,
                          email: viewerRank >= 3 ? user.email : null,
                          linkedin_url: viewerRank >= 3 ? user.linkedin_url : null,
                          portfolio_url: viewerRank >= 3 ? user.portfolio_url : null,
                          instagram_url: viewerRank >= 3 ? user.instagram_url : null,
                          facebook_url: viewerRank >= 3 ? user.facebook_url : null,
                          twitter_url: viewerRank >= 3 ? user.twitter_url : null,
                          coa_number: viewerRank >= 4 ? user.coa_number : null,
                          phone: viewerRank >= 5 ? user.phone : null,
                          whatsapp_number: viewerRank >= 5 ? user.whatsapp_number : null,
                        }
                  }
                  isOwner={isOwner}
                  onUserUpdate={handleUserUpdate}
                  isUploadingDoc={isUploadingDoc}
                />

                {isOwner && (
                  <AutomaticMailContentEditor
                    user={{ ...user, badge_tier: completion.badgeTier }}
                    isOwner={isOwner}
                    onUserUpdate={handleUserUpdate}
                  />
                )}
              </div>
            </div>
          )}

          {/* TAB 2 CONTENT: SAVED JOBS & COLLEGE SHORTLISTS */}
          {activeTab === "saved" && (
            <div className="border rounded-3xl p-6 md:p-8 bg-gray-50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-200">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Saved Items</h2>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Your bookmarked jobs and architecture college shortlists
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-gray-200/70 p-1 rounded-xl self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setSavedSubTab("jobs")}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                      savedSubTab === "jobs"
                        ? "bg-white text-black shadow-2xs"
                        : "text-gray-600 hover:text-black"
                    }`}
                  >
                    Jobs ({savedJobsData.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavedSubTab("colleges")}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                      savedSubTab === "colleges"
                        ? "bg-white text-black shadow-2xs"
                        : "text-gray-600 hover:text-black"
                    }`}
                  >
                    College Shortlists ({savedShortlists.length})
                  </button>
                </div>
              </div>

              {savedSubTab === "colleges" ? (
                /* COLLEGE SHORTLISTS VIEW */
                savedShortlists.length === 0 ? (
                  <div className="bg-white rounded-2xl p-10 text-center border border-gray-200">
                    <GraduationCap size={36} className="mx-auto text-gray-400 mb-2" />
                    <p className="text-gray-900 font-bold text-base mb-1">No College Shortlists Saved Yet</p>
                    <p className="text-gray-500 text-xs max-w-md mx-auto mb-5 leading-relaxed">
                      Select up to 4 architecture institutions in our directory, compare their COA approvals and distances, and click &quot;Save Shortlist&quot; to keep them here.
                    </p>
                    <Link
                      href="/institutions"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-black text-white hover:bg-gray-800 text-xs font-bold rounded-xl transition"
                    >
                      Browse Architecture Institutions &rarr;
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {savedShortlists.map((sl: any) => {
                      const institutionsList =
                        sl.shortlist_institutions?.map((si: any) => si.institutions).filter(Boolean) ||
                        sl.colleges ||
                        [];
                      const ids = institutionsList.map((i: any) => i.id).filter(Boolean);

                      return (
                        <div
                          key={sl.id}
                          className="bg-white rounded-2xl p-5 border border-gray-200 shadow-2xs hover:border-gray-300 transition flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                        >
                          <div className="space-y-2 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-extrabold text-gray-900 text-base">
                                {sl.shortlist_name || "Architecture College Shortlist"}
                              </h3>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                                {institutionsList.length} Colleges
                              </span>
                              {sl.created_at && (
                                <span className="text-[11px] text-gray-400">
                                  Saved {new Date(sl.created_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>

                            {/* College Chips */}
                            <div className="flex items-center gap-2 flex-wrap">
                              {institutionsList.map((inst: any) => (
                                <span
                                  key={inst.id}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-800"
                                >
                                  {inst.coa_code && (
                                    <span className="font-mono text-[10px] font-bold bg-black text-white px-1 rounded">
                                      {inst.coa_code}
                                    </span>
                                  )}
                                  <span className="truncate max-w-[200px]" title={inst.institution_name}>
                                    {inst.institution_name}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                            {ids.length > 0 && (
                              <Link
                                href={`/compare-institutions?ids=${ids.join(",")}`}
                                className="px-4 py-2 bg-black text-white hover:bg-gray-800 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-2xs"
                              >
                                <span>Compare ({ids.length})</span>
                                <ArrowRight size={13} />
                              </Link>
                            )}
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteShortlist(sl.id)}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
                                title="Delete Shortlist"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                /* SAVED JOBS VIEW */
                savedJobsData.length === 0 ? (
                  <div className="bg-white rounded-2xl p-10 text-center border border-gray-200">
                    <Bookmark size={36} className="mx-auto text-gray-400 mb-2" />
                    <p className="text-gray-500 font-medium text-sm">No saved jobs yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {savedJobsData.map((job) => {
                      const isExpired =
                        job.post_expiry_date &&
                        new Date(job.post_expiry_date) < new Date();

                      return (
                        <div
                          key={job.id}
                          onClick={() => router.push(generateJobUrl(job))}
                          className="bg-white rounded-2xl shadow-sm hover:shadow-md transition border border-gray-200 p-4 flex items-center gap-4 cursor-pointer"
                        >
                          <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0 flex items-center justify-center border border-gray-100">
                            {job.image ? (
                              <img
                                src={job.image}
                                alt={job.position}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs text-gray-400">No Image</span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-gray-900 leading-tight">
                              <span className="font-bold">{job.firm_name}</span>
                              <span className="text-gray-600"> is hiring </span>
                              <span className="font-semibold text-black">{job.position}</span>
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              {job.city}{job.state ? `, ${job.state}` : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSavedJob(job.id);
                              }}
                              className={`p-2 rounded-xl transition ${
                                job.isSaved
                                  ? "bg-black text-white"
                                  : "bg-gray-100 text-gray-500 hover:text-black cursor-pointer"
                              }`}
                            >
                              {job.isSaved ? (
                                <BookmarkCheck size={16} />
                              ) : (
                                <Bookmark size={16} />
                              )}
                            </button>

                            {isExpired ? (
                              <span className="bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-full text-xs font-semibold">
                                Expired
                              </span>
                            ) : (
                              <span className="bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-full text-xs font-semibold">
                                Active
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          )}

          {/* TAB 3 CONTENT: FAVOURITE COMPANIES */}
          {activeTab === "companies" && (
            <div className="border rounded-3xl p-6 md:p-8 bg-gray-50">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Favourite Companies</h2>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Architecture firms and studios you follow
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 bg-white border border-gray-200 rounded-full text-gray-700">
                  {favoriteCompanies.length} Following
                </span>
              </div>

              {favoriteCompanies.length === 0 ? (
                <div className="bg-white rounded-2xl p-10 text-center border border-gray-200">
                  <Building2 size={36} className="mx-auto text-gray-400 mb-2" />
                  <p className="text-gray-500 font-medium text-sm">No favourite companies yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {favoriteCompanies.map((comp) => (
                    <Link
                      key={comp.slug}
                      href={`/companies/${comp.slug}`}
                      className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md transition flex items-center gap-4"
                    >
                      <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {comp.logo_url ? (
                          <img
                            src={comp.logo_url}
                            alt={comp.firm_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xl">🏢</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-gray-900 truncate">
                          {comp.firm_name}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {comp.city || "Location not specified"}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: QUIZZES & STANDINGS */}
          {activeTab === "quizzes" && (
            <div className="space-y-6">
              {/* Main Rank Banner */}
              <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <span className="p-2.5 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                        <Trophy size={22} />
                      </span>
                      <div>
                        <h2 className="text-xl font-black text-gray-900">
                          Architecture Quiz Standings &amp; Rank
                        </h2>
                        <p className="text-xs text-gray-500">
                          Official TI2A tournament standing, accuracy, and total competitive points
                        </p>
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/quizzes"
                    className="flex items-center gap-2 px-5 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl font-bold text-xs shadow-sm transition shrink-0"
                  >
                    <span>Play Quizzes &amp; Compete</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {/* 4-Stat Metric Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                  <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-4">
                    <p className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-1">
                      All-India Rank
                    </p>
                    <p className="text-2xl md:text-3xl font-black text-amber-950">
                      {quizStats?.rank ? `#${quizStats.rank}` : "Unranked"}
                    </p>
                    <p className="text-[11px] text-amber-700 font-medium mt-1">
                      {quizStats?.totalPlayers ? `Top among ${quizStats.totalPlayers} architects` : "Play to enter rankings"}
                    </p>
                  </div>

                  <div className="bg-blue-50/80 border border-blue-200/90 rounded-2xl p-4">
                    <p className="text-xs font-bold text-blue-800 uppercase tracking-wider mb-1">
                      Total Points
                    </p>
                    <p className="text-2xl md:text-3xl font-black text-blue-950 font-mono">
                      {(quizStats?.totalPoints || 0).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-blue-700 font-medium mt-1">
                      Cumulative tournament PTS
                    </p>
                  </div>

                  <div className="bg-emerald-50/80 border border-emerald-200/90 rounded-2xl p-4">
                    <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">
                      Quizzes Completed
                    </p>
                    <p className="text-2xl md:text-3xl font-black text-emerald-950">
                      {quizStats?.quizzesPlayed || 0}
                    </p>
                    <p className="text-[11px] text-emerald-700 font-medium mt-1">
                      {quizStats?.attemptsCount || 0} total sessions
                    </p>
                  </div>

                  <div className="bg-purple-50/80 border border-purple-200/90 rounded-2xl p-4">
                    <p className="text-xs font-bold text-purple-800 uppercase tracking-wider mb-1">
                      Average Accuracy
                    </p>
                    <p className="text-2xl md:text-3xl font-black text-purple-950">
                      {quizStats?.avgAccuracy || 0}%
                    </p>
                    <p className="text-[11px] text-purple-700 font-medium mt-1">
                      Across all quiz answers
                    </p>
                  </div>
                </div>

                {/* Score History Table */}
                <div className="mt-8">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-wider mb-3">
                    Recent Quiz Attempts &amp; Scores
                  </h3>

                  {(!quizStats || !quizStats.scores || quizStats.scores.length === 0) ? (
                    <div className="text-center py-10 border border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
                      <p className="text-sm font-bold text-gray-600 mb-1">No quiz attempts yet</p>
                      <p className="text-xs text-gray-400 mb-4">
                        Test your architectural recall, beat the 30-min continuous timer, and secure your place on the verified leaderboard!
                      </p>
                      <Link
                        href="/quizzes"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-bold rounded-xl shadow-sm hover:bg-gray-800 transition"
                      >
                        Start First Quiz &rarr;
                      </Link>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-gray-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 text-gray-600 font-black uppercase text-[10px] tracking-wider border-b border-gray-200">
                          <tr>
                            <th className="py-3 px-4">Quiz Title</th>
                            <th className="py-3 px-4">Difficulty</th>
                            <th className="py-3 px-4">Score</th>
                            <th className="py-3 px-4">Accuracy</th>
                            <th className="py-3 px-4">Points</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white font-medium">
                          {quizStats.scores.map((sc: any, idx: number) => {
                            const quizTitle = sc.quizzes?.title || "Architecture Quiz";
                            const quizSlug = sc.quizzes?.slug || "";
                            const acc = sc.total_questions > 0 
                              ? Math.round((sc.score / sc.total_questions) * 100) 
                              : 0;
                            const dateStr = sc.created_at 
                              ? new Date(sc.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                              : "Recently";

                            return (
                              <tr key={idx} className="hover:bg-gray-50/80 transition">
                                <td className="py-3.5 px-4 font-bold text-gray-900 max-w-[260px] truncate">
                                  {quizTitle}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                    sc.difficulty === "hard" || sc.difficulty === "master"
                                      ? "bg-blue-100 text-blue-900"
                                      : sc.difficulty === "easy" || sc.difficulty === "popular"
                                      ? "bg-emerald-100 text-emerald-900"
                                      : "bg-amber-100 text-amber-900"
                                  }`}>
                                    {sc.difficulty || "medium"}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono font-bold text-gray-800">
                                  {sc.score} / {sc.total_questions || 10}
                                </td>
                                <td className="py-3.5 px-4 font-bold text-emerald-700">
                                  {acc}%
                                </td>
                                <td className="py-3.5 px-4 font-mono font-black text-blue-700">
                                  +{sc.points} PTS
                                </td>
                                <td className="py-3.5 px-4 text-gray-500 text-[11px]">
                                  {dateStr}
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    {isOwner && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          if (!isOwner) return;
                                          setSelectedScorecard(sc);
                                          setScorecardPreviewUrl(null);
                                          setGeneratingScorecard(true);
                                          setCopiedCaption(false);
                                          try {
                                            const totalQ = sc.total_questions || 10;
                                            const rawU = (user?.username || "").trim();
                                            const playerTag = rawU
                                              ? (rawU.startsWith("@") ? rawU : `@${rawU}`)
                                              : (user?.full_name || "Architect");
                                            const dataUrl = await generateScorecardPng({
                                              quizTitle,
                                              playerTag,
                                              correctCount: sc.score || 0,
                                              totalQuestions: totalQ,
                                              accuracyPercentage: acc,
                                              totalPoints: sc.points || 0,
                                              totalTimeElapsed: sc.time_taken_seconds || 0,
                                              difficulty: sc.difficulty || "medium",
                                            });
                                            setScorecardPreviewUrl(dataUrl);
                                          } finally {
                                            setGeneratingScorecard(false);
                                          }
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-black text-white text-[11px] font-bold transition cursor-pointer"
                                        title="View & share your scorecard"
                                      >
                                        <Eye size={12} className="text-amber-400" />
                                        <span>Scorecard</span>
                                      </button>
                                    )}
                                    {quizSlug && (
                                      <Link
                                        href={`/quizzes/${quizSlug}`}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 underline underline-offset-2"
                                      >
                                        Replay &rarr;
                                      </Link>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4 CONTENT: SETTINGS & PRIVACY (Only for Profile Owner) */}
          {activeTab === "settings" && isOwner && (
            <ProfileSettingsTab
              user={user}
              onUserUpdate={handleUserUpdate}
            />
          )}

          {/* LOGOUT BUTTON (Only for Profile Owner) */}
          {isOwner && (
            <div className="pt-4 flex justify-end">
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-6 py-3 rounded-2xl font-semibold transition text-sm shadow-sm cursor-pointer"
              >
                <LogOut size={16} />
                <span>Logout from Account</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* OWNER-ONLY SCORECARD PREVIEW MODAL */}
      {isOwner && selectedScorecard && (
        <div
          onClick={() => {
            setSelectedScorecard(null);
            setScorecardPreviewUrl(null);
          }}
          className="fixed inset-0 z-[85] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 cursor-pointer animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-slate-950 border-2 border-amber-400/40 rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl flex flex-col items-center max-h-[92vh] overflow-y-auto cursor-default"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedScorecard(null);
                setScorecardPreviewUrl(null);
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer"
              aria-label="Close scorecard preview"
            >
              <X size={20} />
            </button>

            <div className="text-center mb-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-950/80 border border-amber-500/30 px-3 py-1 rounded-full inline-block mb-1">
                📱 Story, Feed &amp; WhatsApp Ready
              </span>
              <h3 className="text-base sm:text-lg font-black text-white">
                Official Architectural Scorecard
              </h3>
            </div>

            <div className="relative rounded-2xl overflow-hidden border border-white/20 bg-black shadow-xl min-h-[260px] max-h-[58vh] w-full flex items-center justify-center mb-4">
              {generatingScorecard || !scorecardPreviewUrl ? (
                <div className="text-xs font-bold text-amber-300 animate-pulse py-16">
                  Generating scorecard...
                </div>
              ) : (
                <img
                  src={scorecardPreviewUrl}
                  alt="Architectural Quiz Scorecard"
                  className="max-h-[58vh] w-auto object-contain rounded-xl"
                />
              )}
            </div>

            {(() => {
              const qTitle = selectedScorecard.quizzes?.title || "Architecture Quiz";
              const qSlug = selectedScorecard.quizzes?.slug || "";
              const diff = selectedScorecard.difficulty || "medium";
              const totalQ = selectedScorecard.total_questions || 10;
              const accPct = totalQ > 0 ? Math.round(((selectedScorecard.score || 0) / totalQ) * 100) : 0;
              const pts = selectedScorecard.points || 0;
              const origin = typeof window !== "undefined" ? window.location.origin : "https://www.trappedintoarchitecture.com";
              const challengeUrl = qSlug
                ? buildScorecardChallengeUrl({
                    origin,
                    slug: qSlug,
                    username: user?.username,
                    totalPoints: pts,
                    difficulty: diff,
                    accuracyPercentage: accPct,
                  })
                : `${origin}/quizzes`;
              const caption = buildScorecardCaption({
                quizTitle: qTitle,
                difficulty: diff,
                totalPoints: pts,
                accuracyPercentage: accPct,
                challengeUrl,
              });

              return (
                <div className="w-full space-y-2">
                  <button
                    type="button"
                    disabled={!scorecardPreviewUrl}
                    onClick={() => {
                      if (!scorecardPreviewUrl) return;
                      const link = document.createElement("a");
                      link.href = scorecardPreviewUrl;
                      link.download = `ti2a-architecture-scorecard-${diff}.png`;
                      link.click();
                    }}
                    className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-black font-black rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <Download size={16} />
                    <span>Download High-Res Scorecard (PNG)</span>
                  </button>

                  <button
                    type="button"
                    disabled={!scorecardPreviewUrl}
                    onClick={() =>
                      shareScorecardViaWebOrWhatsApp({
                        dataUrl: scorecardPreviewUrl,
                        quizTitle: qTitle,
                        difficulty: diff,
                        caption,
                      })
                    }
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    <MessageCircle size={15} />
                    <span>Share Scorecard on WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(caption);
                        setCopiedCaption(true);
                        setTimeout(() => setCopiedCaption(false), 2500);
                      } catch {
                        // Ignore clipboard error
                      }
                    }}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Copy size={14} />
                    <span>{copiedCaption ? "Caption Copied! ✓" : "Copy Caption & Quiz Link"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedScorecard(null);
                      setScorecardPreviewUrl(null);
                    }}
                    className="w-full py-2 bg-transparent hover:bg-white/10 text-gray-400 hover:text-white rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Close Preview
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}
