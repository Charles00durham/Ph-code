import { ActionButton } from "@/components/common/ActionButton";

type Props = {
  title: string;
  message: string;
  actionLabel?: string;
  onRetry: () => void;
};

/** Full-screen fallback rendered by route error boundaries. */
export function ErrorScreen({ title, message, actionLabel = "Try again", onRetry }: Props) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="text-sm font-medium text-card-foreground">{title}</h1>
        <p className="mt-2 text-xs text-muted-foreground">{message}</p>
        <ActionButton onClick={onRetry} className="mt-4">
          {actionLabel}
        </ActionButton>
      </div>
    </main>
  );
}
