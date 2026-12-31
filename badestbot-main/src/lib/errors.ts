// Shared error helpers: one way to turn anything thrown into a user-safe
// message, and one way to report unexpected failures for debugging.

/** An error whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options as ErrorOptions);
    this.name = "AppError";
  }
}

const GENERIC = "Something went wrong. Please try again.";

/** Normalizes any thrown value into a short, displayable message. */
export function toMessage(err: unknown, fallback: string = GENERIC): string {
  if (err instanceof AppError) return err.message;
  if (err instanceof Response) {
    if (err.status === 401 || err.status === 403) return "You are not allowed to do that.";
    return `Request failed (${err.status}).`;
  }
  if (err instanceof DOMException) {
    if (err.name === "QuotaExceededError") return "Local storage is full — free up space.";
    if (err.name === "NotAllowedError") return "The browser blocked that action.";
    if (err.name === "AbortError") return "The request was cancelled.";
  }
  if (err instanceof Error) {
    const msg = err.message.replace(/^Error:\s*/, "").trim();
    if (!msg || msg === "[object Response]") return fallback;
    if (/^(failed to fetch|network ?error|load failed)$/i.test(msg)) {
      return "Network unavailable — check your connection.";
    }
    if (/unauthorized|forbidden/i.test(msg)) return "You are not allowed to do that.";
    return msg.length > 240 ? `${msg.slice(0, 237)}…` : msg;
  }
  if (typeof err === "string" && err.trim()) return err.trim();
  return fallback;
}

/** Logs an unexpected failure with a scope tag; never throws itself. */
export function reportError(scope: string, err: unknown): void {
  try {
    console.error(`[${scope}]`, err);
  } catch {
    /* logging must never break the app */
  }
}

/**
 * Runs `fn` and returns a discriminated result instead of throwing.
 * Useful for best-effort work that must not break the calling flow.
 */
export async function attempt<T>(
  scope: string,
  fn: () => Promise<T> | T,
): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (err) {
    reportError(scope, err);
    return { ok: false, error: toMessage(err) };
  }
}
