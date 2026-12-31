import { useCallback, useState } from "react";
import { reportError, toMessage } from "@/lib/errors";

export type AsyncActionState = {
  busy: boolean;
  error: string | null;
  notice: string | null;
  setError: (message: string | null) => void;
  setNotice: (message: string | null) => void;
  clear: () => void;
  /** Runs `fn`, capturing thrown errors into `error` and toggling `busy`. */
  run: <T>(fn: () => Promise<T>, successNotice?: string) => Promise<T | undefined>;
};

function messageOf(err: unknown) {
  return toMessage(err);
}

/** Shared busy/error/notice handling for admin and picker actions. */
export function useAsyncAction(): AsyncActionState {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clear = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const run = useCallback(async <T>(fn: () => Promise<T>, successNotice?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await fn();
      const failed =
        result && typeof result === "object" && "ok" in result && result.ok === false
          ? String((result as { error?: string }).error ?? "Request failed.")
          : null;
      if (failed) setError(failed);
      else if (successNotice) setNotice(successNotice);
      return result;
    } catch (err) {
      reportError("asyncAction", err);
      setError(messageOf(err));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, notice, setError, setNotice, clear, run };
}
