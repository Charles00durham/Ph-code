import { ActionButton } from "@/components/common/ActionButton";
import { RoleSelect } from "@/components/admin/RoleSelect";
import { primaryRole, userDisplayName, type Role, type UserRow } from "@/lib/users";

export type UserActions = {
  onDownloadSets?: (userId: string, name: string) => void;
  onChangeRole?: (userId: string, role: Role) => void;
  onRename?: (user: UserRow) => void;
  onSetPassword?: (user: UserRow) => void;
  onDelete?: (user: UserRow) => void;
};

type Props = UserActions & {
  user: UserRow;
  canManage: boolean;
};

/** One account row: identity, roles, and the actions the viewer may perform. */
export function UserListItem({
  user,
  canManage,
  onDownloadSets,
  onChangeRole,
  onRename,
  onSetPassword,
  onDelete,
}: Props) {
  const name = userDisplayName(user);
  const roles = user.roles.length ? user.roles : ["user"];

  return (
    <li className="grid gap-3 rounded-xl border border-border bg-background px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">
          {name}
          {roles.map((r) => (
            <span
              key={r}
              className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground"
            >
              {r}
            </span>
          ))}
        </p>
        <p className="text-xs text-muted-foreground">
          Last sign-in: {user.lastSignInAt ? new Date(user.lastSignInAt).toLocaleString() : "never"}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onDownloadSets && (
          <ActionButton
            variant="secondary"
            compact
            onClick={() => onDownloadSets(user.id, name)}
            aria-label={`Download saved sets for ${name}`}
          >
            Download sets
          </ActionButton>
        )}

        {canManage && onChangeRole && (
          <RoleSelect
            id={`role-${user.id}`}
            label={`Role for ${name}`}
            hideLabel
            value={primaryRole(user)}
            onChange={(role) => onChangeRole(user.id, role)}
          />
        )}
        {canManage && onRename && (
          <ActionButton
            variant="secondary"
            compact
            onClick={() => onRename(user)}
            aria-label={`Rename ${name}`}
          >
            Rename
          </ActionButton>
        )}
        {canManage && onSetPassword && (
          <ActionButton
            variant="secondary"
            compact
            onClick={() => onSetPassword(user)}
            aria-label={`Set password for ${name}`}
          >
            Set password
          </ActionButton>
        )}
        {canManage && onDelete && (
          <ActionButton
            variant="secondary"
            compact
            onClick={() => onDelete(user)}
            aria-label={`Delete ${name}`}
            className="text-destructive"
          >
            Delete
          </ActionButton>
        )}
      </div>
    </li>
  );
}
