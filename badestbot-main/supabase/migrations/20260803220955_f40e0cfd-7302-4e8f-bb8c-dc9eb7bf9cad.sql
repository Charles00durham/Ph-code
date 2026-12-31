CREATE INDEX IF NOT EXISTS saved_sets_user_saved_at_idx
  ON public.saved_sets (user_id, saved_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS saved_sets_user_local_id_key
  ON public.saved_sets (user_id, local_id);