-- Auto-generated usernames + no two usernames may match.
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk).
-- The parent must run it — do NOT expect the app to run it.
--
-- WHAT IT DOES
-- 1. Case-insensitive uniqueness: a unique index on lower(username),
--    so "Lucas" and "lucas" can never both exist. The app's username
--    change already catches a 23505 violation and shows "That username
--    is taken — try another one", so no app change is needed for this.
--    (Checked Dec 25, 2026: 10 profiles, 4 named, 6 NULL, no
--    case-duplicates, so the index creates cleanly.)
-- 2. Auto-generated usernames: the handle_new_user() trigger now
--    assigns every new signup a unique "Voidling-NNNN" name (4 random
--    digits, retried until unique) instead of leaving username NULL.
--    The name can be changed in Settings → Username like any other.
-- 3. Backfill: the 6 existing accounts with a NULL username get a
--    unique "Voidling-NNNN" name each.
--
-- Idempotent: safe to re-run. The index uses IF NOT EXISTS, the
-- function is CREATE OR REPLACE, the trigger is dropped before being
-- created, and the backfill only touches rows whose username is NULL.
--
-- Sanity checks after running:
--   SELECT count(*) FROM public.profiles WHERE username IS NULL;
--     (should be 0)
--   SELECT lower(username), count(*) FROM public.profiles
--     GROUP BY lower(username) HAVING count(*) > 1;
--     (should return no rows)

-- 1. No two usernames may match, ignoring case.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_unique
  ON public.profiles (lower(username));

-- 2. Auto-generate a unique username for every new signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  candidate text;
  tries int := 0;
BEGIN
  -- "Voidling-NNNN": 4 random digits, retried until no account
  -- already has it (checked case-insensitively).
  WHILE tries < 20 LOOP
    candidate := 'Voidling-' || lpad(floor(random() * 9000 + 1000)::text, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(candidate));
    tries := tries + 1;
  END LOOP;
  -- Last resort (essentially unreachable with 9,000 suffixes and a
  -- handful of accounts): a uuid-suffixed name, so the insert never
  -- leaves username NULL.
  IF candidate IS NULL OR EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(candidate)) THEN
    candidate := 'Voidling-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  END IF;
  INSERT INTO public.profiles (id, username, display_name, created_at, updated_at)
  VALUES (NEW.id, candidate, candidate, now(), now())
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Backfill: every existing account with no username gets one.
DO $$
DECLARE
  r record;
  candidate text;
  tries int;
BEGIN
  FOR r IN SELECT id FROM public.profiles WHERE username IS NULL ORDER BY created_at LOOP
    tries := 0;
    LOOP
      candidate := 'Voidling-' || lpad(floor(random() * 9000 + 1000)::text, 4, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(candidate));
      tries := tries + 1;
      IF tries > 20 THEN
        candidate := 'Voidling-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
        EXIT;
      END IF;
    END LOOP;
    UPDATE public.profiles
    SET username = candidate, display_name = candidate, updated_at = now()
    WHERE id = r.id;
  END LOOP;
END $$;
