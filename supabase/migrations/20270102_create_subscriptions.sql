-- Subscription Plans & User Subscriptions System
-- Run this in Supabase SQL Editor if not already applied.

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  key TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('exams', 'alerts', 'career', 'employer')),
  title TEXT NOT NULL,
  audience TEXT NOT NULL,
  description TEXT NOT NULL,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  requirement_label TEXT NOT NULL DEFAULT 'Logged-in account',
  duration_options JSONB NOT NULL DEFAULT '[30]'::jsonb,
  price_label TEXT NOT NULL DEFAULT 'Pricing TBD',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name TEXT,
  user_email TEXT,
  user_phone TEXT,
  plan_key TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('exams', 'alerts', 'career', 'employer')),
  plan_title TEXT NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 30,
  amount_inr INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'cancelled')),
  target_job_id UUID,
  target_company_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  activated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_id ON public.user_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_category_status ON public.user_subscriptions(category, status);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_expires_at ON public.user_subscriptions(expires_at);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'subscription_plans' AND policyname = 'Public read subscription plans'
  ) THEN
    CREATE POLICY "Public read subscription plans" ON public.subscription_plans FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_subscriptions' AND policyname = 'Users view own subscriptions'
  ) THEN
    CREATE POLICY "Users view own subscriptions" ON public.user_subscriptions FOR SELECT USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_subscriptions' AND policyname = 'Users insert own subscriptions'
  ) THEN
    CREATE POLICY "Users insert own subscriptions" ON public.user_subscriptions FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
  END IF;
END $$;

INSERT INTO public.subscription_plans (
  key, category, title, audience, description, features, requirement_label, duration_options, price_label, is_active, sort_order
) VALUES
  (
    'exam_nata',
    'exams',
    'NATA Entrance Pass',
    'School Students (Class 11 & 12)',
    'Structured mock tests, visual spatial drills, landmark flashcards & drawing guides for B.Arch entrance.',
    '["Full-length timed NATA mock tests", "Architectural awareness & landmark flashcards", "Drawing & visual proportion study guides", "Weekly streak & rank tracking"]'::jsonb,
    'Logged-in account',
    '[30, 90]'::jsonb,
    'Pricing TBD',
    true,
    1
  ),
  (
    'exam_gate',
    'exams',
    'GATE AR Mastery Pass',
    'Final-Year UG & B.Arch Graduates',
    'Previous-year GATE Architecture solved papers, subject-wise timed quizzes, and formula revision sheets.',
    '["GATE AR previous-year mock series", "Urban design, services, climatology & codes quizzes", "NBC / IS code quick-revision sheets", "Topic-wise accuracy analytics"]'::jsonb,
    'Logged-in account',
    '[30, 180]'::jsonb,
    'Pricing TBD',
    true,
    2
  ),
  (
    'exam_green',
    'exams',
    'Green Building Pass (LEED GA & IGBC)',
    'UG Students & Working Professionals',
    'Practice exams, credit-category flashcards, and sustainability standards prep for green building credentials.',
    '["LEED GA & IGBC AP practice quizzes", "Credit-category & threshold flashcards", "ASHRAE, ECBC & GRIHA summary sheets", "Verified Sustainability Prep profile record"]'::jsonb,
    'Logged-in account',
    '[30, 90]'::jsonb,
    'Pricing TBD',
    true,
    3
  ),
  (
    'alert_daily',
    'alerts',
    'Daily Job Summary Alert',
    'Students, Interns & Job Seekers',
    'One consolidated evening WhatsApp & Email digest matching your role, experience, and preferred cities.',
    '["1 consolidated message daily at 7:00 PM", "Custom Role, Experience & City/State filters", "Direct 1-tap apply links inside WhatsApp", "Email backup digest included"]'::jsonb,
    'Logged-in + Verified WhatsApp or Email',
    '[7, 30]'::jsonb,
    'Pricing TBD',
    true,
    4
  ),
  (
    'alert_instant',
    'alerts',
    'Instant Job Alert',
    'Active Job Seekers',
    'Real-time WhatsApp alert the exact minute a matching job is published—apply before the crowd.',
    '["Instant WhatsApp dispatch on job publish", "Up to 3 custom role/city filter sets", "Early-bird advantage for top studios", "Priority email notification"]'::jsonb,
    'Logged-in + Verified WhatsApp or Email',
    '[7, 30]'::jsonb,
    'Pricing TBD',
    true,
    5
  ),
  (
    'career_pro',
    'career',
    'Career Pro / VIP Directory Pass',
    'Architects, Freelancers & BIM Specialists',
    'Priority highlight on the Professionals directory plus Instant Job Alerts included automatically.',
    '["Priority / VIP highlight on /professionals", "Instant Job Alerts included", "Featured portfolio badge on applications", "Higher visibility to hiring studios"]'::jsonb,
    'Logged-in + Portfolio / Profile details',
    '[30, 90]'::jsonb,
    'Pricing TBD',
    true,
    6
  ),
  (
    'employer_featured_job',
    'employer',
    'Featured Job Post',
    'Hiring Studios & Employers',
    'Pin your job opening to the top of /jobs and city/state pages with a Featured badge.',
    '["Pinned at top of /jobs & city SEO pages", "Distinct Featured badge & highlighted card", "Included in Daily WhatsApp Digests", "Priority placement in Fortnightly Briefing"]'::jsonb,
    'Logged-in + Active or submitted job post',
    '[7, 15, 30]'::jsonb,
    'Pricing TBD',
    true,
    7
  ),
  (
    'employer_quick_hire',
    'employer',
    'Quick Hire Bundle',
    'Urgent Studio Hiring',
    'Featured Job placement combined with a direct WhatsApp broadcast to matching job-alert subscribers.',
    '["30-Day Featured Job pinning", "Direct WhatsApp broadcast to matching candidates", "Homepage Featured slot lock", "Fast-track applicant reach"]'::jsonb,
    'Logged-in + Approved job post',
    '[30]'::jsonb,
    'Pricing TBD',
    true,
    8
  ),
  (
    'employer_featured_company',
    'employer',
    'Featured Company (Studio Spotlight)',
    'Architecture Firms & Design Practices',
    'Featured Studio badge, top directory placement on /companies, homepage spotlight & featured job slots.',
    '["Featured Studio badge & top /companies placement", "Homepage spotlight banner with studio logo", "Up to 3 Featured Job slots during plan", "Highlighted firm profile in Job Digests"]'::jsonb,
    'Claimed & Verified Company profile',
    '[30, 90]'::jsonb,
    'Pricing TBD',
    true,
    9
  )
ON CONFLICT (key) DO NOTHING;
