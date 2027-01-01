-- TI2A Architecture Micro-Challenge Engine & Social Content Studio
-- Phase 1 Migration: Completely separate from existing 7 main quizzes & architecture_catalog

CREATE TABLE IF NOT EXISTS public.micro_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  building_id UUID REFERENCES public.architecture_catalog(id) ON DELETE SET NULL,
  building_name TEXT NOT NULL,
  activity_type TEXT NOT NULL, -- 'sliding_puzzle' | 'guess_building' | 'guess_architect' | 'style_match' | 'plan_recognition'
  status TEXT NOT NULL DEFAULT 'draft', -- 'draft' | 'approved' | 'published' | 'archived'
  scheduled_for DATE,
  difficulty TEXT NOT NULL DEFAULT 'medium', -- 'easy' | 'medium' | 'hard'
  stage1_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  stage2_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  social_copy JSONB NOT NULL DEFAULT '{}'::jsonb,
  reveal_published_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.micro_challenge_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.micro_challenges(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  source_channel TEXT DEFAULT 'direct',
  completed BOOLEAN NOT NULL DEFAULT false,
  is_correct BOOLEAN,
  moves_used INTEGER DEFAULT 0,
  time_taken_seconds INTEGER DEFAULT 0,
  score INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_micro_challenges_status ON public.micro_challenges(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_micro_challenges_building ON public.micro_challenges(building_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_micro_challenge_attempts_challenge ON public.micro_challenge_attempts(challenge_id, created_at DESC);

ALTER TABLE public.micro_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.micro_challenge_attempts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can view published micro challenges" ON public.micro_challenges;
  CREATE POLICY "Public can view published micro challenges"
    ON public.micro_challenges FOR SELECT
    USING (status = 'published');

  DROP POLICY IF EXISTS "Anyone can insert micro challenge attempts" ON public.micro_challenge_attempts;
  CREATE POLICY "Anyone can insert micro challenge attempts"
    ON public.micro_challenge_attempts FOR INSERT
    WITH CHECK (true);

  DROP POLICY IF EXISTS "Anyone can view micro challenge attempts" ON public.micro_challenge_attempts;
  CREATE POLICY "Anyone can view micro challenge attempts"
    ON public.micro_challenge_attempts FOR SELECT
    USING (true);
END $$;
