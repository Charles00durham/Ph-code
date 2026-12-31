import { useState } from "react";
import { ActionButton } from "@/components/common/ActionButton";
import { PillInput } from "@/components/common/PillInput";
import { MessageBanner } from "@/components/common/MessageBanner";
import { RoleSelect } from "@/components/admin/RoleSelect";
import type { Role } from "@/lib/users";

export type CreateUserInput = { username: string; password: string; role: Role };

type Props = {
  busy?: boolean;
  error?: string | null;
  notice?: string | null;
  onDismissMessage?: () => void;
  /** Resolve `true` to clear the form. */
  onCreate: (input: CreateUserInput) => Promise<boolean>;
  title?: string;
  defaultRole?: Role;
};

/** Form for provisioning an account with a permanent password. */
export function CreateUserForm({
  busy = false,
  error = null,
  notice = null,
  onDismissMessage,
  onCreate,
  title = "Create account",
  defaultRole = "user",
}: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(defaultRole);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const ok = await onCreate({ username: username.trim(), password, role });
    if (!ok) return;
    setUsername("");
    setPassword("");
    setRole(defaultRole);
  };

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="text-sm font-medium text-card-foreground">{title}</h2>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <PillInput
            id="new-username"
            label="Username"
            type="text"
            required
            minLength={3}
            maxLength={32}
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
          />
          <PillInput
            id="new-password"
            label="Password"
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (permanent, 8–72 characters)"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RoleSelect id="new-role" label="Role" value={role} onChange={setRole} disabled={busy} />
          <ActionButton type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Creating…" : "Create account"}
          </ActionButton>
        </div>
        <MessageBanner
          error={error}
          notice={notice}
          onDismiss={onDismissMessage ?? (() => undefined)}
        />
      </form>
    </section>
  );
}
