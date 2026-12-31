import { describe, expect, it } from "vitest";
import {
  bip39Mnemonic,
  entropyBytesFor,
  entropyToMnemonic,
  isWordCount,
  pickWords,
  pickWordsBulk,
  validateMnemonic,
} from "@/lib/bip39";
import { WORDS } from "@/data/words";

describe("wordlist", () => {
  it("is the 2048-word BIP-39 list with unique entries", () => {
    expect(WORDS).toHaveLength(2048);
    expect(new Set(WORDS).size).toBe(2048);
  });
});

describe("entropyToMnemonic", () => {
  it("matches the official all-zero 128-bit vector", async () => {
    const words = await entropyToMnemonic(new Uint8Array(16));
    expect(words.join(" ")).toBe(
      "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about",
    );
  });

  it("matches the official all-zero 256-bit vector", async () => {
    const words = await entropyToMnemonic(new Uint8Array(32));
    expect(words).toHaveLength(24);
    expect(words[23]).toBe("art");
  });

  it("maps 0xff entropy to the documented vector", async () => {
    const entropy = new Uint8Array(16).fill(0xff);
    const words = await entropyToMnemonic(entropy);
    expect(words.join(" ")).toBe("zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong");
  });
});

describe("bip39Mnemonic", () => {
  it("returns 12 in-wordlist words with a valid checksum", async () => {
    const words = await bip39Mnemonic(12);
    expect(words).toHaveLength(12);
    expect(words.every((w) => WORDS.includes(w))).toBe(true);
    expect(await validateMnemonic(words)).toEqual({ valid: true });
  });

  it("returns 24 words for the 256-bit option", async () => {
    const words = await bip39Mnemonic(24);
    expect(words).toHaveLength(24);
    expect(await validateMnemonic(words)).toEqual({ valid: true });
  });

  it("produces different phrases across calls", async () => {
    const a = (await bip39Mnemonic(12)).join(" ");
    const b = (await bip39Mnemonic(12)).join(" ");
    expect(a).not.toBe(b);
  });
});

describe("validateMnemonic", () => {
  it("rejects wrong word counts", async () => {
    expect(await validateMnemonic(["abandon", "ability"])).toMatchObject({ valid: false });
  });

  it("rejects unknown words", async () => {
    const words = await bip39Mnemonic(12);
    words[0] = "notaword";
    const res = await validateMnemonic(words);
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.reason).toContain("notaword");
  });

  it("rejects a bad checksum", async () => {
    const words = await bip39Mnemonic(12);
    // Swapping the last word invalidates the checksum bits.
    words[11] = words[11] === "zoo" ? "zone" : "zoo";
    const res = await validateMnemonic(words);
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.reason).toContain("Checksum");
  });
});

describe("helpers", () => {
  it("maps word counts to entropy sizes", () => {
    expect(entropyBytesFor(12)).toBe(16);
    expect(entropyBytesFor(24)).toBe(32);
    expect(isWordCount(12)).toBe(true);
    expect(isWordCount(15)).toBe(false);
  });
});

describe("dedup-aware generation", () => {
  it("never returns an excluded phrase", async () => {
    const first = await pickWords(new Set(), 12);
    const out = await pickWords(new Set([first.join(" ")]), 12);
    expect(out.join(" ")).not.toBe(first.join(" "));
  });

  it("bulk generation returns the requested number of unique sets", async () => {
    const sets = await pickWordsBulk(new Set(), 12, 25);
    expect(sets).toHaveLength(25);
    expect(new Set(sets.map((s) => s.join(" "))).size).toBe(25);
  });
});
