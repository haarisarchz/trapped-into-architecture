export type BadgeTier = "bronze" | "silver" | "gold" | "platinum" | "diamond";

export interface ProfileCompletionResult {
  percentage: number;
  badgeTier: BadgeTier;
  missingFields: { label: string; points: number }[];
  isVip: boolean;
  capReason?: string | null;
}

export interface EducationEntry {
  id?: string;
  level: "high_school" | "diploma" | "ug" | "pg" | "phd";
  degree_name?: string;
  university_name?: string;
  college_name?: string;
  school_board?: string;
  school_name?: string;
  city?: string;
  country?: string;
  start_date?: string;
  end_date?: string;
  expected_graduation?: string;
  current_study_year?: string;
  is_current?: boolean;
  score_or_percentage?: string;
}

export interface ExperienceEntry {
  id?: string;
  firm_name: string;
  organization_type?: string;
  position: string;
  role_description?: string;
  city?: string;
  country?: string;
  start_date: string;
  end_date?: string;
  is_current?: boolean;
  certificate_url?: string;
  certificate_name?: string;
  certificate_size?: number;
}

/**
 * Calculates dynamic profile completion percentage (0-100%) and badge tier.
 * Registration collects: Full Name & Username (5%), Email (5%), Profession (10%) = 20% (Bronze Member).
 * High trust fields (Phone, WhatsApp, COA, Social) carry strong weights.
 * Secret/hidden fields still count toward completion!
 */
export function getTierRank(tier?: string | null): number {
  switch ((tier || "bronze").toLowerCase()) {
    case "diamond":
      return 5;
    case "platinum":
      return 4;
    case "gold":
      return 3;
    case "silver":
      return 2;
    default:
      return 1;
  }
}

