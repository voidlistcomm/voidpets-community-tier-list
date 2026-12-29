// --- Team Builder: Suggested swap (Dec 19, 2026) ----------------------
// Pure logic — no React, no catalogue import — so it can be unit-tested
// in Node against the real catalogue. The swap suggestion is based on
// how the pets function together, NOT on tier alone: Allen caught the
// old logic suggesting Merry (Tier SS, a Healer) in place of Resistance
// (Tier S), the team's only Tank — a swap that would leave the team
// with no tank at all. Ranking isn't everything.
//
// Hard constraint: a swap must never leave a role group below what the
// team already had (up to the classic minimum of 1 Tank, 2 Fighters,
// 1 Healer-or-Support). Removing the only Tank for a different role, or
// dropping from 2 Fighters to 1, is never allowed.
//
// Suggestion priority:
//   (a) Fill a missing classic role (Tank < 1, Fighters < 2,
//       Healer+Support < 1) — swap out the lowest-tier pet from a role
//       the team can spare.
//   (b) Add a capability the team lacks — Healing, Shields, Cleansing,
//       hitting all enemies, extra actions, ignoring enemy defense, or
//       debuff/buff pressure when the team applies none at all —
//       without losing a role and without losing any capability only
//       the outgoing pet provides, and without dropping in tier.
//   (syn) Complete a synergy the team almost has — a pet whose debuffs
//       feed a teammate's consume/detonate, or that stretches debuffs
//       the team already applies (or applies debuffs a teammate
//       stretches) — same guards as (b).
//   (c) Same-role upgrade only: swap a pet for another pet of the SAME
//       role at a strictly higher community tier.
//   (d) A missing element, or cutting the team's worst shared type
//       weakness, is only ever a bonus mentioned in the reason, never
//       the reason for a swap on its own.
// If none of (a)-(c) applies, suggest nothing — the team is solid.

// Team strengths are detected ONLY from the picked pets' own passive +
// skill text — never from a hand-written synergy list. Each capability
// is a regex over that text; a pet counts for a capability only when
// its own words match. Debuffs and buffs are parsed to exact names by
// parseTeamEffects below (one text chunk = one passive or one skill);
// a vague "apply a debuff" with no name in that chunk becomes
// "Debuff (unnamed)" — never guessed.
export const TEAM_CAPABILITIES = [
  { label: 'Healing', test: /\bheals?\b(?!\s+received)|\bhealing\b(?!\s+received)/i },
  { label: 'Shields', test: /shield/i },
  // Cleansing (tightened Dec 28, 2026 — same fix as the recommend.js
  // cleanse rule): only an ALLY cleanse counts. Apathy's Sweep
  // ("Remove a debuff at the start of each turn") and Determination's
  // "Remove all debuffs from self" are self-only and do not make the
  // team able to cleanse anyone else.
  { label: 'Cleansing', test: /cleanse|remove all debuffs from (all )?allies|remove all debuffs from an ally/i },
  { label: 'Hits all enemies', test: /all enemies/i },
  { label: 'Extra actions', test: /extra action/i },
  { label: 'Ignores enemy defense', test: /ignor\w*\s+(\d+%\s+of\s+)?(their\s+)?defense|bypass/i },
]

