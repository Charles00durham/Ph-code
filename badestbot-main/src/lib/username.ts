// Single source of truth for the username <-> internal email mapping.
export const USERNAME_DOMAIN = "badbot.local";

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

export const USERNAME_RULE_TEXT =
  "Username must be 3-32 characters (letters, numbers, dot, dash, underscore).";

/** Validates and normalizes a username, throwing on bad input. */
export function normalizeUsername(input: string): string {
  const username = input.trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) throw new Error(USERNAME_RULE_TEXT);
  return username;
}

/** Username (or already-qualified email) -> internal email address. */
export function usernameToEmail(input: string): string {
  const value = input.trim().toLowerCase();
  if (value.includes("@")) return value;
  return `${normalizeUsername(value)}@${USERNAME_DOMAIN}`;
}

/** Internal email address -> display username. */
export function emailToUsername(email: string): string {
  return (email ?? "").replace(new RegExp(`@${USERNAME_DOMAIN.replace(".", "\\.")}$`), "");
}
