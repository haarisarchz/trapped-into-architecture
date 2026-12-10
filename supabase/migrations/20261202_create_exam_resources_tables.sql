-- Exam Resources, Syllabus, PYQs, Grounded Questions & Entitlements Schema
-- Migration: 20261202_create_exam_resources_tables.sql
-- Keeps existing `quizzes` and `quiz_questions` tables completely untouched.

-- 1. Exam Resources (Core Guide & Metadata)
CREATE TABLE IF NOT EXISTS exam_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,                           -- e.g. 'nata', 'gate-ar', 'igbc-ap', 'leed-ga'
  title TEXT NOT NULL,                                 -- e.g. 'NATA (National Aptitude Test in Architecture)'
  short_name TEXT NOT NULL,                            -- e.g. 'NATA', 'GATE AR'
  category TEXT NOT NULL DEFAULT 'ug_entrance',        -- 'ug_entrance' | 'pg_entrance' | 'green_rating'
  status TEXT NOT NULL DEFAULT 'draft',                -- 'draft' | 'qa_review' | 'published'
  version_label TEXT NOT NULL DEFAULT '2026',          -- e.g. 'NATA 2026', 'GATE AR 2026'
  conducting_body TEXT,                                -- e.g. 'Council of Architecture (COA)'
  official_urls JSONB NOT NULL DEFAULT '[]'::jsonb,    -- [{ label, url }]
  what_is_it TEXT DEFAULT '',                          -- Markdown: Overview & purpose
  history TEXT DEFAULT '',                             -- Markdown: Evolution & format history
  benefits TEXT DEFAULT '',                            -- Markdown: Career, admissions, scholarships
  eligibility TEXT DEFAULT '',                         -- Markdown: Who can write
  rules_and_regulations TEXT DEFAULT '',               -- Markdown: Attempts, validity, marking, exam-day rules
  exam_pattern_json JSONB NOT NULL DEFAULT '{}'::jsonb,-- { mode, duration_mins, total_marks, negative_marking, sections: [] }
  is_featured BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Hierarchical Syllabus Nodes (Section -> Module -> Topic)
CREATE TABLE IF NOT EXISTS exam_syllabus_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exam_resources(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES exam_syllabus_nodes(id) ON DELETE CASCADE,
  node_type TEXT NOT NULL DEFAULT 'topic',             -- 'section' | 'module' | 'topic'
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  weightage_pct NUMERIC(5,2),                          -- Estimated exam weightage %
  key_concepts JSONB NOT NULL DEFAULT '[]'::jsonb,     -- Array of key concept strings
  study_notes TEXT DEFAULT '',                         -- Markdown: What to study & tips
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Official Source Chunks (Ground-truth lineage for 90%+ AI accuracy)
CREATE TABLE IF NOT EXISTS exam_source_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exam_resources(id) ON DELETE CASCADE,
  source_title TEXT NOT NULL,                          -- e.g. 'NATA 2026 Information Brochure'
  source_url TEXT,
  version_year TEXT NOT NULL DEFAULT '2026',
  section_tag TEXT NOT NULL DEFAULT 'general',
  chunk_index INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exam_id, content_hash)
);

-- 4. Previous Year Question Papers (PYQ Archive)
CREATE TABLE IF NOT EXISTS exam_pyq_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exam_resources(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  shift_label TEXT DEFAULT 'Main',                     -- e.g. 'Session 1', 'Set A', 'Main'
  title TEXT NOT NULL,
  paper_url TEXT,
  answer_key_url TEXT,
  total_questions INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Exam Questions Bank (Grounded MCQs, MSQs, NATs, Spatial SVGs)
CREATE TABLE IF NOT EXISTS exam_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exam_resources(id) ON DELETE CASCADE,
  syllabus_node_id UUID REFERENCES exam_syllabus_nodes(id) ON DELETE SET NULL,
  source_chunk_id UUID REFERENCES exam_source_chunks(id) ON DELETE SET NULL,
  pyq_paper_id UUID REFERENCES exam_pyq_papers(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL DEFAULT 'ai_grounded',     -- 'official_pyq' | 'ai_grounded' | 'spatial_svg' | 'manual'
  question_type TEXT NOT NULL DEFAULT 'mcq',           -- 'mcq' | 'msq' | 'nat' | 'spatial_svg'
  stem TEXT NOT NULL,
  svg_spec TEXT,                                       -- Inline SVG or parametric spec for spatial questions
  media_url TEXT,
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,     -- [{ id: 'A', text: '...' }]
  answer_json JSONB NOT NULL DEFAULT '{}'::jsonb,      -- { correct: 'A' } | { correct_set: ['A','C'] } | { min: 24.5, max: 25.5, exact: 25 }
  explanation_md TEXT NOT NULL DEFAULT '',
  marks NUMERIC(5,2) NOT NULL DEFAULT 1,
  negative_marks NUMERIC(5,2) NOT NULL DEFAULT 0,
  difficulty TEXT NOT NULL DEFAULT 'medium',           -- 'easy' | 'medium' | 'hard'
  access_tier TEXT NOT NULL DEFAULT 'free',            -- 'free' | 'paid'
  verification_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'verified' | 'rejected' | 'flagged'
  verification_notes TEXT DEFAULT '',
  content_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exam_id, content_hash)
);

