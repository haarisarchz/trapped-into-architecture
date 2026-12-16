-- Migration: Universal Page-by-Page Attribution, Device/Source Telemetry, and NATA/Quiz Origin Tracking
-- Safe & idempotent: also ensures site_events and exam_attempts exist before adding page_visits and attribution columns.

-- 1. Granular Site Events
CREATE TABLE IF NOT EXISTS public.site_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_category TEXT NOT NULL,
  event_action TEXT NOT NULL DEFAULT 'click',
  event_label TEXT NOT NULL,
  source TEXT,
  target_path TEXT,
  page_path TEXT,
  visitor_type TEXT NOT NULL DEFAULT 'guest',
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.site_events
  ADD COLUMN IF NOT EXISTS event_category TEXT,
  ADD COLUMN IF NOT EXISTS event_action TEXT DEFAULT 'click',
  ADD COLUMN IF NOT EXISTS event_label TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT,
  ADD COLUMN IF NOT EXISTS target_path TEXT,
  ADD COLUMN IF NOT EXISTS page_path TEXT,
  ADD COLUMN IF NOT EXISTS visitor_type TEXT DEFAULT 'guest',
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS guest_session_id TEXT,
  ADD COLUMN IF NOT EXISTS meta JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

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

-- 2. Granular Exam / NATA Attempts (safe if an older exam_attempts table already exists from 20261202)
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_token TEXT UNIQUE,
  exam_slug TEXT,
  exam_title TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  player_type TEXT NOT NULL DEFAULT 'guest',
  display_name TEXT,
  user_role TEXT DEFAULT 'guest',
  mode TEXT NOT NULL DEFAULT 'mock',
  topic_category TEXT,
  total_questions INTEGER NOT NULL DEFAULT 0,
  questions_answered INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  accuracy NUMERIC(5,1) DEFAULT 0,
  time_taken_seconds INTEGER DEFAULT 0,
  timed_out BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'started',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS attempt_token TEXT,
  ADD COLUMN IF NOT EXISTS exam_slug TEXT,
  ADD COLUMN IF NOT EXISTS exam_title TEXT,
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS guest_session_id TEXT,
  ADD COLUMN IF NOT EXISTS player_type TEXT DEFAULT 'guest',
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS user_role TEXT DEFAULT 'guest',
  ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'mock',
  ADD COLUMN IF NOT EXISTS topic_category TEXT,
  ADD COLUMN IF NOT EXISTS total_questions INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS questions_answered INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS correct_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS accuracy NUMERIC(5,1) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS time_taken_seconds INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS timed_out BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'started',
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS origin_channel TEXT,
  ADD COLUMN IF NOT EXISTS referrer_domain TEXT,
  ADD COLUMN IF NOT EXISTS session_landing_path TEXT,
  ADD COLUMN IF NOT EXISTS previous_path TEXT,
  ADD COLUMN IF NOT EXISTS entry_trigger TEXT,
  ADD COLUMN IF NOT EXISTS device_type TEXT,
  ADD COLUMN IF NOT EXISTS browser_name TEXT,
  ADD COLUMN IF NOT EXISTS os_name TEXT,
  ADD COLUMN IF NOT EXISTS utm_source TEXT,
  ADD COLUMN IF NOT EXISTS utm_campaign TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'exam_attempts' AND column_name = 'exam_id'
  ) THEN
    ALTER TABLE public.exam_attempts ALTER COLUMN exam_id DROP NOT NULL;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_exam_attempts_attempt_token_unique ON public.exam_attempts(attempt_token);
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

-- 3. Add Source/Device Attribution Columns to quiz_attempts (safe if table already exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quiz_attempts'
  ) THEN
    ALTER TABLE public.quiz_attempts
      ADD COLUMN IF NOT EXISTS origin_channel TEXT,
      ADD COLUMN IF NOT EXISTS referrer_domain TEXT,
      ADD COLUMN IF NOT EXISTS session_landing_path TEXT,
      ADD COLUMN IF NOT EXISTS previous_path TEXT,
      ADD COLUMN IF NOT EXISTS entry_trigger TEXT,
      ADD COLUMN IF NOT EXISTS device_type TEXT,
      ADD COLUMN IF NOT EXISTS browser_name TEXT,
      ADD COLUMN IF NOT EXISTS os_name TEXT,
      ADD COLUMN IF NOT EXISTS utm_source TEXT,
      ADD COLUMN IF NOT EXISTS utm_campaign TEXT;
  END IF;
END $$;

-- 4. Universal Page Visits & Traffic Attribution Table (Who + Where From + How + Why + Which Area)
CREATE TABLE IF NOT EXISTS public.page_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  visitor_id TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  visitor_type TEXT NOT NULL DEFAULT 'guest', -- 'registered' | 'guest'
  visitor_name TEXT,
  user_profession TEXT,
  page_path TEXT NOT NULL,
  page_area TEXT NOT NULL,
  page_title TEXT,
  referrer_url TEXT,
  referrer_domain TEXT,
  origin_channel TEXT NOT NULL DEFAULT 'Direct / Typed URL',
  session_entry_channel TEXT,
  session_landing_path TEXT,
  previous_path TEXT,
  entry_trigger TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  device_type TEXT NOT NULL DEFAULT 'Mobile Phone',
  browser_name TEXT,
  os_name TEXT,
  is_entry_page BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_page_visits_created_at ON public.page_visits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_visits_area ON public.page_visits(page_area, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_visits_channel ON public.page_visits(origin_channel, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_visits_session ON public.page_visits(session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_page_visits_visitor ON public.page_visits(visitor_type, created_at DESC);

ALTER TABLE public.page_visits ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can read page_visits" ON public.page_visits;
  CREATE POLICY "Public can read page_visits" ON public.page_visits FOR SELECT USING (true);

  DROP POLICY IF EXISTS "Anyone can insert page_visits" ON public.page_visits;
  CREATE POLICY "Anyone can insert page_visits" ON public.page_visits FOR INSERT WITH CHECK (true);
END $$;
