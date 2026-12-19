// Focus Scarf effects — transcribed Dec 19, 2026 from Allen's "Focus scarf
// effects" spreadsheet (see FOCUS_SCARF_EFFECTS.md in the project root).
// Keys are catalogue pet ids; Higher Forms use the HF prefixes
// (HFDB = HigherForm Down Bad, HFS = Sloth, HFE = Estrangement,
// HFP = Pride). Values are verbatim from Allen's sheet — do not invent
// effects, and do not complete the cells marked '…' (they were cut off
// in his screenshot). "No effect" means the Focus Scarf changes nothing
// for that skill. Pets with no row here have no Focus Scarf data yet and
// must show nothing, not a guess. The "Special Top Hat" row in the sheet
// is an item, not a pet skill, and is deliberately left out.
export const FOCUS_SCARF_EFFECTS = {
  ambition: { S3: 'No effect' },
  bummer: { passive: 'Only hits one enemy', S3: 'Spread is still AOE' },
  charity: { S2: 'No effect', S3: 'Stronger single flamebud' },
  chastity: { S3: 'Apply to all enemies. Heal one random ally.' },
  cringe: { S2: 'Damage random single target', S3: 'Damage single target/Status AoE' },
  dauntless: { S3: 'Buff AoE/Damage and burn single target' },
  defiance: { S3: 'Damage single target/Statuses AoE' },
  denial: { S3: 'Damage single target/Statuses AoE' },
  disdain: { S3: 'Damage single target/Statuses AoE' },
  'down-bad': { S3: 'no effect' },
  estrangement: { S2: 'Single target damage/burn', S3: 'no effect' },
  gluttony: { S2: 'Damage single target/Brittle AoE', S3: 'Damage and bleed single target/Brittle AoE' },
  greed: { S3: 'Damage and burn single target/Def down AoE' },
  grumpy: { S3: 'Damage single target' },
  humble: { S1: 'Damage single target/Passive picks at random', S3: 'Damage single target/Buff removal AoE' },
  jealous: { S2: 'Damage and fragment removal single target', S3: 'Damage single target/Fragments all enemies' },
  judgement: { S3: 'Damage single target' },
  kind: { S3: "Stronger single Nature's Gift" },
  // Malice's S3 slot has two variants: S3A = Tear Asunder (the debuffing
  // AoE), S3B = Decimate (the follow-up after Tear Asunder).
  malice: { S3A: 'Debuff all, dmg single target', S3B: 'Damage single target' },
  merry: { S3: 'No effect' },
  nostalgia: { passive: 'Heal random target/Damage random single target…', S3: 'Single target shield/AoE defense buff' },
  pain: { S2: 'Damage single target', S3: 'single target damage/burn, AoE speed reduction…' },
  patience: { S3: 'no effect' },
  persistence: { S3: 'Damage single target, heal only top ally' },
  pride: { S3: 'single target damage and heal, AoE attack boost…' },
  rancor: { S3: 'Single target damage' },
  rapture: { S1: 'Overkill damage random single target' },
  rejection: { S3: 'no effect' },
  resistance: { S3: 'no effect' },
  sadge: { S3: 'single target debuff' },
  salty: { S2: 'No effect' },
  sanctimony: { S3: 'single target damage, AoE defense reduction' },
  scorn: { S2: 'No effect' },
  sloth: { S3: 'single target damage, AoE stun' },
  sonder: { S3: 'single target buff' },
  temperance: { S3: 'single target damage' },
  // Wistful's passive only triggers after S2 — the sheet says so.
  wistful: { passive: 'single target damage', passiveNote: 'after S2', S2: 'single target damage' },
  wrath: { passive: 'single target damage (random target)', S1: 'single target damage', S2: 'single target damage', S3: 'Single target damage' },
  HFDB: { passive: 'no effect' },
  HFS: { S1: 'single target' },
  HFE: { S2: 'single target damage/burn', S3: 'apply buffs/debuffs to all, damage only one' },
  HFP: { passive: 'damage single target, always the last target hit…', S3: 'damage one enemy, buff all allies' },
}

const HF_KEYS = { 'down-bad': 'HFDB', sloth: 'HFS', estrangement: 'HFE', pride: 'HFP' }

// Passive name is the bit before the ' — ' in the catalogue passive text,
// e.g. "Bad Vibes — At the start…" -> "Bad Vibes".
const passiveName = (pet) => {
  const text = pet.passive || ''
  const i = text.indexOf(' — ')
  return i > 0 ? text.slice(0, i) : ''
}

// Focus Scarf effects for one team pet (a collectionEntries entry, so
// Higher Forms carry their HF kit). Returns null when the pet has no row
// in the table. Rows are labelled with the skill's real catalogue name:
// "S3 — Hydro Cleave: …". A slot with no matching catalogue skill (e.g.
// Pain's S3 — the catalogue only lists two Pain skills) still shows its
// row, labelled with the slot alone rather than a guessed skill name.
export function focusScarfEffects(pet) {
  if (!pet) return null
  const isHf = typeof pet.id === 'string' && pet.id.endsWith('-higher-form')
  const baseId = isHf ? pet.id.replace(/-higher-form$/, '') : pet.id
  const key = isHf ? HF_KEYS[baseId] : baseId
  const rows = key ? FOCUS_SCARF_EFFECTS[key] : null
  if (!rows) return null
  const skills = pet.skills || []
  const out = []
  const skillRow = (slot, idx) => {
    if (rows[slot] == null) return
    const skill = skills[idx]
    out.push({ label: skill ? `${slot} — ${skill.name}` : slot, effect: rows[slot] })
  }
  skillRow('S1', 0)
  skillRow('S2', 1)
  // S3, plus Malice's two S3 variants (Tear Asunder, then Decimate).
  skillRow('S3', 2)
  skillRow('S3A', 3)
  skillRow('S3B', 4)
  if (rows.passive != null) {
    const name = passiveName(pet)
    const note = rows.passiveNote ? ` (${rows.passiveNote})` : ''
    out.push({ label: name ? `Passive — ${name}${note}` : `Passive${note}`, effect: rows.passive })
  }
  return out.length ? out : null
}
