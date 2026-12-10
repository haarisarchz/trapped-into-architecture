-- Migration: Add Featured Post support to jobs and companies
-- Supports timed expiry, Home Page locking, and optional filter-bypass pinning

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS featured_until TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS featured_home_locked BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS featured_ignore_filters BOOLEAN DEFAULT FALSE;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS featured_until TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS featured_home_locked BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS featured_ignore_filters BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_jobs_featured ON public.jobs(is_featured, featured_until) WHERE is_featured = TRUE;
CREATE INDEX IF NOT EXISTS idx_companies_featured ON public.companies(is_featured, featured_until) WHERE is_featured = TRUE;
