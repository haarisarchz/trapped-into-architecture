-- Web Push Subscriptions & Notification Preferences (supports both Guests & Registered Users)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  allow_quizzes BOOLEAN NOT NULL DEFAULT true,
  quiz_rate TEXT NOT NULL DEFAULT 'daily' CHECK (quiz_rate IN ('daily', 'weekly', 'off')),
  allow_jobs BOOLEAN NOT NULL DEFAULT false,
  job_rate TEXT NOT NULL DEFAULT 'daily' CHECK (job_rate IN ('daily', 'weekly', 'off')),
  preferred_quiz_hour_ist INTEGER NOT NULL DEFAULT 10,
  preferred_job_hour_ist INTEGER NOT NULL DEFAULT 19,
  user_agent TEXT,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_quiz_push_at TIMESTAMPTZ,
  last_job_push_at TIMESTAMPTZ,
  last_reg_nudge_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_active ON public.push_subscriptions(allow_quizzes, allow_jobs);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Service role / backend APIs manage push_subscriptions safely; allow users to read their own
DROP POLICY IF EXISTS "Users can view own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can view own push subscriptions"
  ON public.push_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
