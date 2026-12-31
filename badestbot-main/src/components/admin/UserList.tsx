import { UserListItem, type UserActions } from "@/components/admin/UserListItem";
import type { Role, UserRow } from "@/lib/users";

export type { Role, UserRow };

type Props = UserActions & {
  rows: UserRow[];
  canManage?: boolean;
  title?: string;
  emptyMessage?: string;
};

/** Account list; management controls appear only when `canManage` is set. */
export function UserList({
  rows,
  canManage = false,
  title = "Users",
  emptyMessage = "No accounts yet.",
  ...actions
}: Props) {
  return (
    <section
      aria-labelledby="user-list-heading"
      className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="user-list-heading" className="text-sm font-medium text-card-foreground">
          {title}
        </h2>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs tabular-nums text-muted-foreground">
          {rows.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">{emptyMessage}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.map((u) => (
            <UserListItem key={u.id} user={u} canManage={canManage} {...actions} />
          ))}
        </ul>
      )}
    </section>
  );
}
