-- Settings (Dec 25, 2026) + resolved bug-report cleanup.
-- Run in the Supabase SQL editor (project ewcqmkjkvborcvsryyxk).

-- 1. Bug reports: track when a report was resolved so resolved ones can
--    be deleted 3 days later (the admin dashboard does the delete on load).
ALTER TABLE public.bug_reports ADD COLUMN IF NOT EXISTS resolved_at timestamptz;
-- Backfill: reports already resolved get their filed date as the
-- resolved date (Lucas's report was filed and resolved Dec 24, 2026).
UPDATE public.bug_reports SET resolved_at = created_at
WHERE status = 'resolved' AND resolved_at IS NULL;
DROP POLICY IF EXISTS bug_reports_delete_admin ON public.bug_reports;
CREATE POLICY bug_reports_delete_admin ON public.bug_reports
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- 2. Comments: a hide flag. Hidden notes are invisible to everyone except
--    their author (the entry modal filters them out client-side).
ALTER TABLE public.entry_descriptions ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;

-- 3. Username change log. Every username change is emailed to VoidPros
--    (voidproscontact@gmail.com) from the site and recorded here as the
--    durable record.
CREATE TABLE IF NOT EXISTS public.username_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  old_username text,
  new_username text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.username_changes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS username_changes_insert_own ON public.username_changes;
CREATE POLICY username_changes_insert_own ON public.username_changes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS username_changes_select_admin ON public.username_changes;
CREATE POLICY username_changes_select_admin ON public.username_changes
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));
