-- ==============================================================================
-- Migration: Ensure INSERT RLS policies for companies, jobs & claim requests
-- Date: 10 December 2026
-- ==============================================================================

ALTER TABLE IF EXISTS public.companies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow company submissions" ON public.companies;
CREATE POLICY "Allow company submissions"
  ON public.companies
  FOR INSERT
  WITH CHECK (true);

ALTER TABLE IF EXISTS public.jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow job submissions" ON public.jobs;
CREATE POLICY "Allow job submissions"
  ON public.jobs
  FOR INSERT
  WITH CHECK (true);

ALTER TABLE IF EXISTS public.company_claim_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow claim submissions" ON public.company_claim_requests;
CREATE POLICY "Allow claim submissions"
  ON public.company_claim_requests
  FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view claim requests" ON public.company_claim_requests;
CREATE POLICY "Public can view claim requests"
  ON public.company_claim_requests
  FOR SELECT
  USING (true);
