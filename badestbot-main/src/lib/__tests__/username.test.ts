import { describe, expect, it } from "vitest";
import { emailToUsername, normalizeUsername, usernameToEmail } from "@/lib/username";

describe("username mapping", () => {
  it("normalizes case and whitespace", () => {
    expect(normalizeUsername("  Admin ")).toBe("admin");
  });

  it("rejects invalid usernames", () => {
    expect(() => normalizeUsername("ab")).toThrow();
    expect(() => normalizeUsername("bad user")).toThrow();
    expect(() => normalizeUsername("a".repeat(33))).toThrow();
  });

  it("converts usernames to internal emails", () => {
    expect(usernameToEmail("Kazeem")).toBe("kazeem@badbot.local");
    expect(usernameToEmail("someone@badbot.local")).toBe("someone@badbot.local");
  });

  it("round-trips back to a username", () => {
    expect(emailToUsername(usernameToEmail("admin"))).toBe("admin");
    expect(emailToUsername("other@example.com")).toBe("other@example.com");
  });
});