export function calculateProfileCompletion(
  user: any,
  educations: EducationEntry[] = [],
  experiences: ExperienceEntry[] = []
): ProfileCompletionResult {
  let score = 0;
  const missing: { label: string; points: number }[] = [];

  // 1. Personal & Credentials (35% total)
  const resolvedFullName = user?.fullName || user?.full_name || user?.display_name;
  if (resolvedFullName && user?.username) {
    score += 5;
  } else {
    missing.push({ label: "Full Name & Username", points: 5 });
  }

  if (user?.profession) {
    score += 8;
  } else {
    missing.push({ label: "Profession Selection", points: 8 });
  }

  if (user?.profileImage || user?.avatar_url) {
    score += 5;
  } else {
    missing.push({ label: "Profile Picture / Avatar", points: 5 });
  }

  const resolvedDisplayName = user?.display_name || user?.displayName;
  if (resolvedDisplayName && String(resolvedDisplayName).trim().length > 1) {
    score += 2;
  } else {
    missing.push({ label: "Display Name", points: 2 });
  }

  if ((user?.user_track || user?.profile_track) && String(user.user_track || user.profile_track).trim().length > 0) {
    score += 3;
  } else {
    missing.push({ label: "Profile Track", points: 3 });
  }

  if (user?.tagline && String(user.tagline).trim().length > 3) {
    score += 5;
  } else {
    missing.push({ label: "Professional Tagline (Headline)", points: 5 });
  }

  if (user?.bio && String(user.bio).trim().length > 10) {
    score += 5;
  } else {
    missing.push({ label: "About Me / Professional Bio", points: 5 });
  }

  if (user?.gender && String(user.gender).trim().length > 0) {
    score += 1;
  } else {
    missing.push({ label: "Gender", points: 1 });
  }

  if (user?.dob || user?.date_of_birth) {
    score += 1;
  } else {
    missing.push({ label: "Date of Birth", points: 1 });
  }

  // 2. Contact & Verifications (15% total)
  if (user?.email) {
    score += 3;
  } else {
    missing.push({ label: "Email Address", points: 3 });
  }

  if (user?.phone && String(user.phone).trim().length > 5) {
    score += 3;
  } else {
    missing.push({ label: "Phone Number (for calling)", points: 3 });
  }

  if (
    user?.whatsapp_same_as_phone ||
    (user?.whatsapp_number && String(user.whatsapp_number).trim().length > 5)
  ) {
    score += 2;
  } else {
    missing.push({ label: "WhatsApp Number", points: 2 });
  }

  const isEmailVerified = Boolean(
    user?.verified ||
    user?.email_verified ||
    user?.is_email_verified ||
    user?.email_confirmed_at
  );
  if (isEmailVerified) {
    score += 3;
  } else {
    missing.push({ label: "Verify Email Address", points: 3 });
  }

  const hasSeparateWhatsapp =
    user?.whatsapp_same_as_phone === false &&
    Boolean(user?.whatsapp_number && String(user.whatsapp_number).trim().length > 4) &&
    String(user?.whatsapp_number || "").trim() !== String(user?.phone || "").trim();

  const isPhoneOnlyVerified = Boolean(user?.phone_verified || user?.is_phone_verified);
  // Preserve existing Silver+ accounts created before whatsapp_verified column existed (undefined)
  const existingTierLower = String(user?.badge_tier || "").toLowerCase();
  const isLegacySilverOrAbove =
    user?.whatsapp_verified === undefined &&
    ["silver", "gold", "platinum", "diamond"].includes(existingTierLower);

  const isWhatsappOnlyVerified = hasSeparateWhatsapp
    ? Boolean(user?.whatsapp_verified) || isLegacySilverOrAbove
    : isPhoneOnlyVerified || Boolean(user?.whatsapp_verified);

  const isPhoneVerified = isPhoneOnlyVerified && isWhatsappOnlyVerified;
  if (isPhoneVerified) {
    score += 4;
  } else if (!isPhoneOnlyVerified && hasSeparateWhatsapp && !isWhatsappOnlyVerified) {
    missing.push({ label: "Verify Phone & WhatsApp Numbers", points: 4 });
  } else if (!isPhoneOnlyVerified) {
    missing.push({ label: hasSeparateWhatsapp ? "Verify Phone Number" : "Verify Phone & WhatsApp Number", points: 4 });
  } else {
    missing.push({ label: "Verify WhatsApp Number", points: 4 });
  }

  // 3. Social & Portfolio Links (5% total: 1 link = 2%, 2+ links = 5%)
  const socialLinksCount = [
    user?.linkedin_url,
    user?.portfolio_url,
    user?.instagram_url,
    user?.facebook_url,
  ].filter((l) => l && String(l).trim().length > 3).length;
  if (socialLinksCount >= 2) {
    score += 5;
  } else if (socialLinksCount === 1) {
    score += 2;
    missing.push({ label: "Add 1 more Social / Portfolio Link", points: 3 });
  } else {
    missing.push({ label: "Add 2+ Social / Portfolio Links", points: 5 });
  }

  // 4. Credentials & Skills (20% total)
  if (user?.coa_number && String(user.coa_number).trim().length > 3) {
    score += 8;
  } else {
    missing.push({ label: "Council of Architecture (COA) Registration", points: 8 });
  }

  const coaExpRaw = user?.coa_valid_until || user?.coa_expiry;
  const hasValidCoaExpiry =
    coaExpRaw && !isNaN(new Date(coaExpRaw).getTime()) && new Date(coaExpRaw) > new Date();
  if (hasValidCoaExpiry) {
    score += 2;
  } else {
    missing.push({ label: "Valid (Unexpired) COA Expiry Date", points: 2 });
  }

  if (user?.highest_qualification && String(user.highest_qualification).trim().length > 0) {
    score += 3;
  } else {
    missing.push({ label: "Highest Qualification", points: 3 });
  }

  const compYear = user?.completion_year ? parseInt(String(user.completion_year), 10) : null;
  if (compYear && compYear >= 1950 && compYear <= 2035) {
    score += 2;
  } else {
    missing.push({ label: "Highest Qualification Completion Year", points: 2 });
  }

  const rawSkills = user?.software_skills || user?.skills;
  const skillsCount = Array.isArray(rawSkills)
    ? rawSkills.length
    : typeof rawSkills === "string" && rawSkills.trim()
      ? rawSkills.split(",").filter((s: string) => s.trim()).length
      : 0;
  const skillPts = Math.min(5, skillsCount);
  score += skillPts;
  if (skillPts < 5) {
    missing.push({ label: `Add ${5 - skillPts} more Technical / Software Skills`, points: 5 - skillPts });
  }

  // 5. Education, Work Experience & Internships (25% total)
  const internships = (experiences || []).filter(
    (e) =>
      (e.position || "").toLowerCase().includes("intern") ||
      (e.organization_type || "").toLowerCase().includes("intern")
  );
  const workExps = (experiences || []).filter(
    (e) =>
      !(
        (e.position || "").toLowerCase().includes("intern") ||
        (e.organization_type || "").toLowerCase().includes("intern")
      )
  );

  if (internships.length > 0) {
    score += 5;
  } else {
    missing.push({ label: "Add an Internship", points: 5 });
  }

  // Dynamic Education + Work Experience Pool (20% total)
  const currentYear = new Date().getFullYear();
  const isStudent = (user?.profession || "").toLowerCase().includes("student");
  const yearsSinceGrad = compYear ? Math.max(0, currentYear - compYear) : isStudent ? 0 : 1;
  const isFresherOrStudent = isStudent || yearsSinceGrad < 1;

  const maxEduPts = isFresherOrStudent ? 15 : 10;
  const maxWorkPts = isFresherOrStudent ? 5 : 10;

  // Education scoring split by Highest Qualification
  const hq = (user?.highest_qualification || "").toLowerCase();
  const hasHighSchool = educations.some((e) => e.level === "high_school");
  const hasUg = educations.some((e) => e.level === "ug" || e.level === "diploma");
  const hasPg = educations.some((e) => e.level === "pg");
  const hasPhd = educations.some((e) => e.level === "phd");

  let earnedEduPts = 0;
  if (hq.includes("phd") || hq.includes("doctor")) {
    const parts = [hasUg, hasPg, hasPhd].filter(Boolean).length;
    earnedEduPts = Math.round((parts / 3) * maxEduPts);
  } else if (hq.includes("pg") || hq.includes("master") || hq.includes("m.arch")) {
    const parts = [hasUg, hasPg].filter(Boolean).length;
    earnedEduPts = Math.round((parts / 2) * maxEduPts);
  } else if (hq.includes("ug") || hq.includes("b.arch") || hq.includes("bachelor")) {
    earnedEduPts = hasUg ? maxEduPts : 0;
  } else if (hq.includes("high") || hq.includes("12")) {
    earnedEduPts = hasHighSchool ? maxEduPts : 0;
  } else {
    earnedEduPts = educations.length > 0 ? maxEduPts : 0;
  }
  score += earnedEduPts;
  if (earnedEduPts < maxEduPts) {
    missing.push({ label: "Complete Education Details for your Highest Qualification", points: maxEduPts - earnedEduPts });
  }

  // Work Experience scoring with timeline gap check
  let earnedWorkPts = 0;
  if (workExps.length > 0) {
    if (isFresherOrStudent || !compYear || yearsSinceGrad <= 1) {
      earnedWorkPts = maxWorkPts;
    } else {
      const expStats = calculateTotalExperience(workExps);
      const recordedYears = expStats.years + expStats.months / 12;
      if (recordedYears >= yearsSinceGrad - 0.5) {
        earnedWorkPts = maxWorkPts;
      } else {
        earnedWorkPts = Math.floor(maxWorkPts / 2);
        missing.push({
          label: `Fill Work Experience gap (${expStats.formatted} recorded of ~${yearsSinceGrad} yrs)`,
          points: maxWorkPts - earnedWorkPts,
        });
      }
    }
  } else {
    missing.push({ label: "Add Work Experience", points: maxWorkPts });
  }
  score += earnedWorkPts;

  // Ensure 0-100 clamp
  const percentage = Math.min(100, Math.max(0, score));

  // Determine Badge Tier (Bronze 0-34, Silver 35-54, Gold 55-69, Platinum 70-84, Diamond 85-100)
  // Users MUST verify email, phone, AND WhatsApp number to unlock Silver or higher tiers.
  let badgeTier: BadgeTier = "bronze";
  let capReason: string | null = null;
  if (isEmailVerified && isPhoneVerified) {
    if (percentage >= 85) {
      badgeTier = "diamond";
    } else if (percentage >= 70) {
      badgeTier = "platinum";
    } else if (percentage >= 55) {
      badgeTier = "gold";
    } else if (percentage >= 35) {
      badgeTier = "silver";
    }
  } else if (percentage >= 35) {
    if (!isEmailVerified && !isPhoneVerified) {
      capReason = "Verify Email, Phone & WhatsApp to unlock";
    } else if (!isEmailVerified) {
      capReason = "Verify Email to unlock";
    } else if (!isPhoneOnlyVerified && !isWhatsappOnlyVerified) {
      capReason = "Verify Phone & WhatsApp to unlock";
    } else if (!isPhoneOnlyVerified) {
      capReason = "Verify Phone Number to unlock";
    } else {
      capReason = "Verify WhatsApp Number to unlock";
    }
  }

  const isVip = Boolean(user?.is_vip);

  return {
    percentage,
    badgeTier,
    missingFields: missing,
    isVip,
    capReason,
  };
}

