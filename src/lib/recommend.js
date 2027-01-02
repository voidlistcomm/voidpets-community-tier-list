// --- Team Builder: recommended items (Dec 19, 2026) ------------------
// Pure logic — no React, no catalogue import — so it can be unit-tested
// in Node against the real catalogue. All scoring reads catalogue data
// only: the item's slot / passive / stat_effects, and the pet's role /
// passive / skills. Nothing is invented: a recommendation's "why" names
// the item's real effect and the pet's real skill, passive or role.
//
// Matrix synergy (Dec 27, 2026): the caller passes the confirmed
// interaction line for (item, pet) — from src/data/item-interactions.json
// (the generated Legendary/Uber matrix: text-pass pairs plus the web
// layer) or the existing Interactions matcher — as `interactionLine`.
// The bonus is tiered by how the pair was confirmed, so an explicitly
// documented pairing beats a class-level inference when the stats are
// close (Dec 27, 2026: Blue Tie is Rapture's signature item — the 8×
// Double Down — but Angry Scarf's Attack 19 outscored it at a flat
// +10, because Angry Scarf also holds a derived pair for "any
// high-damage fighter"): community +14, text/regex-matcher +12,
// derived +10. The line becomes the reason either way, so a synergy
// item beats a stat-equivalent item without one. A warning line (an
// anti-synergy from the same matrix, e.g. Blue Tie on Merry) costs −6
// and is carried through as `warning` so the UI can show it; a warning
// overrides a synergy for the same pair (the two never coexist in the
// data, but the scoring must not reward a warned pairing).
//
// Scoring, per item in the slot's pool:
//   +10  the item has a real interaction with the pet (the existing
//        Interactions matching — itemPetInteraction, passed in)
//   +5   the item's passive plays off the pet's kit (healing, shields,
//        crit, debuffs, buffs, extra actions, team attacks, cleansing)
//   +4   a role-specific passive (first-attack ignore on a Tank, more
//        damage on a Fighter)
//   +1   per stat the pet's own kit scales off (e.g. "increased by
//        attack", "Damage increased by stamina") that the item boosts,
//        capped at +2 — kit stats, on top of the role weights
//   +1   crit preference: crit is valuable on every pet, so a
//        crit-boosting item gets +1 — but only while the pet has fewer
//        than 2 crit items already picked (see recommendItemsForPet),
//        so a pet never stacks crit in every slot
//   +0-8 role-weighted stat types from stat_effects, plus a small bonus
//        (capped at +/-1.5) for published numbers on role-favoured stats
// Off-role stats count AGAINST an item (negative weights): a
// defense-first item must never top the list for a Fighter, and an
// offense-only item must never top it for a Tank. Mixed / all-stat
// items (e.g. Plunger Hat — all five stats) still score well for Tanks;
// for other roles they need a genuine interaction (see tank-stat veto
// below), since any Defense/Stamina boost makes them a tank item.
// Predominance guard: when an item's boosted stats are predominantly
// off-role for the pet (off-role weight > role weight), it is a bad fit
// for that role — unless its interaction line is a genuine
// non-defensive synergy (debuffs, buffs, crit, extra actions, healing,
// ignoring defense). A defensive interaction (shield / defense-scaling)
// never rescues a predominantly off-role item.
// Tank-stat veto (Dec 21, 2026): for every role except Tank, any item
// boosting Defense or Stamina is rejected outright — a mixed item like
// Gua Sha (Crit + Defense) passes the predominance guard above but is
// still a tank item for an attacker or healer. Only a genuine
// non-defensive interaction line rescues it. Tanks are unaffected.
// An item needs a total of CLEAR_FIT_MIN_SCORE (3) to be a clear fit;
// otherwise the slot reports "no clear fit" instead of recommending a
// random item. 3 means at least one of the role's top stats, or a
// combination worth that much — a single off-role stat never qualifies.
// Trinkets only (Dec 21, 2026): when nothing clears the bar, the best
// owned trinket with a score above 0 is shown instead, flagged
// fallback — a predominantly off-role item (score 0) is never shown,
// in the fallback or anywhere else.
export const ROLE_STAT_WEIGHTS = {
  Fighter: { Attack: 3, 'Crit Chance': 3, Speed: 2, Defense: -1, Stamina: -1 },
  Tank: { Stamina: 3, Defense: 3, Attack: -1, Speed: 0, 'Crit Chance': -2 },
  // Dec 21, 2026: Healer/Support mirror Fighter — Allen: "healers need
  // attack and crit aswell." Previously Speed/Stamina/Defense 2 with
  // Attack/Crit negative; now Attack/Crit/Speed lead like attackers.
  Healer: { Attack: 3, 'Crit Chance': 3, Speed: 2, Defense: -1, Stamina: -1 },
  Support: { Attack: 3, 'Crit Chance': 3, Speed: 2, Defense: -1, Stamina: -1 },
}
const ITEM_STAT_KEYS = ['Attack', 'Defense', 'Speed', 'Stamina', 'Crit Chance']
const RARITY_VALUE = { Uber: 4, Legendary: 3, Epic: 2, Rare: 1 }
export const CLEAR_FIT_MIN_SCORE = 3

