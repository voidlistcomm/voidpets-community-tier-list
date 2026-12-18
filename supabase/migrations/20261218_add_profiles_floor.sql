-- *** SUPERSEDED — DO NOT RUN ***
-- This file's CREATE TABLE (user_id PK + floor 1-100) was never the
-- table that was actually created live. The live public.profiles is
-- keyed by `id` (= auth.users id) with username/display_name/
-- avatar_url/floor_layout columns and no `floor` column. Run
-- 20261218_add_floor_column_to_profiles.sql instead.
--
-- Profiles — what floor a contributor is on in Voidpet Dungeon.
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk) BEFORE other
-- users' floors can be seen by anyone else. Until it is run, the app
-- falls back to localStorage: a signed-in user can still set their own
-- floor and see it on their own notes on this device, but no other
-- visitor will see it, and it will not survive a different browser.
--
-- Table: one row per user. floor is nullable — NULL / no row means the
-- user has not set a floor, and the site shows nothing (never "Floor ?").
-- Floors in Voidpet Dungeon are 1-100; the CHECK enforces that range
-- for rows that do have a floor set.

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  floor int CHECK (floor IS NULL OR (floor >= 1 AND floor <= 100)),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Anyone (signed in or not) can read floors — that is the point:
-- a floor badge is shown next to an author's name on their notes.
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
CREATE POLICY "profiles_select_public" ON public.profiles
  FOR SELECT TO anon, authenticated USING (true);

-- Only the owner can create / change their own row.
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Sanity check after running:
--   SELECT count(*) FROM public.profiles;
-- (0 is expected until someone sets a floor.)
