export type SubscriptionCategory = "exams" | "alerts" | "career" | "employer";
export type SubscriptionStatus = "pending" | "active" | "expired" | "cancelled";

export interface SubscriptionPlan {
  key: string;
  category: SubscriptionCategory;
  title: string;
  audience: string;
  description: string;
  features: string[];
  requirement_label: string;
  duration_options: number[];
  price_label: string;
  is_active: boolean;
  sort_order: number;
}

export interface UserSubscription {
  id: string;
  user_id?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  user_phone?: string | null;
  plan_key: string;
  category: SubscriptionCategory;
  plan_title: string;
  duration_days: number;
  amount_inr?: number | null;
  status: SubscriptionStatus;
  target_job_id?: string | null;
  target_company_id?: string | null;
  metadata?: Record<string, any> | null;
  starts_at?: string | null;
  expires_at?: string | null;
  activated_by?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export const CATEGORY_META: Record<
  SubscriptionCategory,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  exams: {
    label: "Exam & Credential Passes",
    shortLabel: "Exam Passes",
    description: "Dedicated prep packs for NATA (School), GATE AR (Masters), and LEED / IGBC (UG & Professionals).",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  alerts: {
    label: "Job Alerts",
    shortLabel: "Job Alerts",
    description: "Daily WhatsApp & Email digests or real-time instant alerts tailored to your role and city.",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  career: {
    label: "Career Pro / VIP",
    shortLabel: "Career Pro",
    description: "Priority visibility on the Professionals directory plus Instant Job Alerts.",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
  employer: {
    label: "Studio & Employer Boost",
    shortLabel: "Featured Jobs & Studios",
    description: "Pin jobs to the top, broadcast to matching candidates, or spotlight your studio.",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    key: "exam_nata",
    category: "exams",
    title: "NATA Entrance Pass",
    audience: "School Students (Class 11 & 12)",
    description: "Structured mock tests, visual spatial drills, landmark flashcards & drawing guides for B.Arch entrance.",
    features: [
      "Full-length timed NATA mock tests",
      "Architectural awareness & landmark flashcards",
      "Drawing & visual proportion study guides",
      "Weekly streak & rank tracking",
    ],
    requirement_label: "Logged-in account",
    duration_options: [30, 90],
    price_label: "",
    is_active: true,
    sort_order: 1,
  },
  {
    key: "exam_gate",
    category: "exams",
    title: "GATE AR Mastery Pass",
    audience: "Final-Year UG & B.Arch Graduates",
    description: "Previous-year GATE Architecture solved papers, subject-wise timed quizzes, and formula revision sheets.",
    features: [
      "GATE AR previous-year mock series",
      "Urban design, services, climatology & codes quizzes",
      "NBC / IS code quick-revision sheets",
      "Topic-wise accuracy analytics",
    ],
    requirement_label: "Logged-in account",
    duration_options: [30, 180],
    price_label: "",
    is_active: true,
    sort_order: 2,
  },
  {
    key: "exam_green",
    category: "exams",
    title: "Green Building Pass (LEED GA & IGBC)",
    audience: "UG Students & Working Professionals",
    description: "Practice exams, credit-category flashcards, and sustainability standards prep for green building credentials.",
    features: [
      "LEED GA & IGBC AP practice quizzes",
      "Credit-category & threshold flashcards",
      "ASHRAE, ECBC & GRIHA summary sheets",
      "Verified Sustainability Prep profile record",
    ],
    requirement_label: "Logged-in account",
    duration_options: [30, 90],
    price_label: "",
    is_active: true,
    sort_order: 3,
  },
  {
    key: "alert_daily",
    category: "alerts",
    title: "Daily Job Summary Alert",
    audience: "Students, Interns & Job Seekers",
    description: "One consolidated evening WhatsApp & Email digest matching your role, experience, and preferred cities.",
    features: [
      "1 consolidated message daily at 7:00 PM",
      "Custom Role, Experience & City/State filters",
      "Direct 1-tap apply links inside WhatsApp",
      "Email backup digest included",
    ],
    requirement_label: "Logged-in + Verified WhatsApp or Email",
    duration_options: [7, 30],
    price_label: "",
    is_active: true,
    sort_order: 4,
  },
  {
    key: "alert_instant",
    category: "alerts",
    title: "Instant Job Alert",
    audience: "Active Job Seekers",
    description: "Real-time WhatsApp alert the exact minute a matching job is published—apply before the crowd.",
    features: [
      "Instant WhatsApp dispatch on job publish",
      "Up to 3 custom role/city filter sets",
      "Early-bird advantage for top studios",
      "Priority email notification",
    ],
    requirement_label: "Logged-in + Verified WhatsApp or Email",
    duration_options: [7, 30],
    price_label: "",
    is_active: true,
    sort_order: 5,
  },
  {
    key: "career_pro",
    category: "career",
    title: "Career Pro / VIP Directory Pass",
    audience: "Architects, Freelancers & BIM Specialists",
    description: "Priority highlight on the Professionals directory plus Instant Job Alerts included automatically.",
    features: [
      "Priority / VIP highlight on /professionals",
      "Instant Job Alerts included",
      "Featured portfolio badge on applications",
      "Higher visibility to hiring studios",
    ],
    requirement_label: "Logged-in + Portfolio / Profile details",
    duration_options: [30, 90],
    price_label: "",
    is_active: true,
    sort_order: 6,
  },
  {
    key: "employer_featured_job",
    category: "employer",
    title: "Featured Job Post",
    audience: "Hiring Studios & Employers",
    description: "Pin your job opening to the top of /jobs and city/state pages with a Featured badge.",
    features: [
      "Pinned at top of /jobs & city SEO pages",
      "Distinct Featured badge & highlighted card",
      "Included in Daily WhatsApp Digests",
      "Priority placement in Fortnightly Briefing",
    ],
    requirement_label: "Logged-in + Active or submitted job post",
    duration_options: [7, 15, 30],
    price_label: "",
    is_active: true,
    sort_order: 7,
  },
  {
    key: "employer_quick_hire",
    category: "employer",
    title: "Quick Hire Bundle",
    audience: "Urgent Studio Hiring",
    description: "Featured Job placement combined with a direct WhatsApp broadcast to matching job-alert subscribers.",
    features: [
      "30-Day Featured Job pinning",
      "Direct WhatsApp broadcast to matching candidates",
      "Homepage Featured slot lock",
      "Fast-track applicant reach",
    ],
    requirement_label: "Logged-in + Approved job post",
    duration_options: [30],
    price_label: "",
    is_active: true,
    sort_order: 8,
  },
  {
    key: "employer_featured_company",
    category: "employer",
    title: "Featured Company (Studio Spotlight)",
    audience: "Architecture Firms & Design Practices",
    description: "Featured Studio badge, top directory placement on /companies, homepage spotlight & featured job slots.",
    features: [
      "Featured Studio badge & top /companies placement",
      "Homepage spotlight banner with studio logo",
      "Up to 3 Featured Job slots during plan",
      "Highlighted firm profile in Job Digests",
    ],
    requirement_label: "Claimed & Verified Company profile",
    duration_options: [30, 90],
    price_label: "",
    is_active: true,
    sort_order: 9,
  },
];

export interface PlanTheme {
  accentBar: string;
  cardBg: string;
  cardBorder: string;
  badge: string;
  iconBox: string;
  button: string;
  stripBg: string;
}

const DEFAULT_PLAN_THEME: PlanTheme = {
  accentBar: "bg-slate-800",
  cardBg: "bg-white",
  cardBorder: "border-slate-200",
  badge: "bg-slate-100 text-slate-700 border-slate-200",
  iconBox: "bg-slate-800 text-white",
  button: "bg-slate-900 hover:bg-black text-white",
  stripBg: "bg-slate-50 border-slate-200/80",
};

export const PLAN_THEMES: Record<string, PlanTheme> = {
  exam_nata: {
    accentBar: "bg-sky-600",
    cardBg: "bg-gradient-to-b from-sky-50/70 to-white",
    cardBorder: "border-sky-300",
    badge: "bg-sky-100 text-sky-900 border-sky-200",
    iconBox: "bg-sky-600 text-white",
    button: "bg-sky-700 hover:bg-sky-800 text-white",
    stripBg: "bg-sky-50/80 border-sky-200/80",
  },
  exam_gate: {
    accentBar: "bg-indigo-600",
    cardBg: "bg-gradient-to-b from-indigo-50/70 to-white",
    cardBorder: "border-indigo-300",
    badge: "bg-indigo-100 text-indigo-900 border-indigo-200",
    iconBox: "bg-indigo-600 text-white",
    button: "bg-indigo-700 hover:bg-indigo-800 text-white",
    stripBg: "bg-indigo-50/80 border-indigo-200/80",
  },
  exam_green: {
    accentBar: "bg-emerald-600",
    cardBg: "bg-gradient-to-b from-emerald-50/70 to-white",
    cardBorder: "border-emerald-300",
    badge: "bg-emerald-100 text-emerald-900 border-emerald-200",
    iconBox: "bg-emerald-600 text-white",
    button: "bg-emerald-700 hover:bg-emerald-800 text-white",
    stripBg: "bg-emerald-50/80 border-emerald-200/80",
  },
  alert_daily: {
    accentBar: "bg-teal-600",
    cardBg: "bg-gradient-to-b from-teal-50/70 to-white",
    cardBorder: "border-teal-300",
    badge: "bg-teal-100 text-teal-900 border-teal-200",
    iconBox: "bg-teal-600 text-white",
    button: "bg-teal-700 hover:bg-teal-800 text-white",
    stripBg: "bg-teal-50/80 border-teal-200/80",
  },
  alert_instant: {
    accentBar: "bg-violet-600",
    cardBg: "bg-gradient-to-b from-violet-50/70 to-white",
    cardBorder: "border-violet-300",
    badge: "bg-violet-100 text-violet-900 border-violet-200",
    iconBox: "bg-violet-600 text-white",
    button: "bg-violet-700 hover:bg-violet-800 text-white",
    stripBg: "bg-violet-50/80 border-violet-200/80",
  },
  career_pro: {
    accentBar: "bg-purple-600",
    cardBg: "bg-gradient-to-b from-purple-50/70 to-white",
    cardBorder: "border-purple-300",
    badge: "bg-purple-100 text-purple-900 border-purple-200",
    iconBox: "bg-purple-600 text-white",
    button: "bg-purple-700 hover:bg-purple-800 text-white",
    stripBg: "bg-purple-50/80 border-purple-200/80",
  },
  employer_featured_job: {
    accentBar: "bg-amber-500",
    cardBg: "bg-gradient-to-b from-amber-50/70 to-white",
    cardBorder: "border-amber-300",
    badge: "bg-amber-100 text-amber-900 border-amber-200",
    iconBox: "bg-amber-500 text-white",
    button: "bg-amber-600 hover:bg-amber-700 text-white",
    stripBg: "bg-amber-50/80 border-amber-200/80",
  },
  employer_quick_hire: {
    accentBar: "bg-orange-600",
    cardBg: "bg-gradient-to-b from-orange-50/70 to-white",
    cardBorder: "border-orange-300",
    badge: "bg-orange-100 text-orange-900 border-orange-200",
    iconBox: "bg-orange-600 text-white",
    button: "bg-orange-600 hover:bg-orange-700 text-white",
    stripBg: "bg-orange-50/80 border-orange-200/80",
  },
  employer_featured_company: {
    accentBar: "bg-rose-600",
    cardBg: "bg-gradient-to-b from-rose-50/70 to-white",
    cardBorder: "border-rose-300",
    badge: "bg-rose-100 text-rose-900 border-rose-200",
    iconBox: "bg-rose-600 text-white",
    button: "bg-rose-600 hover:bg-rose-700 text-white",
    stripBg: "bg-rose-50/80 border-rose-200/80",
  },
};

export function getPlanTheme(planKey: string): PlanTheme {
  return PLAN_THEMES[planKey] || DEFAULT_PLAN_THEME;
}

export function formatPlanPrice(priceLabel?: string | null): string | null {
  const cleaned = (priceLabel || "").trim();
  if (!cleaned || /^pricing\s*tbd$/i.test(cleaned)) return null;
  return cleaned;
}

export function isSubscriptionActive(sub: UserSubscription | null | undefined, nowMs = Date.now()): boolean {
  if (!sub || sub.status !== "active") return false;
  if (!sub.expires_at) return true;
  const exp = new Date(sub.expires_at).getTime();
  return Number.isFinite(exp) && exp > nowMs;
}

export function computeExpiryIso(durationDays: number, fromDate = new Date()): string {
  const days = Math.max(1, Number(durationDays) || 30);
  const dt = new Date(fromDate.getTime() + days * 24 * 60 * 60 * 1000);
  return dt.toISOString();
}