// The bar for a "clear fit", scaled to the role's best stat weight.
// Every role's weights top out at 3, so every bar is 3 — derived here
// from the weights, not hard-coded. (Dec 19, 2026 the Healer/Support
// bar was 2 because their weights topped out at 2 and Merry got no
// trinket recommendations at all while Abandonment did; Dec 21, 2026
// Healer/Support weights mirror Fighter, so the bar is 3 again.)
export const clearFitMinForRole = (role) => {
  const weights = ROLE_STAT_WEIGHTS[role] || ROLE_STAT_WEIGHTS.Fighter
  return Math.min(CLEAR_FIT_MIN_SCORE, Math.max(...Object.values(weights)))
}

// Stats this pet's own kit scales off — read from its passive + skill
// text ("increased by attack", "Damage increased by stamina", "based
// on speed", "scales with defense", a crit mention). An item boosting
// one of these powers the kit, not just the role.
// Jan 1, 2027 (Chagrin): the trigger and the stat need not be adjacent
// — "dealing damage based on your speed" and "50% of your speed as
// defense and stamina" both scale off Speed, but the old adjacent-only
// patterns missed them, so Chagrin's kit stats came back empty and the
// recommender scored Speed items at 0 for him. The patterns now allow
// up to ~20 non-terminator characters between trigger and stat, and a
// "of your speed" conversion pattern covers the passive. Verified
// against all 61 pets: the only kit-stats change is Chagrin ([]→Speed).
export const kitStatsOf = (pet) => {
  const text = petText(pet)
  const out = new Set()
  if (/(increased by|damage increased by|scales? with|based on)[^.,;]{0,20}?attack/i.test(text)) out.add('Attack')
  if (/(based on|damage increased by|increased by)[^.,;]{0,20}?speed/i.test(text) || /\bof (?:your |the )?speed\b/i.test(text)) out.add('Speed')
  if (/(damage increased by|increased by)[^.,;]{0,20}?stamina/i.test(text)) out.add('Stamina')
  if (/scales? with[^.,;]{0,20}?defense|damage increased by[^.,;]{0,20}?defense/i.test(text)) out.add('Defense')
  if (/\bcrit/i.test(text)) out.add('Crit Chance')
  return out
}

// Stat types named in the item's stat_effects text ("Stamina, Defense"
// or "Attack 15, Crit Chance 3%"). Numbers are ignored here — see
// parseItemNumbers for the published values.
export const statTypesOf = (item) => {
  const text = typeof item?.stat_effects === 'string' ? item.stat_effects : ''
  return ITEM_STAT_KEYS.filter((k) => text.includes(k))
}

// Published numbers from stat_effects, as-is (27 of 122 items have any;
// the rest list stat types only and contribute nothing here).
const parseItemNumbers = (item) => {
  const out = {}
  const text = typeof item?.stat_effects === 'string' ? item.stat_effects : ''
  ITEM_STAT_KEYS.forEach((key) => {
    const m = text.match(new RegExp(key + '\\s+([\\d.]+)%?'))
    if (m) out[key] = parseFloat(m[1])
  })
  return out
}

