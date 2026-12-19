-- Re-cast Allen's Dec 18, 2026 tier-list votes to SS — Dec 18, 2026
-- Source: ~/workspace/voidpets-project/new-voidpets/VOTES_DEC18_TIERLISTS.md
--   (4 tier-list screenshots sent by Allen Dec 18, 2026, 16:57 EST)
-- The SS tier was added to the site Dec 18, 2026 (commit "Add SS tier above S").
-- These 11 entries sat in SSS or SS rows in Allen's screenshots, so they were
-- originally cast as S (the site only had S-D tiers then). They now move to SS.
-- Image 4 "Required" entries stay S — they are NOT included here.
-- Votes cast as: eastcottallen@gmail.com, auth user UUID b084dd55-d901-4bd2-a7ea-dd779026a0fb
-- Table/columns match CAST_VOTES_DEC18.sql: public.entry_votes (entry_id, user_id, tier).
-- NOTE: the 3 Higher Form ids below (lust/greed/down-bad-higher-form) only match
-- if their votes exist — they were added to public.entries by
-- supabase/migrations/20261218_add_higher_form_entries.sql (run Dec 18, 2026)
-- and their votes cast in CAST_VOTES_DEC18.sql. If any UPDATE below affects
-- 0 rows, that vote was never in the DB; check the verification query.
--
-- Verification (run after, as a separate query):
--   SELECT tier, count(*) FROM public.entry_votes WHERE user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb' GROUP BY tier ORDER BY tier;
--   Expected: SS 11, S 24, A 29, B 19, C 17, D 9 (total 109).
--   (Before this file: S 35, A 29, B 19, C 17, D 9.)

-- Image 1 (dungeon items) — SSS row
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'parasite-scarf' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'adventure-buddy-hat' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
-- Image 1 (dungeon items) — SS row
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'lonely-hat' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'laser-chicken-hat' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
-- Image 2 (Legendary / Higher Form pets) — SSS row
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'lust-higher-form' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'greed-higher-form' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'down-bad-higher-form' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
-- Image 2 (Legendary / Higher Form pets) — SS row
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'lust' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'defiance' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'persistence' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
-- Image 3 (Epic / Rare pets) — SSS row
UPDATE public.entry_votes SET tier = 'SS' WHERE entry_id = 'merry' AND user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
