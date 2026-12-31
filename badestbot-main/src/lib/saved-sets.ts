export type SavedSet = {
  id: string;
  label: string;
  words: string[];
  savedAt: number;
  favorite?: boolean;
};

/** Runtime guard for entries read back out of localStorage. */
export function isSavedSet(value: unknown): value is SavedSet {
  return (
    !!value &&
    typeof value === "object" &&
    Array.isArray((value as SavedSet).words) &&
    !!(value as SavedSet).id
  );
}

export function savedSetKey(set: Pick<SavedSet, "words">) {
  return set.words.join(" ");
}
