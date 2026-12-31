import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ThemeToggle } from "@/components/ThemeToggle";
import { usernameToEmail } from "@/lib/username";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Badbot Word Picker" },
      {
        name: "description",
        content: "Sign in to Badbot Word Picker. Accounts are created by the administrator.",
      },
      { property: "og:title", content: "Sign in — Badbot Word Picker" },
      {
        property: "og:description",
        content: "Private access to the Badbot Word Picker.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) {
          console.error("[auth.getSession]", sessionError);
          return;
        }
        if (data.session) navigate({ to: "/picker", replace: true });
      })
      .catch((err: unknown) => {
        // A failed session probe should still leave the sign-in form usable.
        console.error("[auth.getSession]", err);
      });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const identifier = username.trim().toLowerCase();
      if (!identifier) {
        setError("Enter your username.");
        return;
      }
      if (!password) {
        setError("Enter your password.");
        return;
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: usernameToEmail(identifier),
        password,
      });
      if (signInError) {
        const message = signInError.message ?? "";
        setError(
          /network|fetch|failed to fetch/i.test(message)
            ? "Network unavailable — check your connection."
            : /rate|too many/i.test(message)
              ? "Too many attempts. Please wait a moment and try again."
              : "Wrong username or password.",
        );
        return;
      }
      navigate({ to: "/picker", replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(message.replace(/^Error:\s*/, ""));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-3 flex justify-end">
          <ThemeToggle />
        </div>
        <img
          src="/logo.png"
          alt="Badbot Word Picker"
          width={320}
          height={80}
          className="mx-auto h-auto w-full max-w-[220px]"
        />

        <div className="mt-2 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <h1 className="text-center text-sm font-medium text-card-foreground">Sign in</h1>

          <form onSubmit={submit} className="mt-5 space-y-3">
            <input
              type="text"
              required
              maxLength={255}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              className="w-full rounded-full border border-input bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
            <input
              type="password"
              required
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              className="w-full rounded-full border border-input bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            />

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? "Please wait…" : "Sign in"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setForgot(true);
            }}
            className="mt-4 w-full text-center text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            Forgot password?
          </button>

          {forgot && (
            <p className="mt-2 rounded-lg border border-border bg-background px-3 py-2 text-center text-xs text-muted-foreground">
              Passwords can only be reset by an administrator. Please contact your admin to have a
              new password set.
            </p>
          )}

          <p className="mt-4 text-center text-xs text-muted-foreground">
            Accounts are created by the administrator.
          </p>
        </div>
      </div>
    </main>
  );
}
