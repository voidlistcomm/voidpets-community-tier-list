-- Unread field notes (Dec 27, 2026).
--
-- WHAT THIS ADDS
--   * public.entry_comment_reads — one row per (account, entry):
--     the last time that account opened that pet/item's modal.
--     The app shows a little star on a board entry when someone else
--     left a visible note newer than the account's last-open time
--     for that entry. Allen's rule: no read row yet means never
--     opened, so EVERY note counts — a brand-new account sees stars
--     on every entry with notes until it opens each one. Own notes
--     never flag (the app excludes them when it computes the star),
--     and hidden notes never flag anyone but their author (same
--     exclusion). Signed-out visitors get no stars at all: the app
--     only loads read rows for a signed-in user.
--
--   * RLS: each account can only SELECT / INSERT / UPDATE / DELETE
--     its own rows (auth.uid() = user_id). No other account, and no
--     anonymous visitor, can see or touch anyone's read rows.
--
--   * Grants: authenticated gets SELECT, INSERT, DELETE and UPDATE
--     on all three columns. The app marks an entry read with an
--     upsert on (user_id, entry_id); PostgREST's upsert SETs every
--     payload column on conflict, INCLUDING the conflict key, so the
--     UPDATE grant must list user_id and entry_id as well as
--     last_read_at — one missing column fails the whole statement
--     with 42501 (same lesson as the Dec 26 username-save fix).
--
--   * delete_account() gains one line: an account's read rows are
--     deleted with the rest of its data. The function below is the
--     Dec 26 version verbatim plus that line.
--
-- No foreign keys: entry_id is plain text and user_id is a plain
-- uuid, mirroring entry_descriptions (whose user_id also has no FK).
-- An FK on entry_id would break read rows for board-only entries
-- (support forms, Higher Forms) that have no row in the stale
-- public.entries table.
--
-- Run once in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk).
-- Idempotent: safe to re-run (table IF NOT EXISTS, policies dropped
-- first, function CREATE OR REPLACE).
--
-- Sanity checks after running (in the SQL Editor, as postgres):
--   SELECT column_name FROM information_schema.columns
--     WHERE table_schema = 'public' AND table_name = 'entry_comment_reads'
--     ORDER BY ordinal_position;                 -- user_id, entry_id, last_read_at
--   SELECT policyname FROM pg_policies
--     WHERE tablename = 'entry_comment_reads';   -- 4 rows (select/insert/update/delete own)
--   -- As a signed-in user on the site: open any entry with a note,
--   -- then in the SQL Editor:
--   --   SELECT * FROM public.entry_comment_reads;  -- your row, as postgres you see all rows
--   -- The star on that entry is gone; entries you never opened keep theirs.

-- 1. The table ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entry_comment_reads (
  user_id uuid NOT NULL,
  entry_id text NOT NULL,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, entry_id)
);

ALTER TABLE public.entry_comment_reads ENABLE ROW LEVEL SECURITY;

-- 2. Own rows only ---------------------------------------------------------
DROP POLICY IF EXISTS "comment_reads_select_own" ON public.entry_comment_reads;
CREATE POLICY "comment_reads_select_own" ON public.entry_comment_reads
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "comment_reads_insert_own" ON public.entry_comment_reads;
CREATE POLICY "comment_reads_insert_own" ON public.entry_comment_reads
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comment_reads_update_own" ON public.entry_comment_reads;
CREATE POLICY "comment_reads_update_own" ON public.entry_comment_reads
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comment_reads_delete_own" ON public.entry_comment_reads;
CREATE POLICY "comment_reads_delete_own" ON public.entry_comment_reads
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 3. Grants ----------------------------------------------------------------
-- UPDATE lists every column on purpose: the app's upsert re-sets the
-- conflict key (user_id, entry_id) as well as last_read_at.
GRANT SELECT, INSERT, DELETE ON public.entry_comment_reads TO authenticated;
GRANT UPDATE (user_id, entry_id, last_read_at) ON public.entry_comment_reads TO authenticated;

-- 4. delete_account() also removes read rows --------------------------------
-- Dec 26, 2026 version verbatim, plus the DELETE on entry_comment_reads.
CREATE OR REPLACE FUNCTION public.delete_account(p_target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_target_is_admin boolean;
  v_rows integer;
BEGIN
  -- Caller must be an admin. Moderators are refused here even
  -- though they may ban/unban.
  SELECT is_admin INTO v_is_admin FROM public.profiles WHERE id = auth.uid();
  IF v_is_admin IS NOT TRUE THEN
    RAISE EXCEPTION 'not an admin';
  END IF;
  -- Nobody can delete their own account.
  IF p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot delete your own account';
  END IF;
  -- Nobody can delete another admin's account.
  SELECT is_admin INTO v_target_is_admin FROM public.profiles WHERE id = p_target_user_id;
  IF v_target_is_admin IS TRUE THEN
    RAISE EXCEPTION 'cannot delete an admin';
  END IF;
  -- The target must be a real auth user.
  SELECT count(*) INTO v_rows FROM auth.users WHERE id = p_target_user_id;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'user not found';
  END IF;
  -- Their data, children first so foreign keys never complain.
  -- Likes they gave.
  DELETE FROM public.comment_likes WHERE user_id = p_target_user_id;
  -- Their read rows (which entries' notes they had opened).
  DELETE FROM public.entry_comment_reads WHERE user_id = p_target_user_id;
  -- Their votes (main board and Sub 1K board).
  DELETE FROM public.entry_votes WHERE user_id = p_target_user_id;
  DELETE FROM public.sub1k_votes WHERE user_id = p_target_user_id;
  -- Their comments (likes ON those comments cascade away with them).
  DELETE FROM public.entry_descriptions WHERE user_id = p_target_user_id;
  -- Likes and comments on their published list, then the list itself.
  -- (Rows on the list from other users go with it — the list is gone.)
  DELETE FROM public.list_likes
    WHERE list_id IN (SELECT id FROM public.user_lists WHERE user_id = p_target_user_id);
  DELETE FROM public.list_comments
    WHERE list_id IN (SELECT id FROM public.user_lists WHERE user_id = p_target_user_id);
  DELETE FROM public.user_lists WHERE user_id = p_target_user_id;
  -- Their username-change log.
  DELETE FROM public.username_changes WHERE user_id = p_target_user_id;
  -- Their ban row, if they were banned.
  DELETE FROM public.banned_users WHERE target_user_id = p_target_user_id;
  -- Their profile row.
  DELETE FROM public.profiles WHERE id = p_target_user_id;
  -- Finally the auth account itself, so they cannot sign in again.
  -- (Also cascades to anything missed above via ON DELETE CASCADE.)
  DELETE FROM auth.users WHERE id = p_target_user_id;
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_account(uuid) TO authenticated;
