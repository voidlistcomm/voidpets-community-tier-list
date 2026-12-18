-- 04_item_cleanup_dec18.sql — Dungeon-only item cleanup, Dec 18, 2026
-- Applies the ITEMS_REALITY_AUDIT.md findings to the LIVE Supabase DB (ewcqmkjkvborcvsryyxk).
-- Run in the Supabase dashboard SQL editor, signed in as voidlistcomm, AFTER reviewing.
-- Local catalogue (src/data/catalogue.json) and 00_base seed were already updated to match;
-- this file brings the live DB into line. Idempotent: DELETEs/UPDATEs are keyed by id,
-- INSERTs use ON CONFLICT DO NOTHING. Do NOT run 03b_item_inserts_review_only.sql after
-- this — its 17 missing-item inserts are included here, and its ruby-collar insert is
-- superseded (ruby-necklace is fixed in place below instead).
-- Sources: Fandom Voidpet Dungeon ItemDex (fetched live Dec 18, 2026, 123 rows) + NamuWiki
-- Voidpet Dungeon /Item page. Uber total re-checked Dec 18, 2026 against NamuWiki Uber
-- section (5 items), Fandom ItemDex Uber rows (6), FinalBoss Uber list — union is 7 Uber
-- items, no 8th Uber item exists in any source checked. In-game Items-screen screenshot
-- (Dec 18, 2026) shows Pumpkin Hat and Santa Hat in the collection grid. They were wrongly
-- treated here as old-web-game cosmetics; the user proved in-game (ITEM INFO screenshots,
-- Dec 18, 2026) that they are Legendary Dungeon battle gear. They are now added separately
-- in 05_seasonal_items_dec18.sql, along with Turkey Scarf (Legendary Neck, Nov 2026
-- monthly rotation).

-- 1. Remove the 24 garden-only / old-app items (audit §1).
DELETE FROM public.entries WHERE id IN (
  'anxiety-scarf',
  'birthday-cake-hat',
  'blue-tie',
  'bubblegum-scarf',
  'checkered-scarf',
  'coke-hat',
  'felt-fedora',
  'floral-crochet-hat',
  'golden-halo',
  'ice-cream-hat',
  'jellyfish-scarf',
  'lemon-dolphin-float',
  'paisley-cowboy-scarf',
  'pink-cowboy-hat',
  'pirate-hat',
  'plunger',
  'prince-collar',
  'rainbow-party-hat',
  'serpent-scarf',
  'silk-top-hat',
  'sorrow-scarf',
  'special-top-hat',
  'spider-necklace',
  'wizard-cape'
);

