UPDATE public.profiles
SET
  salutation = CASE
    WHEN full_name ~* '^dr(\.|\s)' THEN 'Dr.'
    WHEN full_name ~* '^prof(\.|\s)' THEN 'Prof.'
    WHEN full_name ~* '^er(\.|\s)' THEN 'Er.'
    WHEN full_name ~* '^mrs(\.|\s)' THEN 'Mrs.'
    WHEN full_name ~* '^ms(\.|\s)' THEN 'Ms.'
    WHEN full_name ~* '^mr(\.|\s)' THEN 'Mr.'
    ELSE 'Ar.'
  END,
  full_name = btrim(
    regexp_replace(
      full_name,
      '^(ar|dr|prof|er|mrs|ms|mr)(\.\s*|\s+)',
      '',
      'i'
    )
  )
WHERE full_name ~* '^(ar|dr|prof|er|mrs|ms|mr)(\.\s*|\s+)';
