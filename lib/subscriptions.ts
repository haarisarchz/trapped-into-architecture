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
    description: "Full mock papers, section practice papers, visual quizzes, and landmark study guides for NATA.",
    features: [
      "Full-length NATA mock papers",
      "Section-wise practice papers",
      "Visual architecture quizzes",
      "Landmarks & architects study guides",
    ],
    requirement_label: "Logged-in account",
    duration_options: [30, 90],
    price_label: "₹149 / 30d • ₹349 / 90d",
    is_active: true,
    sort_order: 1,
  },
  {
    key: "exam_gate",
    category: "exams",
    title: "GATE AR Mastery Pass",
    audience: "Final-Year UG & B.Arch Graduates",
    description: "GATE Architecture exam guide, practice papers as published, and architecture quizzes.",
    features: [
      "GATE AR exam guide & syllabus overview",
      "Mock & section practice papers (as published)",
      "Architecture quizzes & catalog access",
    ],
    requirement_label: "Logged-in account",
    duration_options: [30, 180],
    price_label: "₹199 / 30d • ₹799 / 180d",
    is_active: true,
    sort_order: 2,
  },
  {
    key: "exam_green",
    category: "exams",
    title: "Green Building Pass (LEED & IGBC)",
    audience: "UG Students & Working Professionals",
    description: "Exam overview guides, practice papers as published, and architecture catalog access for LEED & IGBC.",
    features: [
      "LEED & IGBC exam overview & eligibility guides",
      "Green rating practice papers (as published)",
      "Architecture catalog & resource access",
    ],
    requirement_label: "Logged-in account",
    duration_options: [30, 90],
    price_label: "₹249 / 30d • ₹599 / 90d",
    is_active: true,
    sort_order: 3,
  },
  {
    key: "alert_daily",
    category: "alerts",
    title: "Daily Job Summary Alert",
    audience: "Students, Interns & Job Seekers",
    description: "Consolidated daily WhatsApp & Email job digest matching your preferred role and location.",
    features: [
      "Daily WhatsApp & Email job summary",
      "Filter by Role, Experience & City/State",
      "Direct apply links to live openings",
    ],
    requirement_label: "Logged-in + Verified WhatsApp or Email",
    duration_options: [7, 30],
    price_label: "₹49 / 7d • ₹99 / 30d",
    is_active: true,
    sort_order: 4,
  },
  {
    key: "alert_instant",
    category: "alerts",
    title: "Instant Job Alert",
    audience: "Active Job Seekers",
    description: "Instant WhatsApp & Email alert when matching architectural jobs are published.",
    features: [
      "Instant alert on new matching job posts",
      "Filter by Role, Experience & City/State",
      "Direct apply links before general digest",
    ],
    requirement_label: "Logged-in + Verified WhatsApp or Email",
    duration_options: [7, 30],
    price_label: "₹79 / 7d • ₹149 / 30d",
    is_active: true,
    sort_order: 5,
  },
  {
    key: "career_pro",
    category: "career",
    title: "Career Pro / VIP Directory Pass",
    audience: "Architects & Professionals",
    description: "VIP highlight on the Professionals directory along with Instant Job Alerts.",
    features: [
      "VIP badge & highlight on /professionals",
      "Instant Job Alerts included",
      "Higher visibility for your TI2A profile",
    ],
    requirement_label: "Logged-in + Profile details",
    duration_options: [30, 90],
    price_label: "₹299 / 30d • ₹799 / 90d",
    is_active: true,
    sort_order: 6,
  },
  {
    key: "employer_featured_job",
    category: "employer",
    title: "Featured Job Post",
    audience: "Hiring Studios & Employers",
    description: "Pin your job post to the top of /jobs and city/state pages with a Featured badge.",
    features: [
      "Pinned to top of /jobs & search results",
      "Featured badge & highlighted job card",
      "Valid for selected duration",
    ],
    requirement_label: "Logged-in + Active or submitted job post",
    duration_options: [7, 15, 30],
    price_label: "₹199 / 7d • ₹349 / 15d • ₹499 / 30d",
    is_active: true,
    sort_order: 7,
  },
  {
    key: "employer_quick_hire",
    category: "employer",
    title: "Quick Hire Bundle",
    audience: "Urgent Studio Hiring",
    description: "Featured Job placement on the homepage and job board, paired with candidate alerts.",
    features: [
      "Featured Job pinned on /jobs & Home",
      "Featured badge & highlighted card",
      "Highlighted to matching alert subscribers",
    ],
    requirement_label: "Logged-in + Approved job post",
    duration_options: [30],
    price_label: "₹699 / 30d",
    is_active: true,
    sort_order: 8,
  },
  {
    key: "employer_featured_company",
    category: "employer",
    title: "Featured Company (Studio Spotlight)",
    audience: "Architecture Firms & Design Practices",
    description: "Feature your studio on /companies and the homepage with a Featured badge.",
    features: [
      "Featured placement on /companies & Home",
      "Featured badge on your studio profile",
      "Direct link to your studio's open jobs",
    ],
    requirement_label: "Claimed & Verified Company profile",
    duration_options: [30, 90],
    price_label: "₹999 / 30d • ₹2,499 / 90d",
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
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-sky-400",
    badge: "bg-sky-50 text-sky-900 border-sky-200",
    iconBox: "bg-sky-600 text-white",
    button: "bg-sky-700 hover:bg-sky-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  exam_gate: {
    accentBar: "bg-indigo-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-indigo-400",
    badge: "bg-indigo-50 text-indigo-900 border-indigo-200",
    iconBox: "bg-indigo-600 text-white",
    button: "bg-indigo-700 hover:bg-indigo-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  exam_green: {
    accentBar: "bg-emerald-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-emerald-400",
    badge: "bg-emerald-50 text-emerald-900 border-emerald-200",
    iconBox: "bg-emerald-600 text-white",
    button: "bg-emerald-700 hover:bg-emerald-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  alert_daily: {
    accentBar: "bg-teal-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-teal-400",
    badge: "bg-teal-50 text-teal-900 border-teal-200",
    iconBox: "bg-teal-600 text-white",
    button: "bg-teal-700 hover:bg-teal-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  alert_instant: {
    accentBar: "bg-violet-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-violet-400",
    badge: "bg-violet-50 text-violet-900 border-violet-200",
    iconBox: "bg-violet-600 text-white",
    button: "bg-violet-700 hover:bg-violet-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  career_pro: {
    accentBar: "bg-purple-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-purple-400",
    badge: "bg-purple-50 text-purple-900 border-purple-200",
    iconBox: "bg-purple-600 text-white",
    button: "bg-purple-700 hover:bg-purple-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  employer_featured_job: {
    accentBar: "bg-amber-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-amber-400",
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    iconBox: "bg-amber-600 text-white",
    button: "bg-amber-700 hover:bg-amber-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  employer_quick_hire: {
    accentBar: "bg-orange-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-orange-400",
    badge: "bg-orange-50 text-orange-900 border-orange-200",
    iconBox: "bg-orange-600 text-white",
    button: "bg-orange-700 hover:bg-orange-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
  },
  employer_featured_company: {
    accentBar: "bg-rose-600",
    cardBg: "bg-white",
    cardBorder: "border-slate-200 hover:border-rose-400",
    badge: "bg-rose-50 text-rose-900 border-rose-200",
    iconBox: "bg-rose-600 text-white",
    button: "bg-rose-700 hover:bg-rose-800 text-white",
    stripBg: "bg-slate-50 border-slate-200",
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
