-- *** SUPERSEDED — DO NOT RUN ***
-- This file assumed a `floor` column with a 1-100 CHECK constraint
-- (from 20261218_add_profiles_floor.sql). The live table has NO
-- `floor` column and NO CHECK at all, so there is nothing here to
-- drop and the ADD CONSTRAINT would fail. Run
-- 20261218_add_floor_column_to_profiles.sql instead — it adds the
-- `floor` column with the floor >= 1 (no upper limit) rule.
--
-- Floor numbers: remove the upper limit (was 1-100).
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk) after pushing
-- the matching App.jsx change. Until it is run, the app accepts any
-- floor >= 1 locally, but the database will still reject a floor
-- above 100 on save to Supabase (the localStorage fallback keeps
-- working for those users in the meantime).
--
-- This migration matches the schema in
-- 20261218_add_profiles_floor.sql:
--   public.profiles (user_id uuid PK references auth.users,
--                    floor int CHECK (floor IS NULL OR
--                    (floor >= 1 AND floor <= 100)), updated_at)
--
-- NOTE — live-table discrepancy: the profiles table as actually
-- created in Supabase on Dec 18, 2026 was reported to have a
-- DIFFERENT schema (id uuid PK referencing auth.users, username,
-- display_name, avatar_url, floor_layout jsonb, created_at /
-- updated_at) — i.e. it may have no `floor` column and no
-- 1-100 CHECK constraint at all. Before running this file, check
-- the live table first:
--   SELECT column_name, data_type FROM information_schema.columns
--     WHERE table_schema = 'public' AND table_name = 'profiles';
--   SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--     WHERE conrelid = 'public.profiles'::regclass;
-- If the live table has no `floor` column, do NOT run this file as
-- is — reconcile the profiles table with App.jsx (which reads/writes
-- profiles.user_id and profiles.floor) first. If it does have the
-- `floor` column with the 1-100 check, this file drops that check
-- and replaces it with floor >= 1 only.

-- Drop the old 1-100 check constraint, whatever its name is.
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%floor%'
  LOOP
    EXECUTE 'ALTER TABLE public.profiles DROP CONSTRAINT ' || quote_ident(c.conname);
  END LOOP;
END $$;

-- New rule: a set floor must be a whole number of 1 or higher,
-- with no upper limit. NULL / no row still means "not set".
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_floor_min_1
  CHECK (floor IS NULL OR floor >= 1);

-- Sanity check after running:
--   SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--     WHERE conrelid = 'public.profiles'::regclass;
-- The floor constraint should read: CHECK ((floor IS NULL) OR (floor >= 1))
