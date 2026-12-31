# Refactoring & Optimization Plan — Badbot Word Picker

The app works, but two files carry most of the logic (picker 591 lines, admin 381 lines), the BIP-39 crypto lives inside a route component, and several runtime costs are avoidable. This plan splits the work into five phases you can approve and ship one at a time. No visual/design changes anywhere.

## Phase 1 — Extract the crypto core out of the UI

Today `bip39Mnemonic`, `entropyToMnemonic`, `pickWords`, and `pickWordsBulk` live inside `picker.tsx`, so the crypto ships with the route and can't be tested or reused.

- New `src/lib/bip39.ts`: word count types, entropy → mnemonic, checksum validation, `pickWords`, `pickWordsBulk`.
- `src/lib/trng.ts` keeps only the entropy pipeline (PBKDF2 → AES-GCM).
- Picker imports from `bip39.ts` and holds only UI state.

Result: picker drops to roughly 350 lines and the security-critical code sits in one auditable file.

## Phase 2 — Split the two large route files into components

- `src/components/picker/`: `WordGrid`, `SavedSetsPanel` (list + pagination + favorites), `BulkPanel` (admin-only).
- `src/components/admin/`: `UserRow`, `CreateUserForm`, `UserList`.
- Routes become thin containers that own state and render these components.

Result: each file is under ~150 lines, and editing the saved-set list no longer risks breaking the generator.

## Phase 3 — Performance

1. **Move generation off the main thread.** PBKDF2 at 600k iterations blocks the UI while the button spins. Run entropy generation in a Web Worker so the page stays interactive; fall back to inline execution if workers are unavailable.
2. **Memoize the derived saved-set list.** `visibleSaved` re-filters and re-sorts on every keystroke in the label field; wrap it in `useMemo` keyed on the saved list, filter, and sort preference.
3. **Batch cloud sync.** `pushSavedSets` currently awaits one upsert per set in a loop on mount. Switch to a single bulk upsert.
4. **Chunk the dedup index writes.** History is one growing localStorage string; store it in fixed-size chunks so appends stop rewriting the whole blob, and cap total history with oldest-first eviction plus a visible setting.
5. **Preload the logo** as the LCP image on the picker and auth routes.

## Phase 4 — Data & backend

- Add an index on `saved_sets (user_id, saved_at desc)` so admin exports and per-user reads stay fast as rows accumulate.
- Have the admin export server function select only the columns it needs and page through results instead of pulling every row at once.
- Replace the per-user "Download sets" fetch-on-click with a single server function that streams the file, avoiding a large JSON round trip through the browser.

## Phase 5 — Consistency, tests, and guardrails

- Centralize the `@badbot.local` username↔email mapping in one helper used by auth, admin create, and rename — it is currently duplicated in three places.
- Unify error handling: one `useAsyncAction` hook for busy/error state, replacing the repeated try/catch/setBusy blocks.
- Add Vitest coverage for the pieces that must not silently break: BIP-39 vectors (known entropy → known mnemonic), checksum validation, dedup index insert/hydrate/evict, and username validation rules.
- Add a `verify` script running lint, typecheck, and tests together.

## Technical notes

- Worker file goes at `src/lib/entropy.worker.ts` and is loaded with `new Worker(new URL(...), { type: "module" })`, which Vite bundles natively. It uses `crypto.subtle` only, so no DOM access is needed.
- The dedup chunking changes the storage layout, so `dedup-index.ts` needs a version bump plus a one-time migration that reads the old single-key format and rewrites it into chunks.
- The database index is added through a migration; no schema or RLS changes are required.
- Component extraction is pure code movement — the same JSX and class names, so the rendered output is byte-identical.

## Suggested order

Phases 1 and 2 are safe, mechanical, and unlock the rest. Phase 3 delivers the biggest user-visible win (no more frozen UI during generation). Phases 4 and 5 are hardening. Each phase ends with lint, typecheck, and a browser verification of generate, save, and bulk download.
