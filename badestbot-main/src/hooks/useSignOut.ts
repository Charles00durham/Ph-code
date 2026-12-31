import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { flushPending } from "@/lib/dedup-index";
import { reportError } from "@/lib/errors";

/** Flushes pending writes, clears caches, and always leaves the private area. */
export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useCallback(async () => {
    try {
      flushPending();
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) reportError("auth.signOut", error);
    } catch (err) {
      reportError("auth.signOut", err);
    } finally {
      navigate({ to: "/auth", replace: true });
    }
  }, [navigate, queryClient]);
}
