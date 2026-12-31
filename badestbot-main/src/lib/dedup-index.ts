// App-wide dedup index for generated/saved word sets.
//
// The index is an in-memory Set of phrase keys giving O(1) lookups and inserts.
// It is built from localStorage once and then kept in sync; a small metadata
// record is persisted alongside it so the index can be hydrated (and verified)
// immediately on app startup, keeping the first generation after a refresh fast.

import { reportError, toMessage } from "./errors";



export const GENERATED_HISTORY_KEY = "generated-word-sets-history";
export const SAVED_SETS_KEY = "saved-word-sets";
export const DEDUP_META_KEY = "dedup-index-meta";

const META_VERSION = 1;

export type DedupMeta = {
  version: number;
  /** Number of unique phrases in the index at last persist. */
  count: number;
  /** Byte-ish length of the persisted history blob, used as a cheap change check. */
  historyLength: number;
  updatedAt: number;
};

let usedIndex: Set<string> | null = null;
let pendingAppend: string[] = [];
let flushHandle: ReturnType<typeof setTimeout> | null = null;
let lastMeta: DedupMeta | null = null;

function readLocal(key: string): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch (err) {
    reportError("dedup-index.read", err);
    return null;
  }
}

/**
 * Last persistence failure (usually a full localStorage quota). The UI reads it
 * so a silent write failure never looks like a successful save.
 */
let lastStorageError: string | null = null;

export function getStorageError(): string | null {
  return lastStorageError;
}

export function clearStorageError() {
  lastStorageError = null;
}

function writeLocal(key: string, value: string): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    localStorage.setItem(key, value);
    lastStorageError = null;
    return true;
  } catch (err) {
    reportError("dedup-index.write", err);
    lastStorageError = toMessage(err, "Could not save to this browser's storage.");
    return false;
  }
}

export function readMeta(): DedupMeta | null {
  const raw = readLocal(DEDUP_META_KEY);
  if (!raw) return null;
  try {
    const meta = JSON.parse(raw) as DedupMeta;
    return meta && meta.version === META_VERSION ? meta : null;
  } catch {
    return null;
  }
}

function writeMeta(historyLength: number, count: number) {
  lastMeta = {
    version: META_VERSION,
    count,
    historyLength,
    updatedAt: Date.now(),
  };
  writeLocal(DEDUP_META_KEY, JSON.stringify(lastMeta));
}

/**
 * Appends buffered lines without re-serializing the whole history.
 * Returns false when persistence failed; buffered lines are kept in memory so
 * a later flush (or a freed-up quota) can still write them.
 */
export function flushPending(): boolean {
  if (flushHandle !== null) {
    clearTimeout(flushHandle);
    flushHandle = null;
  }
  if (pendingAppend.length === 0) return true;
  const chunk = pendingAppend.join("\n");
  const current = readLocal(GENERATED_HISTORY_KEY) ?? "";
  const next = current ? `${current}\n${chunk}` : chunk;
  if (!writeLocal(GENERATED_HISTORY_KEY, next)) return false;
  pendingAppend = [];
  writeMeta(next.length, usedIndex?.size ?? 0);
  return true;
}


function scheduleFlush() {
  if (flushHandle !== null) return;
  flushHandle = setTimeout(flushPending, 250);
}

/**
 * Builds the index from storage. Safe to call repeatedly — after the first
 * call it returns the cached Set. Call once at startup to warm it up.
 */
export function hydrateUsedIndex(): Set<string> {
  if (usedIndex) return usedIndex;
  if (typeof window === "undefined") return new Set();

  const history = readLocal(GENERATED_HISTORY_KEY) ?? "";
  const used = new Set(history.split("\n").filter(Boolean));

  const rawSaved = readLocal(SAVED_SETS_KEY);
  if (rawSaved) {
    try {
      for (const s of JSON.parse(rawSaved) as { words?: string[] }[]) {
        if (Array.isArray(s?.words)) used.add(s.words.join(" "));
      }
    } catch {
      /* ignore */
    }
  }

  usedIndex = used;

  // Refresh metadata whenever it is missing or stale relative to storage.
  const meta = readMeta();
  if (!meta || meta.historyLength !== history.length || meta.count !== used.size) {
    writeMeta(history.length, used.size);
  } else {
    lastMeta = meta;
  }

  return used;
}

/** The live index. Lookups and inserts are O(1). */
export function getUsedKeys(): Set<string> {
  return hydrateUsedIndex();
}

/** Registers a phrase in the index and queues it for persistence. */
export function registerPhrase(key: string): boolean {
  const used = getUsedKeys();
  if (used.has(key)) return false;
  used.add(key);
  pendingAppend.push(key);
  scheduleFlush();
  return true;
}

/** Snapshot of the persisted index metadata (count, size, last update). */
export function getDedupMeta(): DedupMeta | null {
  return lastMeta ?? readMeta();
}

/** Discards the cached index and rebuilds it from storage. */
export function rebuildUsedIndex(): Set<string> {
  flushPending();
  usedIndex = null;
  lastMeta = null;
  return hydrateUsedIndex();
}

/** The raw generation history, newline separated. */
export function exportHistory(): string {
  flushPending();
  return readLocal(GENERATED_HISTORY_KEY) ?? "";
}

/** Wipes the generation history and rebuilds the index from saved sets only. */
export function clearHistory() {
  if (flushHandle !== null) {
    clearTimeout(flushHandle);
    flushHandle = null;
  }
  pendingAppend = [];
  writeLocal(GENERATED_HISTORY_KEY, "");
  usedIndex = null;
  lastMeta = null;
  hydrateUsedIndex();
}

/** Rough localStorage footprint of app data, in characters. */
export function getStorageUsage(): { history: number; saved: number; total: number } {
  const history = (readLocal(GENERATED_HISTORY_KEY) ?? "").length;
  const saved = (readLocal(SAVED_SETS_KEY) ?? "").length;
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      total += k.length + (localStorage.getItem(k) ?? "").length;
    }
  } catch {
    total = history + saved;
  }
  return { history, saved, total };
}

/** Counts of saved sets and favorites. */
export function getSavedStats(): { count: number; favorites: number } {
  try {
    const raw = readLocal(SAVED_SETS_KEY);
    if (!raw) return { count: 0, favorites: 0 };
    const list = JSON.parse(raw) as { favorite?: boolean }[];
    return {
      count: list.length,
      favorites: list.filter((s) => s?.favorite).length,
    };
  } catch {
    return { count: 0, favorites: 0 };
  }
}

if (typeof window !== "undefined") {
  // Never lose buffered phrases when the tab goes away.
  window.addEventListener("pagehide", flushPending);
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushPending();
  });
}
