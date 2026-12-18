-- Cast 109 tier-list votes — Dec 18, 2026
-- Source: ~/workspace/voidpets-project/new-voidpets/VOTES_DEC18_TIERLISTS.md
--   (4 tier-list screenshots sent by Allen Dec 18, 2026, 16:57 EST:
--   Image 1 dungeon items, Image 2 Legendary/Higher Form pets,
--   Image 3 Epic/Rare pets, Image 4 garden items)
-- Votes cast as: eastcottallen@gmail.com, auth user UUID b084dd55-d901-4bd2-a7ea-dd779026a0fb
--   (voidlistcomm@gmail.com has NO auth user on the site, so votes cannot be cast as voidlistcomm.)
-- Count: 109 votes — S: 35, A: 29, B: 19, C: 17, D: 9. No entry appears twice.
-- Idempotent: ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier
--   (relies on the UNIQUE (entry_id, user_id) constraint from
--   supabase/migrations/20261218_add_higher_form_and_vote_constraints.sql).
--
-- *** WARNING — HIGHER FORM VOTES WILL FAIL AS WRITTEN ***
-- public.entry_votes.entry_id has a FOREIGN KEY to public.entries(id)
-- (see supabase/seeds/00_base_schema_and_entries.sql), but the 6 Higher Form
-- ids below are synthetic site ids only — they are NOT rows in public.entries
-- and NOT in src/data/catalogue.json:
--   lust-higher-form (S), greed-higher-form (S), down-bad-higher-form (S),
--   sloth-higher-form (S), pride-higher-form (A), estrangement-higher-form (A)
-- Those 6 INSERTs will fail with a foreign-key violation (23503) when this
-- file is run as a single script in the SQL Editor, and if run as one
-- transaction they will roll back the other 103 votes with them.
-- Fix before running (pick one):
--   (a) Run the 103 non-Higher-Form INSERTs first, then add 6 matching rows
--       to public.entries (id, name, category 'pet', rarity 'Uber') and run
--       the 6 Higher Form INSERTs; OR
--   (b) Skip the 6 Higher Form INSERTs — their tiers are already recorded
--       as HF_BASE_TIER in src/App.jsx, so the site shows them without votes; OR
--   (c) Drop/relax the entry_votes FK (not recommended — it protects all votes).
-- The 6 Higher Form INSERTs are included below (marked HF) so nothing is
-- dropped silently — do NOT run them until the entries rows exist.
--
-- Verification (run after, as a separate query):
--   SELECT tier, count(*) FROM public.entry_votes WHERE user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb' GROUP BY tier ORDER BY tier;
--   Expected (after the 6 HF votes are also in): S 35, A 29, B 19, C 17, D 9 (total 109).
--   Expected without the 6 HF votes: S 31, A 27, B 19, C 17, D 9 (total 103).

INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('parasite-scarf', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('adventure-buddy-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('lonely-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('laser-chicken-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('jellyfish-scarf-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('plunger-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('mermaid-scarf', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('serpent-scarf-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('cake-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('golden-halo', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('silk-top-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('rainbow-party-hat-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('ice-cream-hat-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('pirate-hat-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('prince-collar-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('blue-tie-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('checkered-scarf-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('wizard-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('purple-beanie', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('doge-scarf', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('red-horns', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('spider-necklace-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('wizard-cape-dungeon', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('floral-crochet-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('bejeweled-cowboy-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('felt-fedora', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('karen-hair', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('chef-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('unicorn-horn', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('pinwheel-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('lust-higher-form', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier; -- HF: needs an entries row first (see header)
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('greed-higher-form', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier; -- HF: needs an entries row first (see header)
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('down-bad-higher-form', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier; -- HF: needs an entries row first (see header)
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('lust', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('defiance', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('persistence', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('greed', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('rapture', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('diligence', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('sloth-higher-form', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier; -- HF: needs an entries row first (see header)
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('petulance', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('kind', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('ambition', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('pride-higher-form', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier; -- HF: needs an entries row first (see header)
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('wrath', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('devotion', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('charity', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('jealous', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('mischief', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('estrangement-higher-form', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier; -- HF: needs an entries row first (see header)
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('scorn', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('gluttony', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('nostalgia', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('patience', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('disdain', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('sloth', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('rejection', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('merry', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('sad', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('apathy', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('resistance', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('panic', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('determination', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('abandonment', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('sonder', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('joy', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('spite', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('paranoia', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('conviction', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('anxious', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('cringe', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('sadge', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('sanctimony', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('anger', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('wistful', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('wonder', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('lonely', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('grumpy', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('salty', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('envy', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('desperate', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('glee', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('pain', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('judgement', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('curious', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('stress-ball', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('soft-dumbbell', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('skinny-vanilla-latte', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('espresso-shot', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('iced-coffee', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('lychee-candle', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'S') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('yellow-palm-cap', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('aqua-spike-necklace', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('fluffy-pillow', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('peppermint-tea', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'A') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('gua-sha', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('fuzzy-gloves', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('nail-buffer', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('leather-diary', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'B') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('black-spike-necklace', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('spider-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('hibiscus-flower', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('hibiscus-chain', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('cowboy-hat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('autumn-camel-scarf', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'C') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('insulated-mug', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('matcha-latte', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('yoga-mat', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;
INSERT INTO public.entry_votes (entry_id, user_id, tier) VALUES ('weighted-blanket', 'b084dd55-d901-4bd2-a7ea-dd779026a0fb', 'D') ON CONFLICT (entry_id, user_id) DO UPDATE SET tier = EXCLUDED.tier;

-- Verification query (run separately after the INSERTs):
-- SELECT tier, count(*) FROM public.entry_votes WHERE user_id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb' GROUP BY tier ORDER BY tier;
