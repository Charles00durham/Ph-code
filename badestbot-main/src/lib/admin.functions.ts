import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { emailToUsername, usernameToEmail } from "@/lib/username";
import { reportError, toMessage } from "@/lib/errors";

/**
 * Runs a privileged mutation and converts any thrown error into an `ok:false`
 * result, so the client always gets a readable message instead of a 500.
 */
async function guard<T>(
  scope: string,
  fn: () => Promise<T>,
): Promise<T | { ok: false; error: string }> {
  try {
    return await fn();
  } catch (err) {
    reportError(scope, err);
    return { ok: false as const, error: toMessage(err, "The request failed. Please try again.") };
  }
}

type SupabaseCtx = SupabaseClient<Database>;
type Ctx = { supabase: SupabaseCtx; userId: string };

async function getRoles(context: Ctx) {
  // Reads only the caller's own role rows via RLS (auth.uid() = user_id).
  const { data, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId);
  if (error) {
    reportError("admin.getRoles", error);
    throw new Error("Could not verify your permissions.");
  }
  const roles = new Set<string>((data ?? []).map((r: { role: string }) => r.role));
  return { admin: roles.has("admin"), viewer: roles.has("viewer") };
}

async function assertAdmin(context: Ctx) {
  const { admin } = await getRoles(context);
  if (!admin) throw new Error("Forbidden");
}

async function assertCanRead(context: Ctx) {
  const { admin, viewer } = await getRoles(context);
  if (!admin && !viewer) throw new Error("Forbidden");
}

export const isAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const { admin, viewer } = await getRoles(context);
      return { admin, viewer, canRead: admin || viewer };
    } catch (err) {
      reportError("admin.isAdmin", err);
      return { admin: false, viewer: false, canRead: false };
    }
  });

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      await assertCanRead(context);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      // Page through the Auth Admin API; a single call caps out well below the
      // account count once the project grows.
      const PER_PAGE = 200;
      const users: { id: string; email: string | null; created_at: string; last_sign_in_at?: string | null }[] = [];
      for (let page = 1; page <= 50; page += 1) {
        const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: PER_PAGE });
        if (error) throw new Error(error.message);
        users.push(
          ...data.users.map((u) => ({
            id: u.id,
            email: u.email ?? null,
            created_at: u.created_at,
            last_sign_in_at: u.last_sign_in_at ?? null,
          })),
        );
        if (data.users.length < PER_PAGE) break;
      }
      const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role");
      const roleMap = new Map<string, string[]>();
      for (const r of roles ?? []) {
        roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role as string]);
      }
      return {
        users: users.map((u) => ({
          id: u.id,
          email: u.email ?? "",
          username: emailToUsername(u.email ?? ""),
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at ?? null,
          admin: (roleMap.get(u.id) ?? []).includes("admin"),
          roles: roleMap.get(u.id) ?? [],
        })),
        error: null as string | null,
      };
    } catch (err) {
      reportError("admin.listUsers", err);
      return { users: [], error: toMessage(err, "Could not load users.") };
    }
  });


export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: "admin" | "viewer" | "user" }) => {
    if (!["admin", "viewer", "user"].includes(input.role)) throw new Error("Invalid role.");
    return input;
  })
  .handler(async ({ data, context }) =>
    guard("admin.setUserRole", async () => {
      await assertAdmin(context);
      if (data.userId === context.userId && data.role !== "admin") {
        return { ok: false as const, error: "You cannot remove your own admin role." };
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
      const { error } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: data.userId, role: data.role });
      if (error) return { ok: false as const, error: error.message };
      return { ok: true as const };
    }),
  );

export const createUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { username: string; password: string; role?: "admin" | "viewer" | "user" }) => {
      const email = usernameToEmail(input.username);
      if (input.password.length < 8 || input.password.length > 72) {
        throw new Error("Password must be 8-72 characters.");
      }
      const role = input.role ?? "user";
      if (!["admin", "viewer", "user"].includes(role)) throw new Error("Invalid role.");
      return { email, password: input.password, role };
    },
  )
  .handler(async ({ data, context }) =>
    guard("admin.createUser", async () => {
      await assertAdmin(context);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
      });
      if (error) return { ok: false as const, error: error.message };
      if (created.user) {
        await supabaseAdmin.from("user_roles").insert({ user_id: created.user.id, role: data.role });
      }
      return { ok: true as const };
    }),
  );

export const deleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) =>
    guard("admin.deleteUser", async () => {
      await assertAdmin(context);
      if (data.userId === context.userId) {
        return { ok: false as const, error: "You cannot delete your own account." };
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
      const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
      if (error) return { ok: false as const, error: error.message };
      return { ok: true as const };
    }),
  );

export const setPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; password: string }) => {
    if (input.password.length < 8 || input.password.length > 72) {
      throw new Error("Password must be 8-72 characters.");
    }
    return input;
  })
  .handler(async ({ data, context }) =>
    guard("admin.setPassword", async () => {
      await assertAdmin(context);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
        password: data.password,
      });
      if (error) return { ok: false as const, error: error.message };
      return { ok: true as const };
    }),
  );

export const listUserSavedSets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; page?: number; perPage?: number }) => ({
    userId: input.userId,
    page: Math.max(1, Math.floor(input.page ?? 1)),
    perPage: Math.min(1000, Math.max(1, Math.floor(input.perPage ?? 500))),
  }))
  .handler(async ({ data, context }) =>
    guard("admin.listUserSavedSets", async () => {
      await assertCanRead(context);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const from = (data.page - 1) * data.perPage;
      // Fetch one extra row to detect a further page without a COUNT query.
      const { data: rows, error } = await supabaseAdmin
        .from("saved_sets")
        .select("label, words, favorite, saved_at")
        .eq("user_id", data.userId)
        .order("saved_at", { ascending: false })
        .range(from, from + data.perPage);
      if (error) return { ok: false as const, error: error.message, sets: [], hasMore: false };
      const page = rows ?? [];
      const hasMore = page.length > data.perPage;
      return {
        ok: true as const,
        hasMore,
        sets: page
          .slice(0, data.perPage)
          .map((r: { label: string; words: string[]; favorite: boolean; saved_at: string }) => ({
            label: r.label,
            words: r.words,
            favorite: r.favorite,
            savedAt: r.saved_at,
          })),
      };
    }),
  );

export const renameUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; username: string }) => {
    return { userId: input.userId, email: usernameToEmail(input.username) };
  })
  .handler(async ({ data, context }) =>
    guard("admin.renameUser", async () => {
      await assertAdmin(context);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
        email: data.email,
        email_confirm: true,
      });
      if (error) {
        const msg = /already/i.test(error.message)
          ? "That username is already taken."
          : error.message;
        return { ok: false as const, error: msg };
      }
      return { ok: true as const };
    }),
  );
