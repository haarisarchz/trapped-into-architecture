export function validatePhoneNumber(raw: string): { valid: boolean; message?: string } {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { valid: true }; // optional fields handled by required check

  const digits = trimmed.replace(/\D/g, "");
  const hasPlus = trimmed.startsWith("+");

  // India: +91XXXXXXXXXX or 10-digit local number
  if (!hasPlus || trimmed.startsWith("+91")) {
    const local = trimmed.startsWith("+91") ? digits.slice(2) : digits;
    if (local.length !== 10) {
      return {
        valid: false,
        message: "Please enter a valid 10-digit Indian mobile/WhatsApp number.",
      };
    }
    return { valid: true };
  }

  // International numbers with other country codes: 7 to 15 digits
  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      message: "Please enter a valid international phone number (7–15 digits).",
    };
  }

  return { valid: true };
}
