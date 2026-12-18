-- RLS policies — REVIEW ONLY. Do not run blindly.
-- The anon publishable key can read the live tables today, and anon writes
-- are denied (verified Dec 18, 2026), but the exact policies in the live
-- project could not be inspected from here. Open the Supabase dashboard >
-- Authentication > Policies, compare with the intent below, and only then
-- run this file (it drops and recreates the named policies, so it is
-- idempotent — but it will REPLACE any existing policy with the same name).
--
-- Intended access model:
--   entries: public read for everyone; writes only via the SQL editor /
--     service role (never from the browser).
--   entry_votes: public read; a signed-in user may insert/update/delete
--     ONLY rows where user_id = their own auth id. One vote per user per
--     entry is enforced by the unique constraint in
--     20261218_add_higher_form_and_vote_constraints.sql.
--   entry_descriptions: public read; a signed-in user may insert rows with
--     their own user_id, and update/delete ONLY their own rows.
--   No policy may ever expose auth.users data or service_role keys.

-- entries: public read
DROP POLICY IF EXISTS "entries_select_public" ON public.entries;
CREATE POLICY "entries_select_public" ON public.entries
  FOR SELECT TO anon, authenticated USING (true);

-- entry_votes
DROP POLICY IF EXISTS "votes_select_public" ON public.entry_votes;
CREATE POLICY "votes_select_public" ON public.entry_votes
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "votes_insert_own" ON public.entry_votes;
CREATE POLICY "votes_insert_own" ON public.entry_votes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "votes_update_own" ON public.entry_votes;
CREATE POLICY "votes_update_own" ON public.entry_votes
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "votes_delete_own" ON public.entry_votes;
CREATE POLICY "votes_delete_own" ON public.entry_votes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- entry_descriptions
DROP POLICY IF EXISTS "descriptions_select_public" ON public.entry_descriptions;
CREATE POLICY "descriptions_select_public" ON public.entry_descriptions
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "descriptions_insert_own" ON public.entry_descriptions;
CREATE POLICY "descriptions_insert_own" ON public.entry_descriptions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "descriptions_update_own" ON public.entry_descriptions;
CREATE POLICY "descriptions_update_own" ON public.entry_descriptions
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "descriptions_delete_own" ON public.entry_descriptions;
CREATE POLICY "descriptions_delete_own" ON public.entry_descriptions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
