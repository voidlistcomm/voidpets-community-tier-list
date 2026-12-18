-- Migration 20261218: Higher Form flag, one-vote-per-user constraint,
-- description moderation fields. IDEMPOTENT — safe to run more than once.
-- Run in the Supabase SQL editor (service role / postgres). Does NOT delete
-- any rows, does NOT drop any table, does NOT touch existing votes, accounts
-- or descriptions (except: if duplicate votes already exist for the same
-- (entry_id, user_id), the unique index creation will fail and report them;
-- deduplicate those rows first — see note at the end).
--
-- Preconditions (already true per Dec 18 audit): tables entries,
-- entry_votes, entry_descriptions exist; entries has element, role, stamina,
-- attack, defense, speed, crit, passive, skills, item_slot, stat_effects.

-- 1. Higher Form flag on entries (true only for species with a genuine
--    Higher Form: Lust, Greed, Down Bad, Sloth, Estrangement, Pride).
ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS has_higher_form boolean NOT NULL DEFAULT false;

-- 2. One vote per user per entry: unique constraint (prevents duplicates
--    even if two requests race; the app already upserts, this is the
--    database-level guarantee).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'entry_votes_one_per_user'
  ) THEN
    ALTER TABLE public.entry_votes
      ADD CONSTRAINT entry_votes_one_per_user UNIQUE (entry_id, user_id);
  END IF;
END $$;

-- 3. Descriptions: allow editing your own note and reporting abuse.
--    Column names are checked first so this stays idempotent.
ALTER TABLE public.entry_descriptions
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS reported boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS report_count integer NOT NULL DEFAULT 0;

-- 4. RLS sanity: keep RLS enabled on all three tables (do not disable it).
--    These statements are no-ops if already enabled.
ALTER TABLE public.entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entry_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entry_descriptions ENABLE ROW LEVEL SECURITY;

-- 5. Grants the app needs (anon = public read; authenticated = own writes).
--    Adjust only if your existing policies already cover these.
GRANT SELECT ON public.entries TO anon, authenticated;
GRANT SELECT ON public.entry_votes TO anon, authenticated;
GRANT SELECT ON public.entry_descriptions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.entry_votes TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.entry_descriptions TO authenticated;

-- NOTE on duplicate votes: if step 2 fails with "could not create unique
-- index ... duplicate key", run this diagnostic first, keep each user's
-- latest vote, delete the older duplicates, then re-run this file:
--   SELECT entry_id, user_id, count(*) FROM public.entry_votes
--   GROUP BY entry_id, user_id HAVING count(*) > 1;
