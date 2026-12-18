# Bundled catalogue — src/data/catalogue.json

190 entries in the same field shape as a Supabase `entries` row
(id, name, category, rarity, element, role, stamina, attack, defense,
speed, crit, passive, skills, item_slot, stat_effects, image_url,
summary, has_higher_form).

Generated Dec 18, 2026 by `../scripts/generate_catalogue.py` from:
- the live DB snapshot (all 190 entries, ids/categories/slots), plus
- `supabase/seeds/01_pet_data.sql` (60 pets: rarity, element, role,
  Higher Form flag, official Stage V art),
- `supabase/seeds/02_pet_stats.sql` (60 pets: Stage V stats, passive,
  skills, description),
- `supabase/seeds/03_item_data.sql` (129 items: image, stat effects,
  passive, description).

Counts: 60 pets, all with official Stage V art; 58 with Stage V stats
(Rancor and Dauntless have none published yet — intentionally null, never
guessed); 6 Higher Forms (Lust, Greed, Down Bad, Sloth, Estrangement,
Pride); 130 items, 61 with images, 106 with stat effects, 39 with a
passive. Pet rarities: 32 Legendary / 11 Epic / 17 Rare.

The app uses this bundle when the Supabase `entries` table is empty,
unpopulated (no pet with an image_url), or unreachable. When the DB is
populated, live DB rows win and this bundle is not used. Re-run the
generator after any seed change: `python3 scripts/generate_catalogue.py`
