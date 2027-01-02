-- Hashed IP logging for abuse-spotting, going forward only.
-- Run in the Supabase Dashboard > SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk). Idempotent:
-- safe to re-run.
--
-- Raw IPs are NEVER stored. The ip-hash Edge Function hashes the caller
-- IP server-side (SHA-256 + the IP_HASH_SALT secret) and the client only
-- ever sends the hash. Historical votes/notes keep ip_hash NULL.
--
-- DEPLOY ORDER (mandatory):
--   1. Run this migration FIRST.
--   2. Deploy the ip-hash Edge Function + set its IP_HASH_SALT secret
--      (see supabase/IP_HASH_DEPLOY.md).
--   3. Deploy the client code that sends ip_hash (App.jsx patch in the
--      same doc).
-- If the client sends ip_hash before this column exists, the vote/note
-- insert fails with "column does not exist" and the vote is LOST — the
-- client only falls back when the *hash lookup* fails, not when the
-- insert itself fails. So migration first, no exceptions.
--
-- READ ACCESS: entry_votes / entry_descriptions are public-read today
-- (votes_select_public / descriptions_select_public, anon +
-- authenticated, USING true), so ip_hash is readable by anyone holding
-- the anon key — same as every other vote column. That is acceptable
-- because a salted SHA-256 hash cannot be reversed to an IP without the
-- IP_HASH_SALT secret, which never leaves the Edge Function. The admin
-- dashboard fraud queries will need ip_hash added to their selects for
-- the follow-up SHARED_IP signal.

alter table public.entry_votes add column if not exists ip_hash text;
alter table public.entry_descriptions add column if not exists ip_hash text;

comment on column public.entry_votes.ip_hash is
  'Salted SHA-256 hash of the voter IP (ip-hash Edge Function, IP_HASH_SALT secret). Raw IPs are never stored. NULL for votes cast before Jan 2, 2027 and whenever the hash lookup failed.';
comment on column public.entry_descriptions.ip_hash is
  'Salted SHA-256 hash of the author IP (ip-hash Edge Function, IP_HASH_SALT secret). Raw IPs are never stored. NULL for notes posted before Jan 2, 2027 and whenever the hash lookup failed.';

-- The vote upsert re-sets every payload column on conflict, so the
-- authenticated role needs INSERT + UPDATE on the new column (votes)
-- and INSERT on it (descriptions). A policy alone confers no table
-- privileges — see the Dec 19 comment_likes grant fix. Harmless if
-- table-level grants already cover it.
grant insert (ip_hash), update (ip_hash) on public.entry_votes to authenticated;
grant insert (ip_hash) on public.entry_descriptions to authenticated;

-- Indexes for the follow-up SHARED_IP fraud signal (same ip_hash voting
-- the same tier across many entries). The signal itself is a later
-- change to src/lib/vote-fraud.js — nothing reads these yet.
create index if not exists entry_votes_ip_hash_idx
  on public.entry_votes (ip_hash);
create index if not exists entry_descriptions_ip_hash_idx
  on public.entry_descriptions (ip_hash);

-- Sanity check after running:
--   select column_name, data_type from information_schema.columns
--     where table_schema = 'public'
--     and table_name in ('entry_votes', 'entry_descriptions')
--     and column_name = 'ip_hash';
-- (Two rows, both text.)
