-- Admin dashboard (Dec 19, 2026) — anonymous page-view logging plus
-- the missing GRANTs that keep the dashboard (and the bug-report form)
-- from reading their own tables.
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk). Idempotent:
-- safe to re-run. Until it runs, the dashboard shows zeros for visits
-- and the bug-report / banned-account lists stay empty; nothing else
-- breaks (the app degrades gracefully).
--
-- Sanity checks after running (in the SQL Editor):
--   SELECT count(*) FROM public.page_views;  -- 0 until a visit lands
--   SELECT count(*) FROM public.bug_reports; -- reports submitted so far
--   SELECT count(*) FROM public.banned_users; -- 0 unless someone is banned
--
-- 1. Anonymous page views --------------------------------------------
-- One row per page load: path + an anonymous session id the browser
-- generates and stores in localStorage. No user id, no IP, no personal
-- data — the id only exists so repeat loads from one browser count as
-- one session. There is no backfill: visit history starts when the
-- logging code goes live (Vercel's earlier 72 visitors / 122 pageviews
-- cannot be imported).
CREATE TABLE IF NOT EXISTS public.page_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path text NOT NULL DEFAULT '/',
  session_id uuid,
  visited_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS page_views_visited_at_idx
  ON public.page_views (visited_at DESC);

ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;

-- Anyone (signed in or not) can log a visit — that is the point: most
-- visitors never sign in.
DROP POLICY IF EXISTS "page_views_insert_public" ON public.page_views;
CREATE POLICY "page_views_insert_public" ON public.page_views
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Only admins can read the log. The admin check reads public.profiles,
-- whose SELECT policy is public (USING true), so the subquery evaluates
-- for any signed-in caller.
DROP POLICY IF EXISTS "page_views_select_admin" ON public.page_views;
CREATE POLICY "page_views_select_admin" ON public.page_views
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- A policy alone confers no table privileges (the same lesson as the
-- profiles and comment-likes fixes): without these GRANTs every read
-- and write fails with 42501.
GRANT INSERT ON public.page_views TO anon, authenticated;
GRANT SELECT ON public.page_views TO authenticated;

-- 2. Missing GRANTs the dashboard depends on -------------------------
-- (a) public.bug_reports — the original migration
-- (20261218_add_bug_reports.sql) created RLS policies but never issued
-- any GRANT. So the bug-report form's database save fails with 42501
-- (only the mailto copy ever reached the owner) and the admin
-- submissions list would always be empty. The policies stay as they
-- are (INSERT public, SELECT authenticated-only); these GRANTs make
-- them actually work.
GRANT INSERT ON public.bug_reports TO anon, authenticated;
GRANT SELECT ON public.bug_reports TO authenticated;

-- (b) public.comment_likes — same missing-grant bug; the dedicated
-- migration (20261219_grant_comment_likes.sql) already grants this,
-- but re-asserting it here is idempotent and means the dashboard's
-- like counts work whichever migration runs first.
GRANT SELECT ON public.comment_likes TO anon, authenticated;

-- (c) public.banned_users — the account-bans migration
-- (20261219_account_bans.sql) set admin-only policies but no table
-- GRANT, so the admin banned-list read fails with 42501 and the list
-- silently shows "Nobody is banned". The ban/unban functions are
-- security-definer and do not need this; the direct read does.
GRANT SELECT ON public.banned_users TO authenticated;
