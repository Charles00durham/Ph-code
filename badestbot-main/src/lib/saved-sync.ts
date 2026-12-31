import { supabase } from "@/integrations/supabase/client";
import { reportError, toMessage } from "@/lib/errors";

export type SyncableSet = {
  id: string;
  label: string;
  words: string[];
  savedAt: number;
  favorite?: boolean;
};

export type SyncResult = { ok: true } | { ok: false; error: string };

async function uid(): Promise<string | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    reportError("saved-sync.getUser", error);
    return null;
  }
  return data.user?.id ?? null;
}

/**
 * Mirrors a saved set to the account so admins can export it.
 * Best-effort: the local copy is the source of truth, so failures are reported
 * back to the caller rather than thrown.
 */
export async function pushSavedSet(set: SyncableSet): Promise<SyncResult> {
  try {
    if (!Array.isArray(set.words) || set.words.length === 0) {
      return { ok: false, error: "Nothing to sync." };
    }
    const userId = await uid();
    if (!userId) return { ok: false, error: "Not signed in — saved locally only." };
    const { error } = await supabase.from("saved_sets").upsert(
      {
        user_id: userId,
        local_id: set.id,
        label: set.label,
        words: set.words,
        favorite: !!set.favorite,
        saved_at: new Date(set.savedAt).toISOString(),
      },
      { onConflict: "user_id,local_id" },
    );
    if (error) {
      reportError("saved-sync.push", error);
      return { ok: false, error: toMessage(error, "Could not sync this set.") };
    }
    return { ok: true };
  } catch (err) {
    reportError("saved-sync.push", err);
    return { ok: false, error: toMessage(err, "Could not sync this set.") };
  }
}

/** Syncs many sets, reporting how many failed instead of stopping at the first. */
export async function pushSavedSets(sets: SyncableSet[]): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  for (const s of sets) {
    const res = await pushSavedSet(s);
    if (res.ok) synced++;
    else failed++;
  }
  return { synced, failed };
}

export async function removeSavedSet(localId: string): Promise<SyncResult> {
  try {
    const userId = await uid();
    if (!userId) return { ok: false, error: "Not signed in — removed locally only." };
    const { error } = await supabase
      .from("saved_sets")
      .delete()
      .eq("user_id", userId)
      .eq("local_id", localId);
    if (error) {
      reportError("saved-sync.remove", error);
      return { ok: false, error: toMessage(error, "Could not remove this set from your account.") };
    }
    return { ok: true };
  } catch (err) {
    reportError("saved-sync.remove", err);
    return { ok: false, error: toMessage(err, "Could not remove this set from your account.") };
  }
}
