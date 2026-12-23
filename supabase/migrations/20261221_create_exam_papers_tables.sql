-- Structured Mock Papers & Section-Wise Papers Schema
-- Migration: 20261221_create_exam_papers_tables.sql

CREATE TABLE IF NOT EXISTS exam_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES exam_resources(id) ON DELETE CASCADE,
  syllabus_node_id UUID REFERENCES exam_syllabus_nodes(id) ON DELETE SET NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  paper_type TEXT NOT NULL DEFAULT 'full_mock', -- 'full_mock' | 'section_paper'
  access_tier TEXT NOT NULL DEFAULT 'free_registered', -- 'free_guest' | 'free_registered' | 'paid'
  duration_mins INTEGER NOT NULL DEFAULT 90,
  total_marks NUMERIC(6,2) NOT NULL DEFAULT 120,
  question_count INTEGER NOT NULL DEFAULT 50,
  price_inr INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exam_id, slug)
);

CREATE TABLE IF NOT EXISTS exam_paper_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES exam_papers(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 1,
  UNIQUE (paper_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_papers_exam ON exam_papers(exam_id, paper_type, sort_order);
CREATE INDEX IF NOT EXISTS idx_exam_paper_qs ON exam_paper_questions(paper_id, order_index);

ALTER TABLE exam_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_paper_questions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Exam papers read all" ON exam_papers;
  CREATE POLICY "Exam papers read all" ON exam_papers FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam papers manage" ON exam_papers;
  CREATE POLICY "Exam papers manage" ON exam_papers FOR ALL USING (true);

  DROP POLICY IF EXISTS "Exam paper qs read all" ON exam_paper_questions;
  CREATE POLICY "Exam paper qs read all" ON exam_paper_questions FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Exam paper qs manage" ON exam_paper_questions;
  CREATE POLICY "Exam paper qs manage" ON exam_paper_questions FOR ALL USING (true);
END $$;
