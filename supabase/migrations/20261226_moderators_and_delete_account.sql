-- Moderators + admin-only account deletion (Dec 26, 2026).
--
-- WHAT THIS ADDS
--   * profiles.is_moderator — a second role flag beside is_admin.
--     Allen (Spaceranger) stays the only admin. Moderators get a
--     moderator panel in the app (separate app change) that shows
--     everything the admin panel shows EXCEPT web visits.
--   * public.is_moderator() — SECURITY DEFINER helper so RLS policies
--     can test "is the caller a moderator" without recursing into
--     profiles RLS.
--   * Moderator powers (all through RLS policies + the existing RPCs):
--       - SELECT on banned_users (the other tables they need are
--         already public-read: profiles, entry_votes,
--         entry_descriptions, comment_likes, user_lists,
--         list_comments, list_likes; bug_reports is readable by any
--         signed-in user).
--       - DELETE on entry_descriptions and entry_votes (remove a
--         comment or a vote).
--       - UPDATE on bug_reports (resolve a report: status +
--         resolved_at).
--       - Ban / unban through ban_user() / unban_user() (updated
--         below so moderators may call them too).
--       - NO access of any kind to page_views SELECT (see §6).
--   * public.set_moderator(p_target_user_id, p_is_moderator) — the
--     ONLY way to change the moderator flag from the app. Admin-only.
--   * public.delete_account(p_target_user_id) — admin-only permanent
--     removal of one user's data (see §9).
--
-- SECURITY HOLE THIS ALSO CLOSES (§7 — READ THIS)
--   Until this migration, ANY signed-in user could make themselves an
--   admin: the profiles_update_own RLS policy (USING/WITH CHECK
--   auth.uid() = id) does not restrict columns, and authenticated held
--   a table-wide UPDATE grant on profiles — so
--   PATCH /profiles?id=eq.<own id> {"is_admin": true} succeeded.
--   The same hole would have applied to is_moderator the moment the
--   column existed. This migration revokes the table-wide INSERT /
--   UPDATE grants and re-grants them per column, excluding is_admin
--   and is_moderator. The app's own profile writes (floor, username /
--   display_name, avatar_url, updated_at) are all in the allowed
--   lists, so saving a floor, username or photo keeps working
--   exactly as before. Admins are still made in the SQL editor, as
--   today; moderators are made through set_moderator() below.
--
-- LIVE-vs-FILES DEVIATIONS FOUND WHILE WRITING THIS (Dec 26, 2026)
--   * page_views is readable by ANONYMOUS visitors in the live
--     project (anon REST probe returned rows; 597 rows at the time),
--     even though 20261219_admin_dashboard.sql says SELECT is
--     admin-only, and the live table has extra columns (integer id,
--     referrer, user_agent, created_at) the migration file does not
--     create. The file record and the live database have drifted.
--     This migration deliberately does NOT change what anonymous
--     visitors can do — but §6 still guarantees moderators can never
--     read the visit log, whatever permissive policy is live.
--   * The migration files contain no GRANT UPDATE / GRANT DELETE on
--     bug_reports for authenticated, yet the admin Resolve button
--     worked from the app — so those grants were probably added in
--     the SQL editor without a file. §5 re-asserts both grants so the
--     resolve and the 3-day cleanup delete keep working.
--
-- Run once in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk).
-- Idempotent: safe to re-run (every policy is dropped first, the
-- column is IF NOT EXISTS, functions are CREATE OR REPLACE).
--
-- Sanity checks after running (in the SQL Editor, as postgres):
--   SELECT column_name FROM information_schema.columns
--     WHERE table_schema = 'public' AND table_name = 'profiles'
--     AND column_name = 'is_moderator';            -- 1 row
--   SELECT proname FROM pg_proc WHERE proname IN
--     ('is_moderator', 'set_moderator', 'delete_account',
--      'ban_user', 'unban_user');                  -- 5 rows
--   SELECT policyname FROM pg_policies
--     WHERE tablename IN ('banned_users', 'entry_descriptions',
--       'entry_votes', 'bug_reports', 'page_views')
--     AND policyname LIKE '%moderator%';           -- 5 rows
--   -- As Allen (admin), signed in on the site: promote a test user
--   -- with the app's moderator button once it exists, then check the
--   -- moderator panel loads with no visits section.

-- 1. Moderator flag ------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_moderator boolean NOT NULL DEFAULT false;

-- 2. Moderator check -----------------------------------------------------
-- SECURITY DEFINER so RLS policies can call it without recursing into
-- profiles RLS (and without depending on the profiles SELECT policy
-- staying public). Returns false for anonymous callers (auth.uid()
-- is NULL) and for anyone without the flag.
CREATE OR REPLACE FUNCTION public.is_moderator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.is_moderator FROM public.profiles p WHERE p.id = auth.uid()),
    false
  );
$$;

