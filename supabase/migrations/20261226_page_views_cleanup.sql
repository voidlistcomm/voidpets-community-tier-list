-- Page-view cleanup (Dec 26, 2026) — keeps the free-tier database small.
-- page_views grows by one row per page load (~100/day at current traffic).
-- The admin dashboard only ever looks at the last 14 days, so rows older
-- than 90 days are pruned daily by pg_cron. Nothing else is touched.
-- Run once in the Supabase SQL editor (dashboard > SQL Editor).
-- Verify with: select * from cron.job where jobname = 'delete-old-page-views';
--   and: select count(*) from public.page_views where visited_at < now() - interval '90 days';  -- expect 0 until Mar 2027

create extension if not exists pg_cron;

select cron.schedule(
  'delete-old-page-views',
  '0 3 * * *',
  $$delete from public.page_views where visited_at < now() - interval '90 days'$$
);