const petText = (pet) => [pet.passive, ...((pet.skills || []).map((s) => s.effect || ''))].filter(Boolean).join(' ')
const findSkill = (pet, re) => (pet.skills || []).find((s) => re.test(s.effect || '') || re.test(s.name || ''))
const joinList = (list) => list.length <= 1 ? list.join('') : list.length === 2 ? `${list[0]} and ${list[1]}` : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`

// One passive-keyword fit, or null. The reason quotes the mechanism and
// names the pet's own skill where one matches — never invented.
// Only the item's passive sentence counts: stat_effects text ("Crit
// Chance") is NOT a passive, and an item whose passive says "No passive"
// has none to match on.
export const passiveFit = (item, pet, sig) => {
  const rawPassive = typeof item.passive === 'string' ? item.passive : ''
  if (!rawPassive || /^No passive/i.test(rawPassive)) return null
  const it = rawPassive
  // NOTE: word boundaries matter here. A bare /buff/ matches "Debuffs"
  // (Sorrow Scarf's passive), and a bare /heal/ matches "health"
  // (Paisley Cowboy Scarf, Prince's Collar, Black Cat Scarf, Golden
  // Rabbit Scarf) — both produced reasons crediting the wrong effect.
  // "heal" must be the word heal/heals/healing, never "health".
  // Items that trigger on healing an ALLY (Ice Tiara, Pearl Cloche
  // Hat) need the pet to actually heal an ally — a self-only healer
  // does not trigger them. And an item whose heal is conditional on
  // something else (Santa Hat: "Whenever you buff an ally, heal them")
  // is not a healing boost at all, so the generic heal branch must
  // not claim it for a pet that merely heals.
  if (/\bheals?\b|\bhealing\b/i.test(it) && !/whenever you \bbuff an ally/i.test(it)) {
    const petHeals = /ally|allies/i.test(it)
      ? (sig.allyHeals !== undefined ? sig.allyHeals : sig.heals)
      : sig.heals
    if (petHeals) {
      const skill = findSkill(pet, /\bheals?\b|\bhealing\b/i)
      return { bonus: 5, why: skill
        ? `Its passive boosts healing — ${pet.name} heals with ${skill.name}.`
        : `Its passive boosts healing, and ${pet.name}'s kit heals allies.` }
    }
  }
  if (/shield/i.test(it) && sig.shields) {
    const skill = findSkill(pet, /shield/i)
    return { bonus: 5, why: skill
      ? `Its passive plays off shields — ${pet.name} shields allies with ${skill.name}.`
      : `Its passive plays off shields, which ${pet.name}'s kit provides.` }
  }
  if (/crit/i.test(it) && sig.crit) {
    const skill = findSkill(pet, /crit/i)
    return { bonus: 5, why: skill
      ? `Its passive feeds crit, which ${pet.name}'s ${skill.name} uses.`
      : `Its passive feeds crit, which ${pet.name}'s kit uses.` }
  }
  // Debuff synergy only: immunity to debuffs (Doge Scarf) and removing
  // a debuff (Pearl Cloche Hat, caught by the cleanse rule below) are
  // not the pet's own debuffs getting stronger. Duration extension
  // (Sorrow Scarf: "Debuffs applied last 1 turn longer") only counts
  // debuffs the game treats as debuffs for extension — Brittle does
  // not count (Allen tested Dec 27, 2026) and neither does Bleed
  // (Allen tested Dec 31, 2026), so a Bleed- or Brittle-only pet
  // gets no extension fit at all (Gluttony, Curious, Paranoia,
  // Rapture, Salty: no claim is made).
  if (/\bdebuff/i.test(it) && sig.debuffs.length
    && !/immunity to/i.test(it) && !/remove a debuff/i.test(it)) {
    if (/\bdebuffs applied last/i.test(it)) {
      const ext = sig.extensionDebuffs || []
      // A delayed detonation (Chastity's Crimson Tithe) is delayed,
      // not helped, by lasting longer — no extension fit at all; the
      // pair is a warning in the matrix, not a synergy.
      if ((sig.delayedDetonation || []).length) {
        // No debuff fit — fall through to the later branches (none
        // match a duration-extension item).
      } else if (ext.length) {
        return { bonus: 5, why: `Its passive makes debuffs last longer — ${pet.name} applies ${ext.join(', ')}.` }
      }
    } else {
      return { bonus: 5, why: `Its passive plays off debuffs — ${pet.name} applies ${sig.debuffs.join(', ')}.` }
    }
  }
  // An item that triggers on buffing an ALLY (Santa Hat: "Whenever
  // you buff an ally...") needs the pet to actually buff an ally — a
  // self-buff ("gain 10% attack") does not trigger it. Generic
  // buff items (Bubblegum Scarf: "Buffs applied last...") still use
  // the pet's buffs generally, self-buffs included.
  if (/\bbuff/i.test(it) && sig.buffs.length) {
    if (/buff (an ally|allies)\b/i.test(it)) {
      const allyBuffs = sig.allyBuffs || []
      if (allyBuffs.length) {
        return { bonus: 5, why: `Its passive plays off buffs — ${pet.name} buffs allies with ${allyBuffs.join(', ')}.` }
      }
      // No ally buffs: no buff fit — fall through to the later
      // branches below instead of claiming a generic buff reason.
    } else {
      return { bonus: 5, why: `Its passive plays off buffs — ${pet.name} provides ${sig.buffs.join(', ')}.` }
    }
  }
  if (/extra action/i.test(it) && sig.extraAction) {
    return { bonus: 5, why: `Its passive gives an extra action, which ${pet.name}'s kit already uses.` }
  }
  // "Next basic attack" items are excluded: Blue Tie boosts the
  // wearer's NEXT basic attack after an ability — a team-attack
  // skill's hits are part of the ability itself, not the next basic
  // attack, so it never boosts them (Dec 27, 2026 — the same false
  // rule deleted from itemPetInteraction, also found live in the
  // interaction matrix audit). Rainbow Party Hat ("Basic attacks are
  // repeated once") still counts: it repeats the team attacks.
  if (/basic attack/i.test(it) && sig.teamAttack && !/next basic attack/i.test(it)) {
    return { bonus: 5, why: `Its passive boosts basic attacks — ${pet.name} calls the whole team to attack.` }
  }
  // Cleanse rule (tightened Dec 28, 2026): the pet must cleanse ALLIES.
  // Apathy's Sweep ("Remove a debuff at the start of each turn") and
  // Determination's "Remove all debuffs from self" are self-only and do
  // not count as a cleansing kit — the loose regex matched them and
  // wrongly paired Pearl Cloche Hat with Apathy.
  if (/cleanse|remove (a )?debuff/i.test(it) && /cleanse|remove all debuffs from (all )?allies|remove all debuffs from an ally/i.test(petText(pet))) {
    return { bonus: 5, why: `Its passive cleanses debuffs, matching ${pet.name}'s cleansing kit.` }
  }
  if (/ignore the first attack/i.test(it) && pet.role === 'Tank') {
    return { bonus: 4, why: `Its passive ignores the first attack — a Tank like ${pet.name} soaks hits for the team.` }
  }
  if (/deal \d+% more damage/i.test(it) && pet.role === 'Fighter') {
    return { bonus: 4, why: `Its passive adds damage, which suits ${pet.name} as a Fighter.` }
  }
  return null
}

