import { useCallback, useEffect, useMemo, useState } from "react";
import { SAVED_SETS_KEY, registerPhrase } from "@/lib/dedup-index";
import { pushSavedSet, pushSavedSets, removeSavedSet } from "@/lib/saved-sync";
import { AppError, reportError, toMessage } from "@/lib/errors";
import { datedFilename, downloadText } from "@/lib/download";
import { isSavedSet, savedSetKey, type SavedSet } from "@/lib/saved-sets";
import type { StatusMessage } from "@/hooks/useStatusMessage";

type Options = {
  status: StatusMessage;
  perPage: number;
  favoritesFirst: boolean;
  confirmDelete: boolean;
};

export type SaveFeedback = "saved" | "duplicate" | null;

/** Owns saved sets: local persistence, cloud sync, filtering, and paging. */
export function useSavedSets({ status, perPage, favoritesFirst, confirmDelete }: Options) {
  const { setError, setNotice, fail } = status;
  const [saved, setSaved] = useState<SavedSet[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<SaveFeedback>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_SETS_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new AppError("Saved sets are corrupted.");
      // Drop malformed entries rather than crashing the whole list.
      const list = parsed.filter(isSavedSet);
      setSaved(list);
      // Mirror existing local sets to the account so admins can export them.
      void pushSavedSets(list).then(({ failed }) => {
        if (failed > 0) reportError("savedSets.syncExisting", new Error(`${failed} not synced`));
      });
    } catch (err) {
      reportError("savedSets.load", err);
      setError("Your saved sets could not be read from this browser.");
    }
  }, [setError]);

  const persist = useCallback(
    (next: SavedSet[]): boolean => {
      setSaved(next);
      try {
        localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(next));
        return true;
      } catch (err) {
        reportError("savedSets.persist", err);
        setError(toMessage(err, "Could not save to this browser's storage."));
        return false;
      }
    },
    [setError],
  );

  const savedKeys = useMemo(() => new Set(saved.map(savedSetKey)), [saved]);

  const flash = (value: Exclude<SaveFeedback, null>) => {
    setFeedback(value);
    setTimeout(() => setFeedback(null), 1600);
  };

  const save = (words: string[], label: string) => {
    if (words.length === 0) {
      setError("Generate a set before saving.");
      return false;
    }
    const key = words.join(" ");
    if (savedKeys.has(key)) {
      flash("duplicate");
      return false;
    }
    const entry: SavedSet = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label: label.trim() || `Set ${saved.length + 1}`,
      words,
      savedAt: Date.now(),
    };
    registerPhrase(key);
    if (!persist([entry, ...saved])) return false;
    setError(null);
    void pushSavedSet(entry).then((res) => {
      if (!res.ok) setNotice(`Saved on this device. ${res.error}`);
    });
    flash("saved");
    return true;
  };

  const remove = (id: string) => {
    if (confirmDelete && !window.confirm("Delete this saved set?")) return;
    persist(saved.filter((s) => s.id !== id));
    void removeSavedSet(id).then((res) => {
      if (!res.ok) reportError("savedSets.removeSync", new Error(res.error));
    });
  };

  const toggleFavorite = (id: string) => {
    const next = saved.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s));
    if (!persist(next)) return;
    const updated = next.find((s) => s.id === id);
    if (updated) {
      void pushSavedSet(updated).then((res) => {
        if (!res.ok) reportError("savedSets.favoriteSync", new Error(res.error));
      });
    }
  };

  const favoriteCount = useMemo(() => saved.filter((s) => s.favorite).length, [saved]);

  // `favoritesFirst` is a sort preference, not a filter.
  const visibleSaved = useMemo(() => {
    const list = onlyFavorites ? saved.filter((s) => s.favorite) : [...saved];
    if (favoritesFirst) list.sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
    return list;
  }, [saved, onlyFavorites, favoritesFirst]);

  const totalPages = Math.max(1, Math.ceil(visibleSaved.length / perPage));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const pagedSaved = useMemo(
    () => visibleSaved.slice((page - 1) * perPage, page * perPage),
    [visibleSaved, page, perPage],
  );

  const downloadAll = () => {
    if (visibleSaved.length === 0) {
      setError("There are no saved sets to download.");
      return;
    }
    try {
      const lines = visibleSaved.map(
        (s) =>
          `[${new Date(s.savedAt).toLocaleDateString()}]${s.favorite ? " ★" : ""} ${s.label}\n${s.words.join(" ")}`,
      );
      downloadText(datedFilename("badbot-word-sets"), lines.join("\n\n"));
      setError(null);
    } catch (err) {
      fail("savedSets.downloadAll", err, "Could not download your saved sets.");
    }
  };

  return {
    saved,
    visibleSaved,
    pagedSaved,
    favoriteCount,
    feedback,
    showSaved,
    onlyFavorites,
    page,
    totalPages,
    setPage,
    toggleShow: () => setShowSaved((v) => !v),
    toggleOnlyFavorites: () => {
      setOnlyFavorites((v) => !v);
      setPage(1);
    },
    save,
    remove,
    toggleFavorite,
    downloadAll,
  };
}