-- The function runs as its owner, but callers still need EXECUTE for
-- the policy expressions that call it to evaluate.
GRANT EXECUTE ON FUNCTION public.is_moderator() TO authenticated;

-- 3. Moderators can read the ban log --------------------------------------
-- Everything else the moderator panel reads is already public
-- (profiles, entry_votes, entry_descriptions, comment_likes,
-- user_lists, list_comments, list_likes) or readable by any signed-in
-- user (bug_reports), so no new SELECT policy is needed for those.
DROP POLICY IF EXISTS "banned_users_select_moderator" ON public.banned_users;
CREATE POLICY "banned_users_select_moderator" ON public.banned_users
  FOR SELECT TO authenticated
  USING (public.is_moderator());

-- The SELECT grant already exists (20261219_admin_dashboard.sql);
-- re-asserted so the policy above works whichever order migrations ran.
GRANT SELECT ON public.banned_users TO authenticated;

-- 4. Moderators can delete comments and votes ----------------------------
DROP POLICY IF EXISTS "descriptions_delete_moderator" ON public.entry_descriptions;
CREATE POLICY "descriptions_delete_moderator" ON public.entry_descriptions
  FOR DELETE TO authenticated
  USING (public.is_moderator());

DROP POLICY IF EXISTS "votes_delete_moderator" ON public.entry_votes;
CREATE POLICY "votes_delete_moderator" ON public.entry_votes
  FOR DELETE TO authenticated
  USING (public.is_moderator());

-- DELETE grants already exist for authenticated on both tables
-- (20261218_add_higher_form_and_vote_constraints.sql); re-asserted.
GRANT DELETE ON public.entry_descriptions TO authenticated;
GRANT DELETE ON public.entry_votes TO authenticated;

-- 5. Moderators can resolve bug reports ----------------------------------
DROP POLICY IF EXISTS "bug_reports_update_moderator" ON public.bug_reports;
CREATE POLICY "bug_reports_update_moderator" ON public.bug_reports
  FOR UPDATE TO authenticated
  USING (public.is_moderator())
  WITH CHECK (public.is_moderator());

-- The migration files never granted UPDATE / DELETE on bug_reports to
-- authenticated, yet the admin Resolve button and the dashboard's
-- 3-day cleanup delete work from the app — those grants must have
-- been added in the SQL editor. Re-assert both here so resolving and
-- the cleanup keep working for admins and moderators alike.
GRANT UPDATE, DELETE ON public.bug_reports TO authenticated;

-- 6. Moderators can NEVER read web visits ---------------------------------
-- The live page_views table is currently readable by anonymous
-- visitors (see header) — this migration does not change that, and
-- it does not change what regular users or the admin can do. But a
-- permissive SELECT policy that covers `authenticated` would also
-- cover a signed-in moderator, so the moderator block has to be a
-- RESTRICTIVE policy: it must pass IN ADDITION to any permissive
-- policy, for the authenticated role only. Anonymous visitors are
-- unaffected (the policy does not apply to the anon role), regular
-- signed-in users pass it (they are not moderators), and the admin
-- passes it too (is_moderator is false on the admin's row).
-- The app's own visit logging (INSERT on every page load, anon or
-- signed-in) is untouched — only READING the log is blocked.
DROP POLICY IF EXISTS "page_views_no_moderator" ON public.page_views;
CREATE POLICY "page_views_no_moderator" ON public.page_views
  AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING (NOT public.is_moderator());

-- 7. Only admins may change the role flags --------------------------------
-- See the header: profiles_update_own + the table-wide UPDATE grant
-- let any signed-in user set is_admin = true on their own row today.
-- Revoke the table-wide INSERT / UPDATE and re-grant them per column,
-- excluding is_admin and is_moderator. Every column the app writes
-- (floor, username, display_name, avatar_url, floor_layout,
-- updated_at; id / created_at on insert) is in the allowed lists.
-- DELETE on profiles is untouched (owners can still delete their own
-- row, as today) and SELECT is untouched (public).
REVOKE INSERT, UPDATE ON public.profiles FROM authenticated;
GRANT INSERT (id, username, display_name, floor, avatar_url, floor_layout, created_at, updated_at)
  ON public.profiles TO authenticated;
-- id IS in the UPDATE list on purpose: PostgREST's upsert SETs every
-- payload column on conflict, including "id" itself, so an upsert on
-- an existing row fails with 42501 "permission denied for table
-- profiles" without UPDATE(id) (found Dec 26, 2026: the username save
-- broke right after this migration). It is safe: the RLS UPDATE
-- policies still require WITH CHECK (auth.uid() = id), so a user can
-- only ever "update" id to their own id — a no-op. is_admin and
-- is_moderator stay ungranted.
GRANT UPDATE (id, username, display_name, floor, avatar_url, floor_layout, updated_at)
  ON public.profiles TO authenticated;

