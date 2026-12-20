export type StudioLevelTier = "bronze" | "silver" | "gold" | "platinum" | "diamond";

export interface CompanyLevelResult {
  score: number;
  tier: StudioLevelTier;
  label: string;
  icon: string;
  bg: string;
  text: string;
  border: string;
  isVip: boolean;
  isInstitution: boolean;
  isClaimed: boolean;
  capReason?: string | null;
  missingFields: string[];
}

/**
 * Checks whether an entity represents a College, University, or Academic Institution.
 */
export function isInstitution(company: any): boolean {
  if (!company) return false;
  const orgType = (company.organization_type || "").toLowerCase();
  const name = (company.firm_name || "").toLowerCase();

  return (
    orgType.includes("institution") ||
    orgType.includes("academic") ||
    orgType.includes("university") ||
    orgType.includes("college") ||
    orgType.includes("school") ||
    name.includes("university") ||
    name.includes("college") ||
    name.includes("institute of") ||
    name.includes("institution") ||
    name.includes("academy")
  );
}

/**
 * Automatically calculates dynamic studio or institution level based on 10 equally balanced components (10% each = 100%).
 * 
 * Equal 10-point distribution:
 *  1. Firm Name & Typology: 10% (5% name + 5% typology)
 *  2. Studio Logo / Brand Mark: 10%
 *  3. Studio Overview / About Bio (>25 chars): 10%
 *  4. City & State Geographical Location: 10% (10% full, 5% partial)
 *  5. Direct Contact Coordinates: 10% (5% email + 5% phone/whatsapp)
 *  6. Official Website URL: 10%
 *  7. Social Outreach Channels: 10%
 *  8. Leadership & Scale (Founders/Team/Year): 10%
 *  9. Claimed Ownership: 10%
 * 10. Verified Authenticity: 10%
 *
 * Tiers:
 *  - 0% - 44%: Bronze Level Studio / Institution 🥉
 *  - 45% - 65%: Silver Level Studio / Institution 🥈
 *  - 66% - 80%: Gold Level Studio / Institution 🥇 (Gate to post job openings; STRICTLY REQUIRES CLAIMED STATUS)
 *  - 81% - 90%: Platinum Level Studio / Institution 💎
 *  - 91% - 100%: Diamond Level Studio / Institution 👑
 * 
 * HARD RULE:
 *  - Unless a studio or company is claimed (is_claimed === true || claimed_by != null),
 *    it CANNOT reach Gold Level or above. Its tier is capped at Silver.
 */
