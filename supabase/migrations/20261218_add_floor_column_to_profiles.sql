-- Profiles floor — add the missing `floor` column to the LIVE table.
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk) BEFORE floors
-- can save to the database and be seen by other visitors. Until it is
-- run, the app falls back to localStorage: a signed-in user can still
-- set their own floor and see it on their own notes on this device,
-- but no other visitor will see it.
--
-- LIVE TABLE (verified Dec 18, 2026 via the SQL Editor):
--   public.profiles (id uuid PK REFERENCES auth.users(id),
--                    username text, display_name text, avatar_url text,
--                    floor_layout jsonb, created_at, updated_at)
-- There is NO `user_id` column, NO `floor` column, and NO CHECK
-- constraint at all. The app's queries therefore use `id` (= the
-- auth user id) as the row key, NOT `user_id`.
--
-- This file SUPERSEDES 20261218_floor_no_upper_limit.sql: that file
-- assumed a `floor` column with a 1-100 CHECK constraint (from
-- 20261218_add_profiles_floor.sql, which was never the table that
-- was actually created). Do NOT run that file — there is no 1-100
-- check to drop, and it would fail on the missing `floor` column.
-- The rule here is floor >= 1 only, with no upper limit.
-- The original 20261218_add_profiles_floor.sql (CREATE TABLE with
-- user_id PK + floor 1-100) is likewise superseded and must NOT be
-- run against the live table.
--
-- Sanity check BEFORE running (expected: no `floor` row, no `user_id` row):
--   SELECT column_name, data_type FROM information_schema.columns
--     WHERE table_schema = 'public' AND table_name = 'profiles'
--     ORDER BY ordinal_position;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS floor integer;

-- Add the floor >= 1 rule idempotently in the DO block below (not
-- inline above: ADD COLUMN IF NOT EXISTS would skip an inline CHECK
-- when the column already exists, so the DO block is the single
-- place the constraint is created).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_floor_min_1'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_floor_min_1
      CHECK (floor IS NULL OR floor >= 1);
  END IF;
END $$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Anyone (signed in or not) can read floors — that is the point:
-- a floor badge is shown next to an author's name on their notes.
-- (These policies replace the ones in the superseded
-- 20261218_add_profiles_floor.sql, which wrongly used `user_id`.)
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
CREATE POLICY "profiles_select_public" ON public.profiles
  FOR SELECT TO anon, authenticated USING (true);

-- Only the owner can create / change their own row (row key is `id`).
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

-- Sanity checks after running:
--   SELECT column_name, data_type FROM information_schema.columns
--     WHERE table_schema = 'public' AND table_name = 'profiles';
-- (should now include `floor` integer)
--   SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--     WHERE conrelid = 'public.profiles'::regclass;
-- (should include: CHECK ((floor IS NULL) OR (floor >= 1)))
--   SELECT count(*) FROM public.profiles;
-- (0 is expected until someone sets a floor.)
