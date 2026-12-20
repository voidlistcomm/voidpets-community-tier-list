-- Auto-create a profiles row for every new account.
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk).
-- The parent must run it — do NOT expect the app to run it.
--
-- WHY: public.profiles only gains a row when a user saves their floor
-- or username in the Account tab (app upsert). Auth accounts created
-- before that — e.g. richardfrantzen36 and william06tri — have no
-- profiles row at all, and Allen's own row did not exist until he
-- saved on Dec 19, 2026, even though his account had voted and
-- commented since Dec 18. A missing row also meant the app's floor /
-- username saves failed until the write grant in
-- 20261219_grant_profiles_write.sql landed.
--
-- This migration (a) installs a trigger on auth.users so every new
-- signup gets a profiles row automatically, and (b) backfills a row
-- for every existing auth user that does not have one yet. Only the
-- id is filled in; username / display_name / floor stay NULL until
-- the user sets them, exactly as if they had just signed up.
--
-- Idempotent: safe to re-run. The function is CREATE OR REPLACE, the
-- trigger is dropped before being created, and both inserts use
-- ON CONFLICT DO NOTHING, so existing rows are never touched.
--
-- Sanity checks after running:
--   SELECT count(*) FROM public.profiles;
--     (should equal the number of users in auth.users)
--   SELECT count(*) FROM auth.users u
--     LEFT JOIN public.profiles p ON p.id = u.id
--     WHERE p.id IS NULL;
--     (should be 0)

-- 1. Trigger function: runs as the function owner (security definer),
-- so it bypasses RLS on public.profiles — the trigger fires during
-- signup, when no authenticated session exists yet.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, created_at, updated_at)
  VALUES (NEW.id, now(), now())
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- 2. Trigger on every new auth user.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Backfill: one row per existing auth user that has none yet.
INSERT INTO public.profiles (id, created_at, updated_at)
SELECT u.id, now(), now()
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;
