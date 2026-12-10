-- Migration: Create detailed quiz_attempts and quiz_registration_funnel tables for Quiz & Player Analytics

-- 1. Granular Quiz Attempts (tracks every start, progress, drop-off, practice & challenge completion)
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_token TEXT UNIQUE NOT NULL,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  quiz_slug TEXT NOT NULL,
  quiz_title TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  player_type TEXT NOT NULL DEFAULT 'guest', -- 'registered' | 'guest'
  display_name TEXT,
  user_role TEXT DEFAULT 'guest',
  game_mode TEXT NOT NULL DEFAULT 'challenge', -- 'challenge' | 'practice'
  difficulty TEXT NOT NULL DEFAULT 'medium',
  total_questions INTEGER NOT NULL DEFAULT 20,
  questions_answered INTEGER NOT NULL DEFAULT 0,
  last_question_index INTEGER NOT NULL DEFAULT 1, -- 1-based furthest question reached
  score INTEGER DEFAULT 0,
  accuracy NUMERIC(5,1) DEFAULT 0,
  points INTEGER DEFAULT 0,
  clues_used INTEGER DEFAULT 0,
  time_taken_seconds INTEGER DEFAULT 0,
  timed_out BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'started', -- 'started' | 'completed' | 'abandoned'
  started_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_started_at ON public.quiz_attempts(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON public.quiz_attempts(quiz_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_status ON public.quiz_attempts(status);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_player_type ON public.quiz_attempts(player_type);

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can read quiz_attempts" ON public.quiz_attempts;
  CREATE POLICY "Public can read quiz_attempts" ON public.quiz_attempts FOR SELECT USING (true);

  DROP POLICY IF EXISTS "Anyone can insert quiz_attempts" ON public.quiz_attempts;
  CREATE POLICY "Anyone can insert quiz_attempts" ON public.quiz_attempts FOR INSERT WITH CHECK (true);

  DROP POLICY IF EXISTS "Anyone can update quiz_attempts" ON public.quiz_attempts;
  CREATE POLICY "Anyone can update quiz_attempts" ON public.quiz_attempts FOR UPDATE USING (true) WITH CHECK (true);
END $$;

-- 2. Quiz-to-Registration Funnel Tracking (tracks where quiz players entered registration & where they stopped)
CREATE TABLE IF NOT EXISTS public.quiz_registration_funnel (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  funnel_token TEXT UNIQUE NOT NULL,
  guest_session_id TEXT,
  quiz_slug TEXT,
  quiz_title TEXT,
  entry_source TEXT NOT NULL DEFAULT 'other', -- 'guest_gate_modal' | 'scorecard_claim' | 'scorecard_solutions' | 'quizzes_banner' | 'quiz_page_navbar' | 'other'
  highest_step TEXT NOT NULL DEFAULT 'prompt_shown', -- 'prompt_shown' | 'prompt_dismissed' | 'form_opened' | 'form_started' | 'validation_failed' | 'submit_clicked' | 'auth_failed' | 'account_created' | 'email_verified'
  completed BOOLEAN DEFAULT false,
  email_verified BOOLEAN DEFAULT false,
  scores_claimed BOOLEAN DEFAULT false,
  last_field_touched TEXT,
  drop_reason TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  registered_name TEXT,
  registered_email TEXT,
  profession TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_reg_funnel_created_at ON public.quiz_registration_funnel(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_reg_funnel_source ON public.quiz_registration_funnel(entry_source);
CREATE INDEX IF NOT EXISTS idx_quiz_reg_funnel_step ON public.quiz_registration_funnel(highest_step);

ALTER TABLE public.quiz_registration_funnel ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can read quiz_registration_funnel" ON public.quiz_registration_funnel;
  CREATE POLICY "Public can read quiz_registration_funnel" ON public.quiz_registration_funnel FOR SELECT USING (true);

  DROP POLICY IF EXISTS "Anyone can insert quiz_registration_funnel" ON public.quiz_registration_funnel;
  CREATE POLICY "Anyone can insert quiz_registration_funnel" ON public.quiz_registration_funnel FOR INSERT WITH CHECK (true);

  DROP POLICY IF EXISTS "Anyone can update quiz_registration_funnel" ON public.quiz_registration_funnel;
  CREATE POLICY "Anyone can update quiz_registration_funnel" ON public.quiz_registration_funnel FOR UPDATE USING (true) WITH CHECK (true);
END $$;
