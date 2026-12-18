#!/usr/bin/env python3
"""Generate idempotent UPDATE SQL for items from research/items.json.
Reads ../research/items.json + ../entries.json (live DB snapshot Dec 18 2026).
- Updates ONLY rows that already exist in the DB (matched by id slug, with an
  explicit alias map for Fandom-vs-DB name variants). No INSERTs here.
- stat_effects <- numeric/stat-type text; passive <- effect text (Legendary/Uber).
- image_url <- verified wiki image (NamuWiki preferred; Fandom CDN images are
  best-effort — they 403 without a Referer, so the app hides broken images).
- Garden cosmetics: description set to the cosmetic-only note; no stats.
- Writes ../supabase/seeds/03_item_data.sql and prints the unmatched lists.
Run from repo/: python3 scripts/gen_item_sql.py
"""
import json, re, os
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(BASE)

def slug(n): return re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
def esc(s): return 'NULL' if s is None else "'" + str(s).replace("'", "''") + "'"

ALIASES = {
  'retro-pink-flower-necklace': 'Retro Pink Flower Collar',
  'red-bow-tie': 'Red Bowtie',
  'turquoise-heart-necklace': 'Turquoise Heart Collar',
  'shiitake-mushroom': 'Shitake Mushroom',
  'ruby-hair-ribbon': 'Ruby Hair Bow',
  'poison-mushroom': 'Death Cap Mushroom',
  'diamond-necklace': 'Diamond Collar',
  'ocean-dolphin-float': 'Sea Dolphin Float',
  'wine-ribbon-scarf': 'Maroon Ribbon Scarf',
  'nail-buffer': 'Nail Buffers',
  'leather-diary': 'Leather Journal',
  'thick-knit-scarf': 'Chunky Knit Scarf',
  'autumn-camel-scarf': 'Fall Camel Scarf',
  'aqua-spike-necklace': 'Aqua Spiked Collar',
  'black-spike-necklace': 'Black Spiked Collar',
  'pink-spike-necklace': 'Pink Spiked Collar',
  'fuzzy-gloves': 'Fuzzy Mittens',
  'anger-scarf': 'Angry Scarf',
  'envy-scarf': 'Envious Scarf',
  'jewel-pink-scarf': 'Bejeweled Pink Scarf',
  'watermelon-piercing-collar': 'Watermelon Spiked Collar',
  'prince-collar-dungeon': "Prince's Collar",
  'fluffy-rabbit': 'Fluffy Bunny',
  'ghost-scarf': 'Ghostly Scarf',
  'balance-scarf': 'Equilibrium Scarf',
  'alkali-alienation-scarf': 'Alkaline Estrangement Scarf',
  'ice-tiara': 'Icy Tiara',
}

db = json.load(open(os.path.join(ROOT, 'entries.json')))
res = json.load(open(os.path.join(ROOT, 'research', 'items.json')))['items']
byname = {}
for r in res:
    byname.setdefault(slug(r['name']), []).append(r)

lines = [
    "-- Item data: images, stat effects, passives, descriptions",
    "-- Generated Dec 18, 2026 from research/items.json (Fandom ItemDex, NamuWiki,",
    "-- FinalBoss, old Voidpet wiki Accessories). See research/items-notes.md.",
    "-- Only stat values published by a source are used; Common/Rare/Epic items",
    "-- have no passive (Fandom: N/A) and no numeric values were invented.",
    "-- Garden cosmetics are cosmetic-only (no stats) per the Voidpet wiki.",
    "-- Fandom-CDN images (static.wikia.nocookie.net) are best-effort: they 403",
    "-- without a Referer, so the app hides a broken image rather than showing it.",
    "-- Idempotent UPDATEs keyed by id; safe to run more than once. No INSERTs.",
    "",
]
matched = 0; unmatched = []
for x in sorted([e for e in db if e['category'] == 'item'], key=lambda z: z['name']):
    want = 'garden' if (x.get('rarity') == 'Unclassified' and not x.get('item_slot')) else 'dungeon'
    key = ALIASES.get(x['id'], x['name'])
    cands = [c for c in byname.get(slug(key), []) if c['collection'] == want]
    if not cands:
        unmatched.append(x['id']); continue
    r = cands[0]
    matched += 1
    sets = []
    if r.get('image_url'):
        sets.append(f"image_url = {esc(r['image_url'])}")
    if want == 'dungeon':
        if r.get('stat_effects'): sets.append(f"stat_effects = {esc(r['stat_effects'])}")
        if r.get('effect'): sets.append(f"passive = {esc(r['effect'])}")
    if r.get('description'): sets.append(f"summary = {esc(r['description'])}")
    if not sets: continue
    alias_note = f" -- alias: DB '{x['name']}' = research '{key}'" if x['id'] in ALIASES else f" -- {x['name']}"
    lines.append(f"UPDATE public.entries SET {', '.join(sets)} WHERE id = {esc(x['id'])};{alias_note}")

out = os.path.join(BASE, 'supabase', 'seeds', '03_item_data.sql')
open(out, 'w').write("\n".join(lines) + "\n")
print(f"matched {matched} items; unmatched db items ({len(unmatched)}): {unmatched}")
# research-only dungeon items with no DB row at all (catalogue gap candidates)
dbnames = {slug(e['name']) for e in db if e['category'] == 'item'}
alias_targets = {slug(v) for v in ALIASES.values()}
gap = [r['name'] for r in res if r['collection'] == 'dungeon' and slug(r['name']) not in dbnames and slug(r['name']) not in alias_targets]
print(f"research-only dungeon items (NOT in DB, not inserted): {len(gap)}: {gap}")