// Dead-passive check (Dec 27, 2026 — Allen: "it should tell me down
// here that wizard cape has no effect on cringes passive or moves").
// An equipped item whose passive is a CONDITIONAL trigger that can
// never fire for this pet's kit is dead weight: the weak spots say so
// plainly, in the style of the Blue Tie line. Only conditional
// triggers are checked — a plain stat passive ("Gain 10% stamina")
// always works, and anything with a matrix pair or a generic-rule
// match is a deliberate pick (the caller gates on that) and is never
// flagged here. Returns the weak-spot line, or null.
export const deadPassiveReason = (item, pet, sig) => {
  const rawPassive = typeof item?.passive === 'string' ? item.passive : ''
  if (!rawPassive || /^No passive/i.test(rawPassive)) return null
  const it = rawPassive
  const noEffect = (why) => `${item.name} has no effect on ${pet.name} — ${why}.`
  // Wizard Cape: "Periodic effects immediately trigger when applied"
  // — needs a periodic effect in the kit (burn, bleed, damage/heal
  // over time). A delayed hit ("After 2 turns, deal damage") is not
  // periodic, so Cringe's Watermelon Seed does not count.
  if (/periodic effects immediately trigger/i.test(it)) {
    if (!sig.periodic) return noEffect(`nothing in ${pet.name}'s kit is a periodic effect`)
    return null
  }
  // Sorrow Scarf: "Debuffs applied last 1 turn longer" — needs a
  // debuff the game treats as a debuff for extension (Brittle does
  // not count — Allen tested Dec 27, 2026; Bleed does not count
  // either — Allen tested Dec 31, 2026).
  if (/\bdebuffs applied last/i.test(it)) {
    if (!(sig.extendableDebuffs || []).length) return noEffect(`${pet.name} applies no debuffs the scarf can extend`)
    return null
  }
  // Santa Hat: "Whenever you buff an ally, heal them" — needs the pet
  // to actually buff an ally.
  if (/whenever you buff an ally/i.test(it)) {
    if (!(sig.allyBuffs || []).length) return noEffect(`${pet.name} never buffs an ally`)
    return null
  }
  // Icy Tiara: "Healing an ally increases the damage of their next
  // attack" — needs the pet to heal an ally.
  if (/healing an ally/i.test(it)) {
    if (!sig.allyHeals) return noEffect(`${pet.name} never heals an ally`)
    return null
  }
  // Pearl Cloche Hat: "Healing effects remove a debuff from the
  // affected allies" — needs the pet to heal allies.
  if (/healing effects remove a debuff/i.test(it)) {
    if (!sig.allyHeals) return noEffect(`${pet.name} never heals an ally`)
    return null
  }
  // Bubblegum Scarf: "Buffs applied last 1 turn longer" — needs the
  // pet to apply buffs. (Word boundary: Sorrow Scarf's "Debuffs
  // applied last" must not match this branch.)
  if (/\bbuffs applied last/i.test(it)) {
    if (!(sig.buffs || []).length) return noEffect(`${pet.name} applies no buffs the scarf can extend`)
    return null
  }
  // Construction Hat: "Shield effects heal for 100% of the shield
  // value when applied" — needs the pet to shield.
  if (/shield effects heal/i.test(it)) {
    if (!sig.shields) return noEffect(`${pet.name} has no shields for it to heal`)
    return null
  }
  // Cake Scarf: "Healing effects that heal past 100% health apply a
  // shield" — needs the pet to heal at all.
  if (/healing effects that heal past/i.test(it)) {
    if (!sig.heals) return noEffect(`${pet.name} never heals`)
    return null
  }
  // Cooldown hats (Lonely / Angler / Jester): the passive names
  // ability cooldowns — needs the pet to have a skill with a cooldown.
  if (/cooldown/i.test(it)) {
    const hasCooldown = (pet.skills || []).some((s) => s.cooldown != null && s.cooldown > 0)
    if (!hasCooldown) return noEffect(`${pet.name} has no ability cooldowns for it to touch`)
    return null
  }
  // Forked Wrap: "Non-basic abilities that heal or buff a single
  // target now affect one additional ally" — needs a single-target
  // heal or buff in the kit.
  if (/heal or buff a single target/i.test(it)) {
    if (!sig.singleTargetSupport) return noEffect(`${pet.name} has no single-target heal or buff for it to extend`)
    return null
  }
  // Lemon Dolphin Float / Legionnaire Hat: damage for each debuff the
  // wearer places — needs the pet to apply debuffs (Brittle counts
  // here: whether it counts as "placing a debuff" for these is
  // untested, so the broad list is used, not the extension list).
  if (/deal damage when applying debuffs|each debuff you place/i.test(it)) {
    if (!(sig.debuffs || []).length) return noEffect(`${pet.name} applies no debuffs`)
    return null
  }
  // Frog Hat: "Stat debuffs are 25% more effective" — needs a stat
  // debuff (Attack / Defense / Speed Down) in the kit.
  if (/stat debuffs are .* more effective/i.test(it)) {
    const statDebuffs = (sig.debuffs || []).filter((d) => ['Attack Down', 'Defense Down', 'Speed Down'].includes(d))
    if (!statDebuffs.length) return noEffect(`${pet.name} applies no stat debuffs for it to strengthen`)
    return null
  }
  return null
}