-- 2. Rename 28 items to Fandom ItemDex canonical spellings (audit §2b). Ids unchanged.
UPDATE public.entries SET name = 'Retro Pink Flower Collar' WHERE id = 'retro-pink-flower-necklace'; -- was 'Retro Pink Flower Necklace'
UPDATE public.entries SET name = 'Red Bowtie' WHERE id = 'red-bow-tie'; -- was 'Red Bow Tie'
UPDATE public.entries SET name = 'Turquoise Heart Collar' WHERE id = 'turquoise-heart-necklace'; -- was 'Turquoise Heart Necklace'
UPDATE public.entries SET name = 'Shitake Mushroom' WHERE id = 'shiitake-mushroom'; -- was 'Shiitake Mushroom'
UPDATE public.entries SET name = 'Ruby Hair Bow' WHERE id = 'ruby-hair-ribbon'; -- was 'Ruby Hair Ribbon'
UPDATE public.entries SET name = 'Death Cap Mushroom' WHERE id = 'poison-mushroom'; -- was 'Poison Mushroom'
UPDATE public.entries SET name = 'Diamond Collar' WHERE id = 'diamond-necklace'; -- was 'Diamond Necklace'
UPDATE public.entries SET name = 'Sea Dolphin Float' WHERE id = 'ocean-dolphin-float'; -- was 'Ocean Dolphin Float'
UPDATE public.entries SET name = 'Maroon Ribbon Scarf' WHERE id = 'wine-ribbon-scarf'; -- was 'Wine Ribbon Scarf'
UPDATE public.entries SET name = 'Nail Buffers' WHERE id = 'nail-buffer'; -- was 'Nail Buffer'
UPDATE public.entries SET name = 'Leather Journal' WHERE id = 'leather-diary'; -- was 'Leather Diary'
UPDATE public.entries SET name = 'Chunky Knit Scarf' WHERE id = 'thick-knit-scarf'; -- was 'Thick Knit Scarf'
UPDATE public.entries SET name = 'Fall Camel Scarf' WHERE id = 'autumn-camel-scarf'; -- was 'Autumn Camel Scarf'
UPDATE public.entries SET name = 'Aqua Spiked Collar' WHERE id = 'aqua-spike-necklace'; -- was 'Aqua Spike Necklace'
UPDATE public.entries SET name = 'Black Spiked Collar' WHERE id = 'black-spike-necklace'; -- was 'Black Spike Necklace'
UPDATE public.entries SET name = 'Pink Spiked Collar' WHERE id = 'pink-spike-necklace'; -- was 'Pink Spike Necklace'
UPDATE public.entries SET name = 'Fuzzy Mittens' WHERE id = 'fuzzy-gloves'; -- was 'Fuzzy Gloves'
UPDATE public.entries SET name = 'Icy Tiara' WHERE id = 'ice-tiara'; -- was 'Ice Tiara'
UPDATE public.entries SET name = 'Ruby Collar' WHERE id = 'ruby-necklace'; -- was 'Ruby Necklace'
UPDATE public.entries SET name = 'Angry Scarf' WHERE id = 'anger-scarf'; -- was 'Anger Scarf'
UPDATE public.entries SET name = 'Envious Scarf' WHERE id = 'envy-scarf'; -- was 'Envy Scarf'
UPDATE public.entries SET name = 'Bejeweled Pink Scarf' WHERE id = 'jewel-pink-scarf'; -- was 'Jewel Pink Scarf'
UPDATE public.entries SET name = 'Watermelon Spiked Collar' WHERE id = 'watermelon-piercing-collar'; -- was 'Watermelon Piercing Collar'
UPDATE public.entries SET name = 'Prince''s Collar' WHERE id = 'prince-collar-dungeon'; -- was 'Prince Collar'
UPDATE public.entries SET name = 'Fluffy Bunny' WHERE id = 'fluffy-rabbit'; -- was 'Fluffy Rabbit'
UPDATE public.entries SET name = 'Ghostly Scarf' WHERE id = 'ghost-scarf'; -- was 'Ghost Scarf'
UPDATE public.entries SET name = 'Equilibrium Scarf' WHERE id = 'balance-scarf'; -- was 'Balance Scarf'
UPDATE public.entries SET name = 'Alkaline Estrangement Scarf' WHERE id = 'alkali-alienation-scarf'; -- was 'Alkali Alienation Scarf'

-- 3. Ruby Collar fix (audit §2a): was 'Ruby Necklace' with placeholder stat 'Legendary equipment' and no passive.
UPDATE public.entries SET stat_effects = to_jsonb('Attack, Crit Chance'::text), passive = 'Attacks ignore 10% of defense', summary = 'Drops from: Bogar, Flint, Syclinder Trio.' WHERE id = 'ruby-necklace';

-- 4. Relabel slot Accessory -> Trinket (audit §2c, 16 items: 8 Rare + 8 Epic).
UPDATE public.entries SET item_slot = 'Trinket' WHERE item_slot = 'Accessory';

-- 5. Plunger Hat image (ITEM_IMAGES_AUDIT.md §1, NamuWiki Item page, Legendary Head section).
UPDATE public.entries SET image_url = 'https://i.namu.wiki/i/dpDCMNVNQ0kBj54R1T9A4jawORvLt63hCmBqfButcw9g9K_faY3mywAMN2gua6KZQBGLxxK2pUPDmT29d32fJ2qh5NPdjayPn-D-t_zGgLA.webp' WHERE id = 'plunger-hat';

-- 6. Doge Scarf passive: in-game ITEM INFO screenshot (Nov 17, 2026, Facebook) shows a buffed
--    version — 'grants immunity to debuffs and 20% reduced damage for 2 turns when a debuff
--    is attempted'. Fandom still lists only the immunity. Using the in-game wording; if the
--    in-game tooltip differs, correct it from a fresh screenshot.
UPDATE public.entries SET passive = 'Gain immunity to (purgeable) debuffs; when a debuff is attempted, take 20% reduced damage for 2 turns' WHERE id = 'doge-scarf';