-- 6. User Entitlements (Supports Per-Exam Passes, Bundles, & All-Access Pro)
CREATE TABLE IF NOT EXISTS exam_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL DEFAULT 'single_exam',           -- 'all_access' | 'single_exam' | 'bundle'
  exam_id UUID REFERENCES exam_resources(id) ON DELETE CASCADE,
  plan_label TEXT NOT NULL DEFAULT 'Exam Pass',
  status TEXT NOT NULL DEFAULT 'active',               -- 'active' | 'expired' | 'cancelled'
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  payment_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Practice Attempts & Analytics
CREATE TABLE IF NOT EXISTS exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exam_resources(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  mode TEXT NOT NULL DEFAULT 'topic_practice',         -- 'topic_practice' | 'pyq' | 'mock_test'
  score NUMERIC(6,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_exam_resources_slug ON exam_resources(slug);
CREATE INDEX IF NOT EXISTS idx_exam_resources_status ON exam_resources(status);
CREATE INDEX IF NOT EXISTS idx_exam_syllabus_exam ON exam_syllabus_nodes(exam_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_exam_source_chunks_exam ON exam_source_chunks(exam_id, section_tag);
CREATE INDEX IF NOT EXISTS idx_exam_pyq_exam_year ON exam_pyq_papers(exam_id, year DESC);
CREATE INDEX IF NOT EXISTS idx_exam_questions_lookup ON exam_questions(exam_id, syllabus_node_id, access_tier, verification_status);
CREATE INDEX IF NOT EXISTS idx_exam_entitlements_user ON exam_entitlements(user_id, status);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_exam_user ON exam_attempts(exam_id, user_id);

-- Row Level Security
ALTER TABLE exam_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_syllabus_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_source_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_pyq_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_attempts ENABLE ROW LEVEL SECURITY;

-- Policies (Aligned with existing admin pattern; tighten paid/admin mutations when service-role API routes are added)
DO $$
BEGIN
  DROP POLICY IF EXISTS "Exam resources read all" ON exam_resources;
  CREATE POLICY "Exam resources read all" ON exam_resources FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam resources manage" ON exam_resources;
  CREATE POLICY "Exam resources manage" ON exam_resources FOR ALL USING (true);

  DROP POLICY IF EXISTS "Exam syllabus read all" ON exam_syllabus_nodes;
  CREATE POLICY "Exam syllabus read all" ON exam_syllabus_nodes FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam syllabus manage" ON exam_syllabus_nodes;
  CREATE POLICY "Exam syllabus manage" ON exam_syllabus_nodes FOR ALL USING (true);

  DROP POLICY IF EXISTS "Exam source chunks read all" ON exam_source_chunks;
  CREATE POLICY "Exam source chunks read all" ON exam_source_chunks FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam source chunks manage" ON exam_source_chunks;
  CREATE POLICY "Exam source chunks manage" ON exam_source_chunks FOR ALL USING (true);

  DROP POLICY IF EXISTS "Exam PYQ read all" ON exam_pyq_papers;
  CREATE POLICY "Exam PYQ read all" ON exam_pyq_papers FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam PYQ manage" ON exam_pyq_papers;
  CREATE POLICY "Exam PYQ manage" ON exam_pyq_papers FOR ALL USING (true);

  DROP POLICY IF EXISTS "Exam questions read all" ON exam_questions;
  CREATE POLICY "Exam questions read all" ON exam_questions FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam questions manage" ON exam_questions;
  CREATE POLICY "Exam questions manage" ON exam_questions FOR ALL USING (true);

  DROP POLICY IF EXISTS "Users read own entitlements" ON exam_entitlements;
  CREATE POLICY "Users read own entitlements" ON exam_entitlements FOR SELECT USING (auth.uid() = user_id);
  DROP POLICY IF EXISTS "Manage entitlements" ON exam_entitlements;
  CREATE POLICY "Manage entitlements" ON exam_entitlements FOR ALL USING (true);

  DROP POLICY IF EXISTS "Exam attempts insert" ON exam_attempts;
  CREATE POLICY "Exam attempts insert" ON exam_attempts FOR INSERT WITH CHECK (true);
  DROP POLICY IF EXISTS "Exam attempts read" ON exam_attempts;
  CREATE POLICY "Exam attempts read" ON exam_attempts FOR SELECT USING (true);
END $$;
