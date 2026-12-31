import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  createUser,
  deleteUser,
  isAdmin,
  listUsers,
  listUserSavedSets,
  renameUser,
  setPassword,
  setUserRole,
} from "@/lib/admin.functions";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { downloadText } from "@/lib/download";
import { reportError, toMessage } from "@/lib/errors";
import { userDisplayName, type Role, type UserRow } from "@/lib/users";
import type { CreateUserInput } from "@/components/admin/CreateUserForm";

/**
 * Account-management state and actions, reusable by any authenticated route
 * that renders `CreateUserForm` / `UserList`.
 */
export function useUserAdmin() {
  const checkAdmin = useServerFn(isAdmin);
  const fetchUsers = useServerFn(listUsers);
  const addUser = useServerFn(createUser);
  const removeUser = useServerFn(deleteUser);
  const resetPassword = useServerFn(setPassword);
  const changeRole = useServerFn(setUserRole);
  const fetchSavedSets = useServerFn(listUserSavedSets);
  const changeUsername = useServerFn(renameUser);

  const action = useAsyncAction();
  const { run, setError, setNotice } = action;

  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [rows, setRows] = useState<UserRow[]>([]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetchUsers();
      if (res.error) {
        setError(res.error);
        return;
      }
      setRows(res.users);
    } catch (err) {
      reportError("admin.refresh", err);
      setError(toMessage(err, "Could not load users."));
    }
  }, [fetchUsers, setError]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { admin, canRead } = await checkAdmin();
        if (cancelled) return;
        setAllowed(canRead);
        setCanManage(admin);
        if (canRead) await refresh();
      } catch (err) {
        reportError("admin.check", err);
        if (!cancelled) setAllowed(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [checkAdmin, refresh]);

  const downloadSets = async (userId: string, name: string) => {
    const all: { label: string; words: string[]; favorite: boolean; savedAt: string }[] = [];
    try {
      // Paged fetch, bounded so a misbehaving backend can never spin forever.
      for (let page = 1; page <= 200; page += 1) {
        const res = await fetchSavedSets({ data: { userId, page, perPage: 500 } });
        if (!res.ok) {
          setNotice(null);
          setError(res.error);
          return;
        }
        all.push(...res.sets);
        if (!res.hasMore) break;
      }
      if (all.length === 0) {
        setError(null);
        setNotice(`${name} has no saved sets.`);
        return;
      }
      const body = all
        .map(
          (s) =>
            `${s.favorite ? "* " : ""}${s.label || "Untitled"} (${new Date(s.savedAt).toLocaleString()})\n${s.words.join(" ")}`,
        )
        .join("\n\n");
      downloadText(`${name}-saved-sets.txt`, body + "\n");
      setError(null);
      setNotice(`Downloaded ${all.length} set(s) for ${name}.`);
    } catch (err) {
      reportError("admin.downloadSets", err);
      setNotice(null);
      setError(toMessage(err, "Could not download saved sets."));
    }
  };

  const create = async (input: CreateUserInput) => {
    const res = await run(() => addUser({ data: input }), "Account created.");
    if (!res?.ok) return false;
    await refresh();
    return true;
  };

  const setRole = async (userId: string, role: Role) => {
    const res = await run(() => changeRole({ data: { userId, role } }), "Role updated.");
    if (res?.ok) await refresh();
  };

  const rename = async (user: UserRow) => {
    const current = userDisplayName(user);
    const next = window.prompt(
      `New username for ${current} (3–32 characters: letters, numbers, dot, dash, underscore)`,
      current,
    );
    if (!next || next.trim().toLowerCase() === current) return;
    const res = await run(
      () => changeUsername({ data: { userId: user.id, username: next } }),
      "Username updated.",
    );
    if (res?.ok) await refresh();
  };

  const setUserPassword = async (user: UserRow) => {
    const next = window.prompt(
      `Set a new permanent password for ${userDisplayName(user)} (8–72 characters)`,
    );
    if (!next) return;
    if (next.length < 8 || next.length > 72) {
      setNotice(null);
      setError("Password must be 8–72 characters.");
      return;
    }
    await run(() => resetPassword({ data: { userId: user.id, password: next } }), "Password updated.");
  };

  const remove = async (user: UserRow) => {
    if (!window.confirm(`Delete ${userDisplayName(user)}?`)) return;
    const res = await run(() => removeUser({ data: { userId: user.id } }), "Account deleted.");
    if (res?.ok) await refresh();
  };

  return {
    action,
    allowed,
    canManage,
    rows,
    refresh,
    create,
    setRole,
    rename,
    setUserPassword,
    remove,
    downloadSets,
  };
}
