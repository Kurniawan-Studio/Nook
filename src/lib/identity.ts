/**
 * Learner identity.
 *
 * Learners never deal with email addresses. They pick a name and a 6-digit
 * PIN. Supabase still owns sessions, tokens and Row Level Security — the name
 * is simply mapped to an internal address that no mail is ever sent to, so
 * the machinery stays invisible to the person using the product.
 */

export const PIN_LENGTH = 6;
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;

const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;
const PIN_PATTERN = /^\d{6}$/;

/** Internal mailbox that keeps Supabase happy without exposing an inbox. */
const INTERNAL_DOMAIN = "users.nook.local";

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export function isValidUsername(value: string) {
  return (
    value.length >= USERNAME_MIN_LENGTH &&
    value.length <= USERNAME_MAX_LENGTH &&
    USERNAME_PATTERN.test(value)
  );
}

export function isValidPin(value: string) {
  return PIN_PATTERN.test(value);
}

export function usernameToEmail(username: string) {
  return `nook.${username}@${INTERNAL_DOMAIN}`;
}

export function usernameFromEmail(email: string | null | undefined) {
  if (!email) return null;
  const [local] = email.split("@");
  if (!local?.startsWith("nook.")) return null;
  return local.slice("nook.".length);
}

export const identityMessages = {
  username: `Use ${USERNAME_MIN_LENGTH}–${USERNAME_MAX_LENGTH} letters, numbers, dots or dashes.`,
  pin: `Your PIN is exactly ${PIN_LENGTH} digits.`,
  taken: "That name is already taken. Try another one.",
  mismatch: "That name and PIN don't match. Try again, or create an account.",
};
