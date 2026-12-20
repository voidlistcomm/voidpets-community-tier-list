-- Grant public read access to profiles — the missing piece behind the
-- floor badges (and usernames) not showing on other people's comments.
--
-- ROOT CAUSE (verified Dec 19, 2026): an anonymous REST query against
-- public.profiles returns:
--   42501 permission denied for table profiles
--   "Grant the required privileges to the current role with:
--    GRANT SELECT ON public.profiles TO anon;"
-- The RLS policy "profiles_select_public" (FOR SELECT TO anon,
-- authenticated USING (true)) from
-- 20261218_add_floor_column_to_profiles.sql exists, but a policy alone
-- does not confer table privileges — the anon/authenticated roles were
-- never GRANTED SELECT, so every profiles read fails and the app
-- silently shows no floor badges or usernames for anyone except the
-- signed-in user (whose own badge comes from a localStorage fallback).
-- Allen's own "FLOOR 4120" badge showing while Halica_'s "FLOOR 4880"
-- did not is exactly this: his was local, hers needed the DB read.
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk). Idempotent:
-- safe to re-run. The SELECT policy stays as the access rule (anyone
-- can read floors/usernames — that is the point of the badges); the
-- owner-only INSERT/UPDATE/DELETE policies are unchanged.
--
-- Sanity check after running (as the anon key, e.g. via curl):
--   SELECT id, username, floor FROM public.profiles
--     WHERE id = '2441e489-198a-4fc6-9ef8-6687c1561162';
-- Expected: one row, username halica_, display_name Halica_, floor 4880.
-- (Before this grant the same query fails with 42501.)

GRANT SELECT ON public.profiles TO anon, authenticated;

-- Re-assert the public-read policy in case it was dropped (no-op if
-- it already exists with the same definition).
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
CREATE POLICY "profiles_select_public" ON public.profiles
  FOR SELECT TO anon, authenticated USING (true);
