-- Grant table privileges on public.comment_likes (Dec 19, 2026).
--
-- Root cause of broken comment likes: the original migration
-- (20261218_add_comment_likes.sql, run Dec 18, 2026) created the table
-- and its RLS policies but never issued any GRANT. A policy alone
-- confers no table privileges, so every read and write from the app
-- failed with 42501 "permission denied for table comment_likes"
-- (verified live via the anon REST API: GET and POST both 401/42501).
-- The app then treated likes as "not set up yet" and disabled the
-- Like buttons, so the heart stayed at 0.
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk). Idempotent:
-- safe to re-run. After it runs, Like buttons work for signed-in users
-- with a floor set; no app-code change is needed for the fix itself.
--
-- Sanity check after running:
--   SELECT count(*) FROM public.comment_likes;
-- (0 is expected until someone likes a note.) The anon REST API check
--   GET /rest/v1/comment_likes?select=id
-- with the publishable key should then return 200 with [] instead of
-- 401/42501.

-- Reads: anyone can read like counts — that is the point: the count is
-- shown on every note and drives the sort order.
GRANT SELECT ON public.comment_likes TO anon, authenticated;

-- Writes: only signed-in users, and only their own likes (enforced by
-- the RLS policies below as well as the app).
GRANT INSERT, DELETE ON public.comment_likes TO authenticated;

-- Re-assert the RLS policies from the original migration (no-op if
-- they already exist as written).
ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "comment_likes_select_public" ON public.comment_likes;
CREATE POLICY "comment_likes_select_public" ON public.comment_likes
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "comment_likes_insert_own" ON public.comment_likes;
CREATE POLICY "comment_likes_insert_own" ON public.comment_likes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comment_likes_delete_own" ON public.comment_likes;
CREATE POLICY "comment_likes_delete_own" ON public.comment_likes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
