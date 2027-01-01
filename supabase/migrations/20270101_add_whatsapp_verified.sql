-- Add separate WhatsApp verification tracking column on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_verified BOOLEAN DEFAULT FALSE;

-- Preserve existing verified users whose WhatsApp matches their verified phone (or had no separate WhatsApp)
UPDATE public.profiles
SET whatsapp_verified = TRUE
WHERE phone_verified = TRUE
  AND (
    whatsapp_same_as_phone IS DISTINCT FROM FALSE
    OR whatsapp_number IS NULL
    OR whatsapp_number = ''
    OR whatsapp_number = phone
  );
