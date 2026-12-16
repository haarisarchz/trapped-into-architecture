-- Migration: Create granular site_events and exam_attempts tables for Site Inspection & NATA/Exam Analytics

-- 1. Granular Site Events (tracks Navbar, Footer, Homepage CTAs, Portfolio Outbound, Register Practice, Institutions, Landmarks, Contact Services, Chat)
CREATE TABLE IF NOT EXISTS public.site_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_category TEXT NOT NULL, -- 'nav' | 'footer' | 'home_cta' | 'outbound' | 'register_practice' | 'claim_studio' | 'institutions' | 'landmarks' | 'exam_ui' | 'company_profile' | 'contact_service' | 'chat' | 'job_action' | 'community'
  event_action TEXT NOT NULL DEFAULT 'click', -- 'click' | 'view' | 'filter' | 'compare_add' | 'gate_blocked' | 'submit' | 'verified' | 'tab_switch' | 'favorite'
  event_label TEXT NOT NULL,
  source TEXT,
  target_path TEXT,
  page_path TEXT,
  visitor_type TEXT NOT NULL DEFAULT 'guest', -- 'registered' | 'guest'
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_events_created_at ON public.site_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_events_category ON public.site_events(event_category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_events_label ON public.site_events(event_label);

ALTER TABLE public.site_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can read site_events" ON public.site_events;
  CREATE POLICY "Public can read site_events" ON public.site_events FOR SELECT USING (true);

  DROP POLICY IF EXISTS "Anyone can insert site_events" ON public.site_events;
  CREATE POLICY "Anyone can insert site_events" ON public.site_events FOR INSERT WITH CHECK (true);
END $$;

-- 2. Granular Exam / NATA Attempts (mirrors quiz_attempts for Topic Practice & Timed Mock Tests)
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_token TEXT UNIQUE NOT NULL,
  exam_slug TEXT NOT NULL,
  exam_title TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  player_type TEXT NOT NULL DEFAULT 'guest', -- 'registered' | 'guest'
  display_name TEXT,
  user_role TEXT DEFAULT 'guest',
  mode TEXT NOT NULL DEFAULT 'mock', -- 'mock' | 'topic'
  topic_category TEXT,
  total_questions INTEGER NOT NULL DEFAULT 0,
  questions_answered INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  accuracy NUMERIC(5,1) DEFAULT 0,
  time_taken_seconds INTEGER DEFAULT 0,
  timed_out BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'started', -- 'started' | 'completed' | 'abandoned'
  started_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_exam_attempts_started_at ON public.exam_attempts(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_slug ON public.exam_attempts(exam_slug, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_status ON public.exam_attempts(status);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_player_type ON public.exam_attempts(player_type);

ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can read exam_attempts" ON public.exam_attempts;
  CREATE POLICY "Public can read exam_attempts" ON public.exam_attempts FOR SELECT USING (true);

  DROP POLICY IF EXISTS "Anyone can insert exam_attempts" ON public.exam_attempts;
  CREATE POLICY "Anyone can insert exam_attempts" ON public.exam_attempts FOR INSERT WITH CHECK (true);

  DROP POLICY IF EXISTS "Anyone can update exam_attempts" ON public.exam_attempts;
  CREATE POLICY "Anyone can update exam_attempts" ON public.exam_attempts FOR UPDATE USING (true) WITH CHECK (true);
END $$;
