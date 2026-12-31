// BIP-39 mnemonic generation and validation.
//
//   12 words = 128 bits entropy + 4-bit SHA-256 checksum  = 132 bits
//   24 words = 256 bits entropy + 8-bit SHA-256 checksum  = 264 bits
//
// The bit string is split into groups of 11 bits; each group is an index into
// the official 2048-word English wordlist.
import { WORDS } from "@/data/words";
import { trngBytes, trngBytesBatch } from "@/lib/trng";
import { AppError, reportError } from "@/lib/errors";

export type WordCount = 12 | 24;

const WORD_SET = new Set(WORDS);
const WORD_INDEX = new Map(WORDS.map((w, i) => [w, i] as const));

export const entropyBytesFor = (count: WordCount) => (count === 24 ? 32 : 16);

export function isWordCount(n: number): n is WordCount {
  return n === 12 || n === 24;
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.buffer as ArrayBuffer));
}

/** Converts raw entropy (16 or 32 bytes) into its BIP-39 mnemonic. */
export async function entropyToMnemonic(entropy: Uint8Array): Promise<string[]> {
  if (!(entropy instanceof Uint8Array) || (entropy.length !== 16 && entropy.length !== 32)) {
    throw new AppError("Invalid entropy length — expected 16 or 32 bytes.");
  }
  const digest = await sha256(entropy);
  const checksumBits = (entropy.length * 8) / 32; // 4 bits (128) or 8 bits (256)
  let bits = "";
  for (const b of entropy) bits += b.toString(2).padStart(8, "0");
  bits += (digest[0] as number).toString(2).padStart(8, "0").slice(0, checksumBits);

  const out: string[] = [];
  for (let i = 0; i < bits.length; i += 11) {
    const idx = parseInt(bits.slice(i, i + 11), 2);
    const word = WORDS[idx];
    if (typeof word !== "string" || !WORD_SET.has(word)) {
      throw new AppError("Word list is invalid — expected the 2048-word BIP-39 list.");
    }
    out.push(word);
  }
  return out;
}

/** Generates one fresh mnemonic of the requested length. */
export async function bip39Mnemonic(count: WordCount): Promise<string[]> {
  if (!isWordCount(count)) throw new AppError("Word count must be 12 or 24.");
  return entropyToMnemonic(await trngBytes(entropyBytesFor(count)));
}

/** Generates one mnemonic not present in `exclude` (app-wide dedup set). */
export async function pickWords(exclude: Set<string>, count: WordCount): Promise<string[]> {
  for (let attempts = 0; attempts < 10_000; attempts++) {
    const out = await bip39Mnemonic(count);
    if (!exclude.has(out.join(" "))) return out;
  }
  return bip39Mnemonic(count);
}

/**
 * Generates `howMany` unique sets using batched entropy: one PBKDF2/AES-GCM
 * pass per batch instead of one per set, so bulk runs stay responsive.
 */
export async function pickWordsBulk(
  exclude: Set<string>,
  count: WordCount,
  howMany: number,
  onProgress?: (done: number) => Promise<void> | void,
): Promise<string[][]> {
  if (!isWordCount(count)) throw new AppError("Word count must be 12 or 24.");
  if (!Number.isFinite(howMany) || howMany <= 0) {
    throw new AppError("Enter how many sets to generate (1–1000).");
  }
  const target = Math.min(1000, Math.floor(howMany));
  const bytes = entropyBytesFor(count);
  const results: string[][] = [];
  const seen = new Set(exclude);
  // Hard cap on batches so a pathological dedup state can never spin forever.
  const maxRounds = Math.ceil(target / 8) + 64;
  let rounds = 0;
  while (results.length < target) {
    if (rounds++ > maxRounds) {
      throw new AppError(
        `Could only generate ${results.length} unique set(s) — try clearing the generation history.`,
      );
    }
    const need = target - results.length;
    const chunks = await trngBytesBatch(bytes, Math.min(need + 8, 256));
    for (const chunk of chunks) {
      if (results.length >= target) break;
      const words = await entropyToMnemonic(chunk);
      const key = words.join(" ");
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(words);
    }
    try {
      await onProgress?.(results.length);
    } catch (err) {
      reportError("bip39.onProgress", err);
    }
  }
  return results;
}


export type ValidationResult = { valid: true } | { valid: false; reason: string };

/** Checks length, membership in the wordlist, and the BIP-39 checksum. */
export async function validateMnemonic(words: string[]): Promise<ValidationResult> {
  if (!isWordCount(words.length)) {
    return { valid: false, reason: "A phrase must have exactly 12 or 24 words." };
  }
  const unknown = words.filter((w) => !WORD_SET.has(w));
  if (unknown.length > 0) {
    return { valid: false, reason: `Not in the word list: ${unknown.join(", ")}` };
  }
  let bits = "";
  for (const w of words) {
    bits += (WORD_INDEX.get(w) as number).toString(2).padStart(11, "0");
  }
  const checksumBits = bits.length / 33;
  const entropyBits = bits.length - checksumBits;
  const entropy = new Uint8Array(entropyBits / 8);
  for (let i = 0; i < entropy.length; i++) {
    entropy[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  const digest = await sha256(entropy);
  const expected = (digest[0] as number).toString(2).padStart(8, "0").slice(0, checksumBits);
  if (bits.slice(entropyBits) !== expected) {
    return { valid: false, reason: "Checksum does not match — this is not a valid BIP-39 phrase." };
  }
  return { valid: true };
}
