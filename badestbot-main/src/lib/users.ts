export type Role = "user" | "viewer" | "admin";

export type UserRow = {
  id: string;
  email: string;
  username: string;
  createdAt: string;
  lastSignInAt: string | null;
  admin: boolean;
  roles: string[];
};

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "user", label: "User" },
  { value: "viewer", label: "Viewer (read-only)" },
  { value: "admin", label: "Administrator" },
];

export function isRole(value: string): value is Role {
  return value === "user" || value === "viewer" || value === "admin";
}

/** Preferred display name for an account. */
export function userDisplayName(user: Pick<UserRow, "username" | "email">) {
  return user.username || user.email;
}

export function primaryRole(user: Pick<UserRow, "roles">): Role {
  const first = user.roles[0];
  return first && isRole(first) ? first : "user";
}