// Exact debuff / buff names, parsed from one passive or skill text.
// Only names the text itself states (or a clear stat-down phrasing
// such as "Reduce their attack by 30%") are returned. Mentions that
// only react to a debuff ("per debuff on the target", "if the enemy
// has a burn debuff", "remove all debuffs") do NOT count as applying it.
export const parseTeamEffects = (text) => {
  const t = typeof text === 'string' ? text : ''
  const debuffs = new Set()
  const buffs = new Set()
  if (/\bapply (a )?burn\b/i.test(t) || /\bburn for \d/i.test(t)) debuffs.add('Burn')
  if (/\bapply (a )?bleed\b/i.test(t) || /\bbleed (for|on)\b/i.test(t)) debuffs.add('Bleed')
  if (/\bstun (all enemies|them|an enemy|the target)\b/i.test(t)) debuffs.add('Stun')
  if (/reduce (their|the target'?s|an enemy'?s|all enemies'?)?\s*attack/i.test(t)
    || /decrease (their|an enemy'?s|all enemies'?)?\s*attack/i.test(t)
    || /\battack (decreased|down)\b/i.test(t)) debuffs.add('Attack Down')
  if (/reduce (their|the target'?s|an enemy'?s|all enemies'?)?\s*defense/i.test(t)
    || /decrease (their|an enemy'?s|all enemies'?)?\s*defense/i.test(t)) debuffs.add('Defense Down')
  if (/reduce (their|the target'?s|an enemy'?s|all enemies'?)?\s*speed/i.test(t)
    || /decrease (their|an enemy'?s|all enemies'?)?\s*speed/i.test(t)
    || /\bspeed (decreased|down)\b/i.test(t) || /\bapply slow\b/i.test(t)) debuffs.add('Speed Down')
  if (/reduce (their|an enemy'?s|all enemies'?)?\s*healing received/i.test(t)
    || /\bhealing reduced\b/i.test(t)) debuffs.add('Healing Down')
  if (/\bapply brittle\b/i.test(t)) debuffs.add('Brittle')
  if (!debuffs.size && (/\bapply a debuff\b/i.test(t) || /\bdebuff (all |an )?enem/i.test(t))) debuffs.add('Debuff (unnamed)')
  if (/increase (all allies'?|your|their|an ally'?s)?\s*attack/i.test(t)
    || /\battack up\b/i.test(t) || /\bgains? increased attack\b/i.test(t)
    || /\bgain \d+% attack\b/i.test(t)) buffs.add('Attack Up')
  if (/increase (all allies'?|your|their)?\s*defense/i.test(t)) buffs.add('Defense Up')
  if (/increase (your|all allies'?|their)?\s*speed/i.test(t) || /\bspeed up\b/i.test(t)) buffs.add('Speed Up')
  if (/\bapply fortify\b/i.test(t)) buffs.add('Fortify')
  const added = t.match(/add additional (\w+) damage to/i)
  if (added) buffs.add(`${added[1][0].toUpperCase()}${added[1].slice(1).toLowerCase()} damage on hits`)
  // Ally-targeted buffs only — what "whenever you buff an ally" items
  // (Santa Hat) trigger on. A self-buff ("gain 10% attack", "Increase
  // attack by 40%") is a buff, but it is NOT buffing an ally, so it
  // must not land here. Only an explicit ally target counts: "all
  // allies", "an ally", or "their" in a chunk that names an ally.
  // (Dec 19, 2026: Santa Hat was matching HigherForm Lust, whose only
  // buff is "gain 10% attack" on herself.)
  const allyBuffs = new Set()
  const allyStat = (s) => allyBuffs.add(`${s[0].toUpperCase()}${s.slice(1).toLowerCase()} Up`)
  const mAlly = t.match(/increases?\s+(all allies'?|an ally'?s)\s*(attack|defense|speed)/i)
  if (mAlly) allyStat(mAlly[2])
  const mOfAllies = t.match(/increase the (attack|defense|speed) of all allies/i)
  if (mOfAllies) allyStat(mOfAllies[1])
  const mTheir = t.match(/increases?\s+their\s+(attack|defense|speed)/i)
  if (mTheir && /ally|allies/i.test(t)) allyStat(mTheir[1])
  if (/\battack up\b/i.test(t) && /ally|allies/i.test(t)) allyStat('attack')
  if (/\bspeed up\b/i.test(t) && /ally|allies/i.test(t)) allyStat('speed')
  if (added && /ally|allies/i.test(t)) allyBuffs.add(`${added[1][0].toUpperCase()}${added[1].slice(1).toLowerCase()} damage on hits`)
  return { debuffs: [...debuffs], buffs: [...buffs], allyBuffs: [...allyBuffs] }
}

// A skill whose effect is a delayed detonation on an enemy — the game
// treats it as a debuff, so "debuffs last a turn longer" DELAYS the
// payoff instead of helping (Allen, Dec 27, 2026: Sorrow Scarf is bad
// on Wonder's Big Dream and Chastity's Crimson Tithe). A delayed
// effect on the wearer itself (Cringe's Watermelon Seed restores the
// wearer's health) is not an enemy debuff and does not count.
export const isDelayedDetonationDebuff = (effectText) => {
  const t = typeof effectText === 'string' ? effectText : ''
  if (!/(in two turns|after 2 turns)/i.test(t)) return false
  if (!/deal damage/i.test(t)) return false
  if (/debuff/i.test(t)) return true
  if (/restore health/i.test(t)) return false
  return /to an enemy|an enemy|all enemies/i.test(t)
}
export const delayedDetonationDebuffs = (pet) =>
  (pet.skills || []).filter((s) => isDelayedDetonationDebuff(s.effect || '')).map((s) => s.name)

// A periodic effect: burn, bleed, damage-over-time or heal-over-time
// — the kind Wizard Cape front-loads one tick of. A delayed hit
// ("After 2 turns, deal damage") is NOT periodic: it fires once,
// late. (Dec 27, 2026: Cringe's Watermelon Seed is delayed, not
// periodic — Wizard Cape does nothing for him.)
const PERIODIC_RE = /apply (a )?(burn|bleed)\b|(burn|bleed) for \d|damage over \d+ turns?|heal .* over \d+ turns?/i
export const hasPeriodicEffect = (pet) => {
  const chunks = [pet.passive, ...((pet.skills || []).map((s) => s.effect || ''))].filter(Boolean)
  return chunks.some((c) => PERIODIC_RE.test(c))
}

// Heal classification for one text chunk (a pet passive/skill or an
// equipped item's passive), split by target. Two traps live here
// (Dec 27, 2026): the old regex needed "heal" BEFORE the ally
// phrase, so "heal them" (Sonder's Restore, Santa Hat) and "heal
// that ally" (Charity's Flamebud) read as self-heals; and a
// conditional ally heal ("Whenever you buff an ally, heal them" —
// Santa Hat) only fires when the pet actually buffs an ally, so for
// a pet with no ally buffs it is no healing at all (Gluttony was
// wrongly listed as a self-healer because of the hat he wears).
// Returns 'ally', 'self', or null (no healing in the chunk).
export const healTargetOf = (chunk, sig) => {
  const t = typeof chunk === 'string' ? chunk : ''
  if (!t) return null
  if (/whenever you buff an ally/i.test(t)) {
    return (sig && (sig.allyBuffs || []).length) ? 'ally' : null
  }
  if (/\bheal\s+(an ally|all allies|allies|that ally|a teammate|teammates|your allies|them)\b/i.test(t)) return 'ally'
  if (/\bheals?\b(?!\s+received)|\bhealing\b(?!\s+received)/i.test(t)) return 'self'
  return null
}

// Burn-partner need (Dec 27, 2026 — Allen: Greed scales off burn, and
// functions best with another pet adding burns). A scaler is a pet
// whose kit gains from a burn detonating or a burning enemy; a burn
// applier is any pet whose kit applies Burn, except one that CONSUMES
// burns (Determination's Flame Gobble eats the burn the scaler
// wants). Detected from kit text, never hardcoded. Returns the first
// scaler with no burn-applying teammate, or null.
export const BURN_PARTNER_PREFERENCE = ['dauntless', 'panic']
export const isBurnPartner = (pet) => {
  const s = petEffectSignals(pet)
  return s.debuffs.includes('Burn') && s.consumes.Burn !== 'consume'
}
export const burnPartnerNeed = (teamPets) => {
  const filled = (teamPets || []).filter(Boolean)
  const scaler = filled.find((p) => petEffectSignals(p).scalesOffBurn)
  if (!scaler) return null
  if (filled.some((p) => p.id !== scaler.id && isBurnPartner(p))) return null
  return scaler
}

// Per-pet effect signals, all read from the pet's own passive + skill
// text. Used by the Team Builder's Interactions list — nothing here
// is hand-written per pet.
export const petEffectSignals = (pet) => {
  const chunks = [pet.passive, ...((pet.skills || []).map((s) => s.effect || ''))].filter(Boolean)
  const text = chunks.join(' ')
  const debuffs = new Set()
  const buffs = new Set()
  const allyBuffs = new Set()
  chunks.forEach((c) => {
    const r = parseTeamEffects(c)
    r.debuffs.forEach((d) => debuffs.add(d))
    r.buffs.forEach((b) => buffs.add(b))
    ;(r.allyBuffs || []).forEach((b) => allyBuffs.add(b))
  })
  const consumes = {} // debuff name -> 'damage' | 'consume' | 'detonate'
  if (/consume/i.test(text) && /burn/i.test(text)) consumes.Burn = 'consume'
  else if (/burn detonates/i.test(text)) consumes.Burn = 'detonate'
  else if (/enemies with a burn debuff|has a burn debuff|deal double damage if/i.test(text)) consumes.Burn = 'damage'
  if (/target'?s bleed|target is bleeding/i.test(text)) consumes.Bleed = 'damage'
  const consumesGeneric = /per debuff on the target|for each debuff on the target|at least one debuff/i.test(text)
  // Debuffs the game treats as debuffs for duration extension
  // (Sorrow Scarf, Denial's Quicksand). Brittle is NOT one — Allen
  // tested Dec 27, 2026: Sorrow Scarf does not extend Brittle. Bleed
  // is untested and stays in for now.
  const extendableDebuffs = [...debuffs].filter((d) => d !== 'Brittle')
  // The stricter list for claims that NAME the debuff (Denial's
  // "X's Brittle lasts longer"): when Bleed is the only extendable
  // debuff left but the pet also applies Brittle, the claim rested on
  // Brittle — say nothing rather than present the untested bleed
  // version as fact (Gluttony).
  const extensionDebuffs = (extendableDebuffs.length === 1 && extendableDebuffs[0] === 'Bleed' && debuffs.has('Brittle'))
    ? [] : extendableDebuffs
  return {
    debuffs: [...debuffs], buffs: [...buffs],
    // Buffs this pet puts on an ally (not on itself) — what Santa Hat
    // and other "whenever you buff an ally" items trigger on.
    allyBuffs: [...allyBuffs],
    heals: /\bheals?\b(?!\s+received)|\bhealing\b(?!\s+received)/i.test(text),
    // Heals that land on an ally (not on self) — what "healing an
    // ally" items (Ice Tiara, Pearl Cloche Hat) trigger on. "Heals self"
    // and "heal for 15% HP" (self) do not count; neither does an enemy
    // healing ("When an enemy heals...") or having healing reduced.
    allyHeals: chunks.some((c) => /\bheals?\b|\bhealing\b/i.test(c) && /ally|allies/i.test(c)),
    shields: /shield/i.test(text),
    crit: /crit/i.test(text),
    extraAction: /extra action/i.test(text),
    teamAttack: /team up with all allies|all allies.*basic attack/i.test(text),
    consumes, consumesGeneric,
    extendsDebuffs: /extend .*debuff durations/i.test(text),
    // Heals or buffs a single target (not the whole team) — what
    // Forked Wrap doubles up on.
    singleTargetSupport: chunks.some((c) =>
      /(heal|increase .* (attack|defense|speed)|shield)/i.test(c)
      && /\bto an ally\b|\ban ally\b|\bsingle target\b/i.test(c)),
    extendableDebuffs,
    extensionDebuffs,
    // Skills that are delayed detonations on an enemy (Sorrow Scarf
    // delays them — a warning, not a synergy).
    delayedDetonation: delayedDetonationDebuffs(pet),
    // Has a periodic effect (burn, bleed, damage/heal over time) —
    // what Wizard Cape front-loads one tick of.
    periodic: hasPeriodicEffect(pet),
    // The kit gains from a burn detonating or a burning enemy
    // (Greed's Joy of the Ashes, Dauntless's Trailblazer) — the pet
    // wants a teammate adding burns.
    scalesOffBurn: /burn detonates|has a burn debuff|enemies with a burn debuff/i.test(text),
  }
}

const TIER_VALUE = { SS: 6, S: 5, A: 4, B: 3, C: 2, D: 1 }
const ALL_ELEMENTS = ['Fire', 'Water', 'Wood', 'Earth', 'Metal']

// Element chart (Voidpet wiki "Element Energy", Dec 26, 2026,
// corroborated by TV Tropes and NamuWiki): a five-way cycle,
// Wood > Earth > Water > Fire > Metal > Wood. Strong = 2x damage,
// weak = 0.5x. A pet is weak to the element that is strong against
// its own element — so Wood pets are weak to Metal, Earth pets to
// Wood, Water pets to Earth, Fire pets to Water, Metal pets to Fire.
export const ELEMENT_STRONG_AGAINST = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' }
export const ELEMENT_WEAK_AGAINST = { Wood: 'Metal', Earth: 'Wood', Water: 'Earth', Fire: 'Water', Metal: 'Fire' }

// How many of these pets are weak to element X (X deals 2x to them)?
export const countWeakTo = (pets, element) =>
  pets.filter((p) => p.element && ELEMENT_WEAK_AGAINST[p.element] === element).length
// The team's worst shared weakness — { element, count } — or null
// when no single element threatens 2+ pets.
export const sharedWeakness = (pets) => {
  let worst = null
  ALL_ELEMENTS.forEach((el) => {
    const n = countWeakTo(pets, el)
    if (n >= 2 && (!worst || n > worst.count)) worst = { element: el, count: n }
  })
  return worst
}

// Classic shape minimums: 1 Tank, 2 Fighters, 1 Healer-or-Support
// (Healer and Support share one slot — either covers it).
const ROLE_GROUPS = [
  { key: 'Tank', roles: ['Tank'], min: 1 },
  { key: 'Fighter', roles: ['Fighter'], min: 2 },
  { key: 'Healer/Support', roles: ['Healer', 'Support'], min: 1 },
]

const countRoles = (pets) => {
  const r = { Tank: 0, Fighter: 0, Healer: 0, Support: 0 }
  pets.forEach((p) => { if (r[p.role] != null) r[p.role] += 1 })
  return r
}
const groupCount = (roles, group) => group.roles.reduce((n, r) => n + (roles[r] || 0), 0)

// Is swapping `out` for `pick` allowed? The resulting team must keep
// every role group at or above min(what the team had, the classic
// minimum) — so the only Tank, or the second of exactly 2 Fighters,
// can never be swapped out for a different role.
const swapKeepsRoles = (teamPets, out, pick) => {
  const before = countRoles(teamPets)
  const after = countRoles(teamPets.filter((p) => p.id !== out.id).concat([pick]))
  return ROLE_GROUPS.every((g) => groupCount(after, g) >= Math.min(groupCount(before, g), g.min))
}

// Capability set of one pet: the TEAM_CAPABILITIES labels it has, plus
// 'Debuff: <name>' / 'Buff: <name>' for each named effect it applies.
// All read from the pet's own passive + skill text.
export const petCapabilities = (pet) => {
  const caps = new Set()
  const text = [pet.passive, ...((pet.skills || []).map((s) => `${s.name} ${s.effect || ''}`))].filter(Boolean).join(' ')
  TEAM_CAPABILITIES.forEach((cap) => { if (cap.test.test(text)) caps.add(cap.label) })
  const sig = petEffectSignals(pet)
  sig.debuffs.forEach((d) => caps.add(`Debuff: ${d}`))
  sig.buffs.forEach((b) => caps.add(`Buff: ${b}`))
  return caps
}

const CAPABILITY_PHRASE = {
  Healing: 'healing',
  Shields: 'shields',
  Cleansing: 'cleansing',
  'Hits all enemies': 'a way to hit all enemies',
  'Extra actions': 'extra actions',
  'Ignores enemy defense': 'attacks that ignore enemy defense',
}
// Missing-capability priority: survivability first, then team damage.
const CAPABILITY_PRIORITY = ['Healing', 'Shields', 'Cleansing', 'Hits all enemies', 'Extra actions', 'Ignores enemy defense']

// Dec 27, 2026: a base form is never recommended while its Higher
// Form is owned — the Higher Form is the better version of the same
// pet. If both forms are owned, the Higher Form is the one that gets
// recommended. Owned state itself is untouched: both forms can still
// be ticked in the collection, and the base form is recommendable
// again when its Higher Form is not owned.
//   entryId: the candidate pet's id ('lust', 'lust-higher-form', ...)
//   ownedIds: a Set of owned entry ids (My Collection)
//   higherFormSlugs: base slugs that have a Higher Form ('lust', ...)
// Returns true when entryId is a base form whose Higher Form is owned.
export function supersededByOwnedHigherForm(entryId, ownedIds, higherFormSlugs) {
  if (typeof entryId !== 'string' || !ownedIds || !Array.isArray(higherFormSlugs)) return false
  if (entryId.endsWith('-higher-form')) return false
  if (!higherFormSlugs.includes(entryId)) return false
  return ownedIds.has(`${entryId}-higher-form`)
}

// Suggest a swap for a full 4-pet team, based on how the pets function
// together — or null when the team is functionally solid.
//   teamPets: the filled team (pet entries, Higher Form ids included)
//   candidates: pet entries not on the team
//   ownedIds: a Set of entry ids the user owns (My Collection)
//   tierOf: (entryId) => community tier string ('SS'..'D')
//   voteCountOf: (entryId) => number of community votes
// Returns { action: 'swap', pet, out, reason, alternatives } or null.
// `alternatives` is up to 3 other pets of the pick's role, strictly
// higher tier than the team's best pet of that role, that the user owns
// — a shortlist of same-type upgrades, not a single name.
export function suggestTeamSwap({ teamPets, candidates, ownedIds, tierOf, voteCountOf }) {
  const filled = (teamPets || []).filter(Boolean)
  if (filled.length !== 4) return null
  const onTeam = new Set(filled.map((p) => p.id))
  const poolAll = (candidates || []).filter((e) => e.category === 'pet' && !onTeam.has(e.id))
  const ownedPool = poolAll.filter((e) => ownedIds && ownedIds.has(e.id))
  const pool = ownedPool.length ? ownedPool : poolAll
  const ownedNote = ownedPool.length ? ' you own' : ''
  const tierVal = (p) => TIER_VALUE[tierOf(p.id)] || 3
  const sortByTier = (a, b) => tierVal(b) - tierVal(a) || (voteCountOf(b.id) - voteCountOf(a.id))
  const roles = countRoles(filled)
  const elements = [...new Set(filled.map((p) => p.element).filter(Boolean))]
  const missingElements = ALL_ELEMENTS.filter((e) => !elements.includes(e))
  const elementBonus = (pick) => (pick.element && missingElements.includes(pick.element)
    ? ` It also adds ${pick.element}, an element the team is missing.` : '')
  // Type bonus: when a swap cuts the team's worst shared weakness
  // (2+ pets weak to the same element), say so.
  const typeBonus = (pick, out) => {
    const before = sharedWeakness(filled)
    if (!before) return ''
    const after = sharedWeakness(filled.filter((p) => p.id !== out.id).concat([pick]))
    if (!after) return ` It also clears the team's shared weakness to ${before.element}.`
    if (after.element === before.element && after.count < before.count)
      return ` It also cuts the team's shared weakness to ${before.element} (${before.count} pets weak \u2192 ${after.count}).`
    return ''
  }
  const bonus = (pick, out) => elementBonus(pick) + typeBonus(pick, out)
  const teamCaps = new Set()
  filled.forEach((p) => petCapabilities(p).forEach((c) => teamCaps.add(c)))
  const capsOf = new Map(filled.map((p) => [p.id, petCapabilities(p)]))
  // Capabilities only `pet` provides on this team — swapping it out
  // would lose them unless the incoming pet provides them too.
  const uniqueCapsOf = (pet) => [...(capsOf.get(pet.id) || [])]
    .filter((c) => !filled.some((q) => q.id !== pet.id && (capsOf.get(q.id) || new Set()).has(c)))
  const losesNothing = (out, pick) => {
    const pickCaps = petCapabilities(pick)
    return uniqueCapsOf(out).every((c) => pickCaps.has(c))
  }
  // Lowest-tier swappable pet first, preferring one whose removal
  // loses no capability.
  const rankOuts = (pick) => filled
    .filter((p) => swapKeepsRoles(filled, p, pick))
    .sort((a, b) => tierVal(a) - tierVal(b)
      || (uniqueCapsOf(a).filter((c) => !petCapabilities(pick).has(c)).length
        - uniqueCapsOf(b).filter((c) => !petCapabilities(pick).has(c)).length))
  // Same-type alternatives to the main pick: other pets of the pick's
  // role, strictly higher tier than the team's best pet of that role
  // (or than the outgoing pet, when the team has none of that role),
  // that the user owns. Unlike the main pick they are NOT required to
  // preserve every capability only the outgoing pet provides — the
  // main pick is the safe one; these are options, ranked by tier,
  // with capability-preserving ones first.
  const alternativesFor = ({ out, pet }) => {
    const sameRole = filled.filter((q) => q.role === pet.role)
    const barPet = sameRole.slice().sort((a, b) => tierVal(b) - tierVal(a))[0]
    const bar = barPet ? tierVal(barPet) : tierVal(out)
    const list = pool
      .filter((e) => e.role === pet.role && e.id !== pet.id && tierVal(e) > bar)
      .sort((a, b) => tierVal(b) - tierVal(a)
        || (losesNothing(out, b) ? 0 : 1) - (losesNothing(out, a) ? 0 : 1)
        || (voteCountOf(b.id) - voteCountOf(a.id)))
      .slice(0, 3)
      .map((e) => ({ id: e.id, name: e.name, tier: tierOf(e.id) }))
    return { list, role: pet.role, barName: barPet ? barPet.name : out.name }
  }
  const withAlts = (s) => {
    const a = alternativesFor(s)
    return { ...s, alternatives: a.list, alternativesRole: a.role, alternativesBar: a.barName }
  }

  // (a) Fill a missing classic role. The outgoing pet must come from a
  // role the team can spare — never the only Tank / Healer / Support.
  const missingGroup = ROLE_GROUPS.find((g) => groupCount(roles, g) < g.min)
  if (missingGroup) {
    const pick = pool.filter((e) => missingGroup.roles.includes(e.role)).sort(sortByTier)[0]
    if (pick) {
      // The outgoing pet must not come from the group we're trying to
      // fill — swapping the only Fighter for another Fighter adds no
      // Fighter at all (Dec 26, 2026: Gluttony IS a Fighter, and the
      // old code suggested swapping him out while claiming the team
      // had no Fighter).
      const out = rankOuts(pick).filter((p) => !missingGroup.roles.includes(p.role))[0]
      if (out) {
        const have = groupCount(roles, missingGroup)
        const missingPhrase = have === 0
          ? `Your team has no ${missingGroup.key}.`
          : `Your team only has ${have} ${missingGroup.key} — it needs ${missingGroup.min}.`
        return withAlts({
          action: 'swap', pet: pick, out,
          reason: `${missingPhrase} Swap out ${out.name} for ${pick.name} — ${pick.name} fills the missing ${missingGroup.key} role${ownedPool.length ? ` and is the strongest ${missingGroup.key}${ownedNote}` : ''}.${bonus(pick, out)}`,
        })
      }
    }
  }

  // (b) Add a capability the team lacks, without losing a role, without
  // losing any capability only the outgoing pet provides, and without
  // dropping in tier.
  const missingCaps = CAPABILITY_PRIORITY.filter((label) => !teamCaps.has(label))
  for (const cap of missingCaps) {
    const providers = pool.filter((e) => petCapabilities(e).has(cap)).sort(sortByTier)
    for (const pick of providers) {
      const out = filled
        .filter((p) => swapKeepsRoles(filled, p, pick) && tierVal(pick) >= tierVal(p) && losesNothing(p, pick))
        .sort((a, b) => tierVal(a) - tierVal(b))[0]
      if (out) {
        return withAlts({
          action: 'swap', pet: pick, out,
          reason: `Swap out ${out.name} for ${pick.name} — ${pick.name} adds ${CAPABILITY_PHRASE[cap]} the team lacks, and keeps every role covered.${bonus(pick, out)}`,
        })
      }
    }
  }
  // Debuff / buff pressure as a whole only matters when the team
  // applies none at all — one named debuff is not worth a swap on its own.
  const teamDebuffs = [...teamCaps].filter((c) => c.startsWith('Debuff: '))
  const teamBuffs = [...teamCaps].filter((c) => c.startsWith('Buff: '))
  for (const [prefix, phrase] of [['Debuff: ', 'a debuff'], ['Buff: ', 'a buff']]) {
    const hasAny = prefix === 'Debuff: ' ? teamDebuffs.length : teamBuffs.length
    if (hasAny) continue
    const providers = pool
      .map((e) => ({ pet: e, caps: [...petCapabilities(e)].filter((c) => c.startsWith(prefix)) }))
      .filter(({ caps }) => caps.length)
      .sort((a, b) => sortByTier(a.pet, b.pet))
    for (const { pet: pick, caps } of providers) {
      const out = filled
        .filter((p) => swapKeepsRoles(filled, p, pick) && tierVal(pick) >= tierVal(p) && losesNothing(p, pick))
        .sort((a, b) => tierVal(a) - tierVal(b))[0]
      if (out) {
        return withAlts({
          action: 'swap', pet: pick, out,
          reason: `Swap out ${out.name} for ${pick.name} — ${pick.name} adds ${caps[0].slice(prefix.length)} (${phrase} the team doesn't apply), and keeps every role covered.${bonus(pick, out)}`,
        })
      }
    }
  }

  // (burn) A burn scaler with no burn-applying teammate wants a burn
  // applier — see burnPartnerNeed above (Allen, Dec 27, 2026: Greed
  // functions best with another pet adding burns). This runs BEFORE
  // (syn): (syn) would also surface a burn partner (the scaler's
  // consume/detonate line), but in tier order — here Dauntless and
  // Panic are the preferred partners when owned, so the preference
  // has to win first. Same guards as (b): roles kept, no tier drop,
  // nothing lost. A burn consumer (Determination) is never a partner.
  const burnScaler = burnPartnerNeed(filled)
  if (burnScaler && ownedPool.length) {
    const partnerRank = (e) => {
      const pref = BURN_PARTNER_PREFERENCE.indexOf(e.id)
      return pref === -1 ? 2 : pref
    }
    const partners = ownedPool.filter((e) => isBurnPartner(e))
      .sort((a, b) => partnerRank(a) - partnerRank(b) || sortByTier(a, b))
    for (const pick of partners) {
      // Never swap out the scaler itself: the partner's value exists
      // only because of the pet that scales off the burn.
      const out = filled
        .filter((p) => p.id !== burnScaler.id)
        .filter((p) => swapKeepsRoles(filled, p, pick) && tierVal(pick) >= tierVal(p) && losesNothing(p, pick))
        .sort((a, b) => tierVal(a) - tierVal(b))[0]
      if (out) {
        return withAlts({
          action: 'swap', pet: pick, out,
          reason: `Swap out ${out.name} for ${pick.name} — ${pick.name} applies the burn ${burnScaler.name} scales off, and keeps every role covered.${bonus(pick, out)}`,
        })
      }
    }
  }

  // (syn) Complete a synergy the team almost has. A candidate counts
  // when its debuffs feed a teammate's consume/detonate, when a
  // teammate's debuffs feed ITS consume/detonate, or when it stretches
  // debuffs the team applies (or applies debuffs a teammate stretches).
  // Same guards as (b): roles kept, no tier drop, nothing lost.
  const synergyLine = (pick) => {
    const pickSig = petEffectSignals(pick)
    for (const mate of filled) {
      const mateSig = petEffectSignals(mate)
      for (const d of pickSig.debuffs) {
        const how = mateSig.consumes && mateSig.consumes[d]
        if (how === 'damage') return `${pick.name}'s ${d} feeds ${mate.name} — ${mate.name} hits enemies carrying ${d} harder.`
        if (how === 'consume') return `${pick.name}'s ${d} feeds ${mate.name} — ${mate.name} consumes it for a bonus.`
        if (how === 'detonate') return `${pick.name}'s ${d} feeds ${mate.name} — ${mate.name} detonates it.`
      }
      for (const d of mateSig.debuffs) {
        const how = pickSig.consumes && pickSig.consumes[d]
        if (how === 'damage') return `${mate.name}'s ${d} feeds ${pick.name} — ${pick.name} hits enemies carrying ${d} harder.`
        if (how === 'consume') return `${mate.name}'s ${d} feeds ${pick.name} — ${pick.name} consumes it for a bonus.`
        if (how === 'detonate') return `${mate.name}'s ${d} feeds ${pick.name} — ${pick.name} detonates it.`
      }
      if (pickSig.extendsDebuffs && mateSig.extensionDebuffs.length) return `${pick.name} stretches ${mate.name}'s ${mateSig.extensionDebuffs.join(' and ')} out longer.`
      if (mateSig.extendsDebuffs && pickSig.extensionDebuffs.length) return `${mate.name} stretches ${pick.name}'s ${pickSig.extensionDebuffs.join(' and ')} out longer.`
    }
    return null
  }
  for (const pick of pool.slice().sort(sortByTier)) {
    // A burn consumer (Determination's Flame Gobble eats a burn to
    // heal) is never a synergy pick for a team with a burn scaler
    // (Greed): its burns get eaten instead of detonating (Dec 27,
    // 2026 — Allen: "do not implement as a synergy").
    const pickSig = petEffectSignals(pick)
    if (pickSig.consumes.Burn === 'consume' && filled.some((m) => petEffectSignals(m).scalesOffBurn)) continue
    const syn = synergyLine(pick)
    if (!syn) continue
    const out = filled
      .filter((p) => swapKeepsRoles(filled, p, pick) && tierVal(pick) >= tierVal(p) && losesNothing(p, pick))
      .sort((a, b) => tierVal(a) - tierVal(b))[0]
    if (out) {
      return withAlts({
        action: 'swap', pet: pick, out,
        reason: `Swap out ${out.name} for ${pick.name} — ${syn} It keeps every role covered.${bonus(pick, out)}`,
      })
    }
  }

  // (c) Same-role upgrade only: another pet of the SAME role at a
  // strictly higher community tier, losing no capability.
  let best = null
  for (const out of filled) {
    for (const pick of pool.filter((e) => e.role === out.role)) {
      if (tierVal(pick) <= tierVal(out)) continue
      if (!losesNothing(out, pick)) continue
      const gain = tierVal(pick) - tierVal(out)
      if (!best || gain > best.gain || (gain === best.gain && tierVal(out) < tierVal(best.out))) {
        best = { pick, out, gain }
      }
    }
  }
  if (best) {
    return withAlts({
      action: 'swap', pet: best.pick, out: best.out,
      reason: `Swap in ${best.pick.name} for ${best.out.name} — same ${best.out.role} role, higher tier (${tierOf(best.pick.id)} vs ${tierOf(best.out.id)}).${bonus(best.pick, best.out)}`,
    })
  }

  // (d) A missing element is only ever a bonus on a swap above, never
  // a reason on its own — so a team that reaches here is solid.
  return null
}
