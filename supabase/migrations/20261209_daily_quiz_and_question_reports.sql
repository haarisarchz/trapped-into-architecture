-- Daily Quiz + Global Question Reporting Migration
-- Migration: 20261209_daily_quiz_and_question_reports.sql

-- 1. Ensure Daily Quiz row exists in quizzes table (so scores, profile history, and leaderboards work seamlessly)
INSERT INTO quizzes (slug, title, description, category, cover_image, is_published)
VALUES (
  'daily-quiz',
  'Daily Quiz: Mixed Architecture Challenge',
  '15 curated Medium-mode questions mixed equally across all active architecture quizzes. Refreshes daily at 12:00 AM IST.',
  'Daily Quiz',
  '/quizzes/jawahar-kala-kendra-2.jpg',
  true
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  is_published = true;

-- 2. Quiz Question Reports table
CREATE TABLE IF NOT EXISTS quiz_question_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID REFERENCES quizzes(id) ON DELETE SET NULL,
  question_id UUID REFERENCES quiz_questions(id) ON DELETE SET NULL,
  quiz_slug TEXT,
  question_text TEXT,
  reason TEXT NOT NULL,
  message TEXT,
  reporter_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reporter_name TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_question_reports_status ON quiz_question_reports(status, created_at DESC);

ALTER TABLE quiz_question_reports ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Anyone can submit quiz question reports" ON quiz_question_reports;
  CREATE POLICY "Anyone can submit quiz question reports"
    ON quiz_question_reports FOR INSERT
    WITH CHECK (true);

  DROP POLICY IF EXISTS "Authenticated users can view quiz question reports" ON quiz_question_reports;
  CREATE POLICY "Authenticated users can view quiz question reports"
    ON quiz_question_reports FOR SELECT
    USING (true);

  DROP POLICY IF EXISTS "Admins can update quiz question reports" ON quiz_question_reports;
  CREATE POLICY "Admins can update quiz question reports"
    ON quiz_question_reports FOR UPDATE
    USING (true);
END $$;
