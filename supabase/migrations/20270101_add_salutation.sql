ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS salutation text DEFAULT 'Ar.';

UPDATE public.profiles
  SET salutation = 'Ar.'
  WHERE salutation IS NULL OR btrim(salutation) = '';
