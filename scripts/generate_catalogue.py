#!/usr/bin/env python3
"""Generate src/data/catalogue.json for the offline/bundled fallback.

Sources (all already verified Dec 18, 2026):
  - ../../entries.json            live DB snapshot: all 190 entries, ids,
                                  categories, item slots, base summaries.
                                  Pets there are Unclassified / no image / no
                                  stats; items have no images/effects yet.
  - ../supabase/seeds/01_pet_data.sql   60 pet UPDATEs: rarity, element,
                                  role, has_higher_form, official Stage V
                                  image_url (voidpet.com Dex, verified 200).
  - ../supabase/seeds/02_pet_stats.sql  60 pet UPDATEs: Stage V base stats,
                                  passive ("Name — effect"), skills (JSONB),
                                  summary. Rancor & Dauntless stats are
                                  intentionally NULL in the seed (no reliable
                                  Stage V stats published) — that is
                                  preserved here, never filled from the
                                  Stage I numbers in research/pet_stats.json.
  - ../supabase/seeds/03_item_data.sql  129 item UPDATEs: image_url,
                                  stat_effects, passive, summary. The one
                                  DB item with no seed row keeps its base
                                  entry from entries.json.

The generator parses the seed SQL rather than the raw research JSONs, so
the bundled catalogue is exactly what the SQL would have put in the DB
(same ids, same name aliases, same garden/dungeon -dungeon splits).
Re-run after any seed change:
  python3 scripts/generate_catalogue.py
Output: src/data/catalogue.json (190 entries, DB field shape).
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECT = ROOT.parent  # ~/workspace/voidpets-project

FIELDS = [
    "id", "name", "category", "rarity", "element", "role",
    "stamina", "attack", "defense", "speed", "crit",
    "passive", "skills", "item_slot", "stat_effects",
    "image_url", "summary", "has_higher_form",
]


def split_assignments(text):
    """Split a SET clause on top-level commas (respect '...' with '' escapes)."""
    parts, cur, in_str, i = [], [], False, 0
    while i < len(text):
        ch = text[i]
        if in_str:
            cur.append(ch)
            if ch == "'":
                if i + 1 < len(text) and text[i + 1] == "'":
                    cur.append("'")
                    i += 2
                    continue
                in_str = False
        else:
            if ch == "'":
                in_str = True
                cur.append(ch)
            elif ch == ",":
                parts.append("".join(cur).strip())
                cur = []
            else:
                cur.append(ch)
        i += 1
    if cur:
        parts.append("".join(cur).strip())
    return parts


def parse_value(raw):
    raw = raw.strip()
    if raw.upper() == "NULL":
        return None
    if raw.lower() == "true":
        return True
    if raw.lower() == "false":
        return False
    if re.fullmatch(r"-?\d+", raw):
        return int(raw)
    if raw.startswith("'"):
        # SQL string literal; may carry a ::jsonb cast afterwards.
        assert raw[1:].find("'") >= 0
        # find closing quote honouring '' escapes
        out, i = [], 1
        while i < len(raw):
            ch = raw[i]
            if ch == "'":
                if i + 1 < len(raw) and raw[i + 1] == "'":
                    out.append("'")
                    i += 2
                    continue
                break
            out.append(ch)
            i += 1
        return "".join(out)
    raise ValueError(f"unparsable value: {raw!r}")


def parse_seed(path):
    """Return {entry_id: {field: value}} for one seed SQL file."""
    text = Path(path).read_text()
    updates = {}
    for m in re.finditer(
        r"UPDATE public\.entries SET (.+?) WHERE id = '([^']+)';",
        text, re.S,
    ):
        set_clause, entry_id = m.group(1), m.group(2)
        row = {}
        for part in split_assignments(set_clause):
            field, _, value = part.partition("=")
            field = field.strip()
            value = parse_value(value)
            if field == "skills" and isinstance(value, str):
                value = json.loads(value)
            row[field] = value
        updates.setdefault(entry_id, {}).update(row)
    return updates


def main():
    entries = json.loads((PROJECT / "entries.json").read_text())
    by_id = {}
    for e in entries:
        row = {f: e.get(f) for f in FIELDS}
        row["skills"] = e.get("skills") or []
        row["has_higher_form"] = bool(e.get("has_higher_form"))
        by_id[row["id"]] = row

    for seed in ("01_pet_data.sql", "02_pet_stats.sql", "03_item_data.sql"):
        for entry_id, patch in parse_seed(ROOT / "supabase" / "seeds" / seed).items():
            if entry_id not in by_id:
                print(f"WARNING: seed {seed} targets unknown id {entry_id}",
                      file=sys.stderr)
                continue
            by_id[entry_id].update(patch)

    catalogue = [by_id[e["id"]] for e in entries]  # keep DB order
    out = ROOT / "src" / "data" / "catalogue.json"
    out.write_text(json.dumps(catalogue, indent=1, ensure_ascii=False) + "\n")

    pets = [c for c in catalogue if c["category"] == "pet"]
    items = [c for c in catalogue if c["category"] == "item"]
    print(f"wrote {out} ({out.stat().st_size} bytes)")
    print(f"entries: {len(catalogue)} (pets {len(pets)}, items {len(items)})")
    print(f"pets with image_url: {sum(1 for c in pets if c['image_url'])}")
    print(f"pets with stamina: {sum(1 for c in pets if c['stamina'] is not None)}")
    print(f"pets with skills: {sum(1 for c in pets if c['skills'])}")
    print(f"higher forms: {sum(1 for c in pets if c['has_higher_form'])} "
          f"{[c['name'] for c in pets if c['has_higher_form']]}")
    print(f"items with image_url: {sum(1 for c in items if c['image_url'])}")
    print(f"items with stat_effects: {sum(1 for c in items if c['stat_effects'])}")
    print(f"items with passive: {sum(1 for c in items if c['passive'])}")
    print(f"pets with null stats: {[c['name'] for c in pets if c['stamina'] is None]}")


if __name__ == "__main__":
    main()
