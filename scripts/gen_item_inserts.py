#!/usr/bin/env python3
"""OPTIONAL inserts for 18 dungeon items found in research but missing from the
live DB (e.g. Laser Chicken Hat, Doge Scarf, Lonely Hat). REVIEW BEFORE RUNNING:
these names/rarities/slots come from the Fandom ItemDex + NamuWiki (see
research/items-notes.md). They are NOT part of the main apply sequence.
Writes ../supabase/seeds/03b_item_inserts_review_only.sql
"""
import json, re, os
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(BASE)
def slug(n): return re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
def esc(s): return 'NULL' if s is None else "'" + str(s).replace("'", "''") + "'"
db = json.load(open(os.path.join(ROOT, 'entries.json')))
res = json.load(open(os.path.join(ROOT, 'research', 'items.json')))['items']
dbnames = {slug(e['name']) for e in db if e['category'] == 'item'}
gap = [r for r in res if r['collection'] == 'dungeon' and slug(r['name']) not in dbnames]
# exclude alias targets already handled in 03 (their DB rows exist under other names)
handled = {'retro-pink-flower-collar','red-bowtie','turquoise-heart-collar','shitake-mushroom',
 'ruby-hair-bow','death-cap-mushroom','diamond-collar','sea-dolphin-float','maroon-ribbon-scarf',
 'nail-buffers','leather-journal','chunky-knit-scarf','fall-camel-scarf','aqua-spiked-collar',
 'black-spiked-collar','pink-spiked-collar','fuzzy-mittens','angry-scarf','envious-scarf',
 'bejeweled-pink-scarf','watermelon-spiked-collar',"prince-s-collar",'fluffy-bunny',
 'ghostly-scarf','equilibrium-scarf','alkaline-estrangement-scarf','icy-tiara'}
gap = [r for r in gap if slug(r['name']) not in handled]
lines = [
    "-- OPTIONAL / REVIEW ONLY: insert dungeon items missing from the live DB.",
    "-- Do NOT run blindly: confirm each item belongs in the catalogue first.",
    "-- Source: Fandom Voidpet Dungeon ItemDex + NamuWiki (research/items.json).",
    "-- ON CONFLICT DO NOTHING keeps this safe to re-run and never duplicates.",
    "",
]
for r in sorted(gap, key=lambda x: x['name']):
    lines.append(
        f"INSERT INTO public.entries (id, name, category, rarity, item_slot, stat_effects, passive, image_url, summary) "
        f"VALUES ({esc(slug(r['name']))}, {esc(r['name'])}, 'item', {esc(r.get('rarity'))}, {esc(r.get('slot'))}, "
        f"{esc(r.get('stat_effects'))}, {esc(r.get('effect'))}, {esc(r.get('image_url'))}, {esc(r.get('description'))}) "
        f"ON CONFLICT (id) DO NOTHING; -- {r['name']}"
    )
out = os.path.join(BASE, 'supabase', 'seeds', '03b_item_inserts_review_only.sql')
open(out, 'w').write("\n".join(lines) + "\n")
print(f"wrote {len(gap)} candidate inserts")
