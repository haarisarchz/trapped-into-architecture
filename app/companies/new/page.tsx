"use client";

import React, { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { validatePhoneNumber } from "@/utils/contactValidation";
import ImageUploader from "@/components/ImageUploader";
import { generateCompanySlug } from "@/utils/jobUrl";
import { calculateProfileCompletion } from "@/utils/profileCompletion";
import { trackSiteEvent } from "@/utils/analytics";
import {
  Building2,
  MapPin,
  Globe,
  Mail,
  Phone,
  Compass,
  Users,
  Award,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  Search,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";

const ORGANIZATION_TYPES = [
  "Architecture & Interior Design Firm",
  "Architecture Firm",
  "Interior Design Studio",
  "Design Platform / Marketplace",
  "Architecture Media / Magazine",
  "Product / Material Brand",
  "Landscape & Urban Design Firm",
  "Construction & Development",
  "Academic / Institution",
];

export default function RegisterPracticePage() {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [createdSlug, setCreatedSlug] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [existingFirmMatch, setExistingFirmMatch] = useState<{ firm_name: string; slug: string } | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profileScore, setProfileScore] = useState<number | null>(null);
  const [checkingScore, setCheckingScore] = useState(true);

  // Form Fields
  const [firmName, setFirmName] = useState("");
  const [organizationType, setOrganizationType] = useState("Architecture Firm");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  const [description, setDescription] = useState("");
  const [principalArchitect, setPrincipalArchitect] = useState("");
  const [foundedYear, setFoundedYear] = useState("");
  const [employeeSize, setEmployeeSize] = useState("");

  const [isRegistered, setIsRegistered] = useState(false);
  const [registrationType, setRegistrationType] = useState("");
  const [registeredUnder, setRegisteredUnder] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [projects, setProjects] = useState<Array<{ title: string; typology: string; location: string; year: string; description: string; image_url: string }>>([]);

  const [website, setWebsite] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [personalPhone, setPersonalPhone] = useState("");
  const [personalPhoneVerified, setPersonalPhoneVerified] = useState(false);
  const [sameAsPersonalPhone, setSameAsPersonalPhone] = useState(false);
  const [waSameAsStudioPhone, setWaSameAsStudioPhone] = useState(true);
  const [instagram, setInstagram] = useState("");
  const [linkedin, setLinkedin] = useState("");

  useEffect(() => {
    const checkUser = async () => {
      try {
        const userStr = localStorage.getItem("currentUser");
        if (userStr) {
          const user = JSON.parse(userStr);
          setCurrentUser(user);
          if (user.email && !email) {
            setEmail(user.email);
          }

          // Check Silver status
          const uId = user.id;
          const uName = user.username;
          const { data: prof } = await supabase
            .from("profiles")
            .select("*")
            .eq(uId ? "id" : "username", uId || uName)
            .maybeSingle();

          if (prof) {
            if (prof.phone) setPersonalPhone(prof.phone);
            if (prof.phone_verified) setPersonalPhoneVerified(true);
            const { data: edus } = await supabase.from("profile_educations").select("*").eq("user_id", prof.id);
            const { data: exps } = await supabase.from("profile_experiences").select("*").eq("user_id", prof.id);
            const normalizedProf = { ...prof, fullName: prof.fullName || prof.full_name };
            const res = calculateProfileCompletion(normalizedProf, edus || [], exps || []);
            const calculatedPercentage = res.percentage || 0;
            const storedPercentage = prof.completion_percentage || 0;
            const effectiveScore = Math.max(calculatedPercentage, storedPercentage);
            
            // Check tier directly from profile or user
            const tier = (prof.badge_tier || user.badge_tier || user.badgeTier || "").toLowerCase();
            const isHighTier = ["silver", "gold", "platinum", "diamond"].includes(tier);
            setProfileScore(isHighTier ? Math.max(effectiveScore, 75) : effectiveScore);
          } else {
            const tier = (user.badge_tier || user.badgeTier || "").toLowerCase();
            const isHighTier = ["silver", "gold", "platinum", "diamond"].includes(tier);
            setProfileScore(isHighTier ? 75 : 20);
          }
        }
      } catch (e) {
        console.error("Error checking user for new company:", e);
      } finally {
        setCheckingScore(false);
      }
    };
    checkUser();
  }, []);

  useEffect(() => {
    if (checkingScore) return;
    trackSiteEvent("register_practice", "view", "page_view", {
      source: "companies_new",
      meta: { loggedIn: Boolean(currentUser), profileScore },
    });
    if (!currentUser) {
      trackSiteEvent("register_practice", "gate_blocked", "unauth_blocked", {
        source: "companies_new",
      });
    } else if (profileScore !== null && profileScore < 45) {
      trackSiteEvent("register_practice", "gate_blocked", "silver_tier_blocked", {
        source: "companies_new",
        meta: { profileScore },
      });
    }
  }, [checkingScore, currentUser, profileScore]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentUser?.id) {
      setErrorMsg("Please sign in to your account before creating a studio profile.");
      window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }));
      return;
    }

    if (!firmName.trim()) {
      setErrorMsg("Practice / Firm Name is required.");
      return;
    }

    if (!city.trim() || !state.trim()) {
      setErrorMsg("City and State are required for practice location.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setExistingFirmMatch(null);

    try {
      // Check if firm_name already exists (prevents unique_firm_name error and guides user to claim)
      const { data: duplicateFirm } = await supabase
        .from("companies")
        .select("id, firm_name, slug")
        .ilike("firm_name", firmName.trim())
        .maybeSingle();

      if (duplicateFirm) {
        setExistingFirmMatch({ firm_name: duplicateFirm.firm_name, slug: duplicateFirm.slug });
        setErrorMsg(`"${duplicateFirm.firm_name}" is already listed in our directory. You can claim it directly instead of creating a duplicate.`);
        trackSiteEvent("register_practice", "gate_blocked", "duplicate_firm_detected", {
          source: "companies_new",
          meta: { firmName: duplicateFirm.firm_name, slug: duplicateFirm.slug },
        });
        setSaving(false);
        return;
      }
      trackSiteEvent("register_practice", "submit", "form_submit", {
        source: "companies_new",
        meta: { firmName: firmName.trim(), organizationType, city: city.trim(), state: state.trim() },
      });

      const baseSlug = generateCompanySlug(firmName.trim());
      // Validate phone/whatsapp & email domain
      const phoneCheck = validatePhoneNumber(phone);
      if (!phoneCheck.valid) {
        alert(phoneCheck.message);
        setLoading(false);
        return;
      }
      if (!waSameAsStudioPhone && whatsapp.trim()) {
        const waCheck = validatePhoneNumber(whatsapp);
        if (!waCheck.valid) {
          alert(waCheck.message);
          setLoading(false);
          return;
        }
      }
      if (email.trim()) {
        const emailRes = await fetch("/api/validate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });
        const emailJson = await emailRes.json().catch(() => ({ valid: true }));
        if (!emailJson.valid) {
          alert(emailJson.message || "Please enter a valid studio email address.");
          setLoading(false);
          return;
        }
      }

      // Prevent duplicate studio by name, email, or phone
      const cleanName = firmName.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone10 = phone.replace(/\D/g, "").slice(-10);
      const { data: existingMatches } = await supabase
        .from("companies")
        .select("firm_name, email, phone")
        .or(
          [
            `firm_name.ilike.${cleanName}`,
            cleanEmail ? `email.ilike.${cleanEmail}` : "",
            cleanPhone10.length >= 10 ? `phone.ilike.%${cleanPhone10}%` : "",
          ]
            .filter(Boolean)
            .join(",")
        )
        .limit(1);

      if (existingMatches && existingMatches.length > 0) {
        alert(
          `A studio matching "${existingMatches[0].firm_name}" already exists with this name, email, or phone number. Please search for it in Companies and claim it instead.`
        );
        setLoading(false);
        return;
      }

      let finalSlug = baseSlug;

      // Check if slug already exists
      const { data: existing } = await supabase
        .from("companies")
        .select("id, slug")
        .eq("slug", baseSlug)
        .maybeSingle();

      if (existing) {
        finalSlug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const authorId = currentUser.id;
      const role = String(currentUser.role || "").toLowerCase();
      const isAdminUser = role === "admin" || role === "super_admin" || role === "ceo";
      const nowIso = new Date().toISOString();
      const combinedNeighborhood = [area.trim(), address.trim()].filter(Boolean).join(", ") || null;

      const payload: Record<string, any> = {
        firm_name: firmName.trim(),
        slug: finalSlug,
        organization_type: organizationType,
        city: city.trim(),
        state: state.trim(),
        country: "India",
        neighborhood: combinedNeighborhood,
        logo_url: logoUrl || null,
        description: description.trim() || null,
        principal_architect: principalArchitect.trim() || null,
        founded_year: foundedYear ? parseInt(foundedYear, 10) : null,
        employee_size: employeeSize || null,
        registration_type: isRegistered ? registrationType || null : null,
        registered_under: isRegistered ? registeredUnder || null : null,
        registration_number: isRegistered ? registrationNumber.trim() || null : null,
        projects: projects.filter((p) => p.title.trim() || p.image_url.trim()),
        website: website.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        whatsapp: (waSameAsStudioPhone ? phone : whatsapp).trim() || null,
        instagram: instagram.trim() || null,
        linkedin: linkedin.trim() || null,
        created_by: authorId,
        created_at: nowIso,
        is_verified: isAdminUser,
        is_active: isAdminUser,
        is_claimed: true,
        claimed_by: authorId,
        claimed_at: nowIso,
        phone_verified: Boolean(sameAsPersonalPhone && personalPhoneVerified),
        badge_tier: "bronze",
        completion_percentage: 40,
      };

      let { data, error } = await supabase.from("companies").insert([payload]).select().single();

      // If extended columns cause schema mismatch, fallback to core columns
      if (error && (error.message?.includes("badge_tier") || error.message?.includes("claimed_"))) {
        delete payload.badge_tier;
        delete payload.completion_percentage;
        delete payload.is_claimed;
        delete payload.claimed_by;
        delete payload.claimed_at;
        const retry = await supabase.from("companies").insert([payload]).select().single();
        if (retry.error) throw retry.error;
        data = retry.data;
      } else if (error) {
        throw error;
      }

      setCreatedSlug(finalSlug);
      setSubmitted(true);
      trackSiteEvent("register_practice", "submit", "practice_created", {
        source: "companies_new",
        targetPath: `/companies/${finalSlug}`,
        meta: { firmName: payload.firm_name, city: payload.city, state: payload.state },
      });

      // Asynchronously dispatch company welcome notification
      if (payload.email) {
        fetch("/api/notify/company-registered", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyId: data?.id,
            firmName: payload.firm_name,
            email: payload.email,
            slug: finalSlug,
            city: payload.city,
            state: payload.state,
            phone: payload.phone,
            website: payload.website,
          }),
        }).catch((e) => console.warn("Could not dispatch company welcome email:", e));
      }

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error("Error creating studio profile:", err);
      setErrorMsg(err.message || "Failed to submit studio profile. Please try again.");
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 text-black flex flex-col">
      <Navbar />

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 md:py-16">
        {/* BACK LINK */}
        <Link
          href="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-black mb-6 transition"
        >
          <ChevronLeft size={16} />
          <span>Back to Companies Directory</span>
        </Link>

        {submitted ? (
          /* SUBMISSION CONFIRMATION SCREEN */
          <div className="bg-white rounded-3xl p-8 md:p-12 shadow-sm border border-gray-100 max-w-2xl mx-auto text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={36} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">
              Studio Profile Submitted for Verification!
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed mb-8 max-w-lg mx-auto">
              Thank you! Your submission for <strong className="text-gray-900">{firmName}</strong> has been received by our platform review team. Once confirmed, your practice dossier will be officially indexed in the verified directory.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  `Check out ${firmName} on Trapped Into Architecture! Explore our practice profile, projects, and careers: ${
                    typeof window !== "undefined" ? window.location.origin : "https://trappedintoarchitecture.com"
                  }/companies/${createdSlug}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto px-6 py-3 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>📲</span>
                <span>Share Studio on WhatsApp</span>
              </a>
              <Link
                href={`/companies/${createdSlug}`}
                className="w-full sm:w-auto px-6 py-3 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>Preview Studio Profile</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                href="/companies"
                className="w-full sm:w-auto px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold transition flex items-center justify-center"
              >
                Browse Directory
              </Link>
            </div>
          </div>
        ) : (
          /* MAIN FORM CONTENT */
          <div>
            {/* IN-DIALOG GATING: Login Required */}
        {!checkingScore && !currentUser ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-gray-200 text-center max-w-2xl mx-auto my-8">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto mb-4 border border-blue-200">
              <Building2 size={32} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-3">
              Sign In to Register Your Practice
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mb-6 leading-relaxed max-w-md mx-auto">
              Please sign in or create an account so your new studio profile is linked to your profile for verification and management.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("openAuth", { detail: "login" }))}
                className="w-full sm:w-auto px-8 py-3.5 bg-black hover:bg-gray-800 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <span>Sign In / Register</span>
                <ArrowRight size={16} />
              </button>
              <Link
                href="/companies"
                className="w-full sm:w-auto px-6 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-sm font-bold transition flex items-center justify-center"
              >
                Browse Directory
              </Link>
            </div>
          </div>
        ) : !checkingScore && currentUser && profileScore !== null && profileScore < 45 ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-gray-200 text-center max-w-2xl mx-auto my-8">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto mb-4 border border-slate-300">
              <ShieldCheck size={32} />
            </div>

            <span className="text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 px-3 py-1 rounded-full mb-3 inline-block">
              Silver Member (45%) Required
            </span>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-3">
              Silver Member Status Required to Register a Practice
            </h1>

            <p className="text-xs sm:text-sm text-gray-600 mb-6 leading-relaxed">
              Your profile is currently at <strong>Bronze ({profileScore}%)</strong>. To protect our architecture directory from spam or duplicate practices, only verified architects and designers at <strong>Silver Tier (45%)</strong> or above can register new studio practices.
            </p>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 text-left mb-6 text-xs text-gray-700 space-y-2">
              <p className="font-bold text-gray-900">How to reach 45% (takes under 60 seconds):</p>
              <p>&bull; Upload a Profile Picture / Avatar (+10%)</p>
              <p>&bull; Add Phone or WhatsApp Number (+5% &ndash; 10%)</p>
              <p>&bull; Add a Tagline or Brief Bio (+5% &ndash; 10%)</p>
              <p>&bull; Add an Education Degree (+15%)</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href={`/profile/${currentUser?.username || ""}?tab=details`}
                className="w-full sm:w-auto px-8 py-3.5 bg-black hover:bg-gray-800 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <span>Complete Profile (+{45 - profileScore}% needed)</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/companies"
                className="w-full sm:w-auto px-6 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-sm font-bold transition flex items-center justify-center"
              >
                Browse Directory
              </Link>
            </div>
          </div>
        ) : (
          <div>
            {/* HERO TITLE */}
            <div className="mb-8">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold uppercase tracking-wider mb-3">
                <Building2 size={13} />
                <span>Studio Profile Setup</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight mb-2">
                Register your Practice
              </h1>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed max-w-2xl">
                Create a verified profile for your architecture firm or design studio on Trapped Into Architecture. Showcase your design philosophy, publish career openings, and connect with prospective clients.
              </p>
            </div>

            {errorMsg && (
              <div className="bg-red-50 text-red-700 p-4 rounded-2xl border border-red-200 mb-6 text-sm font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>{errorMsg}</span>
                {existingFirmMatch && (
                  <Link
                    href={`/companies/${existingFirmMatch.slug}?claim=true`}
                    onClick={() => trackSiteEvent("register_practice", "click", "duplicate_claim_redirect", { source: "companies_new", targetPath: `/companies/${existingFirmMatch.slug}?claim=true` })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition"
                  >
                    <span>Claim {existingFirmMatch.firm_name}</span>
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* FORM FIELDS (LEFT 2 COLUMNS) */}
              <form onSubmit={handleSubmit} className="lg:col-span-2 space-y-8">
                {/* SECTION 1: STUDIO IDENTITY */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-gray-100 space-y-6">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <Compass size={18} className="text-gray-900" />
                    <h2 className="text-base font-extrabold text-gray-900">
                      Studio Identity & Typology
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Practice / Firm Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={firmName}
                        onChange={(e) => setFirmName(e.target.value)}
                        placeholder="e.g. Studio Sculpt, Mindspace Architects, Morphogenesis"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Organization Typology *
                      </label>
                      <select
                        value={organizationType}
                        onChange={(e) => setOrganizationType(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black bg-white"
                      >
                        {ORGANIZATION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Studio Logo
                      </label>
                      <div className="flex items-center gap-4">
                        <ImageUploader
                          value={logoUrl}
                          onChange={setLogoUrl}
                          bucket="companies"
                          label="Upload Studio Logo"
                        />
                        {logoUrl && (
                          <div className="w-16 h-16 rounded-xl border border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center shrink-0">
                            <img src={logoUrl} alt="Logo preview" className="w-full h-full object-cover" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 2: LOCATION & HEADQUARTERS */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-gray-100 space-y-6">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <MapPin size={18} className="text-rose-500" />
                    <h2 className="text-base font-extrabold text-gray-900">
                      Location & Studio Headquarters
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        City *
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Chennai, Bengaluru, Mumbai"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        State *
                      </label>
                      <input
                        type="text"
                        required
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder="e.g. Tamil Nadu, Karnataka, Maharashtra"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Neighborhood / Area
                      </label>
                      <input
                        type="text"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        placeholder="e.g. Besant Nagar, Indiranagar"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Studio Street Address
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="e.g. 42nd Design Avenue, Creative Quarter"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION 3: PRACTICE STATEMENT & LEADERSHIP */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-gray-100 space-y-6">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <Award size={18} className="text-amber-500" />
                    <h2 className="text-base font-extrabold text-gray-900">
                      Design Statement & Leadership
                    </h2>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Studio Statement & Design Philosophy
                      </label>
                      <textarea
                        rows={4}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Articulate your practice's design ethos, typological focus (residential, institutional, commercial), and architectural vision..."
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                          Principal Architect / Founder
                        </label>
                        <input
                          type="text"
                          value={principalArchitect}
                          onChange={(e) => setPrincipalArchitect(e.target.value)}
                          placeholder="e.g. Ar. Haaris, Ar. Priya"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                          Established Year
                        </label>
                        <input
                          type="number"
                          value={foundedYear}
                          onChange={(e) => setFoundedYear(e.target.value)}
                          placeholder="e.g. 2018"
                          min={1850}
                          max={new Date().getFullYear()}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                          Studio Team Scale
                        </label>
                        <select
                          value={employeeSize}
                          onChange={(e) => setEmployeeSize(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black bg-white"
                        >
                          <option value="">Select Team Size</option>
                          <option value="1-5">1-5 Members (Boutique)</option>
                          <option value="6-15">6-15 Members (Emerging Studio)</option>
                          <option value="16-50">16-50 Members (Medium Practice)</option>
                          <option value="51-100">51-100 Members (Large Firm)</option>
                          <option value="100+">100+ Members (Enterprise)</option>
                        </select>
                      </div>
                    </div>

                    {/* OFFICIAL REGISTRATION */}
                    <div className="pt-4 border-t border-gray-100 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-800">
                            Is your studio / company officially registered?
                          </label>
                          <p className="text-[11px] text-gray-500">
                            Adds +5% toward Platinum / Diamond tier
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsRegistered(true)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${isRegistered ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200"}`}
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsRegistered(false)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${!isRegistered ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200"}`}
                          >
                            No
                          </button>
                        </div>
                      </div>

                      {isRegistered && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                          <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1.5">Registration Type</label>
                            <select
                              value={registrationType}
                              onChange={(e) => setRegistrationType(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs bg-white"
                            >
                              <option value="">Select Type</option>
                              <option value="Proprietorship">Proprietorship</option>
                              <option value="Partnership Firm">Partnership Firm</option>
                              <option value="LLP">LLP</option>
                              <option value="Private Limited (Pvt. Ltd.)">Private Limited (Pvt. Ltd.)</option>
                              <option value="OPC">OPC</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1.5">Registered Under</label>
                            <select
                              value={registeredUnder}
                              onChange={(e) => setRegisteredUnder(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs bg-white"
                            >
                              <option value="">Select Authority</option>
                              <option value="Companies Act (MCA / ROC)">Companies Act (MCA / ROC)</option>
                              <option value="Registrar of Firms">Registrar of Firms</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1.5">Official Registration Number</label>
                            <input
                              type="text"
                              value={registrationNumber}
                              onChange={(e) => setRegistrationNumber(e.target.value)}
                              placeholder="CIN / LLPIN / Reg. No."
                              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs bg-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* PORTFOLIO PROJECTS */}
                    <div className="pt-4 border-t border-gray-100 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-xs font-bold text-gray-800">
                            Studio Portfolio Projects (Optional — up to +10%)
                          </label>
                          <p className="text-[11px] text-gray-500">
                            Add 1 project (+5%) or 3+ full projects (+10%) with cover image &amp; details
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setProjects((prev) => [
                              ...prev,
                              { title: "", typology: "", location: "", year: "", description: "", image_url: "" },
                            ])
                          }
                          className="px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-gray-800 transition cursor-pointer"
                        >
                          + Add Project
                        </button>
                      </div>

                      {projects.map((proj, idx) => (
                        <div key={idx} className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-gray-800">Project #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              placeholder="Project Title *"
                              value={proj.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, title: val } : p)));
                              }}
                              className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Typology (e.g. Residential, Commercial) *"
                              value={proj.typology}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, typology: val } : p)));
                              }}
                              className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Location (City, State) *"
                              value={proj.location}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, location: val } : p)));
                              }}
                              className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Year (e.g. 2024)"
                              value={proj.year}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, year: val } : p)));
                              }}
                              className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                            />
                          </div>
                          <input
                            type="url"
                            placeholder="Cover Image URL *"
                            value={proj.image_url}
                            onChange={(e) => {
                              const val = e.target.value;
                              setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, image_url: val } : p)));
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                          />
                          <textarea
                            rows={2}
                            placeholder="Project Description *"
                            value={proj.description}
                            onChange={(e) => {
                              const val = e.target.value;
                              setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, description: val } : p)));
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* SECTION 4: OFFICIAL CHANNELS & CONTACT */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-gray-100 space-y-6">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <Globe size={18} className="text-blue-500" />
                    <h2 className="text-base font-extrabold text-gray-900">
                      Official Web & Inquiries Channels
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Official Website
                      </label>
                      <input
                        type="text"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="e.g. https://studiosculpt.in"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Official Work / Contact Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.g. careers@studiosculpt.in"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                          Studio Phone Number
                        </label>
                        {personalPhone && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sameAsPersonalPhone}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSameAsPersonalPhone(checked);
                                if (checked) {
                                  setPhone(personalPhone);
                                }
                              }}
                              className="accent-black rounded cursor-pointer"
                            />
                            <span>Same as personal number</span>
                          </label>
                        )}
                      </div>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (sameAsPersonalPhone && e.target.value !== personalPhone) {
                            setSameAsPersonalPhone(false);
                          }
                        }}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                          Studio WhatsApp Number
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={waSameAsStudioPhone}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setWaSameAsStudioPhone(checked);
                              if (checked) setWhatsapp(phone);
                            }}
                            className="accent-black rounded cursor-pointer"
                          />
                          <span>Same as Studio Phone</span>
                        </label>
                      </div>
                      <input
                        type="text"
                        value={waSameAsStudioPhone ? phone : whatsapp}
                        disabled={waSameAsStudioPhone}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black disabled:bg-gray-50 disabled:text-gray-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Instagram Handle or URL
                      </label>
                      <input
                        type="text"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        placeholder="e.g. @studiosculpt or instagram.com/..."
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        LinkedIn Page URL
                      </label>
                      <input
                        type="text"
                        value={linkedin}
                        onChange={(e) => setLinkedin(e.target.value)}
                        placeholder="e.g. https://linkedin.com/company/studio-sculpt"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>
                  </div>
                </div>

                {/* SUBMIT BUTTON */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
                  <p className="text-xs text-gray-500">
                    Your studio profile will be reviewed by administrators before being officially verified on the public directory.
                  </p>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-black hover:bg-gray-800 text-white font-extrabold text-sm rounded-2xl shadow-lg hover:shadow-xl transition cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Submitting for Verification...</span>
                      </>
                    ) : (
                      <>
                        <span>Submit Studio Profile for Verification</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* RIGHT-SIDE STICKY DISCLAIMER CARD */}
              <div className="lg:col-span-1 space-y-4 lg:sticky lg:top-8">
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-3xl p-6 shadow-xs space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold shadow-2xs">
                    <Search size={20} />
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-gray-900 leading-snug">
                      Before creating a new studio, check if your company exists
                    </h3>
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                      Many architecture, planning, and interior design practices are already indexed in our directory. Please check first to avoid duplicate listings.
                    </p>
                  </div>

                  <Link
                    href="/companies"
                    target="_blank"
                    className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 bg-white border border-amber-300 hover:border-amber-400 text-amber-900 rounded-xl text-xs font-bold transition shadow-2xs group"
                  >
                    <span>Check Companies Directory</span>
                    <ExternalLink size={12} className="group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <div className="pt-3 border-t border-amber-200/60 text-[11px] text-gray-600 flex items-start gap-2">
                    <ShieldCheck size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      If your practice is already listed, you can simply click <strong>&quot;Claim this Studio&quot;</strong> on its profile for instant management access!
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-xs space-y-3 text-xs text-gray-500">
                  <h4 className="font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                    Why Register Your Practice?
                  </h4>
                  <ul className="space-y-2 leading-relaxed">
                    <li className="flex items-center gap-2 text-gray-700">
                      <span className="text-emerald-500 font-bold">✓</span> Direct architecture job candidate applications
                    </li>
                    <li className="flex items-center gap-2 text-gray-700">
                      <span className="text-emerald-500 font-bold">✓</span> Verified studio trust badges (Bronze–Diamond)
                    </li>
                    <li className="flex items-center gap-2 text-gray-700">
                      <span className="text-emerald-500 font-bold">✓</span> Showcase built works & team directory
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    )}
  </div>
  <Footer />
</main>
  );
}