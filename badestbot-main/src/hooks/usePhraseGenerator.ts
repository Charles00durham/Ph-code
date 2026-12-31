import { useCallback, useEffect, useState } from "react";
import { pickWords, pickWordsBulk, type WordCount } from "@/lib/bip39";
import { flushPending, getStorageError, getUsedKeys, registerPhrase } from "@/lib/dedup-index";
import { AppError, reportError, toMessage } from "@/lib/errors";
import { datedFilename, downloadText } from "@/lib/download";
import type { StatusMessage } from "@/hooks/useStatusMessage";

type Options = {
  status: StatusMessage;
  /** Read at call time so settings changes never re-trigger generation. */
  shouldAutoCopy: () => boolean;
  /** Generation waits until stored defaults are known. */
  enabled: boolean;
  initialWordCount?: WordCount;
};

/** Owns the current phrase: generation, copy, and bulk export. */
export function usePhraseGenerator({
  status,
  shouldAutoCopy,
  enabled,
  initialWordCount = 12,
}: Options) {
  const { setError, setNotice, fail } = status;
  const [words, setWords] = useState<string[]>([]);
  const [wordCount, setWordCount] = useState<WordCount>(initialWordCount);
  const [gen, setGen] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<number | null>(null);

  useEffect(() => {
    setWordCount(initialWordCount);
  }, [initialWordCount]);

  const roll = useCallback(async () => {
    setGenerating(true);
    setError(null);
    try {
      const next = await pickWords(getUsedKeys(), wordCount);
      registerPhrase(next.join(" "));
      setWords(next);
      setGen((g) => g + 1);
      setCopied(false);
      if (shouldAutoCopy()) {
        try {
          await navigator.clipboard.writeText(next.join(" "));
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch (err) {
          reportError("picker.autoCopy", err);
        }
      }
    } catch (err) {
      reportError("picker.roll", err);
      setError(toMessage(err, "Could not generate a new set."));
    } finally {
      setGenerating(false);
    }
  }, [wordCount, shouldAutoCopy, setError]);

  useEffect(() => {
    if (!enabled) return;
    void roll();
  }, [roll, enabled]);

  const copy = useCallback(async () => {
    if (words.length === 0) return;
    try {
      if (!navigator.clipboard) throw new AppError("Clipboard is unavailable in this browser.");
      await navigator.clipboard.writeText(words.join(" "));
      setCopied(true);
      setError(null);
      setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      fail("picker.copy", err, "Could not copy to the clipboard.");
    }
  }, [words, fail, setError]);

  const loadWords = useCallback((next: string[]) => {
    setWords(next);
    setCopied(false);
  }, []);

  const bulkDownload = useCallback(
    async (rawCount: string) => {
      const parsed = parseInt(rawCount, 10);
      if (!Number.isFinite(parsed) || parsed < 1) {
        setNotice(null);
        setError("Enter how many sets to generate (1–1000).");
        return;
      }
      const n = Math.min(1000, Math.floor(parsed));
      setError(null);
      setNotice(null);
      setBulkProgress(0);
      try {
        const sets = await pickWordsBulk(getUsedKeys(), wordCount, n, async (done) => {
          setBulkProgress(Math.min(done, n));
          await new Promise((r) => setTimeout(r, 0));
        });
        const lines = sets.map((s) => {
          registerPhrase(s.join(" "));
          return s.join(" ");
        });
        if (!flushPending()) {
          setNotice(getStorageError() ?? "History could not be saved — storage may be full.");
        }
        downloadText(datedFilename(`badbot-bulk-${n}`), lines.join("\n") + "\n");
      } catch (err) {
        fail("picker.bulkDownload", err, "Bulk generation failed.");
      } finally {
        setBulkProgress(null);
      }
    },
    [wordCount, fail, setError, setNotice],
  );

  return {
    words,
    wordCount,
    setWordCount,
    gen,
    generating,
    copied,
    copy,
    roll,
    loadWords,
    bulkProgress,
    bulkDownload,
  };
}