export function calculateCompanyLevel(company: any): CompanyLevelResult {
  const institution = isInstitution(company);

  if (!company) {
    return {
      score: 0,
      tier: "bronze",
      label: institution ? "Bronze Level Institution" : "Bronze Level Studio",
      icon: "🥉",
      bg: "bg-amber-50",
      text: "text-amber-800",
      border: "border-amber-200",
      isVip: false,
      isInstitution: institution,
      isClaimed: false,
      missingFields: ["Profile information"],
    };
  }

  let score = 0;
  const missing: string[] = [];

  // ==========================================
  // 1. PRIMARY — BASIC IDENTITY & REACH (45 pts)
  // ==========================================
  // Name (5) + Typology (5) = 10 pts
  if (company.firm_name && company.firm_name.trim().length > 1) {
    score += 5;
  } else {
    missing.push("Firm / Entity Name");
  }
  if (company.organization_type && company.organization_type.trim().length > 1) {
    score += 5;
  } else {
    missing.push("Practice Typology");
  }

  // Logo = 5 pts
  if (company.logo_url && company.logo_url.trim().length > 5) {
    score += 5;
  } else {
    missing.push("Logo / Brand Mark");
  }

  // About / Bio = 5 pts
  if (
    (company.description && company.description.trim().length > 25) ||
    (company.about_firm && company.about_firm.trim().length > 25)
  ) {
    score += 5;
  } else {
    missing.push("Overview / About Description");
  }

  // City & State = 5 pts
  if (company.city && company.state) {
    score += 5;
  } else {
    missing.push("City & State Location");
  }

  // Contact Email (5) + Phone / WhatsApp (5) = 10 pts
  const contactEmail = (company.email || company.contact_email || "").trim();
  if (contactEmail.length > 4) {
    score += 5;
  } else {
    missing.push("Official Contact Email");
  }
  if (
    (company.phone && company.phone.trim().length > 5) ||
    (company.whatsapp && company.whatsapp.trim().length > 5)
  ) {
    score += 5;
  } else {
    missing.push("Phone or WhatsApp Number");
  }

  // Social Media (1 channel = 3 pts, 2+ channels = 5 pts)
  const socialCount = [
    company.instagram,
    company.linkedin,
    company.facebook,
    company.twitter,
  ].filter((s) => s && String(s).trim().length > 2).length;
  if (socialCount >= 2) {
    score += 5;
  } else if (socialCount === 1) {
    score += 3;
    missing.push("Add 1 more Social Profile (2+ for full points)");
  } else {
    missing.push("Social Profiles (Instagram / LinkedIn)");
  }

  // Principal Architect / Founder = 3 pts (name) + 2 pts (linked Ti2A profile) = 5 pts
  if (company.principal_architect && company.principal_architect.trim().length > 1) {
    score += 3;
    const hasLinkedTeam = Array.isArray(company.team_members) && company.team_members.length > 0;
    if (hasLinkedTeam || company.linked_founder_username) {
      score += 2;
    } else {
      missing.push("Link Founder / Team Ti2A Profile (+2%)");
    }
  } else {
    missing.push("Principal Architect / Founder");
  }

  // ==========================================
  // 2. SECONDARY — CLAIM, WEBSITE & VERIFICATION (30 pts)
  // ==========================================
  // Claimed Ownership = 10 pts
  const isClaimed = Boolean(company.is_claimed || company.claimed_by);
  if (isClaimed) {
    score += 10;
  } else {
    missing.push("Claimed Profile (Required to reach Gold Level)");
  }

  // Email Verified (5) + Phone Verified (5) = 10 pts
  const isEmailVerified = Boolean(company.email_verified || company.is_verified);
  const isPhoneVerified = Boolean(company.phone_verified);
  if (isEmailVerified) {
    score += 5;
  } else {
    missing.push("Verify Official Email (Required for Gold+)");
  }
  if (isPhoneVerified) {
    score += 5;
  } else {
    missing.push("Verify Phone / WhatsApp Number (Required for Gold+)");
  }

  // Official Website = 5 pts
  if (
    (company.website && company.website.trim().length > 4) ||
    (company.website_link && company.website_link.trim().length > 4)
  ) {
    score += 5;
  } else {
    missing.push("Official Website URL");
  }

  // Custom Domain Email = 5 pts (not gmail/yahoo/outlook/hotmail/icloud)
  const freeDomains = ["gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com", "icloud.com", "protonmail.com", "rediffmail.com"];
  const emailDomain = contactEmail.includes("@") ? contactEmail.split("@")[1].toLowerCase() : "";
  if (emailDomain && !freeDomains.includes(emailDomain)) {
    score += 5;
  } else if (contactEmail) {
    missing.push("Custom Domain Email (instead of Gmail/Yahoo)");
  }

  // ==========================================
  // 3. TERTIARY — DEPTH, REGISTRATION & PORTFOLIO (25 pts)
  // ==========================================
  // Team Size (3) + Founded Year (2) = 5 pts
  if (company.employee_size && String(company.employee_size).trim().length > 0) {
    score += 3;
  } else {
    missing.push("Team Size");
  }
  if (company.founded_year) {
    score += 2;
  } else {
    missing.push("Founded Year");
  }

  // Official Firm Registration Number = 5 pts
  if (company.registration_number && String(company.registration_number).trim().length > 2) {
    score += 5;
  } else {
    missing.push("Official Firm Registration Number");
  }

  // Complete Street Address = 5 pts
  if (company.neighborhood && String(company.neighborhood).trim().length > 5) {
    score += 5;
  } else {
    missing.push("Complete Street Address");
  }

  // Portfolio Projects (10 pts max):
  // 1st project: Cover Image (2) + Full Details (3) = 5 pts; 3+ projects with full details = +5 pts
  const projects: any[] = Array.isArray(company.projects) ? company.projects : [];
  const projectsWithImage = projects.filter((p) => p && (p.image_url || p.cover_image));
  const fullProjects = projects.filter(
    (p) =>
      p &&
      (p.image_url || p.cover_image) &&
      p.title &&
      p.typology &&
      p.location &&
      p.description
  );

  if (projectsWithImage.length >= 1) {
    score += 2;
  } else {
    missing.push("Add at least 1 Portfolio Project with Cover Image");
  }
  if (fullProjects.length >= 1) {
    score += 3;
  } else if (projectsWithImage.length >= 1) {
    missing.push("Add full details (Title, Typology, Location, Description) to Project 1");
  }
  if (fullProjects.length >= 3) {
    score += 5;
  } else {
    missing.push("Add 3+ Portfolio Projects with full details");
  }

  score = Math.min(100, Math.max(0, score));

  // Determine Initial Tier by Score
  let tier: StudioLevelTier = "bronze";
  if (score >= 91) {
    tier = "diamond";
  } else if (score >= 81) {
    tier = "platinum";
  } else if (score >= 66) {
    tier = "gold";
  } else if (score >= 45) {
    tier = "silver";
  }

  // HARD RULE: Unless claimed AND both email + phone are verified, CANNOT reach Gold, Platinum, or Diamond!
  const isEmailAndPhoneVerified = Boolean(
    (company.email_verified || company.is_verified) && company.phone_verified
  );
  let capReason: string | null = null;
  if ((!isClaimed || !isEmailAndPhoneVerified) && (tier === "gold" || tier === "platinum" || tier === "diamond")) {
    tier = "silver";
    if (!isClaimed) {
      capReason = "Claim studio to unlock";
    } else if (!company.email_verified && !company.is_verified && !company.phone_verified) {
      capReason = "Verify Email & Phone to unlock";
    } else if (!company.email_verified && !company.is_verified) {
      capReason = "Verify Email to unlock";
    } else {
      capReason = "Verify Phone to unlock";
    }
  }

  const isVip = Boolean(company.is_vip);
  const entityType = institution ? "Institution" : "Studio";

  // Dynamic Tier Configurations
  const configs: Record<
    StudioLevelTier,
    { label: string; icon: string; bg: string; text: string; border: string }
  > = {
    bronze: {
      label: `Bronze Level ${entityType}`,
      icon: "🥉",
      bg: "bg-amber-50",
      text: "text-amber-800",
      border: "border-amber-200",
    },
    silver: {
      label: `Silver Level ${entityType}`,
      icon: "🥈",
      bg: "bg-slate-100",
      text: "text-slate-800",
      border: "border-slate-300",
    },
    gold: {
      label: `Gold Level ${entityType}`,
      icon: "🥇",
      bg: "bg-yellow-50",
      text: "text-yellow-800",
      border: "border-yellow-300",
    },
    platinum: {
      label: `Platinum Level ${entityType}`,
      icon: "💎",
      bg: "bg-cyan-50",
      text: "text-cyan-800",
      border: "border-cyan-300",
    },
    diamond: {
      label: `Diamond Level ${entityType}`,
      icon: "👑",
      bg: "bg-purple-50",
      text: "text-purple-800",
      border: "border-purple-300",
    },
  };

  return {
    score,
    tier,
    ...configs[tier],
    isVip,
    isInstitution: institution,
    isClaimed,
    capReason,
    missingFields: missing,
  };
}
