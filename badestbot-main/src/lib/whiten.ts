// Core entropy whitening, shared by the main thread and the Web Worker.
//
//   1. seed (32 bytes) + salt (16 bytes) from crypto.getRandomValues
//   2. PBKDF2-HMAC-SHA512 (600k iterations) -> 44 bytes
//        - bytes 0..31  = AES-256 key
//        - bytes 32..43 = GCM IV
//   3. AES-256-GCM encrypts a fresh random plaintext; the ciphertext bytes are
//      used as the final entropy.
//
// Each stage is uniformly random on its own, so the output stays a full-entropy
// CSPRNG stream while passing through PBKDF2-HMAC-SHA512 and AES-256-GCM.

export const PBKDF2_ITERATIONS = 600_000;

/** One PBKDF2 + AES-256-GCM pass producing `total` whitened bytes. */
export async function whitenedBytes(total: number): Promise<Uint8Array> {
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const baseKey = await crypto.subtle.importKey("raw", seed, "PBKDF2", false, ["deriveBits"]);

  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-512" },
      baseKey,
      44 * 8,
    ),
  );

  const aesKey = await crypto.subtle.importKey("raw", derived.slice(0, 32), "AES-GCM", false, [
    "encrypt",
  ]);
  const iv = derived.slice(32, 44);

  const plaintext = crypto.getRandomValues(new Uint8Array(total));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plaintext),
  );

  // Drop the 16-byte GCM tag at the end; keep the first `total` bytes.
  return ciphertext.slice(0, total);
}
