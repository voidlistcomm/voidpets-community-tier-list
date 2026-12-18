-- Bug reports — reports submitted from the "Report a bug" form at
-- the bottom of the site.
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk) BEFORE bug
-- reports can be saved to the database. Until it is run, the form
-- degrades gracefully: the report is NOT lost — the submit still
-- opens the reporter's email app with a prefilled message to
-- voidlistcomm@gmail.com, so the report still reaches the owner.
--
-- Table: one row per report. No sign-in is required to report a bug,
-- so there is no user_id column. `status` lets the owner track
-- reports ('open' by default).

CREATE TABLE IF NOT EXISTS public.bug_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  email text,
  page text,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bug_reports ENABLE ROW LEVEL SECURITY;

-- Anyone (signed in or not) can submit a bug report.
DROP POLICY IF EXISTS "bug_reports_insert_public" ON public.bug_reports;
CREATE POLICY "bug_reports_insert_public" ON public.bug_reports
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Only signed-in users (the site owner, signed in via Supabase Auth)
-- can read the reports in the database. Anonymous visitors cannot
-- list them. The email copy sent to voidlistcomm@gmail.com is the
-- primary way the owner sees a new report.
DROP POLICY IF EXISTS "bug_reports_select_authenticated" ON public.bug_reports;
CREATE POLICY "bug_reports_select_authenticated" ON public.bug_reports
  FOR SELECT TO authenticated USING (true);

-- Sanity check after running:
--   SELECT count(*) FROM public.bug_reports;
-- (0 is expected until someone submits a report.)
