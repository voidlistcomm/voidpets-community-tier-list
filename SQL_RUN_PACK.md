# SQL run pack — NEW Supabase project (voidlistcomm)

Project: `voidpets-community-tier-list`
Ref: `ewcqmkjkvborcvsryyxk`
URL: https://ewcqmkjkvborcvsryyxk.supabase.co
Dashboard SQL editor: https://supabase.com/dashboard/project/ewcqmkjkvborcvsryyxk/sql/new
Owner account: voidlistcomm@gmail.com (GitHub voidlistcomm). No SQL has been run yet.

## Before running anything — get the publishable key

1. In the Supabase dashboard for this project, go to **Settings → API**
   (left sidebar, bottom).
2. Under **Project API keys**, copy the **publishable** key (labelled
   `publishable`, formerly the `anon` key — it starts with `sb_publishable_`).
   Do NOT copy the `secret` / `service_role` key — it must never go into the
   app or into chat.
3. That key plus the URL above are the two Vercel env vars:
   - `VITE_SUPABASE_URL=https://ewcqmkjkvborcvsryyxk.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<publishable key from Settings → API>`
4. Also confirm **Authentication → Sign-in providers → Email** is enabled,
   so sign-up / email confirmation works for voting and descriptions.

## Run in the SQL editor, in this exact order, one file at a time

Paste each file's full contents into a new query, click Run, confirm success
before moving on. All files live in this repo under `supabase/`.

| # | File | What it does | Rows |
|---|------|--------------|------|
| 0 | `supabase/seeds/00_base_schema_and_entries.sql` | **Run first.** Creates `entries`, `entry_votes`, `entry_descriptions` and INSERTs the 190 base rows (60 pets + 130 items, image/stats NULL). Idempotent. | 190 INSERTs |
| 1 | `supabase/migrations/20261218_add_higher_form_and_vote_constraints.sql` | Adds `entries.has_higher_form`, unique `(entry_id, user_id)` vote constraint, `entry_descriptions.updated_at / reported / report_count`. Idempotent. | — |
| 2 | `supabase/migrations/20261218_rls_policies_review.sql` | **Review first** (see the header in the file). Replaces the named RLS policies with the intended model: public read; users write only their own votes/notes. | — |
| 3 | `supabase/seeds/01_pet_data.sql` | 60 pet UPDATEs: rarity (32 Legendary / 11 Epic / 17 Rare), element, role, `has_higher_form` (exactly 6 true), verified Stage V art URLs. | 60 UPDATEs |
| 4 | `supabase/seeds/02_pet_stats.sql` | 60 pet UPDATEs: Stage V stats, passive, skills, description. Rancor & Dauntless stats intentionally NULL (no reliable Stage V stats published). | 60 UPDATEs |
| 5 | `supabase/seeds/03_item_data.sql` | 129 item UPDATEs: verified images (71), stat effects, passives, descriptions. | 129 UPDATEs |
| 6 | `supabase/seeds/03b_item_inserts_review_only.sql` | **Optional, review first.** 18 dungeon items found in research but missing from the DB (incl. Laser Chicken Hat, Doge Scarf, Lonely Hat). `ON CONFLICT DO NOTHING`. | 18 INSERTs |

Why file 0 exists: files 01/02/03 are UPDATEs. A brand-new project has no
`entries` rows, so without file 0 they would silently affect 0 rows.

## Verify after running

Run these in the SQL editor:

```sql
select count(*) from entries;                                    -- expect 190
select count(*) from entries where image_url is not null;        -- expect 121 (60 pets + 61 items)
select count(*) from entries where has_higher_form;              -- expect 6
select count(*) from entries where category = 'pet';             -- expect 60
select count(*) from entries where category = 'item';            -- expect 130
```

Then test a real sign-up → email confirmation → sign-in round trip, cast a
vote, and publish a description. Once the DB is populated the app switches
from the bundled catalogue to live data automatically, with no redeploy.

## Deploy (Vercel, under the new email)

Vercel is not connected to Muse for this account yet. Either:
- connect Vercel as voidlistcomm@gmail.com (Muse will give a connect link),
  create a project from the new GitHub repo, and set the two env vars above; or
- in the browser, create the Vercel project from the new repo under the
  voidlistcomm account and set the same two env vars, then deploy.

The app reads `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` at build time
(`src/lib/supabase.js`); with no env vars set it falls back to the bundled
catalogue and shows a "votes/notes aren't live yet" notice instead of
crashing.
