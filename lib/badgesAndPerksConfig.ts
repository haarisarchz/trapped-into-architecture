export interface TierConfigItem {
  key: "bronze" | "silver" | "gold" | "platinum" | "diamond";
  icon: string;
  title: string;
  range: string;
  description: string;
  perks: string[];
  gateLabel?: string;
}

export interface SpecialBadgeConfigItem {
  key: string;
  tag: string;
  pillText: string;
  title: string;
  description: string;
  unlockNote: string;
}

export interface BadgesAndPerksConfig {
  heroTitle: string;
  heroSubtitle: string;
  membersIntroTitle: string;
  membersIntroBody: string;
  memberTiers: TierConfigItem[];
  studiosIntroTitle: string;
  studiosIntroBody: string;
  studioTiers: TierConfigItem[];
  badgesIntroTitle: string;
  badgesIntroBody: string;
  specialBadges: SpecialBadgeConfigItem[];
}

export const DEFAULT_BADGES_AND_PERKS_CONFIG: BadgesAndPerksConfig = {
  heroTitle: "Badges, Tiers & Studio Features",
  heroSubtitle:
    "Explore how profile completion percentages unlock Bronze through Diamond tiers for members and studios.",
  membersIntroTitle: "Architect & Candidate Member Tiers",
  membersIntroBody:
    "Progress automatically from Bronze (0%) to Diamond (85%–100%) as you build your dossier — giving trust to both Clients (for projects) and Recruiters (for jobs).",
  memberTiers: [
    {
      key: "bronze",
      icon: "🥉",
      title: "Bronze Member",
      range: "0% – 34%",
      description:
        "Entry level awarded on signup. Full access to search architecture vacancies, bookmark jobs, and take exams.",
      perks: [
        "Browse All Openings",
        "Exams (NATA, GATE, IGBC, LEED): 2 Full Mocks + 1 Section Paper",
        "Architecture Quizzes",
      ],
    },
    {
      key: "silver",
      icon: "🥈",
      title: "Silver Member",
      range: "35% – 54%",
      description:
        "Studio Ownership: Unlocks claiming existing firms and registering new practice profiles.",
      perks: [
        "Claim Architecture Firms",
        "Exams: 3 Full Mocks + 3 Section Papers",
        "View Direct Coordinates",
      ],
    },
    {
      key: "gold",
      icon: "🥇",
      title: "Gold Member",
      range: "55% – 69%",
      description:
        "Hiring Authorization: Unlocks posting and publishing architectural jobs and internships!",
      perks: [
        "Post Architecture Jobs",
        "Exams: 4 Full Mocks + 6 Section Papers + 200 Qs",
        "Verified Recruiter Eligibility",
      ],
      gateLabel: "Hiring Tier",
    },
    {
      key: "platinum",
      icon: "💎",
      title: "Platinum Member",
      range: "70% – 84%",
      description:
        "Featured matchmaking tier. Receive priority recommendations from studios and exclusive notifications.",
      perks: [
        "Priority Recruiter Match",
        "Instant Job Alert Digest",
        "Featured Dossier Badge",
      ],
    },
    {
      key: "diamond",
      icon: "👑",
      title: "Diamond Member",
      range: "85% – 100%",
      description:
        "Elite Top 1% Architect recognition across India. Pure authentic architectural completion.",
      perks: [
        "Top 1% Elite Rank",
        "Leaderboard Spotlight",
        "Maximum Employer Trust",
      ],
    },
  ],
  studiosIntroTitle: "Architecture Firm & Practice Levels",
  studiosIntroBody:
    "Firms must reach Gold Level Studio (66%+) to publish vacancies and protect candidate trust.",
  studioTiers: [
    {
      key: "bronze",
      icon: "🥉",
      title: "Bronze Studio",
      range: "0% – 44%",
      description:
        "Basic office profile indexed in the directory, discoverable by city and practice typology.",
      perks: ["Directory Listing"],
    },
    {
      key: "silver",
      icon: "🥈",
      title: "Silver Studio",
      range: "45% – 65%",
      description:
        "Contact coordinates (phone, email, website) visible to verified candidates. Team directory preview.",
      perks: ["Contact Unlocked"],
    },
    {
      key: "gold",
      icon: "🥇",
      title: "Gold Studio / Institution",
      range: "66% – 80%",
      description:
        "Hiring Privileges Unlocked: Must be a claimed profile, email/phone verified, and reach 66%+ to publish vacancies!",
      perks: ["Publish Openings Live"],
      gateLabel: "Posting Gate",
    },
    {
      key: "platinum",
      icon: "💎",
      title: "Platinum Studio",
      range: "81% – 90%",
      description:
        "Featured studio banner across homepage and directory. Priority WhatsApp distribution.",
      perks: ["Featured Studio Banner"],
    },
    {
      key: "diamond",
      icon: "👑",
      title: "Diamond Studio",
      range: "91% – 100%",
      description:
        "Elite 1% architectural studio distinction. Rich built works & award portfolio showcase.",
      perks: ["Elite 1% Practice"],
    },
  ],
  badgesIntroTitle: "Special Verified Badges & Trust Marks",
  badgesIntroBody:
    "Recognizing legal architecture registration, authentic hiring authority, and community roles.",
  specialBadges: [
    {
      key: "recruiter",
      tag: "Hiring Badge",
      pillText: "Recruiter • [Firm Name]",
      title: "Verified Recruiter Badge",
      description:
        "Conferred automatically to architects and studio leaders who register an architecture practice or claim an existing firm. Guarantees that job listings posted by the user are genuine and authorized by the practice.",
      unlockNote: "Register a practice at /companies/new or claim an active studio.",
    },
    {
      key: "coa",
      tag: "Statutory Badge",
      pillText: "COA Verified",
      title: "Council of Architecture (India) Badge",
      description:
        "Confirms registration under the Architects Act, 1972 with the Council of Architecture (India). Signifies legal authorization to practice architecture in India and gives candidates supreme credibility.",
      unlockNote: "Add your valid CA registration number under Profile Credentials (+10% score).",
    },
    {
      key: "vip",
      tag: "Honorary Mark",
      pillText: "VIP Member",
      title: "VIP Honorary Status",
      description:
        "An honorary distinction granted manually by platform administrators to notable industry figures, studio founders, and key contributors to the architectural ecosystem.",
      unlockNote: "Conferred manually based on industry reputation and community contributions.",
    },
    {
      key: "contact",
      tag: "Trust Badge",
      pillText: "Email & Phone Verified",
      title: "Contact Verification Badges",
      description:
        "Confirms that the user's email address and active mobile / WhatsApp contact numbers have been verified. Each verification awards +5% toward your universal tier score.",
      unlockNote: "Click Verify Email and Verify Phone under your Profile Details tab.",
    },
  ],
};

