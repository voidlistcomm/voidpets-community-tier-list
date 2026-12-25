-- Bug reports: let the site admin mark reports resolved from the
-- admin dashboard. The dashboard already reads `status` ('open' by
-- default), but no UPDATE policy exists on bug_reports at all, so
-- resolving from the site is denied by RLS until this runs. Run this
-- in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk).
--
-- Admin check follows the pattern in 20261219_account_bans.sql:
-- the caller's profile row must have is_admin = true.

DROP POLICY IF EXISTS "bug_reports_update_admin" ON public.bug_reports;
CREATE POLICY "bug_reports_update_admin" ON public.bug_reports
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- Sanity check after running (as the admin, signed in on the site):
--   UPDATE public.bug_reports SET status = 'resolved' WHERE status = 'open';
-- then confirm the admin dashboard shows 0 open bug reports.
