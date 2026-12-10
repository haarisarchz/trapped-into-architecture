-- Migration: Allow Admins (CEO, Super_Admin, Admin, Job_Admin) to delete companies
-- Fixes silent 0-row deletes when rejecting studio submissions or permanently deleting companies

DROP POLICY IF EXISTS "Admins can delete companies" ON public.companies;
CREATE POLICY "Admins can delete companies"
  ON public.companies
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND lower(replace(replace(COALESCE(p.role, ''), '_', ''), ' ', '')) IN ('ceo', 'superadmin', 'admin', 'jobadmin')
    )
  );
