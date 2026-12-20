-- Grant write access to profiles — the missing piece behind username
-- and floor saves failing from the app.
--
-- ROOT CAUSE (verified Dec 19, 2026): Allen's profiles row does not
-- exist in the live DB at all — an anon REST query for his user id
-- (b084dd55-d901-4bd2-a7ea-dd779026a0fb) returns [], even though he set
-- floor 4120 repeatedly and tried to save username "Spaceranger".
-- His floor only ever saved to localStorage; the app's username save
-- failed with the generic "check your connection" toast, hiding the
-- real error. The ONLY profiles row in the table is Halica_'s
-- (2441e489-198a-4fc6-9ef8-6687c1561162), which was inserted via the
-- SQL Editor as postgres — postgres bypasses RLS and grants, so it
-- worked while every app write failed.
--
-- The owner-only INSERT/UPDATE/DELETE RLS policies from
-- 20261218_add_floor_column_to_profiles.sql exist, but a policy alone
-- does not confer table privileges — the authenticated role was never
-- GRANTED INSERT/UPDATE/DELETE, so every profiles upsert from the app
-- fails with 42501 permission denied for table profiles. This is the
-- same class of bug as the missing SELECT grant fixed in
-- 20261219_grant_profiles_select.sql (which is why reads work now and
-- writes still do not).
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk). Idempotent:
-- safe to re-run. The SELECT grant to anon is re-asserted as a no-op;
-- the owner-only write policies are unchanged (only the owner can
-- write their own row, keyed by id = auth.uid()).
--
-- Sanity check after running (as the anon key, e.g. via curl):
--   SELECT id, username, floor FROM public.profiles
--     WHERE id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
-- (Still [] until Allen saves again — but after this grant, saving
-- username "Spaceranger" from the site must create the row with
-- username + display_name = 'Spaceranger' and floor = 4120.)

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;

-- Re-assert the owner-only write policies in case any were dropped
-- (no-op if they already exist with the same definition).
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE TO authenticated USING (auth.uid() = id);
