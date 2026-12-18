#!/usr/bin/env python3
"""Generate idempotent UPDATE SQL for pet rarity/element/role/images from research JSONs.
Reads ../research/rarity.json + ../stage5_images.json, writes ../supabase/seeds/01_pet_data.sql.
No invented data: only values present in the research files are emitted.
Run from repo/ directory: python3 scripts/gen_pet_sql.py
"""
import json, re, os
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(BASE)

def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

def esc(s):
    return None if s is None else "'" + str(s).replace("'", "''") + "'"

rarity = json.load(open(os.path.join(ROOT, 'research', 'rarity.json')))['pets']
images = json.load(open(os.path.join(ROOT, 'stage5_images.json')))
lines = [
    "-- Pet data: rarity / element / role / Higher Form flag / Stage V image",
    "-- Generated Dec 18, 2026 from research/rarity.json (cross-checked Fandom wiki,",
    "-- Pocket Gamer Dec 17 2026, FinalBoss, GameGeekFusion, official voidpet.com blog)",
    "-- and stage5_images.json (official Dex Stage V SVGs, all verified HTTP 200).",
    "-- Idempotent: plain UPDATEs keyed by id; safe to run more than once.",
    "-- Run in the Supabase SQL editor (service role). Does not touch votes/descriptions.",
    "",
]
for p in sorted(rarity, key=lambda x: x['name']):
    pid = slug(p['name'])
    img = images.get(pid)
    assert img, f"missing Stage V image for {p['name']} ({pid})"
    hf = 'true' if p.get('has_higher_form') else 'false'
    lines.append(
        f"UPDATE public.entries SET rarity = {esc(p['rarity'])}, element = {esc(p.get('element'))}, "
        f"role = {esc(p.get('role'))}, has_higher_form = {hf}, image_url = {esc(img)} "
        f"WHERE id = {esc(pid)}; -- {p['name']}"
    )
out = os.path.join(BASE, 'supabase', 'seeds', '01_pet_data.sql')
open(out, 'w').write("\n".join(lines) + "\n")
print(f"wrote {len(rarity)} pet UPDATEs to {out}")