const SYNERGY_BONUS = { community: 14, text: 12, derived: 10 }
const scoreItemForPet = (item, pet, sig, interactionLine, critPicked = 0, equippedCrit = 0, warning = null, synergySource = null) => {
  const weights = ROLE_STAT_WEIGHTS[pet.role] || ROLE_STAT_WEIGHTS.Fighter
  // Crit counts as a key stat (+3) while the pet has fewer than 2 crit
  // items EQUIPPED — Dec 27, 2026: a Tank's Crit weight is -2, so a
  // crit trinket that suits a Tank (Crit + Stamina/Defense) could never
  // beat a pure-Stamina one, and a Tank short on crit kept getting
  // Stamina-only trinkets recommended. Gated on equipped crit only, not
  // equipped + picked: after Allen equipped Peppermint Tea on
  // Temperance (1 equipped), the Head pick (Wizard Hat, a crit item)
  // spent the budget under the old equipped+picked rule, so the
  // trinkets stopped valuing crit and Trinket 1 recommended Yoga Mat
  // over the Peppermint Tea already equipped there — the recs told her
  // to drop her only crit item. The 2-pick cap still lives in the pool
  // restriction (restrictedToNonCrit, critPicked-based) in
  // recommendItemsForPet, not here.
  const effWeights = { ...weights, 'Crit Chance': (equippedCrit < 2 ? 3 : weights['Crit Chance']) }
  const types = statTypesOf(item)
  let statScore = 0
  types.forEach((t) => { statScore += effWeights[t] || 0 })
  const numbers = parseItemNumbers(item)
  let numBonus = 0
  Object.entries(numbers).forEach(([k, v]) => { numBonus += (effWeights[k] || 0) * v * 0.02 })
  numBonus = Math.max(Math.min(numBonus, 1.5), -1.5)
  let score = statScore + numBonus
  // Predominance guard: an item whose boosted stats are predominantly
  // off-role for this pet is a bad fit — a defensive interaction (or no
  // interaction at all) never rescues it. A genuine non-defensive
  // interaction (debuffs, buffs, crit, extra actions, healing, ignoring
  // defense) is the item's real value, so it still counts.
  const roleW = types.filter((t) => (effWeights[t] || 0) > 0).reduce((s, t) => s + effWeights[t], 0)
  const offW = types.filter((t) => (effWeights[t] || 0) < 0).reduce((s, t) => s - effWeights[t], 0)
  const predominantlyOffRole = offW > roleW
  // A warning overrides a synergy for the same pair (Dec 27, 2026):
  // a warned item never gets the interaction rescue below, or the +10.
  const synergyLine = warning ? null : interactionLine
  const defensiveInteraction = synergyLine && /shield|defense|counter damage/i.test(synergyLine)
  if (predominantlyOffRole && (!synergyLine || defensiveInteraction)) {
    return { score: 0, why: null, types }
  }
  // Tank-stat veto (Dec 21, 2026): for every role except Tank, an item
  // boosting Defense or Stamina is a tank item — Allen: "merry doesnt
  // use gua shau". A mixed item (e.g. Gua Sha: Crit + Defense) slips
  // past the predominance guard above because its on-role weight
  // outweighs its off-role weight, so this vetoes it outright. Only a
  // genuine non-defensive interaction line rescues it — the same rule
  // the predominance guard uses (a defensive interaction never
  // rescues). Tanks are unaffected: Defense/Stamina are on-role for
  // them. (Pearl Cloche Hat / Bubblegum Scarf keep their rescue for
  // Merry: their interaction lines for her are non-defensive.)
  if (pet.role !== 'Tank' && types.some((t) => t === 'Defense' || t === 'Stamina')
    && (!synergyLine || defensiveInteraction)) {
    return { score: 0, why: null, types }
  }
  // Kit-stat bonus (Dec 19, 2026): an item boosting a stat this pet's
  // own kit scales off is worth +1 per stat, capped at +2. It never
  // rescues a predominantly off-role item — the guard above already ran.
  const kitStats = kitStatsOf(pet)
  let kitBonus = 0
  types.forEach((t) => { if (kitStats.has(t)) kitBonus += 1 })
  score += Math.min(kitBonus, 2)
  // Crit preference (Dec 19, 2026): crit is valuable on every pet, so
  // a crit-boosting item gets +1 — but only while the pet has fewer
  // than 2 crit items equipped, so crit never stacks in every slot.
  if (types.includes('Crit Chance') && equippedCrit < 2) score += 1
  let why = null
  if (synergyLine) {
    // Tiered by confirmation source (see the header): a line from the
    // regex matcher carries no source and counts as text (+12).
    score += SYNERGY_BONUS[synergySource] || 12
    why = synergyLine
  } else {
    const fit = passiveFit(item, pet, sig)
    if (fit) { score += fit.bonus; why = fit.why }
  }
  // Anti-synergy (Dec 27, 2026): a warned pairing costs −6 and is
  // carried through so the UI can show the warning line.
  if (warning) score -= 6
  if (!why && types.includes('Crit Chance') && equippedCrit < 2) {
    why = `${item.name} adds the Crit Chance ${pet.name} needs — every pet should have at least 2 crit items.`
  }
  if (!why) {
    // Only on-role stats ever justify a recommendation — never credit
    // an off-role stat as a reason ("Defense fits a Fighter's role").
    const onRole = types.filter((t) => (weights[t] || 0) > 0)
    const strong = onRole.filter((t) => (weights[t] || 0) >= 2)
    if (strong.length) {
      // No superlative: a role leans on more than one stat, so one stat
      // is never "the" stat it leans on most.
      why = strong.length === 1
        ? `${strong[0]} is a key stat for a ${pet.role}.`
        : `${joinList(strong)} are key stats for a ${pet.role}.`
    } else if (onRole.length) {
      why = `${joinList(onRole)} fit${onRole.length === 1 ? 's' : ''} ${pet.name}'s ${pet.role} role.`
    }
  }
  return { score, why, types, synergy: !!synergyLine, warning: warning || null }
}

