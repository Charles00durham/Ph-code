import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { isAdmin } from "@/lib/admin.functions";
import { reportError } from "@/lib/errors";

/** Resolves the caller's admin capabilities; failures simply hide admin tools. */
export function useAdminAccess() {
  const checkAdmin = useServerFn(isAdmin);
  const [canRead, setCanRead] = useState(false);
  const [isAdminRole, setIsAdminRole] = useState(false);

  useEffect(() => {
    void checkAdmin()
      .then((r) => {
        setCanRead(r.canRead);
        setIsAdminRole(r.admin);
      })
      .catch((err: unknown) => {
        reportError("adminAccess.check", err);
        setCanRead(false);
        setIsAdminRole(false);
      });
  }, [checkAdmin]);

  return { canRead, isAdminRole };
}