-- 8. Promote / demote a moderator (admin-only RPC) ------------------------
-- The app promotes moderators through this function, never by
-- updating profiles directly (see §7 — direct updates of the flag
-- are not granted to anyone). Only admins may call it. It refuses
-- nothing about the target except that the target must exist: an
-- admin may flag or unflag any account, including their own — the
-- flag is meaningless on an admin's row (is_admin wins everywhere).
CREATE OR REPLACE FUNCTION public.set_moderator(p_target_user_id uuid, p_is_moderator boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_rows integer;
BEGIN
  SELECT is_admin INTO v_is_admin FROM public.profiles WHERE id = auth.uid();
  IF v_is_admin IS NOT TRUE THEN
    RAISE EXCEPTION 'not an admin';
  END IF;
  UPDATE public.profiles SET is_moderator = p_is_moderator WHERE id = p_target_user_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'user not found';
  END IF;
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_moderator(uuid, boolean) TO authenticated;

-- 9. Ban / unban: moderators may call them too ----------------------------
-- ban_user() / unban_user() (20261219_account_bans.sql) are SECURITY
-- DEFINER and bypass RLS; the caller check inside is the real gate.
-- Everything else about them is unchanged: nobody can ban
-- themselves, nobody can ban an admin, the target must be a real
-- auth user. One new rule: a moderator cannot ban another
-- moderator — only an admin can remove a moderator's access (by
-- unflagging them with set_moderator() or by banning them).
CREATE OR REPLACE FUNCTION public.ban_user(p_target_user_id uuid, p_reason text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_is_moderator boolean;
  v_target_is_admin boolean;
  v_target_is_moderator boolean;
  v_rows integer;
BEGIN
  -- Caller must be an admin or a moderator.
  SELECT is_admin, is_moderator INTO v_is_admin, v_is_moderator
    FROM public.profiles WHERE id = auth.uid();
  IF v_is_admin IS NOT TRUE AND v_is_moderator IS NOT TRUE THEN
    RAISE EXCEPTION 'not an admin or moderator';
  END IF;
  -- Nobody can ban themselves.
  IF p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot ban yourself';
  END IF;
  -- Nobody can ban an admin.
  SELECT is_admin, is_moderator INTO v_target_is_admin, v_target_is_moderator
    FROM public.profiles WHERE id = p_target_user_id;
  IF v_target_is_admin IS TRUE THEN
    RAISE EXCEPTION 'cannot ban an admin';
  END IF;
  -- A moderator cannot ban another moderator; only an admin can.
  IF v_target_is_moderator IS TRUE AND v_is_admin IS NOT TRUE THEN
    RAISE EXCEPTION 'cannot ban a moderator';
  END IF;
  -- The target must be a real auth user.
  UPDATE auth.users SET banned_until = now() + interval '100 years' WHERE id = p_target_user_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'user not found';
  END IF;
  INSERT INTO public.banned_users (target_user_id, banned_by, reason)
    VALUES (p_target_user_id, auth.uid(), p_reason)
    ON CONFLICT (target_user_id) DO UPDATE SET banned_by = EXCLUDED.banned_by, reason = EXCLUDED.reason, created_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.unban_user(p_target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_is_moderator boolean;
BEGIN
  -- Caller must be an admin or a moderator.
  SELECT is_admin, is_moderator INTO v_is_admin, v_is_moderator
    FROM public.profiles WHERE id = auth.uid();
  IF v_is_admin IS NOT TRUE AND v_is_moderator IS NOT TRUE THEN
    RAISE EXCEPTION 'not an admin or moderator';
  END IF;
  UPDATE auth.users SET banned_until = NULL WHERE id = p_target_user_id;
  DELETE FROM public.banned_users WHERE target_user_id = p_target_user_id;
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ban_user(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unban_user(uuid) TO authenticated;

-- 10. Delete an account (admin-only RPC) -----------------------------------
-- Permanently removes one user's data: their votes (entry_votes and
-- sub1k_votes), their comments (entry_descriptions — likes on those
-- comments go with them via ON DELETE CASCADE), likes they gave
-- (comment_likes), their published list (user_lists — likes and
-- comments on that list from ANY user go with it via ON DELETE
-- CASCADE), their username-change log, their ban row if any, their
-- profiles row, and finally their auth.users row, so they cannot
-- sign in again. Bans they placed on OTHER users stand (those
-- banned_users rows keep their target; banned_by becomes NULL).
--
-- Rules: only admins may call it — moderators must NOT be able to
-- delete accounts. It refuses the caller's own account and refuses
-- another admin's account. An admin MAY delete a moderator's
-- account (removing the flag with the row).
--
-- What the app sees afterwards for that user: no profiles row, so
-- username / floor lookups come back empty ("A player" fallbacks);
-- their votes are gone, so community tiers recompute without them;
-- their comments and published list are gone; sign-in fails because
-- the auth account no longer exists. There is no undo — the app
-- button for this (later change) must confirm first.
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