/**
 * Calculates total experience in years, months, and days across all work entries,
 * merging overlapping date ranges.
 */
export function calculateTotalExperience(experiences: ExperienceEntry[]): {
  years: number;
  months: number;
  days: number;
  formatted: string;
} {
  if (!experiences || experiences.length === 0) {
    return { years: 0, months: 0, days: 0, formatted: "Fresher / No experience added" };
  }

  const intervals: { start: number; end: number }[] = [];
  const now = new Date().getTime();

  experiences.forEach((exp) => {
    if (!exp.start_date) return;
    const start = new Date(exp.start_date).getTime();
    if (isNaN(start)) return;
    const end = exp.is_current || !exp.end_date ? now : new Date(exp.end_date).getTime();
    if (end >= start) {
      intervals.push({ start, end });
    }
  });

  if (intervals.length === 0) {
    return { years: 0, months: 0, days: 0, formatted: "Fresher / No experience added" };
  }

  intervals.sort((a, b) => a.start - b.start);

  const merged: { start: number; end: number }[] = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = intervals[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push(curr);
    }
  }

  let totalMs = 0;
  merged.forEach((int) => {
    totalMs += int.end - int.start;
  });

  const totalDays = Math.floor(totalMs / (1000 * 60 * 60 * 24));
  const years = Math.floor(totalDays / 365);
  const remainingDaysAfterYears = totalDays % 365;
  const months = Math.floor(remainingDaysAfterYears / 30);
  const days = remainingDaysAfterYears % 30;

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "yr" : "yrs"}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? "mo" : "mos"}`);
  if (days > 0 && years === 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);

  return {
    years,
    months,
    days,
    formatted: parts.length > 0 ? parts.join(" ") : "Less than a month",
  };
}

/**
 * Returns badge styling, icons, and titles.
 */
export function getBadgeDetails(tier: BadgeTier, isVip = false) {
  const configs: Record<
    BadgeTier,
    { title: string; color: string; bg: string; border: string; icon: string }
  > = {
    bronze: {
      title: "Bronze Member",
      color: "text-amber-800",
      bg: "bg-amber-100",
      border: "border-amber-300",
      icon: "🥉",
    },
    silver: {
      title: "Silver Member",
      color: "text-slate-700",
      bg: "bg-slate-100",
      border: "border-slate-300",
      icon: "🥈",
    },
    gold: {
      title: "Gold Member",
      color: "text-yellow-800",
      bg: "bg-yellow-100",
      border: "border-yellow-400",
      icon: "🥇",
    },
    platinum: {
      title: "Platinum Member",
      color: "text-cyan-800",
      bg: "bg-cyan-100",
      border: "border-cyan-300",
      icon: "💎",
    },
    diamond: {
      title: "Diamond Member",
      color: "text-purple-800",
      bg: "bg-purple-100",
      border: "border-purple-300",
      icon: "👑",
    },
  };

  const badge = configs[tier] || configs.bronze;
  return {
    ...badge,
    isVip,
    vipTitle: isVip ? "VIP Diamond Member" : undefined,
  };
}
