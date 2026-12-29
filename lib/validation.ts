export const FIRM_WORD_REGEX =
  /\b(architects|studios?|associates|consultants?|consultancy|interiors?|designers?|designs?|firms?|company|llp|pvt|ltd|inc)\b/i;

export const FIRM_USERNAME_REGEX =
  /(architects|studios?|associates|consultants?|consultancy|interiors?|designers?|designs?|firms?|company|llp|pvt|ltd)/i;

export function hasFirmKeywordInFullName(name: string): boolean {
  return FIRM_WORD_REGEX.test((name || "").trim());
}

export function hasFirmKeywordInUsername(username: string): boolean {
  return FIRM_USERNAME_REGEX.test((username || "").trim());
}

export const FIRM_FULL_NAME_ERROR =
  "Please enter your personal full name (e.g., Rahul Sharma), not your studio or firm name. You can register or claim your studio separately after logging in.";

export const FIRM_USERNAME_ERROR =
  "Please choose a personal username, not a studio or firm name. You can register or claim your studio separately after logging in.";
