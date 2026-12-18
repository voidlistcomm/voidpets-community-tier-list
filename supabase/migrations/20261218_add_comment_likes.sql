-- Comment likes — one like per signed-in user per field note.
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk) BEFORE likes
-- can be saved. Until it is run, the app degrades gracefully: the
-- Like buttons show 0 and are disabled with a note, and notes stay in
-- newest-first order — the app never crashes and no like is pretended
-- to be saved.
--
-- Table: one row per (comment, user). The UNIQUE constraint enforces
-- one like per user per comment; toggling a like off deletes the row.
-- comment_id references public.entry_descriptions(id) so deleting a
-- note removes its likes with it (ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS public.comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.entry_descriptions (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (comment_id, user_id)
);

ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;

-- Anyone (signed in or not) can read like counts — that is the point:
-- the count is shown on every note and drives the sort order.
DROP POLICY IF EXISTS "comment_likes_select_public" ON public.comment_likes;
CREATE POLICY "comment_likes_select_public" ON public.comment_likes
  FOR SELECT TO anon, authenticated USING (true);

-- Only the owner can add / remove their own like.
DROP POLICY IF EXISTS "comment_likes_insert_own" ON public.comment_likes;
CREATE POLICY "comment_likes_insert_own" ON public.comment_likes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comment_likes_delete_own" ON public.comment_likes;
CREATE POLICY "comment_likes_delete_own" ON public.comment_likes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Sanity check after running:
--   SELECT count(*) FROM public.comment_likes;
-- (0 is expected until someone likes a note.)
