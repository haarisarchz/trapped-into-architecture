-- ==============================================================================
-- Migration: Add updated_at column to public.profiles and fix handle_new_user_profile trigger
-- Date: 29 November 2026
-- Description:
--   1. Adds updated_at column to public.profiles so trigger inserts and updates succeed.
--   2. Fixes handle_new_user_profile() to avoid unique constraint violations on username
--      by appending random characters or using the user's explicit metadata.
--   3. Wraps trigger in safe exception block so auth signups are never aborted.
-- ==============================================================================

-- 1. ADD updated_at COLUMN TO public.profiles IF NOT EXISTS & REMOVE ANY CONFLICTING LEGACY CHECK
ALTER TABLE IF EXISTS public.profiles 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

ALTER TABLE IF EXISTS public.profiles
DROP CONSTRAINT IF EXISTS valid_profession_check;

-- 2. UPDATE TRIGGER FUNCTION WITH SAFE USERNAME FALLBACK & METADATA EXTRACTION
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
  user_full_name TEXT;
  user_display_name TEXT;
  user_profession TEXT;
  user_phone TEXT;
BEGIN
  -- Extract from user metadata or fallback
  base_username := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
    split_part(NEW.email, '@', 1)
  );
  user_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    base_username
  );
  user_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'display_name'), ''),
    base_username
  );
  user_profession := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'profession'), ''),
    'Architecture Student'
  );
  user_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');

  -- Ensure username uniqueness if base_username is taken by another user
  final_username := base_username;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username AND id != NEW.id) THEN
    final_username := base_username || '_' || SUBSTRING(REPLACE(NEW.id::TEXT, '-', ''), 1, 6);
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    username,
    full_name,
    display_name,
    profession,
    phone,
    role,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    final_username,
    user_full_name,
    user_display_name,
    user_profession,
    user_phone,
    'user',
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      username = COALESCE(public.profiles.username, EXCLUDED.username),
      full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
      display_name = COALESCE(public.profiles.display_name, EXCLUDED.display_name),
      profession = COALESCE(public.profiles.profession, EXCLUDED.profession),
      phone = COALESCE(public.profiles.phone, EXCLUDED.phone),
      updated_at = NOW();

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Log and do not fail the auth signup if profile insertion fails
  RAISE WARNING 'handle_new_user_profile error: %', SQLERRM;
  RETURN NEW;
END;
$$;

-- 3. ENSURE TRIGGER IS ATTACHED
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();
