import { beforeEach, describe, expect, it } from "vitest";
import {
  GENERATED_HISTORY_KEY,
  SAVED_SETS_KEY,
  flushPending,
  getDedupMeta,
  getSavedStats,
  getUsedKeys,
  hydrateUsedIndex,
  rebuildUsedIndex,
  registerPhrase,
} from "@/lib/dedup-index";

describe("dedup index", () => {
  beforeEach(() => {
    localStorage.clear();
    rebuildUsedIndex();
  });

  it("hydrates phrases from persisted history", () => {
    localStorage.setItem(GENERATED_HISTORY_KEY, "alpha beta\ngamma delta");
    const index = rebuildUsedIndex();
    expect(index.has("alpha beta")).toBe(true);
    expect(index.has("gamma delta")).toBe(true);
  });

  it("includes saved sets in the used keys", () => {
    localStorage.setItem(
      SAVED_SETS_KEY,
      JSON.stringify([{ id: "1", label: "x", words: ["one", "two"], savedAt: 1 }]),
    );
    rebuildUsedIndex();
    expect(getUsedKeys().has("one two")).toBe(true);
  });

  it("registers new phrases once and reports duplicates", () => {
    expect(registerPhrase("aa bb")).toBe(true);
    expect(registerPhrase("aa bb")).toBe(false);
    expect(getUsedKeys().has("aa bb")).toBe(true);
  });

  it("persists buffered phrases on flush and records metadata", () => {
    registerPhrase("one two three");
    flushPending();
    expect(localStorage.getItem(GENERATED_HISTORY_KEY)).toContain("one two three");
    const meta = getDedupMeta();
    expect(meta?.count).toBeGreaterThan(0);
    expect(meta?.updatedAt).toBeGreaterThan(0);
  });

  it("hydration is idempotent", () => {
    registerPhrase("x y");
    flushPending();
    const a = hydrateUsedIndex().size;
    const b = hydrateUsedIndex().size;
    expect(a).toBe(b);
  });

  it("reports saved stats", () => {
    localStorage.setItem(
      SAVED_SETS_KEY,
      JSON.stringify([
        { id: "1", label: "a", words: ["one"], savedAt: 1, favorite: true },
        { id: "2", label: "b", words: ["two"], savedAt: 2 },
      ]),
    );
    expect(getSavedStats()).toEqual({ count: 2, favorites: 1 });
  });
});