const compareKeys = (a, b) => {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return 0
}

// Best item per slot for one pet. Returns one entry per slot, in slot
// order: { slot, item | null, why | null, owned }.
//   items: full item catalogue entries
//   opts.owned: Set of owned entry ids (My Collection) — the pool is
//     restricted to owned items ONLY; an unowned item is never
//     recommended. With no owned items the pool is empty and every slot
//     reports no fit.
//   opts.equippedElsewhere: Set of item ids equipped on OTHER pets of
//     the team — those are never recommended (one item, one team). An
//     item already equipped on THIS pet stays eligible, so a good pick
//     shows up as already equipped instead of being swapped away.
//   opts.equippedHere: { slot -> item id } for THIS pet — an item
//     equipped on this pet in a DIFFERENT slot is never recommended
//     for this slot (it can't be in two slots at once); the item
//     equipped IN this slot stays eligible.
//   opts.signals: petEffectSignals(pet) — the pet's kit, read from its
//     own text (see App.jsx)
//   opts.tierValue: (entryId) => 6..1 community tier value, for ties
//   opts.interactionFor: (item, pet, sig) => string | null — the
//     existing Interactions matcher (itemPetInteraction in App.jsx),
//     or the generated matrix line — see matrixInteractionFor in App.jsx
//   opts.warningFor: (item, pet) => string | null — the matrix
//     anti-synergy line for the pair, if any (matrixWarning in App.jsx)
//   opts.interactionSourceFor: (item, pet) => 'community' | 'text' |
//     'derived' | null — how the pair was confirmed, for the tiered
//     synergy bonus (matrixPair in App.jsx); null for a regex line
// Trinket 1 and Trinket 2 share the Trinket pool; the Trinket 1 pick is
// excluded from Trinket 2 so the same item is never recommended twice.
// Trinket fallback (Dec 21, 2026): when no owned trinket clears the
// bar, the best-scoring owned trinket with a score above 0 is shown
// instead, marked `fallback: true` on the result. A predominantly
// off-role item (score 0) is never shown. Head/Neck have no fallback.
// Crit-cap retry (Dec 21, 2026, second fix): when the pet is already
// at the 2-crit cap and the only non-crit items left for a slot can
// never be recommended, the slot is retried with the full pool rather
// than left empty — the best crit item wins instead. The cap stays the
// primary rule; the retry only fires when the alternative is empty.
export const recommendItemsForPet = (pet, items, opts) => {
  const sig = opts.signals
  const slots = ['Head', 'Neck', 'Trinket 1', 'Trinket 2']
  const used = new Set()
  // Crit preference (Dec 19, 2026): a pet should top out at 2 crit
  // items across its 4 slots. critPicked counts crit items already
  // picked in this run; once it hits 2, crit items are skipped for the
  // remaining slots — unless the pet owns no non-crit item for a slot
  // at all, in which case the best crit item still wins rather than
  // leaving the slot empty. (Dec 21, 2026, second fix: "no non-crit
  // item" means none that can actually be recommended — see the retry
  // below. A non-crit item that is predominance-guard-rejected, like
  // Fluffy Pillow for a Fighter, must not block the escape hatch.)
  let critPicked = 0
  // Equipped crit items count toward the 2-crit minimum too, so a pet
  // already at 2 doesn't keep getting crit pushed at it (Dec 27, 2026).
  const equippedCrit = opts.equippedCrit || 0
  // Items equipped on THIS pet in a different slot are never
  // recommended for this slot — Dec 27, 2026: Temperance's Trinket 2
  // rec was Peppermint Tea, already equipped in her Trinket 1. The
  // item equipped IN this slot stays eligible, so a good pick still
  // shows up as already equipped.
  const gearHere = opts.equippedHere || {}
  const minScore = clearFitMinForRole(pet.role)
  return slots.map((slot) => {
    const poolSlot = slot.startsWith('Trinket') ? 'Trinket' : slot
    const pool = items.filter((it) => it.item_slot === poolSlot
      && opts.owned && opts.owned.has(it.id)
      && !used.has(it.id)
      && !(opts.equippedElsewhere && opts.equippedElsewhere.has(it.id))
      && !Object.entries(gearHere).some(([s, id]) => s !== slot && id === it.id))
    const evalPool = (candidates) => {
      let best = null
      candidates.forEach((it) => {
        const interactionLine = opts.interactionFor ? opts.interactionFor(it, pet, sig) : null
        const warningLine = opts.warningFor ? opts.warningFor(it, pet) : null
        const synergySource = interactionLine && opts.interactionSourceFor ? opts.interactionSourceFor(it, pet) : null
        const { score, why, synergy, warning } = scoreItemForPet(it, pet, sig, interactionLine, critPicked, equippedCrit, warningLine, synergySource)
        if (score < minScore || !why) return
        const numbers = parseItemNumbers(it)
        const numTotal = Object.values(numbers).reduce((a, b) => a + b, 0)
        const key = [score, opts.tierValue ? opts.tierValue(it.id) : 3, RARITY_VALUE[it.rarity] || 0, numTotal]
        if (!best || compareKeys(key, best.key) > 0 || (compareKeys(key, best.key) === 0 && it.name.localeCompare(best.item.name) < 0)) {
          best = { item: it, score, why, key, synergy, warning }
        }
      })
      return best
    }
    // Best owned item ignoring the bar — trinket fallback only (Dec 21,
    // 2026). Only items with a score above 0 qualify: a score of 0
    // means scoreItemForPet's predominance guard rejected the item, and
    // a guard-rejected item is never recommended, in the fallback or
    // anywhere else. The reason is the normal one when there is one;
    // otherwise an honest "not a strong fit" line — never a claim that
    // a bad fit is a good one.
    const bestBelowBar = (candidates) => {
      let best = null
      candidates.forEach((it) => {
        const interactionLine = opts.interactionFor ? opts.interactionFor(it, pet, sig) : null
        const warningLine = opts.warningFor ? opts.warningFor(it, pet) : null
        const synergySource = interactionLine && opts.interactionSourceFor ? opts.interactionSourceFor(it, pet) : null
        const { score, why, synergy, warning } = scoreItemForPet(it, pet, sig, interactionLine, critPicked, equippedCrit, warningLine, synergySource)
        if (score <= 0) return
        const reason = why || `Best owned Trinket for this slot — not a strong fit for a ${pet.role}.`
        const numbers = parseItemNumbers(it)
        const numTotal = Object.values(numbers).reduce((a, b) => a + b, 0)
        const key = [score, opts.tierValue ? opts.tierValue(it.id) : 3, RARITY_VALUE[it.rarity] || 0, numTotal]
        if (!best || compareKeys(key, best.key) > 0 || (compareKeys(key, best.key) === 0 && it.name.localeCompare(best.item.name) < 0)) {
          best = { item: it, score, why: reason, key, synergy, warning }
        }
      })
      return best
    }
    let best = null
    let fallback = false
    // restrictedToNonCrit is true only when the cap actually narrows
    // the pool: critPicked >= 2 AND a non-crit item exists for the slot.
    const restrictedToNonCrit = critPicked >= 2
      && pool.some((it) => !statTypesOf(it).includes('Crit Chance'))
    const candidates = restrictedToNonCrit
      ? pool.filter((it) => !statTypesOf(it).includes('Crit Chance'))
      : pool
    best = evalPool(candidates)
    // Trinket fallback: when no owned trinket clears the bar, show the
    // next-best owned trinket (score above 0 only) instead of an empty
    // slot. Head/Neck keep the bar with no fallback.
    if (!best && slot.startsWith('Trinket')) {
      best = bestBelowBar(candidates)
      fallback = !!best
    }
    // Crit-cap escape hatch (Dec 21, 2026): when the pet is already at
    // the 2-crit cap and the only non-crit items left for the slot can
    // never be recommended — e.g. Fluffy Pillow, predominance-guard-
    // rejected for a Fighter — the slot would sit empty while good
    // crit items sit unused in the collection. The "a non-crit item
    // exists" check above counts such an item, so the intended escape
    // hatch never fired. Only when the alternative is an empty slot,
    // retry with the full pool: evalPool first, then bestBelowBar for
    // trinkets. The cap stays the primary rule — this deliberately
    // produces a 3rd crit item for that pet, which is the intended
    // exception, not a regression. fallback is set only by
    // bestBelowBar, never by evalPool.
    if (!best && restrictedToNonCrit) {
      best = evalPool(pool)
      if (!best && slot.startsWith('Trinket')) {
        best = bestBelowBar(pool)
        fallback = !!best
      }
    }
    if (!best) return { slot, item: null, why: null, owned: false }
    used.add(best.item.id)
    if (statTypesOf(best.item).includes('Crit Chance')) critPicked += 1
    const out = { slot, item: best.item, why: best.why, owned: !!(opts.owned && opts.owned.has(best.item.id)), score: best.score, synergy: !!best.synergy, warning: best.warning || null }
    if (fallback) out.fallback = true
    return out
  })
}

