-- Add Chagrin to public.entries so votes and field notes can be cast on it.
-- Jan 1, 2027 (Allen). Chagrin was added to src/data/catalogue.json the
-- same day (base_tier C, art /items/chagrin.png), but entry_votes.entry_id
-- and entry_descriptions.entry_id both have a FOREIGN KEY to
-- public.entries(id) — so Allen's vote on Chagrin failed with FK violation
-- 23503 ("Could not save your vote") until this row exists. Same pattern
-- as supabase/migrations/20261218_add_higher_form_entries.sql.
-- Run in the Supabase SQL Editor (project ewcqmkjkvborcvsryyxk).
-- Idempotent: ON CONFLICT DO NOTHING.
INSERT INTO public.entries (id, name, category, rarity, element, role, stamina, attack, defense, speed, crit, passive, skills, item_slot, stat_effects, image_url, summary) VALUES ('chagrin', 'Chagrin', 'pet', 'Legendary', 'Wood', 'Tank', 64, 36, 66, 47, 5, 'Skittish — Gain 50% of your speed as defense and stamina. Additionally, Razor Tail is activated after using Skedaddle and Brave Face.', '[{"name": "Razor Tail", "damage": 54, "cooldown": null, "effect": "Attack an enemy, dealing damage based on your speed. Apply a bleed for 20% of the damage."}, {"name": "Brave Face", "damage": 0, "cooldown": 3, "effect": "Gain Fortify 2 and Defense Up for 2 turns. Your next Razor Tail reduces the enemy''s attack for 2 turns."}, {"name": "Skedaddle", "damage": 0, "cooldown": 3, "effect": "Gain Speed Up for 2 turns and permanently gain 15% speed, stacking up to 3 times. Your next Razor Tail deals 100% increased damage."}]'::jsonb, NULL, NULL, '/items/chagrin.png', 'When Chagrin trips, it breaks into a sprint with its chin held high. Too proud to slow down, it flares its thorny tail, which either tears through everything in its path or overreacts and anchors it in place. If your Chagrin spikes itself into the floorboards, you may want to leave the room so it can recover without witnesses. Alternatively, hang your coat on the thorns, as the added indignity will keep it upright for hours.') ON CONFLICT (id) DO NOTHING;

-- Verification (run as a separate query after the INSERT):
-- SELECT id, name, category, rarity, element, role FROM public.entries WHERE id = 'chagrin';
-- Expected: one row, chagrin / Chagrin / pet / Legendary / Wood / Tank.
