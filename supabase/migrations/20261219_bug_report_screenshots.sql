-- Bug report screenshots — run this in the live Supabase SQL Editor
-- (project voidpets-community-tier-list, ref ewcqmkjkvborcvsryyxk)
-- BEFORE screenshot uploads work on the live site.
--
-- Adds a screenshot_urls column to public.bug_reports and creates a
-- public `bug-screenshots` Storage bucket with upload/read policies.
-- Bug reports need no sign-in, so anonymous visitors must be able to
-- upload into this bucket (and only this bucket).
--
-- Until this is run, the site degrades gracefully: the form still works,
-- the report still saves (without the screenshot column) and the mailto
-- still opens — screenshots just do not upload, and the form says so.
-- Idempotent: safe to run more than once.

-- 1. Column for the public screenshot URLs on each report row.
ALTER TABLE public.bug_reports
  ADD COLUMN IF NOT EXISTS screenshot_urls text[] NOT NULL DEFAULT '{}';

-- 2. Public bucket for the screenshots.
INSERT INTO storage.buckets (id, name, public)
VALUES ('bug-screenshots', 'bug-screenshots', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Anyone (signed in or not) may upload into this bucket only.
DROP POLICY IF EXISTS "bug_screenshots_insert_public" ON storage.objects;
CREATE POLICY "bug_screenshots_insert_public" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'bug-screenshots');

-- 4. Anyone may read the screenshots (public bucket — the URLs are
-- shared in the bug-report email to voidlistcomm@gmail.com).
DROP POLICY IF EXISTS "bug_screenshots_select_public" ON storage.objects;
CREATE POLICY "bug_screenshots_select_public" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'bug-screenshots');

-- Sanity checks after running:
--   SELECT column_name FROM information_schema.columns
--     WHERE table_schema = 'public' AND table_name = 'bug_reports'
--     AND column_name = 'screenshot_urls';
--   SELECT id, public FROM storage.buckets WHERE id = 'bug-screenshots';
-- (Both should return one row.)
