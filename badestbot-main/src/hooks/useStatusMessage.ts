import { useCallback, useState } from "react";
import { reportError, toMessage } from "@/lib/errors";

/** Shared error/notice banner state plus a `fail` helper that logs and shows. */
export function useStatusMessage() {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fail = useCallback((scope: string, err: unknown, fallback?: string) => {
    reportError(scope, err);
    setNotice(null);
    setError(toMessage(err, fallback));
  }, []);

  const clear = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  return { error, notice, setError, setNotice, fail, clear };
}

export type StatusMessage = ReturnType<typeof useStatusMessage>;
