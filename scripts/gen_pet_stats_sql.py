#!/usr/bin/env python3
"""Generate idempotent UPDATE SQL for pet stats/passive/skills/descriptions.
Reads ../research/pet_stats.json -> ../supabase/seeds/02_pet_stats.sql.
Rules: only values present in the research file are emitted. Pets whose
stat_basis is Stage I (Rancor, Dauntless) get NULL base stats and a visible
note in summary — Stage I numbers are NEVER presented as Stage V stats.
Passive is stored as text "Name — effect" (or effect only when name unknown).
Skills stored as JSONB array of {name, damage, cooldown, effect}; nulls kept.
Run from repo/: python3 scripts/gen_pet_stats_sql.py
"""
import json, re, os
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(BASE)

def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

def esc(s):
    return 'NULL' if s is None else "'" + str(s).replace("'", "''") + "'"

def num(v):
    return 'NULL' if v is None else str(v)

pets = json.load(open(os.path.join(ROOT, 'research', 'pet_stats.json')))['pets']
lines = [
    "-- Pet battle data: base stats, passive, skills, description",
    "-- Generated Dec 18, 2026 from research/pet_stats.json.",
    "-- Sources: Voidpet Dungeon Fandom wiki individual pet pages (57/60),",
    "-- NamuWiki, official voidpet.com blog. See research/pet_stats-notes.md.",
    "-- Stat basis: Stage V 'Basic stats' unless noted. Rancor & Dauntless have",
    "-- NO reliable Stage V stats: their base stats are left NULL with a note.",
    "-- Idempotent UPDATEs keyed by id; safe to run more than once.",
    "",
]
for p in sorted(pets, key=lambda x: x['name']):
    pid = slug(p['name'])
    stage1 = 'Stage I' in (p.get('stat_basis') or '')
    desc = (p.get('description') or '').strip()
    if stage1:
        summary = desc + " Note: Stage V base stats are not published in reliable sources yet, so none are shown."
        st = at = df = sp = cr = 'NULL'
    else:
        summary = desc
        st, at, df, sp, cr = (num(p.get(k)) for k in ('stamina', 'attack', 'defense', 'speed', 'crit'))
    pas = p.get('passive') or {}
    passive = None
    if pas:
        passive = (pas.get('name') + ' — ' + pas.get('effect')) if pas.get('name') else pas.get('effect')
    skills_json = json.dumps(p.get('skills') or [], ensure_ascii=False)
    lines.append(
        f"UPDATE public.entries SET stamina = {st}, attack = {at}, defense = {df}, speed = {sp}, "
        f"crit = {cr}, passive = {esc(passive)}, skills = {esc(skills_json)}::jsonb, "
        f"summary = {esc(summary)} WHERE id = {esc(pid)}; -- {p['name']}"
    )
out = os.path.join(BASE, 'supabase', 'seeds', '02_pet_stats.sql')
open(out, 'w').write("\n".join(lines) + "\n")
print(f"wrote {len(pets)} pet stat UPDATEs; stage-I-only (stats nulled): "
      f"{[p['name'] for p in pets if 'Stage I' in (p.get('stat_basis') or '')]}")
