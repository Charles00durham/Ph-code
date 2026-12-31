type Props = {
  error: string | null;
  notice: string | null;
  onDismiss: () => void;
};

/** Inline error/notice banner with a dismiss action. */
export function MessageBanner({ error, notice, onDismiss }: Props) {
  if (!error && !notice) return null;
  return (
    <div
      role="alert"
      className={`mt-3 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
        error
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-border bg-muted text-muted-foreground"
      }`}
    >
      <span>{error ?? notice}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="shrink-0 font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Dismiss
      </button>
    </div>
  );
}