export function mergeBadgesConfig(raw?: Partial<BadgesAndPerksConfig> | null): BadgesAndPerksConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_BADGES_AND_PERKS_CONFIG;
  const hasStaleStudioRanges =
    Array.isArray(raw.studioTiers) &&
    raw.studioTiers[0]?.key === "bronze" &&
    raw.studioTiers[0]?.range === "0% – 34%";

  return {
    ...DEFAULT_BADGES_AND_PERKS_CONFIG,
    ...raw,
    studiosIntroBody:
      raw.studiosIntroBody && !raw.studiosIntroBody.includes("(55%+)")
        ? raw.studiosIntroBody
        : DEFAULT_BADGES_AND_PERKS_CONFIG.studiosIntroBody,
    memberTiers:
      Array.isArray(raw.memberTiers) && raw.memberTiers.length === 5
        ? raw.memberTiers
        : DEFAULT_BADGES_AND_PERKS_CONFIG.memberTiers,
    studioTiers:
      !hasStaleStudioRanges && Array.isArray(raw.studioTiers) && raw.studioTiers.length === 5
        ? raw.studioTiers
        : DEFAULT_BADGES_AND_PERKS_CONFIG.studioTiers,
    specialBadges:
      Array.isArray(raw.specialBadges) && raw.specialBadges.length > 0
        ? raw.specialBadges
        : DEFAULT_BADGES_AND_PERKS_CONFIG.specialBadges,
  };
}