-- 7. Add the 21 missing real Dungeon items (audit §3). 17 from 03b inserts, 4 new.
--    Laser Chicken Hat passive: Fandom wording used. CONFLICT: FinalBoss says 'guaranteed crits
--    for the first three turns'; NamuWiki leaves it blank. Needs an in-game tooltip screenshot.
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('angler-hat', 'Angler Hat', 'item', 'Legendary', 'Head', to_jsonb('Attack, Crit Chance'::text), 'Ability cooldowns reset after killing an enemy', NULL, 'Drops from: Fregnot.') ON CONFLICT (id) DO NOTHING; -- Angler Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('bejeweled-cowboy-hat', 'Bejeweled Cowboy Hat', 'item', 'Legendary', 'Head', to_jsonb('Stamina, Defense'::text), 'Gain 10% stamina', NULL, 'Drops from: Voidweaver, Bogar, Tyrant.') ON CONFLICT (id) DO NOTHING; -- Bejeweled Cowboy Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('chef-hat', 'Chef Hat', 'item', 'Legendary', 'Head', to_jsonb('Stamina, Speed'::text), 'Heal 15% of your max health every turn', NULL, 'Drops from: Harold, Bogar, Tauron.') ON CONFLICT (id) DO NOTHING; -- Chef Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('construction-hat', 'Construction Hat', 'item', 'Legendary', 'Head', to_jsonb('Attack, Speed'::text), 'Shield effects heal for 100% of the shield value when applied', NULL, 'Drops from: Arctus.') ON CONFLICT (id) DO NOTHING; -- Construction Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('doge-scarf', 'Doge Scarf', 'item', 'Uber', 'Neck', to_jsonb('Speed, Defense'::text), 'Gain immunity to (purgeable) debuffs.', 'https://static.wikia.nocookie.net/voidpet/images/c/c3/Dogescarf.png/revision/latest?cb=20230425004011', 'Drops from: All Bosses.') ON CONFLICT (id) DO NOTHING; -- Doge Scarf
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('frog-hat', 'Frog Hat', 'item', 'Legendary', 'Head', to_jsonb('Stamina, Speed'::text), 'Stat debuffs are 25% more effective', NULL, 'Drops from: Fregnot.') ON CONFLICT (id) DO NOTHING; -- Frog Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('karen-hair', 'Karen Hair', 'item', 'Legendary', 'Head', to_jsonb('Defense, Stamina'::text), 'Act as a tank in battle', NULL, 'Drops from: Krakoth, Bogar, Meihua.') ON CONFLICT (id) DO NOTHING; -- Karen Hair
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('laser-chicken-hat', 'Laser Chicken Hat', 'item', 'Uber', 'Head', to_jsonb('Attack 20, Crit Chance 3.9% (base stats as published by NamuWiki; upgrades via void matter and ascension increase them)'::text), 'Crit Chance over 100% gives you a chance to double Crit', 'https://static.wikia.nocookie.net/voidpet/images/5/56/Laserchickenhat.png/revision/latest?cb=20230225022100', 'Drops from: All Bosses.') ON CONFLICT (id) DO NOTHING; -- Laser Chicken Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('lonely-hat', 'Lonely Hat', 'item', 'Uber', 'Head', to_jsonb('Stamina 20, Speed 5 (base stats as published by NamuWiki; upgrades via void matter and ascension increase them)'::text), 'All ability cooldowns are reduced by 1', 'https://static.wikia.nocookie.net/voidpet/images/7/79/Lonehat.png/revision/latest?cb=20230228222903', 'Drops from: All Bosses.') ON CONFLICT (id) DO NOTHING; -- Lonely Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('parasite-scarf', 'Parasite Scarf', 'item', 'Uber', 'Neck', to_jsonb('Crit Chance, Attack'::text), 'All single target skills become multi-target', 'https://static.wikia.nocookie.net/voidpet/images/1/11/Parasitescarf.png/revision/latest?cb=20230425004139', 'Drops from: All Bosses.') ON CONFLICT (id) DO NOTHING; -- Parasite Scarf
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('pearl-cloche-hat', 'Pearl Cloche Hat', 'item', 'Legendary', 'Head', to_jsonb('Speed, Stamina'::text), 'Healing effects remove a debuff from the affected allies', 'https://static.wikia.nocookie.net/voidpet/images/9/9e/Pearlcloche.png/revision/latest?cb=20230425004240', 'Drops from: Shift, Bogar, Juglaw.') ON CONFLICT (id) DO NOTHING; -- Pearl Cloche Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('pinwheel-hat', 'Pinwheel Hat', 'item', 'Legendary', 'Head', to_jsonb('Crit Chance, Stamina'::text), 'Gain 30% attack, defense, and speed based on missing HP', 'https://static.wikia.nocookie.net/voidpet/images/0/0f/Pinwheelhat.png/revision/latest?cb=20230225021230', 'Drops from: Shift, Bogar, Syclinder Trio.') ON CONFLICT (id) DO NOTHING; -- Pinwheel Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('rubber-duck-hat', 'Rubber Duck Hat', 'item', 'Uber', 'Head', to_jsonb('Attack 20, Speed 5 (base stats as published by NamuWiki; upgrades via void matter and ascension increase them)'::text), 'Stores 75% of the direct attack damage dealt by the wearer, and if the wearer falls, deals the stored damage to all enemies', NULL, '') ON CONFLICT (id) DO NOTHING; -- Rubber Duck Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('squid-hat', 'Squid Hat', 'item', 'Legendary', 'Head', to_jsonb('Stamina, Speed'::text), 'Attacks reduce enemy defense. Each attack reduces defense by 2% up to 8%', 'https://static.wikia.nocookie.net/voidpet/images/b/b7/Squidhat.png/revision/latest?cb=20230225021917', 'Drops from: Arctus.') ON CONFLICT (id) DO NOTHING; -- Squid Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('turtle-hat', 'Turtle Hat', 'item', 'Legendary', 'Head', to_jsonb('Stamina, Speed'::text), 'Stat buffs are 25% more effective', NULL, 'Drops from: McCornick.') ON CONFLICT (id) DO NOTHING; -- Turtle Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('unicorn-horn', 'Unicorn Horn', 'item', 'Legendary', 'Head', to_jsonb('Attack, Speed'::text), 'Gain 3% attack each turn', 'https://static.wikia.nocookie.net/voidpet/images/c/cd/-28.png/revision/latest?cb=20221110205050', 'Drops from: Death Quack, Bogar, Juglaw.') ON CONFLICT (id) DO NOTHING; -- Unicorn Horn
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('viking-hat', 'Viking Hat', 'item', 'Legendary', 'Head', to_jsonb('Attack, Stamina'::text), 'Deal 5% increased damage and take 5% reduced damage', NULL, 'Drops from: Skeetus.') ON CONFLICT (id) DO NOTHING; -- Viking Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('felt-fedora', 'Felt Fedora', 'item', 'Legendary', 'Head', to_jsonb('Attack 15, Defense 15 (base stats as published by NamuWiki; upgrades via void matter and ascension increase them)'::text), 'Attacks heal for 20% of damage dealt', NULL, 'Drops from: Bogar, Flint, Rosetti.') ON CONFLICT (id) DO NOTHING; -- Felt Fedora
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('silk-top-hat', 'Silk Top Hat', 'item', 'Legendary', 'Head', to_jsonb('Attack 19, Crit Chance 2% (base stats as published by NamuWiki; upgrades via void matter and ascension increase them)'::text), 'First skill used in battle has dual action', NULL, 'Drops from: Galax, Bogar, Syclinder Trio.') ON CONFLICT (id) DO NOTHING; -- Silk Top Hat
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('golden-halo', 'Golden Halo', 'item', 'Legendary', 'Head', to_jsonb('Attack 15, Stamina 15 (base stats as published by NamuWiki; upgrades via void matter and ascension increase them)'::text), 'The first time you take lethal damage in a battle, prevent the damage and heal for 30% of your max health', NULL, 'Drops from: Bogar, Breakfast Club, Kartharok.') ON CONFLICT (id) DO NOTHING; -- Golden Halo
INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) VALUES ('floral-crochet-hat', 'Floral Crochet Hat', 'item', 'Legendary', 'Head', to_jsonb('Defense, Stamina'::text), 'Heal 3% max health when hit', NULL, 'Drops from: Vulko, Bogar, Rosetti.') ON CONFLICT (id) DO NOTHING; -- Floral Crochet Hat

-- Verification (run after the above; expected: 187 / 127 / 7 / 0 / 0 / 0):
-- SELECT count(*) AS total_entries FROM public.entries; -- 187
-- SELECT count(*) AS items FROM public.entries WHERE category = 'item'; -- 127
-- SELECT count(*) AS uber_items FROM public.entries WHERE category = 'item' AND rarity = 'Uber'; -- 7
-- SELECT count(*) AS garden_left FROM public.entries WHERE rarity = 'Unclassified'; -- 0
-- SELECT count(*) AS accessory_left FROM public.entries WHERE item_slot = 'Accessory'; -- 0
-- SELECT count(*) AS placeholder_left FROM public.entries WHERE stat_effects::text LIKE '%Legendary equipment%'; -- 0
-- SELECT id, name, rarity, item_slot FROM public.entries WHERE rarity = 'Uber' ORDER BY item_slot, name;
--   -- Adventure Buddy Hat, Lonely Hat, Laser Chicken Hat, Rubber Duck Hat (Head);
--   -- Alkaline Estrangement Scarf, Doge Scarf, Parasite Scarf (Neck)
