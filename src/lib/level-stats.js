// --- Pet stats by level (Dec 19, 2026) ----------------------------------
// Pure logic — no React, no catalogue import — so it can be unit-tested
// in Node against the real catalogue.
//
// ESTIMATED MODEL — see PET_STAT_SCALING.md for the full research note.
// No source publishes Voidpet Dungeon's per-level stat formula (Fandom,
// NamuWiki, the official blog/Dex, guides, Discord and Reddit were all
// checked Dec 19, 2026). The model below is the best documented one
// available, calibrated to the single quantitative anchor that exists:
// the official voidpet.com blog's Lv1 stats are ~2.11x lower than the
// catalogue / Fandom / in-game "BASE STATS" panel for STA/ATK/DEF across
// 9 legendaries (mean ratio 2.11, range 2.09-2.13) and ~1.55x lower for
// SPD (mean 1.55, range 1.32-1.79). Read as growth from Lv1 to the
// stage-1 level cap (Lv40 for legendaries), that is:
//
//   STA/ATK/DEF: +2.85% of base per level  ((2.11 - 1) / 39)
//   SPD:         +1.41% of base per level  ((1.55 - 1) / 39)
//   Crit:        flat — every source shows 5% at every level; no
//                evidence it changes with level.
//
// Growth is LINEAR-additive (each level adds a fixed amount), not
// compounding: the only staged data point (a Lv1 Epic Sanctimony evolved
// on video, Battle Power 329 -> 382 -> 432) gains a near-constant +53
// then +50 BP per 10-level stage while the percentage gain falls, which
// fits additive growth. BP is a composite, not a stat sum, so that is
// weak corroboration of the shape only, not the rate.
//
// What this does NOT model: stage/evolution jumps, ascension, vivid and
// equipment bonuses — the selector shows level scaling only, before
// those bonuses. Same rates are used for all rarities (no
// rarity-specific data exists). Higher Forms scale like their base pet
// (NamuWiki: no basic-stat change in Higher Form).
//
// If Allen supplies in-game numbers from a leveled pet, change the two
// rates below — everything else (UI, tests) follows automatically.

export const LEVEL_MIN = 1
export const LEVEL_MAX = 200

// Per-level growth as a fraction of the Lv1 base stat.
export const MAIN_STAT_PER_LEVEL = 0.0285 // Stamina / Attack / Defense
export const SPEED_PER_LEVEL = 0.0141 // Speed

const clampLevel = (level) => {
  const n = Math.floor(Number(level))
  if (!Number.isFinite(n)) return LEVEL_MIN
  return Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, n))
}

// statsAtLevel({ stamina, attack, defense, speed, crit }, level)
// Returns { stamina, attack, defense, speed, crit } at that level.
// Level 1 returns the base stats exactly. Null stats stay null
// (Bummer's crit is unpublished — never guessed). Crit never scales.
export function statsAtLevel(base, level) {
  const lv = clampLevel(level)
  const grow = (value, rate) =>
    value == null ? null : Math.round(value * (1 + rate * (lv - LEVEL_MIN)))
  return {
    stamina: grow(base.stamina, MAIN_STAT_PER_LEVEL),
    attack: grow(base.attack, MAIN_STAT_PER_LEVEL),
    defense: grow(base.defense, MAIN_STAT_PER_LEVEL),
    speed: grow(base.speed, SPEED_PER_LEVEL),
    crit: base.crit ?? null,
  }
}
