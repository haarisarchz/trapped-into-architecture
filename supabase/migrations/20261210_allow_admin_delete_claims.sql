-- Migration: Allow Admins (CEO, Super_Admin, Admin, Job_Admin) to delete company claim requests

DROP POLICY IF EXISTS "Admins can delete claim requests" ON public.company_claim_requests;
CREATE POLICY "Admins can delete claim requests"
  ON public.company_claim_requests
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND lower(replace(replace(COALESCE(p.role, ''), '_', ''), ' ', '')) IN ('ceo', 'superadmin', 'admin', 'jobadmin')
    )
  );
