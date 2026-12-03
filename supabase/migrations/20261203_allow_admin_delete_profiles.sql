-- ==============================================================================
-- Migration: Allow CEO / Super Admin to permanently delete user profiles
-- Date: 3 December 2026
-- Description:
--   1. Adds a DELETE RLS policy on public.profiles for CEO / Super Admin users.
--   2. Adds a SECURITY DEFINER helper RPC `admin_delete_user_profile` to safely
--      unlink foreign keys and remove a user profile.
-- ==============================================================================

-- 1. DELETE RLS Policy on public.profiles for CEO / Super Admin
DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles"
  ON public.profiles
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND lower(replace(replace(COALESCE(p.role, ''), '_', ''), ' ', '')) IN ('ceo', 'superadmin', 'admin')
    )
  );

-- 2. RPC helper to safely unlink references and delete profile
CREATE OR REPLACE FUNCTION public.admin_delete_user_profile(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
  deleted_count INTEGER;
BEGIN
  -- Verify caller is CEO / Super Admin
  SELECT lower(replace(replace(COALESCE(role, ''), '_', ''), ' ', ''))
  INTO caller_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF caller_role IS NULL OR caller_role NOT IN ('ceo', 'superadmin', 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Only CEO or Super Admin can delete user accounts.';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot delete your own account.';
  END IF;

  -- Unlink / clean up related records safely
  UPDATE public.jobs SET author_id = NULL WHERE author_id = target_user_id;
  UPDATE public.companies SET created_by = NULL WHERE created_by = target_user_id;
  UPDATE public.companies SET updated_by = NULL WHERE updated_by = target_user_id;
  UPDATE public.companies SET claimed_by = NULL, is_claimed = false WHERE claimed_by = target_user_id;
  UPDATE public.company_claim_requests SET reviewed_by = NULL WHERE reviewed_by = target_user_id;
  DELETE FROM public.company_claim_requests WHERE user_id = target_user_id;
  DELETE FROM public.saved_jobs WHERE user_id = target_user_id;
  DELETE FROM public.favorite_companies WHERE user_id = target_user_id;
  DELETE FROM public.profile_likes WHERE user_id = target_user_id OR profile_id = target_user_id;
  DELETE FROM public.candidate_education WHERE user_id = target_user_id;
  DELETE FROM public.candidate_experience WHERE user_id = target_user_id;

  DELETE FROM public.profiles WHERE id = target_user_id;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  RETURN deleted_count > 0;
END;
$$;
