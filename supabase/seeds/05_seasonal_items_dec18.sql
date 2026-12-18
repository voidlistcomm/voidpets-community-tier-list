-- 05_seasonal_items_dec18.sql — Seasonal Dungeon items + base skill/passive fixes, Dec 18, 2026
-- Applies to the LIVE Supabase DB (ewcqmkjkvborcvsryyxk). Run in the Supabase dashboard
-- SQL editor, signed in as voidlistcomm, AFTER reviewing. NOT run yet.
-- Run AFTER 04_item_cleanup_dec18.sql (the 3 items below are new ids, so order does not
-- strictly matter, but 04 is what brings the live DB to 187 entries first).
-- Sources: user's in-game ITEM INFO screenshots, Dec 18, 2026 (Pumpkin Hat Lv42, Santa Hat
-- Lv44, Turkey Scarf Lv1) + SKILLS_PASSIVES_AUDIT.md §1/§3 for the base fixes and HF kits.
-- No base stat numbers are invented for Pumpkin/Santa: their screenshots show Lv42/Lv44
-- leveled stats, not base stats, so only stat TYPES are stored (as for other items).
-- Turkey Scarf Lv1 base stats (Defense 15, Speed 4) are recorded in the summary only,
-- because the entries schema stores stat types, not numbers, for items.
-- Higher Form kits are NOT in this file: the entries table has no higher_form column.
-- HF kits live in src/App.jsx (HF_KITS, applied when expanding -higher-form entries) and
-- in src/data/catalogue.json (higher_form field on the 6 base pets) so the DB can carry
-- them later via a migration. Base entries' kits are unchanged by the HF work.

-- 1. Three seasonal Dungeon items.
INSERT INTO public.entries (id, name, category, rarity, element, role, stamina, attack, defense, speed, crit, passive, skills, item_slot, stat_effects, image_url, summary) VALUES ('pumpkin-hat', 'Pumpkin Hat', 'item', 'Legendary', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Increase the damage of your next attack by 5% every time an enemy takes a turn. This effect increases to 10% if the enemy is a boss.', '[]'::jsonb, 'Head', '"Attack, Crit Chance"'::jsonb, NULL, 'Drops from: 1 boss (boss name unconfirmed). Seasonal Dungeon item.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.entries (id, name, category, rarity, element, role, stamina, attack, defense, speed, crit, passive, skills, item_slot, stat_effects, image_url, summary) VALUES ('santa-hat', 'Santa Hat', 'item', 'Legendary', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Whenever you buff an ally, heal them for 10% of their max HP.', '[]'::jsonb, 'Head', '"Speed, Crit Chance"'::jsonb, NULL, 'Seasonal Dungeon item.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.entries (id, name, category, rarity, element, role, stamina, attack, defense, speed, crit, passive, skills, item_slot, stat_effects, image_url, summary) VALUES ('turkey-scarf', 'Turkey Scarf', 'item', 'Legendary', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Advance the progress towards your next turn by 50% when an ally dies.', '[]'::jsonb, 'Neck', '"Defense, Speed"'::jsonb, NULL, 'Drops from: 1 boss (boss name unconfirmed). November 2026 monthly rotation Dungeon item. Lv1 base stats (in-game): Defense 15, Speed 4.') ON CONFLICT (id) DO NOTHING;

-- 2. Four firm base fixes (SKILLS_PASSIVES_AUDIT.md §1).
-- Denial: passive name "I'll Decline" -> "No Thanks" (effect text unchanged).
UPDATE public.entries SET passive = 'No Thanks — Prevent all damage from the first enemy attack.' WHERE id = 'denial';
-- Joy: passive trigger wording "a buff" -> "beneficial effects" (30% figure kept).
UPDATE public.entries SET passive = 'Light Up — Increases an ally''s speed by 30% for 1 turn when applying beneficial effects to them.' WHERE id = 'joy';
-- Rejection: Downpour gains 'Extra action.' (Nov 2026 patch; Fandom is stale/pre-patch).
UPDATE public.entries SET skills = '[{"name": "Hydro Gulp", "damage": 42, "cooldown": null, "effect": "Attack an enemy. Heal based on the damage dealt."}, {"name": "Rip Current", "damage": 90, "cooldown": 3, "effect": "Attack an enemy. Stun them for one turn."}, {"name": "Downpour", "damage": 0, "cooldown": 3, "effect": "Reduce the attack of all enemies by 30% for two turns. Extra action."}]'::jsonb WHERE id = 'rejection';
-- Patience: Take Root loses the unverified 'and heal for 135' clause.
UPDATE public.entries SET skills = '[{"name": "Blow Leaf", "damage": 30, "cooldown": null, "effect": "Attack an enemy. Heal self for 12."}, {"name": "Lifeburst", "damage": 0, "cooldown": 3, "effect": "Heal the most injured ally for 75. Hits 5 times."}, {"name": "Take Root", "damage": 0, "cooldown": 3, "effect": "Increase the defense of all allies for 2 turns. Increase their stamina by 5% for the rest of the battle."}]'::jsonb WHERE id = 'patience';

-- Verification (expected after 04 + 05): 190 entries total, 60 pets, 130 items,
-- 57 Legendary items + 7 Uber, 0 'Accessory' slots.
-- SELECT count(*) FROM public.entries;
-- SELECT count(*) FROM public.entries WHERE category = 'item';
-- SELECT passive FROM public.entries WHERE id = 'denial';
