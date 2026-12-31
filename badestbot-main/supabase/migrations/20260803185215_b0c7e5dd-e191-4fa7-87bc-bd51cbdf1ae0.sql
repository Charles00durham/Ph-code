CREATE TABLE public.saved_sets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  local_id TEXT,
  label TEXT NOT NULL DEFAULT '',
  words TEXT[] NOT NULL,
  favorite BOOLEAN NOT NULL DEFAULT false,
  saved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX saved_sets_user_local_id_key ON public.saved_sets (user_id, local_id) WHERE local_id IS NOT NULL;
CREATE INDEX saved_sets_user_id_idx ON public.saved_sets (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_sets TO authenticated;
GRANT ALL ON public.saved_sets TO service_role;

ALTER TABLE public.saved_sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own saved sets"
ON public.saved_sets FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);