// Crit moves (Dec 27, 2026): every pet needs at least 2 equipped
// items with Crit Chance. When one pet is short, a crit item can move
// over from a teammate that would still have 2+ afterwards — trinkets
// first (they're the most swappable), never an item the donor's build
// depends on (an interaction line for the donor means it stays).
//   targetIdx: index of the short pet in teamPets
//   teamPets: array of pet entries (nulls for empty slots)
//   targetGear: the target's working-copy gear, slot -> item id | null
//     (updated by the caller after each assigned move)
//   gearFor: (slotIdx) => { Head, Neck, 'Trinket 1', 'Trinket 2' }
//   itemById: id -> item entry
//   interactionFor: (item, pet, sig) => string | null
//   warningFor: (item, pet) => string | null — the matrix warning for
//     the pair, if any; a warned item is never moved to the target
//   signals: pet id -> petEffectSignals(pet)
//   donorCritLeft: Map slotIdx -> crit items that donor can still spare
//     (starts at the donor's equipped crit count; the caller decrements
//     it after each assigned move)
//   moveClaimed: Set of donor item ids already promised to a move
// Returns { item, fromPetIdx, fromSlot, destSlot, displacedId } or null.
// The destination slot is the same slot type on the target, empty or
// holding a non-crit item (the displaced item swaps to the donor's
// freed slot); a slot already holding a crit item is never a destination.
export const findCritMove = ({ targetIdx, teamPets, targetGear, gearFor, itemById, interactionFor, signals, donorCritLeft, moveClaimed, warningFor }) => {
  const target = teamPets[targetIdx]
  if (!target) return null
  const slotRank = (s) => (s.startsWith('Trinket') ? 0 : s === 'Neck' ? 1 : 2)
  const destFor = (donorSlot) => {
    const destSlots = donorSlot.startsWith('Trinket') ? ['Trinket 1', 'Trinket 2'] : [donorSlot]
    return destSlots.find((ds) => {
      const cur = targetGear[ds]
      if (!cur) return true
      const curIt = itemById[cur]
      return curIt && !statTypesOf(curIt).includes('Crit Chance')
    }) || null
  }
  let best = null
  teamPets.forEach((donor, donorIdx) => {
    if (!donor || donorIdx === targetIdx) return
    if ((donorCritLeft.get(donorIdx) || 0) <= 2) return
    const dg = gearFor(donorIdx)
    ;['Head', 'Neck', 'Trinket 1', 'Trinket 2'].forEach((s) => {
      const id = dg[s]
      if (!id || moveClaimed.has(id)) return
      const it = itemById[id]
      if (!it || !statTypesOf(it).includes('Crit Chance')) return
      if (interactionFor && interactionFor(it, donor, signals[donor.id])) return
      // Never move an item the matrix warns against for the TARGET pet
      // (Dec 27, 2026) — a crit item that doesn't work on the target
      // is no help there. A warning for the DONOR is fine: moving it
      // away only helps the donor.
      if (warningFor && warningFor(it, target)) return
      const destSlot = destFor(s)
      if (!destSlot) return
      const rank = slotRank(s)
      const spare = donorCritLeft.get(donorIdx)
      if (!best || rank < best.rank || (rank === best.rank && spare > best.spare)) {
        best = { rank, spare, item: it, fromPetIdx: donorIdx, fromSlot: s, destSlot, displacedId: targetGear[destSlot] || null }
      }
    })
  })
  if (!best) return null
  return { item: best.item, fromPetIdx: best.fromPetIdx, fromSlot: best.fromSlot, destSlot: best.destSlot, displacedId: best.displacedId }
}
