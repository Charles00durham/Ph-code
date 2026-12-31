import { createFileRoute, isRedirect, redirect, useNavigate } from "@tanstack/react-router";
import { isAdmin } from "@/lib/admin.functions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DedupSettingsPanel } from "@/components/DedupSettingsPanel";
import { CreateUserForm } from "@/components/admin/CreateUserForm";
import { UserList } from "@/components/admin/UserList";
import { ActionButton } from "@/components/common/ActionButton";
import { ErrorScreen } from "@/components/common/ErrorScreen";
import { MessageBanner } from "@/components/common/MessageBanner";
import { useUserAdmin } from "@/hooks/useUserAdmin";
import { toMessage } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    try {
      const { canRead } = await isAdmin();
      if (!canRead) throw redirect({ to: "/picker" });
    } catch (err) {
      if (isRedirect(err)) throw err;
      throw redirect({ to: "/picker" });
    }
  },
  head: () => ({
    meta: [
      { title: "Admin — Badbot Word Picker" },
      {
        name: "description",
        content: "Manage Badbot Word Picker accounts: create, reset, remove.",
      },
      { property: "og:title", content: "Admin — Badbot Word Picker" },
      { property: "og:description", content: "Account management for Badbot Word Picker." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
  errorComponent: ({ error, reset }: { error: unknown; reset: () => void }) => (
    <ErrorScreen title="Admin didn't load" message={toMessage(error)} onRetry={reset} />
  ),
});

function AdminPage() {
  const navigate = useNavigate();
  const admin = useUserAdmin();
  const { action } = admin;

  if (admin.allowed === null) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </main>
    );
  }

  if (!admin.allowed) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-5">
        <div className="text-center">
          <h1 className="text-sm font-medium text-foreground">Admins only</h1>
          <ActionButton
            variant="secondary"
            className="mt-3"
            onClick={() => navigate({ to: "/picker" })}
          >
            Back to picker
          </ActionButton>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-background px-4 py-10 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h1 className="truncate text-base font-semibold text-foreground">Admin</h1>
          <div className="flex items-center gap-2">
            <ActionButton variant="ghost" compact onClick={() => navigate({ to: "/picker" })}>
              Back to picker
            </ActionButton>
            <ThemeToggle />
          </div>
        </header>

        {admin.canManage ? (
          <CreateUserForm
            busy={action.busy}
            error={action.error}
            notice={action.notice}
            onDismissMessage={action.clear}
            onCreate={admin.create}
          />
        ) : (
          <>
            <MessageBanner error={action.error} notice={action.notice} onDismiss={action.clear} />
            <p className="mt-4 rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground">
              Read-only access: you can view users and activity, but not change them.
            </p>
          </>
        )}

        <DedupSettingsPanel canManage={admin.canManage} />

        <UserList
          rows={admin.rows}
          canManage={admin.canManage}
          onDownloadSets={(id, name) => void admin.downloadSets(id, name)}
          onChangeRole={(id, role) => void admin.setRole(id, role)}
          onRename={(u) => void admin.rename(u)}
          onSetPassword={(u) => void admin.setUserPassword(u)}
          onDelete={(u) => void admin.remove(u)}
        />
      </div>
    </main>
  );
}
