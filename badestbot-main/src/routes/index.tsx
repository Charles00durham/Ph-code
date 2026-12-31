import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Badbot Word Picker" },
      {
        name: "description",
        content: "Generate and validate random 12-word BIP39 phrases. Invite-only access.",
      },
      { property: "og:title", content: "Badbot Word Picker" },
      {
        property: "og:description",
        content: "Generate and validate random 12-word BIP39 phrases. Invite-only access.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      navigate({ to: data.session ? "/picker" : "/auth", replace: true });
    });
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5">
      <img
        src="/logo.png"
        alt="Badbot Word Picker"
        width={320}
        height={80}
        className="h-auto w-full max-w-[240px]"
      />
    </main>
  );
}
