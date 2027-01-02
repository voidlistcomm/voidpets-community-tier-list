import { useEffect, useMemo, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import { supabase } from './lib/supabase'
import { recommendItemsForPet, statTypesOf, findCritMove, ROLE_STAT_WEIGHTS, deadPassiveReason } from './lib/recommend'
import { TEAM_CAPABILITIES, parseTeamEffects, petEffectSignals, sharedWeakness, suggestTeamSwap, supersededByOwnedHigherForm, healTargetOf, burnPartnerNeed, isBurnPartner, BURN_PARTNER_PREFERENCE } from './lib/team-swap'
import { focusScarfEffects } from './lib/focus-scarf'
import { petDependentEffects } from './lib/pet-dependent-items'
import { validateBugFiles, bugFileRejectReason, bugScreenshotPath, MAX_BUG_SCREENSHOTS, MAX_BUG_SCREENSHOT_BYTES, BUG_SCREENSHOTS_BUCKET } from './lib/bug-screenshots'
import { getOrCreateSessionId, mergeActivity, aggregateVisits, mergeUserActivity, matchReportsByEmail, compressActivity } from './lib/admin-dashboard'
import { scanVoteFraud } from './lib/vote-fraud'
import { getIpHash } from './lib/ip-hash'
import catalogue from './data/catalogue.json'
import itemInteractions from './data/item-interactions.json'

// Team Builder hidden Dec 21, 2026 at Allen's request until the item
// recommendations are ironed out — set to true to bring it back. The
// team/gear data in localStorage is untouched, so restoring the tab
// brings everyone's saved team back.
const TEAM_BUILDER_ENABLED = true

// Google sign-in goes direct through Google Identity Services (GIS) so
// Google's account chooser shows this site's own domain, not the
// Supabase callback address (Dec 23, 2026 — Allen chose this over a
// paid Supabase custom domain). The GIS button renders in the auth
// modal; its credential (a Google ID token) is exchanged with Supabase
// via signInWithIdToken, which links the same Google account to the
// same Supabase user as the old redirect flow did — existing accounts,
// votes and admin status are untouched. The site's origins must
// be listed as authorised JavaScript origins on this OAuth client
// (Google Cloud Console > "Voidpets Field Guide" > Credentials), or
// the button will not render.
const GOOGLE_CLIENT_ID = '492245603869-kisdohtauq7p4jaui2s25egi16u0pdiu.apps.googleusercontent.com'

// Load https://accounts.google.com/gsi/client once; the promise is
// cached so the modal can re-open without re-injecting the script.
let gisScriptPromise = null
function loadGisScript() {
  if (typeof window !== 'undefined' && window.google?.accounts?.id) return Promise.resolve()
  if (gisScriptPromise) return gisScriptPromise
  gisScriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.defer = true
    s.onload = () => resolve()
    s.onerror = () => { gisScriptPromise = null; reject(new Error('GIS script failed to load')) }
    document.head.appendChild(s)
  })
  return gisScriptPromise
}

// ---------------------------------------------------------------------------
// Voidpets Field Guide — Community Tier List
// Reconstructed Dec 18, 2026 from the deployed build, then fixed:
//  * Higher Forms tab = only the 6 species with a genuine Higher Form
//    (Lust, Greed, Down Bad, Sloth, Estrangement, Pride). The bundled
//    catalogue's `has_higher_form` / HIGHER_FORM_SLUGS below is the
//    source of truth; the DB is never read for entries (Dec 18, 2026).
//  * Legendary / Epic / Rare tabs = pets only, separated by rarity.
//    Legendary = the 26 Legendary species without a Higher Form
//    (the 6 Higher Form species live on their own tab).
//  * Items tab = garden cosmetics vs dungeon equipment, with rarity and
//    equipment-slot filters.
//  * Descriptions: multiple contributions, edit your own, report abuse.
//  * Votes: one per user per entry, changeable, community plurality tier.
// Data provenance: pet art = official Voidpet Dex Stage V SVGs
// (voidpet.com/dex/voidpets); stats/skills = Fandom wiki + NamuWiki +
// official voidpet.com blog (see supabase/seeds/02_pet_stats.sql and
// research/pet_stats-notes.md). Rancor & Dauntless have no published
// Stage V stats — their stat fields are intentionally empty, never guessed.
//
// BUNDLED CATALOGUE IS THE SOURCE OF TRUTH (Dec 18, 2026):
// the roster, art, rarities, Higher Forms, stats, passives and skills
// come ONLY from src/data/catalogue.json bundled with the app — the
// live Supabase `entries` table is NEVER read, because it went stale
// (old names like "Alkali Alienation Scarf", garden/Common items still
// present) while the cleanup SQL (04/05/06) was never run. To change an
// entry, edit catalogue.json and redeploy; do not edit the DB.
// Supabase is used ONLY for community data: entry_votes,
// entry_descriptions, comment_likes, profiles, and Auth. Those are read from it when available
// and, when writes fail, the app says so instead of crashing or
// silently dropping the vote/note.
// ---------------------------------------------------------------------------

const HIGHER_FORM_SLUGS = ['lust', 'greed', 'down-bad', 'sloth', 'estrangement', 'pride']
// Base tiers for the 6 Uber Higher Forms, from the user's HF tier-list
// screenshot 35820_31_emf6.png (SSS maps to SS; the site has SS-D tiers).
// NOTE: these differ from the base pets' base_tier — e.g. base Lust is unranked
// (defaults to B) while HigherForm Lust is S. Do not inherit base_tier here.
const HF_BASE_TIER = { lust: 'S', greed: 'S', 'down-bad': 'S', sloth: 'S', pride: 'A', estrangement: 'A' }

// Correct Higher Form kits (SKILLS_PASSIVES_AUDIT.md §3; Down Bad HF verified
// from the user's official Dex screenshots + voidpet.com/blog/higher-form-down-bad-guide).
// Kept here in code as well as in catalogue.json (`higher_form` on the base pet),
// so the HigherForm entries show the HF kit either way.
// Base stats are unchanged in Higher Form. Pride HF skill names use the base names
// (Pierce / Steamroll / Steel Fury) per the audit; verify in-game. Estrangement
const HF_KITS = {
  'down-bad': {
    passive: 'ZOOMING — Always goes first at the beginning of battle. First attack in battle hits all enemies.',
    skills: [
      { name: 'Pounce', damage: 36, cooldown: null, effect: 'Attack an enemy. Increases the damage of Pounce and Jungle Rush with each hit.' },
      { name: 'Jungle Rush', damage: '72/72', cooldown: 2, effect: 'Attack an enemy. Ignore 25% of their defense. Damage increased by attack and speed.' },
      { name: 'Growth Spurt', damage: 0, cooldown: 3, effect: 'Increase the speed of all allies for two turns. Increase your speed for three turns instead. Extra Action.' },
    ],
  },
  pride: {
    passive: "Hero's Radiance — Heal all allies for 10% of damage dealt. Every 6 hits, an explosion deals 72 damage to all enemies.",
    skills: [
      { name: 'Pierce', damage: 48, cooldown: null, effect: 'Attack an enemy. Ignores 25% of their defense.' },
      { name: 'Steamroll', damage: 36, cooldown: 3, effect: 'Attack an enemy. Attacks twice, +1 hit per buff Pride has.' },
      { name: 'Steel Fury', damage: 66, cooldown: 3, effect: "Increase all allies' attack by 40% and speed by 30% for two turns. Then attack all enemies." },
    ],
  },
  lust: {
    passive: "Anger Outburst — After killing an enemy during your turn, take another turn and gain 10% attack. When an enemy's HP drops below 10% for the first time, triggers Alloy Burst.",
    skills: [
      { name: 'Alloy Burst', damage: 48, cooldown: null, effect: 'Attack an enemy. Damage increases with each hit.' },
      { name: 'Wrecking Ball', damage: 60, cooldown: 3, effect: 'Attack an enemy. Ignores 60% of their defense.' },
      { name: 'Blindside', damage: '90/117', cooldown: 3, effect: "Attack an enemy. Can bypass the tank. Deals 30% more damage if the target's HP is above 80%." },
    ],
  },
  sloth: {
    passive: 'Sweet Revenge — After taking damage, gain 25% attack and 15% defense for one turn.',
    skills: [
      { name: 'Whack', damage: 42, cooldown: null, effect: 'Attack all enemies. Increase defense by 40% for two turns.' },
      { name: 'Crush', damage: 90, cooldown: 2, effect: 'Attack an enemy. Critical strikes with Crush deal bonus damage.' },
      { name: 'Shockwave', damage: 60, cooldown: 4, effect: 'Attack all enemies. Stun all enemies for one turn. Reduce enemies\' speed by 25% for two turns.' },
    ],
  },
  greed: {
    passive: 'Joy of the Ashes — After a burn detonates on an enemy, gain 5% attack.',
    skills: [
      { name: 'Firebolt', damage: 42, cooldown: null, effect: 'Attack an enemy. Applies a burn for 30% of the damage dealt.' },
      { name: 'Festering Flame', damage: '36/72', cooldown: 3, effect: 'Attack an enemy. Deal double damage if the enemy has a burn debuff. Ignores 15% of their defense.' },
      { name: 'Firestorm', damage: 30, cooldown: 3, effect: 'Attack all enemies. Apply a burn for 200% of the damage dealt. Reduce their defense by 30% for 2 turns. Apply Brittle 2.' },
    ],
  },
  estrangement: {
    passive: 'Underwater Gliding — Gain 60% speed for 1 turn at battle start; if HP is full at the start of each turn, gain 60% speed for 1 turn.',
    skills: [
      { name: 'Icebolt', damage: 42, cooldown: null, effect: 'Attack an enemy. Heals self for 24. If HP is full, gain 60% speed for 1 turn.' },
      { name: 'Ice Breath', damage: 66, cooldown: 3, effect: 'Attack all enemies. Apply a burn for 20% of the damage dealt. Deals 100% more damage to the primary target.' },
      { name: 'Draconic Roar', damage: 66, cooldown: 3, effect: "Reduce all enemies' speed by 25% for 2 turns. Increase all allies' attack by 40% for 2 turns. Then attack all enemies." },
    ],
  },
}
const TIERS = ['SS', 'S', 'A', 'B', 'C', 'D']
const TIER_COLORS = { SS: '#ffd400', S: '#ff5a3c', A: '#b26bff', B: '#4da3ff', C: '#43c465', D: '#9aa0a6' }
// Pet tile backdrop by element — suffix appended to the pet image/symbol classes.
const elClass = (entry) => (entry && entry.category === 'pet' && entry.element ? ` el-${entry.element.toLowerCase()}` : '')
// Item tile backdrop by rarity — suffix appended to the item image/symbol classes.
const rarClass = (entry) => (entry && entry.category === 'item' && entry.rarity ? ` rar-${entry.rarity.toLowerCase()}` : '')
const hfClass = (entry) => (entry && entry.id && entry.id.endsWith('-higher-form') ? ' hf' : '')
const chipImgClass = (entry) => (entry.category === 'pet' ? `chip-image pet${elClass(entry)}${hfClass(entry)}` : `chip-image${rarClass(entry)}`)
const chipSymbolClass = (entry) => (entry.category === 'pet' ? `chip-symbol pet${elClass(entry)}` : `chip-symbol${rarClass(entry)}`)
const entryImgClass = (entry) => (entry.category === 'pet' ? `entry-image pet${elClass(entry)}${hfClass(entry)}` : `entry-image${rarClass(entry)}`)
const collectionImgClass = (entry) => (entry.category === 'pet' ? `pet${elClass(entry)}${hfClass(entry)}` : (rarClass(entry).trim() || undefined))
const TIER_VALUE = { SS: 6, S: 5, A: 4, B: 3, C: 2, D: 1 }

// --- New Arrivals (Jan 1, 2027) ---------------------------------------
// Refreshed each month with that month's additions: add one line per
// entry, { id, added }. Only entries whose release month is verified in
// the project notes go in. January 2027: Chagrin (dropped Jan 1, 2027,
// Allen's screenshots). December 2026 entries are out — HigherForm
// Pride and Santa Hat were December, and Allen asked Jan 1, 2027 to
// take the Higher Form out of the New section and noted it is not
// December anymore. Entries from earlier months are left out entirely.
// If a release month cannot be verified, leave the entry out rather
// than guessing. Higher Form ids are the synthetic `${slug}-higher-form`
// ids the board uses (see collectionEntries).
const NEW_ARRIVALS = [
  { id: 'chagrin', added: 'January 2027' },
]

// --- Team Builder item stats (Dec 19, 2026; badges reworked Dec 21, 2026) ---
// Item numbers live in the catalogue only as text in `stat_effects`
// ("Defense 18, Crit Chance 2.4%") — 27 of 122 items have numbers, the
// rest list stat types only ("Stamina, Defense"). parseItemStats pulls
// the numbers out of that text as-is; nothing is invented or estimated.
// The names of the boosted stats are shown as small "+" badges next to
// the item itself (see statBadges below) — no numeric values are ever
// displayed. Badges come from the stat TYPES named in `stat_effects`
// (via statTypesOf in src/lib/recommend.js), so every item that lists
// boosted stats gets badges, whether or not it publishes numbers;
// items with no `stat_effects` text get no badges, never invented ones.
const ITEM_STAT_KEYS = ['Attack', 'Defense', 'Speed', 'Stamina', 'Crit Chance']
const parseItemStats = (item) => {
  const out = {}
  const text = typeof item?.stat_effects === 'string' ? item.stat_effects : ''
  ITEM_STAT_KEYS.forEach((key) => {
    const m = text.match(new RegExp(key + '\\s+([\\d.]+)%?'))
    if (m) out[key] = parseFloat(m[1])
  })
  return out
}

// Small stat badges for one item ("Defense +", "Crit +") — just the
// name of each boosted stat plus a +, no numeric values at all. One
// badge per stat type named in the item's `stat_effects` text (see
// statTypesOf); items with no stat text get no badges, never invented
// ones.
const statBadges = (item) => {
  const types = statTypesOf(item)
  if (!types.length) return null
  return (
    <span className="stat-badges">
      {types.map((k) => <span key={k} className="stat-badge">{k === 'Crit Chance' ? 'Crit' : k} +</span>)}
    </span>
  )
}

// Team effect helpers (TEAM_CAPABILITIES, parseTeamEffects,
// petEffectSignals) and the Suggested-swap logic live in
// src/lib/team-swap.js so they can be unit-tested in Node.

// One item↔pet interaction line, or null when the item's text and the
// pet's kit share no real mechanic. Rules are regexes over the item's
// own passive/stat text and the pet's signals — never invented.
const textOf = (pet) => [pet.passive, ...((pet.skills || []).map((s) => s.effect || ''))].filter(Boolean).join(' ')
const itemPetInteraction = (item, pet, sig) => {
  const it = [item.passive || '', item.stat_effects || ''].join(' ')
  const name = item.name
  // Duration extension (Sorrow Scarf) only counts debuffs the game
  // treats as debuffs for extension — Brittle does not count (Allen
  // tested Dec 27, 2026), and a delayed detonation (Wonder's Big
  // Dream, Chastity's Crimson Tithe) is delayed, not helped, by
  // lasting longer — that pair is a warning in the matrix, not a
  // positive line here.
  if (/\bdebuffs applied last/i.test(it) && sig.extensionDebuffs.length && !(sig.delayedDetonation || []).length) return `${name} makes ${pet.name}'s debuffs last a turn longer.`
  if (/deal damage when applying debuffs/i.test(it) && sig.debuffs.length) return `${name} deals damage whenever ${pet.name} applies a debuff.`
  if (/each debuff you place/i.test(it) && sig.debuffs.length) return `${name} boosts ${pet.name}'s direct hits for each debuff it places.`
  if (/stat debuffs are .* more effective/i.test(it) && sig.debuffs.some((d) => ['Attack Down', 'Defense Down', 'Speed Down'].includes(d))) return `${name} makes ${pet.name}'s stat debuffs stronger.`
  // NOTE: \b before "buffs" matters — "Debuffs applied last" (Sorrow
  // Scarf) contains "buffs", so a bare /buffs applied last/ wrongly
  // matched it and told buffing pets their buffs last longer.
  if (/\bbuffs applied last/i.test(it) && sig.buffs.length) return `${name} makes ${pet.name}'s buffs last a turn longer.`
  if (/whenever you \bbuff an ally/i.test(it) && (sig.allyBuffs || []).length) return `${name} heals allies whenever ${pet.name} buffs them.`
  if (/heal or \bbuff a single target now affect one additional ally/i.test(it) && sig.singleTargetSupport) return `${name} lets ${pet.name}'s single-target heal or buff reach one more ally.`
  if (/shield effects heal/i.test(it) && sig.shields) return `${name} makes ${pet.name}'s shields heal when they are applied.`
  if (/healing effects that heal past/i.test(it) && sig.heals) return `${name} turns ${pet.name}'s overhealing into a shield.`
  if (/healing effects remove a debuff/i.test(it) && sig.allyHeals) return `${name} lets ${pet.name}'s healing also cleanse a debuff.`
  if (/healing an ally/i.test(it) && sig.allyHeals) return `${name} makes ${pet.name}'s healing power up an ally's next attack.`
  if (/healing is .* more effective/i.test(it) && sig.heals) return `${name} makes ${pet.name}'s healing stronger on low-health allies.`
  if (/all healing deals damage/i.test(it) && sig.heals) return `${name} turns ${pet.name}'s healing into damage on a random enemy.`
  if (/dealing damage increases the healing of your next heal/i.test(it) && sig.heals) return `${name} makes ${pet.name}'s heals stronger after it deals damage, and its attacks stronger after it heals.`
  if (/healing (is )?increased|periodic healing/i.test(it) && sig.heals) return `${name} increases ${pet.name}'s healing.`
  // NOTE: no "gain 100% crit chance" rule — the old Laser Chicken Hat
  // text ("Gain 100% crit chance for 3 turns") was corrected Dec 27,
  // 2026 to "Crit chance over 100% gives you a chance to double
  // crit", and the matrix owns its pairs now (Diligence, Paranoia).
  if (/critical strikes deal .* more damage/i.test(it) && sig.crit) return `${name} makes ${pet.name}'s critical strikes hit harder.`
  if (/critically strike increase your critical damage/i.test(it) && sig.crit) return `${name} builds ${pet.name}'s critical damage every time it crits.`
  if (/first ability you use each turn is treated as an extra action/i.test(it) && sig.extraAction) return `${name} gives ${pet.name} an extra action on its first ability each turn.`
  if (/basic attacks are repeated once/i.test(it) && sig.teamAttack) return `${name} repeats ${pet.name}'s team basic attacks.`
  // No "next basic attack" rule: Blue Tie boosts the wearer's NEXT
  // basic attack after using an ability — a team-attack skill's hits
  // are part of the ability itself, not the next basic attack, so it
  // never powers up the team attacks. (Dec 27, 2026: the old rule
  // claimed "Blue Tie powers up Merry's team basic attacks" — wrong.)
  if (/attacks ignore .* of defense/i.test(it) && /ignor\w* .*defense/i.test(textOf(pet))) return `${name} stacks with ${pet.name}'s defense-ignoring attacks.`
  if (/deal damage when attacked based on defense/i.test(it) && pet.role === 'Tank') return `${name} turns ${pet.name}'s defense into counter damage.`
  return null
}

// The generated Legendary/Uber interaction matrix (Dec 27, 2026):
// src/data/item-interactions.json — 809 text-pass pairs (from the
// site's own matchers) plus 168 web pairs the text pass missed
// (community/derived), with 15 anti-synergies as warnings. Built by
// ~/workspace/voidpets-project/build-interactions.mjs from the matrix
// doc + the web research report.
const matrixPair = (item, pet) => itemInteractions?.pairs?.[item.id]?.[pet.id] || null
const matrixInteraction = (item, pet) => matrixPair(item, pet)?.line || null
const matrixWarning = (item, pet) => itemInteractions?.warnings?.[item.id]?.[pet.id] || null
// Matrix first (specific, sourced mechanism lines), regex matcher as
// fallback for pairs the matrix doesn't cover.
const matrixInteractionFor = (item, pet, sig) => matrixInteraction(item, pet) || itemPetInteraction(item, pet, sig)

// Pet↔pet interaction lines for one ordered pair (a, b): a's kit feeding
// b's kit, from their actual texts. Returns [] when nothing real links them.
const petPetInteractions = (a, aSig, b, bSig) => {
  const lines = []
  Object.entries(bSig.consumes).forEach(([debuff, how]) => {
    if (!aSig.debuffs.includes(debuff)) return
    if (how === 'consume') lines.push(`${a.name} applies ${debuff} — ${b.name} consumes it to heal.`)
    else if (how === 'detonate') lines.push(`${a.name} applies ${debuff} — ${b.name} gains attack when it detonates.`)
    else lines.push(`${a.name} applies ${debuff} — ${b.name} deals bonus damage to enemies carrying it.`)
  })
  if (bSig.consumesGeneric && aSig.debuffs.length) {
    lines.push(`${b.name} deals bonus damage for each debuff on the target — ${a.name}'s ${aSig.debuffs[0]} feeds it.`)
  }
  // Duration extension only counts debuffs the game treats as debuffs
  // for extension — Brittle does not count (Allen tested Dec 27,
  // 2026), so Denial extends no line for a Brittle-only pet.
  if (bSig.extendsDebuffs && (aSig.extensionDebuffs || []).length) {
    lines.push(`${b.name} extends debuff durations — ${a.name}'s ${aSig.extensionDebuffs[0]} lasts longer.`)
  }
  if (aSig.teamAttack && bSig.teamAttack && a.name.localeCompare(b.name) < 0) {
    lines.push(`${a.name} and ${b.name} both call the whole team to attack with basic attacks.`)
  }
  return lines
}

// Bundled catalogue, in the same field shape as a Supabase `entries` row:
// id, name, category, rarity, element, role, stamina, attack, defense,
// speed, crit, passive ("Name — effect"), skills, item_slot,
// stat_effects, image_url, summary, has_higher_form.
const bundledEntries = catalogue.map((x) => ({
  ...x,
  tier: 'B',
  votes: 0,
  description: x.summary || '',
}))

const shortId = (id) => (id ? `…${String(id).slice(-6)}` : 'anonymous')
// Show just the stat names for items with no published numbers
// ("Stat types: Speed (no numeric values…)" -> "Speed").
const cleanStatEffects = (s) => typeof s === 'string'
  ? s.replace(/^Stat types:\s*/, '').replace(/\s*\(no numeric values published in sources checked\)\s*$/, '').trim()
  : s
// "Equipment effects" line for the entry modal: stat names with a +
// only, never numbers ("Stamina 15, Attack 15" -> "Stamina +, Attack +").
const statEffectsPlus = (item) => statTypesOf(item).map((k) => `${k} +`).join(', ')
const fmtDate = (iso) => {
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return '' }
}

// One page-view row per page load (see the logging effect in App):
// a module flag so a double-invoked mount effect cannot log twice.
let pageViewLogged = false

export default function App() {
  const [tab, setTab] = useState('legendary')
  // Top-level Pets / Items / Account switch. `tab` is the rarity sub-tab
  // within the current section: pets = 'legendary' | 'epic-rare',
  // items = 'items-legendary' | 'items-epic-rare'. The Account tab has
  // no rarity tab — it holds the username and collection controls.
  const [section, setSection] = useState(() => (typeof window !== 'undefined' && (window.location.hash === '#bug' ? 'bug' : window.location.hash === '#team' ? 'team' : 'pets')))
  const [entries, setEntries] = useState(bundledEntries)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(null)
  // Google Identity Services button state (see GOOGLE_CLIENT_ID above).
  // googleBtnRef is the div the GIS button renders into; googleBusyRef
  // guards against double-submitting the same credential.
  const googleBtnRef = useRef(null)
  const googleBusyRef = useRef(false)
  // voteBusyRef guards against double-tapping a tier button: the first
  // save is still in flight and the local vote list does not show it
  // yet, so a second tap would try a second insert and trip the
  // one-vote-per-user unique constraint.
  const voteBusyRef = useRef(false)
  // Modal swipe navigation (Dec 27, 2026): modalRef is the entry modal's
  // scroll container (scrolled back to top on each flip); swipeStartRef
  // holds the touch point a swipe started at, so a horizontal drag can
  // flip to the next/previous entry without hijacking vertical scrolling.
  const modalRef = useRef(null)
  const swipeStartRef = useRef(null)
  const [googleError, setGoogleError] = useState('')
  const [googleBusy, setGoogleBusy] = useState(false)
  const [toast, setToast] = useState('')
  // Toasts dismiss themselves so they never sit over content on mobile
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])
  const [descText, setDescText] = useState('')
  const [tierFilter, setTierFilter] = useState('all')
  const [rarityFilter, setRarityFilter] = useState('all')
  const [slotFilter, setSlotFilter] = useState('all')
  const [collectionFilter, setCollectionFilter] = useState('all')
  // Class/role filter (pets only). UI labels vs data roles:
  //   Attacker = Fighter, Support = Support only, Healer = Healer only,
  //   Tank = Tank. When a class is selected the pet board mixes all
  //   rarities (see `visible` below).
  const [classFilter, setClassFilter] = useState('all')
  const CLASS_ROLES = { tank: ['Tank'], support: ['Support'], healer: ['Healer'], attacker: ['Fighter'] }
  const CLASS_LABELS = { all: 'All classes', tank: 'Tank', support: 'Support', healer: 'Healer', attacker: 'Attacker' }
  const classMatches = (entry) => classFilter === 'all' || (CLASS_ROLES[classFilter] || []).includes(entry.role)
  // --- My Collection -------------------------------------------------
  // What the visitor owns, stored on this device only (localStorage).
  // No sign-in needed; no new Supabase table in this step — if the user
  // is signed in, a future step could sync this set to Supabase
  // (e.g. a `user_collection` table), but localStorage is the store now.
  const COLLECTION_STORAGE_KEY = 'voidpets-my-collection'
  const loadCollection = () => {
    try {
      const raw = window.localStorage.getItem(COLLECTION_STORAGE_KEY)
      const arr = raw ? JSON.parse(raw) : []
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [])
    } catch { return new Set() }
  }
  const [owned, setOwned] = useState(loadCollection)
  const [ownedOnly, setOwnedOnly] = useState(false)
  const [collectionSearch, setCollectionSearch] = useState('')
  // Collection rarity groups start collapsed — the list is long; tap a
  // group header to open it. Searching opens every group with a match.
  const [openCollectionGroups, setOpenCollectionGroups] = useState(() => new Set())
  const [sheetOpen, setSheetOpen] = useState(false)
  // Collection image: the sheet renders as one picture — pets and items
  // together, names only, no pictures — made with html2canvas from
  // the sheet itself, so what you see is what the image holds.
  // No print dialog, no PDF.
  const sheetRef = useRef(null)
  const [sheetImage, setSheetImage] = useState(null) // data URL | null
  // Collection image option: leave epic/rare gear out of the picture
  // (legendary + Uber only). Remembered between visits.
  const [sheetHideEpicRareGear, setSheetHideEpicRareGear] = useState(() => { try { return window.localStorage.getItem('voidpets-sheet-hide-epic-rare-gear') === '1' } catch { return false } })
  const toggleSheetHideEpicRareGear = () => setSheetHideEpicRareGear((v) => { const next = !v; try { window.localStorage.setItem('voidpets-sheet-hide-epic-rare-gear', next ? '1' : '0') } catch {}; return next })
  // Dark mode: the old dark dungeon theme (Dec 23, 2026) — purple and
  // black with white lettering. Remembered between visits, per device.
  const [darkMode, setDarkMode] = useState(() => { try { return window.localStorage.getItem('voidpets-dark-mode') === '1' } catch { return false } })
  const toggleDarkMode = () => setDarkMode((v) => { const next = !v; try { window.localStorage.setItem('voidpets-dark-mode', next ? '1' : '0') } catch {}; return next })
  useEffect(() => { document.documentElement.classList.toggle('dark-mode', darkMode) }, [darkMode])
  const [sheetMaking, setSheetMaking] = useState(false)
  const captureSheetImage = async () => {
    setSheetMaking(true)
    // Let the sheet render before capturing it.
    await new Promise((r) => setTimeout(r, 300))
    try {
      const canvas = sheetRef.current ? await html2canvas(sheetRef.current, { backgroundColor: '#fff0f5', scale: 3, windowWidth: 900 }) : null
      setSheetImage(canvas ? canvas.toDataURL('image/png') : null)
    } catch (err) {
      console.error('collection image failed', err)
      setToast('Could not make the image — try again.')
    } finally {
      setSheetMaking(false)
    }
  }
  const openSheetAsImages = async () => {
    setSheetImage(null)
    setSheetOpen(true)
    await captureSheetImage()
  }
  // Flip the epic/rare-gear option from inside the image modal and
  // re-take the picture with the new setting.
  const toggleSheetHideEpicRareGearInModal = async () => {
    if (sheetMaking) return
    toggleSheetHideEpicRareGear()
    setSheetImage(null)
    await captureSheetImage()
  }
  const ownedBaseId = (id) => (typeof id === 'string' && id.endsWith('-support') ? id.slice(0, -8) : id)
  const toggleOwned = (id) => {
    const baseId = ownedBaseId(id)
    setOwned((prev) => {
      const next = new Set(prev)
      if (next.has(baseId)) next.delete(baseId); else next.add(baseId)
      try { window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify([...next])) } catch {}
      return next
    })
  }
  const isOwned = (id) => owned.has(ownedBaseId(id))
  // Per-group Select all: applies to the entries currently listed in that
  // group — i.e. the whole group when no search is active, or only the
  // search-matching entries in that group when a search is active
  // (collectionGroups are built from the search-filtered list).
  // Toggles to Deselect all when every listed entry is already owned.
  const toggleGroupOwned = (list) => {
    const ids = list.map((e) => e.id)
    const allOwned = ids.length > 0 && ids.every((id) => owned.has(id))
    setOwned((prev) => {
      const next = new Set(prev)
      if (allOwned) ids.forEach((id) => next.delete(id)); else ids.forEach((id) => next.add(id))
      try { window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify([...next])) } catch {}
      return next
    })
  }
  const ownedPetCount = entries.filter((e) => e.category === 'pet' && owned.has(e.id)).length
  const ownedItemCount = entries.filter((e) => e.category === 'item' && owned.has(e.id)).length
  const ownedHfCount = HIGHER_FORM_SLUGS.filter((slug) => owned.has(`${slug}-higher-form`)).length
  const ownedTotal = owned.size
  const [votes, setVotes] = useState([])
  // Community lists + Sub 1K board (Dec 26, 2026). listsView: null (main
  // board) | 'new' | 'top' | 'floor' (published-list feeds) | 'sub1k'
  // (main board with sub1k_votes as its vote source).
  const [sub1kVotes, setSub1kVotes] = useState([])
  const [listsView, setListsView] = useState(null)
  const [userLists, setUserLists] = useState([])
  const [listLikes, setListLikes] = useState([])
  const [listComments, setListComments] = useState([])
  const [listProfiles, setListProfiles] = useState({}) // userId -> { username, display_name, floor }
  const [listsLoading, setListsLoading] = useState(false)
  const [listsLoaded, setListsLoaded] = useState(false)
  const [selectedList, setSelectedList] = useState(null) // user_lists row in detail view
  const [listCommentText, setListCommentText] = useState('')
  const [myListPublished, setMyListPublished] = useState(false)
  const [myListId, setMyListId] = useState(null)
  const [pendingListId, setPendingListId] = useState(null) // from a #list-<id> share link
  // Published-list detail filters (Dec 26, 2026): the same filter set
  // as the community board / My Rankings — Pets/Items, rarity tabs,
  // class filters for pets, slot filters for items.
  const [listDetailSection, setListDetailSection] = useState('pets')
  const [listDetailTab, setListDetailTab] = useState('legendary')
  const [listDetailClassFilter, setListDetailClassFilter] = useState('all')
  const [listDetailSlotFilter, setListDetailSlotFilter] = useState('all')
  const [listBusy, setListBusy] = useState(false)
  const listCardTimerRef = useRef(null)
  const [descriptions, setDescriptions] = useState([])
  // Comment reads (Dec 27, 2026): entryId -> last_read_at ISO string,
  // own rows only, from public.entry_comment_reads. Powers the unread
  // star on board entries (see hasUnreadNotes below).
  const [commentReads, setCommentReads] = useState({})
  // Comment likes: one row per (comment, user) in public.comment_likes.
  // likesAvailable is false until that migration has been run — the Like
  // buttons then show 0 and stay disabled instead of crashing.
  const [commentLikes, setCommentLikes] = useState([])
  const [likesAvailable, setLikesAvailable] = useState(true)
  const [liking, setLiking] = useState({})
  const [authMode, setAuthMode] = useState('signin')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  // Entries always come from the bundled catalogue (see header comment).
  // Supabase is only for votes/descriptions/Auth. dataSource is kept
  // as 'bundled' so the UI copy below stays accurate.
  const [dataSource, setDataSource] = useState('bundled')
  const [editingDesc, setEditingDesc] = useState(null)
  const [editingText, setEditingText] = useState('')
  const [reporting, setReporting] = useState({})
  // LIVE TABLE (verified Dec 18, 2026): public.profiles is keyed by `id`
  // (= auth.users id), NOT `user_id` — columns id, username, display_name,
  // avatar_url, created_at, updated_at. All queries below use `id`.
  // Profiles of comment authors, keyed by auth user id:
  // { [userId]: { username, display_name } }. Loaded in one
  // batched query over the authors of the notes in view.
  const [profilesByUser, setProfilesByUser] = useState({})
  // My username (shown on my comments instead of "contributor ..xxxxxx").
  // Saved to my profiles row (username + display_name kept in sync).
  const [myUsername, setMyUsername] = useState('')
  const [usernameInput, setUsernameInput] = useState('')
  // My profile photo (profiles.avatar_url — a small JPEG data URL saved
  // from the Appearance tab). Shown next to my name on lists/comments.
  const [myAvatar, setMyAvatar] = useState('')
  const [avatarPreview, setAvatarPreview] = useState(null) // picked, not yet saved
  const [avatarSaving, setAvatarSaving] = useState(false)
  // Settings sub-menu in the Account tab: appearance / privacy / comments / floor.
  // The whole section is collapsed by default — tap SETTINGS to open it.
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState('appearance')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [privacySaving, setPrivacySaving] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailSaving, setEmailSaving] = useState(false)
  const [usernameSaving, setUsernameSaving] = useState(false)
  // My dungeon floor (profiles.floor), null = not set. Shown as a badge
  // next to my name on my notes; no lockout — voting never needs a floor.
  const [myFloor, setMyFloor] = useState(null)
  const [floorInput, setFloorInput] = useState('')
  const [floorSaving, setFloorSaving] = useState(false)
  const [floorPromptOpen, setFloorPromptOpen] = useState(false)
  // Admin / moderator — account banning (Dec 19, 2026) and the
  // moderator role (Dec 26, 2026). isAdmin / isModerator come from my
  // own profiles row (is_admin, is_moderator); the dashboard in the
  // Account tab only renders for admins and moderators, and the web
  // visits section stays admin-only.
  const [isAdmin, setIsAdmin] = useState(false)
  const [isModerator, setIsModerator] = useState(false)
  const isStaff = isAdmin || isModerator
  const [modBusy, setModBusy] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [banBusy, setBanBusy] = useState(false)
  const [bannedUsers, setBannedUsers] = useState([]) // [{ user_id, username, reason, created_at }]
  const [bansLoading, setBansLoading] = useState(false)

  // --- Admin dashboard (Dec 19, 2026) --------------------------------
  // Recent activity, web visits, submissions and accounts, all in the
  // admin-only Account tab section. Loaded on demand (not on every
  // page load) and refreshed with the Refresh button. Page-view
  // logging is separate and runs for every visitor below.
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminLoaded, setAdminLoaded] = useState(false)
  const [adminCounts, setAdminCounts] = useState(null) // { accounts, votes, comments, likes, openReports, viewsToday, views7, viewsAll, uniqueToday, unique7 }
  const [adminActivity, setAdminActivity] = useState([])
  const [adminCompressActivity, setAdminCompressActivity] = useState(false) // collapse runs from one person into one line
  const [adminVisits, setAdminVisits] = useState([]) // [{ date, label, views, unique }] last 14 days
  const [adminVisitsLive, setAdminVisitsLive] = useState(false) // page_views table exists yet?
  const [adminReports, setAdminReports] = useState([]) // bug_reports rows, newest first
  const [adminAccounts, setAdminAccounts] = useState([]) // profiles rows, newest first
  // Vote-fraud watch (Jan 2, 2027): the detection model (src/lib/vote-fraud)
  // runs live on the votes/profiles/descriptions loaded below and flags
  // accounts for manual review. Null when the fraud queries fail — the
  // rest of the dashboard still loads.
  const [adminFraud, setAdminFraud] = useState(null) // { flagged, watched, all_accounts, totals, copycat_pairs } or null
  // Per-account drill-down (Dec 19, 2026): click a row in the Accounts
  // table to see everything that user has done. adminUserDetail holds
  // the loaded rows for the open account (or null when none is open).
  const [adminSelectedUser, setAdminSelectedUser] = useState(null) // profiles row, or null
  const [adminUserDetail, setAdminUserDetail] = useState(null) // { loading, failed, votes, comments, likes, reports, reportsNote, totals }

  // Anonymous page-view logging: one row per page load in
  // public.page_views (path + an anonymous session id from
  // localStorage — no user id, no IP, no personal data). Fire and
  // forget: if the table/migration is not live yet the insert fails
  // silently and nothing on the page changes. The module flag keeps
  // it to one row per load even if the effect runs twice.
  useEffect(() => {
    if (!supabase || pageViewLogged) return
    pageViewLogged = true
    try {
      const sessionId = getOrCreateSessionId()
      if (sessionId) supabase.from('page_views').insert({ path: window.location.pathname || '/', session_id: sessionId }).then(() => {})
    } catch { /* logging must never break the page */ }
  }, [])

  // --- Bug report ----------------------------------------------------
  // No sign-in required. The report is saved to Supabase (bug_reports)
  // — including screenshot URLs, which upload to the public
  // `bug-screenshots` Storage bucket first — and the site team reads
  // it in the admin dashboard. No email step: the form never opens
  // the reporter's email app.
  const [bugName, setBugName] = useState('')
  const [bugEmail, setBugEmail] = useState('')
  const [bugPage, setBugPage] = useState('')
  const [bugMessage, setBugMessage] = useState('')
  const [bugSending, setBugSending] = useState(false)
  const [bugSent, setBugSent] = useState(false)
  // Screenshot attachments: [{ id, file, preview }] — previews are
  // object URLs, revoked when removed or after submit. At most 3 images,
  // 5 MB each (see src/lib/bug-screenshots.js). bugShotsUnavailable turns
  // on when an upload fails or the migration has not run yet, so the form
  // can say so plainly instead of silently dropping the screenshots.
  const [bugFiles, setBugFiles] = useState([])
  const [bugShotsUnavailable, setBugShotsUnavailable] = useState(false)

  const addBugFiles = (e) => {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    if (!picked.length) return
    const { accepted, rejected } = validateBugFiles(bugFiles.map((f) => f.file), picked)
    if (rejected.length) {
      const first = rejected[0]
      setToast(rejected.length === 1
        ? `${first.name} ${bugFileRejectReason(first.reason)} — screenshots must be images, 5 MB or less, max ${MAX_BUG_SCREENSHOTS} per report.`
        : `${rejected.length} files were skipped — screenshots must be images, 5 MB or less, max ${MAX_BUG_SCREENSHOTS} per report.`)
    }
    if (!accepted.length) return
    const next = accepted.map((file, i) => ({
      id: `${Date.now()}-${i}-${file.name}`,
      file,
      preview: URL.createObjectURL(file),
    }))
    setBugFiles((prev) => [...prev, ...next])
  }

  const removeBugFile = (id) => {
    setBugFiles((prev) => {
      const gone = prev.find((f) => f.id === id)
      if (gone) URL.revokeObjectURL(gone.preview)
      return prev.filter((f) => f.id !== id)
    })
  }

  // Permissive email check — plus-addressing (you+tag@…), dots,
  // hyphens, underscores, %, subdomains and long TLDs are all fine.
  // The inputs use type="email" (same range, plus the mobile email
  // keyboard); this is the readable, testable copy, used before an
  // address reaches Supabase Auth or a bug report so a typo gets a
  // plain message instead of a confusing service error.
  const isValidEmail = (v) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(v || '').trim())

  const submitBugReport = async (e) => {
    e.preventDefault()
    const message = bugMessage.trim()
    if (!message) { setToast('Please describe what went wrong.'); return }
    if (bugEmail.trim() && !isValidEmail(bugEmail)) { setToast('That email address doesn’t look right — check it and try again.'); return }
    setBugSending(true)
    let saved = false
    let screenshotUrls = []
    let shotsFailed = false
    // Upload screenshots first, so their public URLs can go on the report
    // row. A failed upload never blocks the report.
    if (supabase && bugFiles.length) {
      const reportId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `report-${Date.now()}`
      for (const { file } of bugFiles) {
        const path = bugScreenshotPath(reportId, file.name)
        try {
          const { error } = await supabase.storage
            .from(BUG_SCREENSHOTS_BUCKET)
            .upload(path, file, { contentType: file.type, upsert: false })
          if (error) { shotsFailed = true; continue }
          const { data } = supabase.storage.from(BUG_SCREENSHOTS_BUCKET).getPublicUrl(path)
          if (data && data.publicUrl) screenshotUrls.push(data.publicUrl)
          else shotsFailed = true
        } catch { shotsFailed = true }
      }
    }
    if (supabase) {
      try {
        const row = {
          name: bugName.trim() || null,
          email: bugEmail.trim() || null,
          page: bugPage.trim() || null,
          message,
          screenshot_urls: screenshotUrls,
        }
        const { error } = await supabase.from('bug_reports').insert(row)
        if (error && /screenshot_urls/i.test(error.message || '')) {
          // The screenshot column is not in the live DB yet (the
          // migration has not been run) — save the report without it
          // rather than losing the report.
          shotsFailed = true
          const { screenshot_urls: _dropped, ...rowWithoutShots } = row
          const retry = await supabase.from('bug_reports').insert(rowWithoutShots)
          saved = !retry.error
        } else {
          saved = !error
        }
      } catch { saved = false }
    }
    if (shotsFailed) setBugShotsUnavailable(true)
    setBugSending(false)
    if (!saved) {
      // Nothing was delivered — keep the form filled in so the
      // reporter can try again instead of losing what they wrote.
      setToast('Couldn’t save your report — check your connection and try again.')
      return
    }
    setBugSent(true)
    setToast(shotsFailed
      ? 'Report received, but the screenshots didn’t upload — the details still came through.'
      : 'Thanks — your report was received.')
    bugFiles.forEach((f) => URL.revokeObjectURL(f.preview))
    setBugFiles([])
    setBugName(''); setBugEmail(''); setBugPage(''); setBugMessage('')
  }

  const PET_TABS = [
    { id: 'legendary', label: 'Legendary pets', sub: '32 pets + 6 Higher Forms' },
    { id: 'epic-rare', label: 'Epic & Rare pets', sub: '28 pets' },
  ]
  const ITEM_TABS_LIST = [
    { id: 'items-legendary', label: 'Legendary items', sub: '57 Legendary + 7 Uber' },
    { id: 'items-epic-rare', label: 'Epic & Rare items', sub: '56 items' },
  ]
  // Only the current section's rarity tabs are shown; the Pets / Items
  // switch (below) is what moves between the two lists.
  const tabs = section === 'pets' ? PET_TABS : ITEM_TABS_LIST
  // Sub 1K list: only the Epic & Rare tab exists — no Legendary tab.
  const boardTabs = listsView === 'sub1k' ? tabs.filter((t) => t.id === 'epic-rare' || t.id === 'items-epic-rare') : tabs
  const switchSection = (next) => {
    if (next === section) return
    setSection(next)
    try { if (window.location.hash === '#bug' || window.location.hash === '#team' || window.location.hash.startsWith('#list-')) window.history.replaceState(null, '', window.location.pathname + window.location.search) } catch {}
    if (next === 'account') return // Account tab has no rarity tab / filters
    setTab(next === 'pets' ? (listsView === 'sub1k' ? 'epic-rare' : 'legendary') : (listsView === 'sub1k' ? 'items-epic-rare' : 'items-legendary'))
    setTierFilter('all'); setRarityFilter('all'); setSlotFilter('all'); setCollectionFilter('all')
    if (next === 'items') setClassFilter('all')
    // Like the old switch: land on the full list (search cleared,
    // owned-only off) — but keep the Sub 1K board when on it.
    setOwnedOnly(false); setSearch('')
  }
  // The Pets / Items buttons always land on the full list, even when
  // tapped while already on that section: first rarity tab, every
  // filter back to "all", owned-only off.
  const goToSectionAll = (next) => {
    setListsView(null); setSelectedList(null)
    setSection(next)
    try { if (window.location.hash === '#bug' || window.location.hash === '#team' || window.location.hash.startsWith('#list-')) window.history.replaceState(null, '', window.location.pathname + window.location.search) } catch {}
    setTab(next === 'pets' ? 'legendary' : 'items-legendary')
    setTierFilter('all'); setRarityFilter('all'); setSlotFilter('all'); setCollectionFilter('all')
    setClassFilter('all'); setOwnedOnly(false); setSearch('')
  }
  // Jump to the Account tab (username / collection live there).
  const goToAccount = () => {
    setListsView(null); setSelectedList(null)
    setSection('account')
    try { if (window.location.hash === '#bug' || window.location.hash === '#team' || window.location.hash.startsWith('#list-')) window.history.replaceState(null, '', window.location.pathname + window.location.search) } catch {}
    document.getElementById('tier-list')?.scrollIntoView({ behavior: 'smooth' })
  }
  // Open the bug-report page (the form lives there, not on the homepage).
  const goToBug = () => {
    setSection('bug')
    try { window.history.replaceState(null, '', '#bug') } catch {}
    document.getElementById('tier-list')?.scrollIntoView({ behavior: 'smooth' })
  }
  // Open the Team Builder page (its own page since Dec 26, 2026).
  const goToTeam = () => {
    setListsView(null); setSelectedList(null)
    setSection('team')
    try { window.history.replaceState(null, '', '#team') } catch {}
    document.getElementById('tier-list')?.scrollIntoView({ behavior: 'smooth' })
  }
  const ITEM_TABS = ['items-legendary', 'items-epic-rare']

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user || null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user || null))
    return () => subscription.unsubscribe()
  }, [])

  // Render the Google Identity Services sign-in button into the auth
  // modal whenever it opens. The modal unmounts on close, so the
  // container div is fresh each time — but clear it first anyway so a
  // re-run never stacks two buttons. If the button has not rendered
  // an iframe a few seconds in (e.g. this origin is not yet listed as
  // an authorised JavaScript origin on the OAuth client), say so
  // plainly instead of leaving a dead-looking button.
  useEffect(() => {
    if (!authOpen) return
    let cancelled = false
    let checkTimer = null
    setGoogleError('')
    loadGisScript().then(() => {
      if (cancelled) return
      const google = window.google
      if (!google?.accounts?.id) { setGoogleError('Google sign-in could not be loaded — try email sign-in instead.'); return }
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
        auto_select: false,
      })
      const host = googleBtnRef.current
      if (host) {
        host.innerHTML = ''
        const width = Math.max(200, Math.min(400, host.clientWidth || 320))
        google.accounts.id.renderButton(host, { theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', width })
      }
      checkTimer = setTimeout(() => {
        if (cancelled) return
        const hostNow = googleBtnRef.current
        if (hostNow && !hostNow.querySelector('iframe')) {
          setGoogleError('Google sign-in did not load — this address may not be listed as an allowed origin for the Google app yet. Email sign-in still works.')
        }
      }, 2500)
    }).catch(() => { if (!cancelled) setGoogleError("Couldn't reach Google sign-in — try email sign-in instead.") })
    return () => { cancelled = true; if (checkTimer) clearTimeout(checkTimer) }
    // handleGoogleCredential only uses stable setters, refs and the
    // supabase import, so depending on authOpen alone is safe here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authOpen])


  // --- My profile --------------------------------------------------
  // Profile of a given author: their row if loaded, otherwise null.
  const profileForUser = (userId) => (userId ? profilesByUser[userId] || null : null)
  // Username to show for a given author: display_name (or username)
  // from their profile row when set, otherwise null (caller falls back
  // to "contributor ..xxxxxx"). For the signed-in user, the local
  // myUsername is used until the profile row loads.
  const usernameForUser = (userId) => {
    const p = profileForUser(userId)
    if (p && (p.display_name || p.username)) return p.display_name || p.username
    if (user && userId === user.id && myUsername) return myUsername
    return null
  }
  // Floor to show for a given author: their profile row when loaded,
  // otherwise my own floor for my own notes (so it shows right after saving).
  const floorForUser = (userId) => {
    const p = profileForUser(userId)
    if (p && p.floor != null) return p.floor
    if (user && userId === user.id && myFloor != null) return myFloor
    return null
  }
  // Profile photo for a given author, same fallback as floorForUser.
  const avatarForUser = (userId) => {
    const p = profileForUser(userId)
    if (p && p.avatar_url) return p.avatar_url
    if (user && userId === user.id && myAvatar) return myAvatar
    return null
  }
  const loadMyProfile = async (u) => {
    if (!u) { setMyUsername(''); setUsernameInput(''); setMyAvatar(''); setAvatarPreview(null); setIsAdmin(false); setIsModerator(false); setMyFloor(null); setFloorInput(''); setFloorPromptOpen(false); return }
    if (!supabase) return
    try {
      const { data, error } = await supabase.from('profiles').select('username,display_name,floor,avatar_url').eq('id', u.id).maybeSingle()
      if (error) return // table missing, or RLS: stay on the local copy
      if (data && (data.display_name || data.username)) {
        setMyUsername(data.display_name || data.username); setUsernameInput(data.display_name || data.username)
      }
      if (data && data.avatar_url) setMyAvatar(data.avatar_url)
      if (data && data.floor != null) {
        setMyFloor(data.floor); setFloorInput(String(data.floor))
      } else if (!floorPromptSkipped()) {
        // New account (or never set a floor): ask once per session.
        setFloorPromptOpen(true)
      }
    } catch { /* keep the local copy */ }
    // Admin / moderator flags: a separate guarded query, so a
    // missing column (migration not run yet) can never break username
    // loading above — the dashboard just stays hidden until the
    // migration runs.
    if (supabase) {
      try {
        const { data: adm } = await supabase.from('profiles').select('is_admin,is_moderator').eq('id', u.id).maybeSingle()
        setIsAdmin(adm?.is_admin === true)
        setIsModerator(adm?.is_moderator === true)
      } catch { setIsAdmin(false); setIsModerator(false) }
    }
  }
  // --- My floor ------------------------------------------------------
  // Whole number, 1 or higher (profiles.floor has CHECK floor >= 1).
  const parseFloor = (v) => {
    const n = Number(String(v || '').trim())
    if (!Number.isInteger(n) || n < 1) return { error: 'Floor must be a whole number, 1 or higher.' }
    return { floor: n }
  }
  const floorPromptSkipped = () => {
    try { return sessionStorage.getItem('voidpets-floor-prompt-skipped') === '1' } catch { return false }
  }
  const skipFloorPrompt = () => {
    try { sessionStorage.setItem('voidpets-floor-prompt-skipped', '1') } catch {}
    setFloorPromptOpen(false)
  }
  const saveFloor = async () => {
    if (!user) { setToast('Sign in to set your floor.'); return }
    const { floor, error } = parseFloor(floorInput)
    if (error) { setToast(error); return }
    setFloorSaving(true)
    if (supabase) {
      try {
        const { error: upErr } = await supabase.from('profiles').upsert({ id: user.id, floor, updated_at: new Date().toISOString() })
        if (upErr) { setToast('Could not save your floor — try again.'); setFloorSaving(false); return }
      } catch { setToast('Could not save your floor — try again.'); setFloorSaving(false); return }
    }
    setMyFloor(floor)
    setFloorSaving(false)
    setFloorPromptOpen(false)
    setToast(`Floor ${floor} saved.`)
  }
  // --- My username ---------------------------------------------------
  // Shown on the author's comments instead of "contributor ..xxxxxx".
  // 3-20 chars after trimming; letters, numbers, spaces, dots, hyphens
  // and underscores (Dec 19, 2026: widened from letters/numbers/
  // underscore only — "Space ranger" is a valid username now). Runs of
  // spaces collapse to one; a name may not start or end with a space,
  // dot or hyphen, and may not have two separators (space/dot/hyphen)
  // in a row. Saved to the profiles row (username + display_name kept
  // in sync); a taken username is a plain error, not a crash (UNIQUE
  // on profiles.username).
  const parseUsername = (v) => {
    const name = String(v || '').trim().replace(/\s+/g, ' ')
    if (!name) return { error: 'Enter a username first.' }
    if (name.length < 3 || name.length > 20) return { error: 'Username must be 3–20 characters.' }
    if (/^[ .-]/.test(name) || /[ .-]$/.test(name)) return { error: 'Username can’t start or end with a space, dot or hyphen.' }
    if (/[^A-Za-z0-9 _.-]/.test(name)) return { error: 'Username can only use letters, numbers, spaces, dots, hyphens and underscores.' }
    if (/[ .-]{2}/.test(name)) return { error: 'Username can’t have two spaces, dots or hyphens in a row.' }
    return { name }
  }
  const saveUsername = async () => {
    if (!user) { setToast('Sign in to set your username.'); return }
    const { name, error } = parseUsername(usernameInput)
    const oldName = myUsername
    if (error) { setToast(error); return }
    setUsernameSaving(true)
    let savedToDb = false
    let taken = false
    let saveError = ''
    if (supabase) {
      try {
        const { error: upErr } = await supabase.from('profiles').upsert({ id: user.id, username: name, display_name: name, updated_at: new Date().toISOString() })
        if (upErr) {
          if (upErr.code === '23505') taken = true
          else saveError = upErr.message || String(upErr.code || 'database error')
        } else savedToDb = true
      } catch (err) { saveError = (err && err.message) || 'could not reach the database' }
    } else saveError = 'database is not connected'
    setUsernameSaving(false)
    if (taken) { setToast('That username is taken — try another one.'); return }
    if (savedToDb) {
      setMyUsername(name); setUsernameInput(name)
      setProfilesByUser((prev) => ({ ...prev, [user.id]: { ...(prev[user.id] || {}), username: name, display_name: name } }))
      setToast(`Your username is set to ${name}.`)
      // Username changes are emailed to VoidPros (voidproscontact@gmail.com)
      // and logged — silently; the user only sees the saved toast. The
      // email needs VoidPros to click FormSubmit's one-time activation
      // link before the first one lands; the table row is the record
      // either way.
      if (oldName && oldName !== name && supabase) {
        supabase.from('username_changes').insert({ user_id: user.id, old_username: oldName, new_username: name }).then(() => {})
        try {
          fetch('https://formsubmit.co/ajax/voidproscontact@gmail.com', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              _subject: `Username changed: ${oldName} → ${name}`,
              _template: 'table',
              _captcha: 'false',
              name: `${oldName} → ${name}`,
              message: `A user on voidpetstierlist.com changed their username from "${oldName}" to "${name}". User ID ${user.id}.`,
            }),
          }).catch(() => {})
        } catch {}
      }
    } else {
      // Say what actually failed — never blame the connection for a
      // database error (Dec 19, 2026: "Spaceranger" failed here with
      // 42501 permission denied because the authenticated role had no
      // INSERT/UPDATE grant on public.profiles; the old toast blamed
      // the connection and hid the real cause).
      setToast(`Could not save your username: ${saveError}`)
    }
  }

  // --- Profile photo ---------------------------------------------------
  // Picked in the Appearance tab, downscaled client-side to a 128x128
  // JPEG data URL and saved to profiles.avatar_url (the column already
  // exists; no storage bucket needed).
  const handleAvatarFile = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { setToast('Pick an image file for your profile photo.'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 128
        const canvas = document.createElement('canvas')
        canvas.width = size; canvas.height = size
        const ctx = canvas.getContext('2d')
        const side = Math.min(img.width, img.height)
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
        setAvatarPreview(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = () => setToast('Could not read that image — try another one.')
      img.src = String(reader.result)
    }
    reader.onerror = () => setToast('Could not read that image — try another one.')
    reader.readAsDataURL(file)
  }
  const saveAvatar = async () => {
    if (!user) { setToast('Sign in to set your profile photo.'); return }
    if (!avatarPreview || !supabase) return
    setAvatarSaving(true)
    const { error } = await supabase.from('profiles').upsert({ id: user.id, avatar_url: avatarPreview, updated_at: new Date().toISOString() })
    setAvatarSaving(false)
    if (error) { setToast(`Could not save your profile photo: ${error.message || 'database error'}`); return }
    setMyAvatar(avatarPreview); setAvatarPreview(null)
    setProfilesByUser((prev) => ({ ...prev, [user.id]: { ...(prev[user.id] || {}), avatar_url: avatarPreview } }))
    setListProfiles((prev) => ({ ...prev, [user.id]: { ...(prev[user.id] || {}), avatar_url: avatarPreview } }))
    setToast('Your profile photo is set.')
  }
  const removeAvatar = async () => {
    if (!user || !supabase) return
    setAvatarSaving(true)
    const { error } = await supabase.from('profiles').upsert({ id: user.id, avatar_url: null, updated_at: new Date().toISOString() })
    setAvatarSaving(false)
    if (error) { setToast(`Could not remove your profile photo: ${error.message || 'database error'}`); return }
    setMyAvatar(''); setAvatarPreview(null)
    setProfilesByUser((prev) => ({ ...prev, [user.id]: { ...(prev[user.id] || {}), avatar_url: null } }))
    setListProfiles((prev) => ({ ...prev, [user.id]: { ...(prev[user.id] || {}), avatar_url: null } }))
    setToast('Your profile photo is removed.')
  }

  // --- Admin: account banning -----------------------------------------
  // Banning is done by the ban_user / unban_user security-definer
  // functions (migration 20261219_account_bans.sql), which refuse
  // non-admins, self-bans and banning another admin server-side.
  // Banning sets auth.users.banned_until 100 years out, so the banned
  // account cannot sign in (and an existing session stops refreshing).
  // It does NOT delete the user's votes or comments — those stay on
  // the site unless removed separately.
  // Escape LIKE wildcards in a username before a case-insensitive
  // lookup: usernames may contain _ (a LIKE wildcard), so an
  // unescaped ilike('username', 'a_b') could match 'aab'.
  const escapeLikePattern = (v) => String(v).replace(/[%_\\]/g, (c) => `\\${c}`)
  const loadBannedUsers = async () => {
    if (!supabase || !isStaff) { setBannedUsers([]); return }
    setBansLoading(true)
    try {
      const { data, error } = await supabase.from('banned_users').select('target_user_id,banned_by,reason,created_at').order('created_at', { ascending: false })
      if (error || !data) { setBannedUsers([]); return }
      // Resolve display names from profiles (public read).
      const ids = [...new Set(data.map((r) => r.target_user_id).filter(Boolean))]
      const names = {}
      if (ids.length) {
        const { data: profs } = await supabase.from('profiles').select('id,username,display_name').in('id', ids)
        ;(profs || []).forEach((p) => { names[p.id] = p.display_name || p.username || null })
      }
      setBannedUsers(data.map((r) => ({ user_id: r.target_user_id, username: names[r.target_user_id] || null, reason: r.reason || '', created_at: r.created_at })))
    } catch { setBannedUsers([]) }
    setBansLoading(false)
  }
  useEffect(() => { if (isStaff) loadBannedUsers(); else setBannedUsers([]) }, [isStaff])
  // Ban one account by its profiles row. Only the per-account
  // drill-down calls this ("Ban this account") — same confirm, same
  // RPC, same refresh.
  const banTarget = async (target) => {
    if (!user || !isStaff || !supabase) return
    if (!target) return
    if (target.id === user.id) { setToast('You can’t ban yourself.'); return }
    const display = target.display_name || target.username || 'this account'
    if (!window.confirm(`Ban ${display}? They won’t be able to sign in.`)) return
    setBanBusy(true)
    const { error: rpcErr } = await supabase.rpc('ban_user', { p_target_user_id: target.id, p_reason: null })
    setBanBusy(false)
    if (rpcErr) { setToast(`Could not ban ${display}: ${rpcErr.message || 'database error'}`); return }
    setToast(`Banned ${display}.`)
    await loadBannedUsers()
    await loadAdminDashboard()
  }
  const unbanUser = async (b) => {
    if (!user || !isStaff || !supabase) return
    const label = b.username || `user ${String(b.user_id).slice(0, 8)}`
    if (!window.confirm(`Unban ${label}? They’ll be able to sign in again.`)) return
    const { error: rpcErr } = await supabase.rpc('unban_user', { p_target_user_id: b.user_id })
    if (rpcErr) { setToast(`Could not unban ${label}: ${rpcErr.message || 'database error'}`); return }
    setToast(`Unbanned ${label}.`)
    await loadBannedUsers()
    await loadAdminDashboard()
  }

  // --- Admin: make / remove a moderator ------------------------------
  // Calls the set_moderator RPC (moderator migration, Dec 26, 2026) —
  // the ONLY way to change the flag from the app; direct profile
  // updates of is_moderator are not granted to anyone. Admin-only,
  // and never on another admin (the flag is meaningless on an admin's
  // row) or on yourself.
  const toggleModerator = async (target) => {
    if (!user || !isAdmin || !supabase || !target) return
    if (target.id === user.id || target.is_admin) return
    const toMod = !target.is_moderator
    const display = target.display_name || target.username || 'this account'
    if (!window.confirm(toMod
      ? `Make ${display} a moderator? They'll be able to delete comments and votes, resolve bug reports, and ban accounts — but not see web visits, manage moderators, or delete accounts.`
      : `Remove ${display} as a moderator? They'll lose the moderator panel.`)) return
    setModBusy(true)
    const { error } = await supabase.rpc('set_moderator', { p_target_user_id: target.id, p_is_moderator: toMod })
    setModBusy(false)
    if (error) { setToast(`Could not change ${display}: ${error.message || 'database error'}`); return }
    setToast(toMod ? `${display} is now a moderator.` : `${display} is no longer a moderator.`)
    await loadAdminDashboard()
    try {
      const { data } = await supabase.from('profiles').select('id,username,display_name,is_admin,is_moderator,created_at').eq('id', target.id).maybeSingle()
      if (data) loadUserDetail(data)
    } catch {}
  }

  // --- Admin: delete an account --------------------------------------
  // Calls the delete_account RPC (moderator migration, Dec 26, 2026).
  // Permanently removes the user's votes, comments, likes, published
  // list, profile and auth account. Admin-only, never yourself or
  // another admin. Two confirms — there is no undo.
  const deleteAccount = async (target) => {
    if (!user || !isAdmin || !supabase || !target) return
    if (target.id === user.id || target.is_admin) return
    const display = target.display_name || target.username || 'this account'
    if (!window.confirm(`Delete ${display}'s account permanently? This removes their votes, comments, likes, published list and profile, and they won't be able to sign in again. There is no undo.`)) return
    if (!window.confirm(`Really delete ${display}? This cannot be undone.`)) return
    setDeleteBusy(true)
    const { error } = await supabase.rpc('delete_account', { p_target_user_id: target.id })
    setDeleteBusy(false)
    if (error) { setToast(`Could not delete ${display}: ${error.message || 'database error'}`); return }
    setToast(`Deleted ${display}'s account.`)
    setAdminSelectedUser(null); setAdminUserDetail(null)
    await loadAdminDashboard()
  }

  // --- Admin: resolve a bug report -----------------------------------
  // The dashboard listed reports but had no way to clear one. Resolving
  // sets status to 'resolved'; the open-reports count drops and the
  // report stays listed with a resolved badge. Needs the
  // bug_reports_update_admin policy (20261224_bug_report_resolve.sql)
  // for admins, or bug_reports_update_moderator (20261226 moderators
  // migration) for moderators — or RLS denies the update.
  const resolveReport = async (report) => {
    if (!user || !isStaff || !supabase) return
    const { error } = await supabase.from('bug_reports').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', report.id)
    if (error) { setToast('Could not resolve that report: ' + (error.message || 'database error')); return }
    setToast('Bug report resolved.')
    await loadAdminDashboard()
  }

  // --- Admin: per-account drill-down ---------------------------------
  // Click an account in the Accounts table to see everything that user
  // has done: every vote, comment, like and (matched) bug report,
  // newest first. Page visits are anonymous — page_views carries no
  // user id — so there is no per-user visit history and the panel says
  // so instead of inventing one. Bug reports carry no user id either,
  // only a free-text name/email, so they can only be matched by email,
  // and only for my own account (other accounts' emails are not
  // visible to the site). Each query is independent — one failing
  // leaves the rest working and names the missing section.
  const loadUserDetail = async (profile) => {
    if (!supabase || !isStaff || !profile) return
    setAdminSelectedUser(profile)
    setAdminUserDetail({ loading: true, failed: [], votes: [], comments: [], likes: [], reports: [], reportsNote: 'unavailable', totals: null })
    const failed = []
    const q = async (label, promise) => {
      try {
        const res = await promise
        if (res.error) { failed.push(label); return null }
        return res
      } catch { failed.push(label); return null }
    }
    const [
      votesRes, votesCount, descsRes, descsCount, likesRes, likesCount,
    ] = await Promise.all([
      q('votes', supabase.from('entry_votes').select('id,entry_id,user_id,tier,created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(500)),
      q('votes', supabase.from('entry_votes').select('*', { count: 'exact', head: true }).eq('user_id', profile.id)),
      q('comments', supabase.from('entry_descriptions').select('id,entry_id,user_id,body,created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(500)),
      q('comments', supabase.from('entry_descriptions').select('*', { count: 'exact', head: true }).eq('user_id', profile.id)),
      q('likes', supabase.from('comment_likes').select('id,comment_id,user_id,created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(200)),
      q('likes', supabase.from('comment_likes').select('*', { count: 'exact', head: true }).eq('user_id', profile.id)),
    ])
    const votesRows = votesRes?.data || []
    const descsRows = descsRes?.data || []
    const likesRows = likesRes?.data || []
    // Resolve the comments this user liked, so each like names the entry.
    const commentById = {}
    const likedIds = [...new Set(likesRows.map((l) => l.comment_id).filter(Boolean))]
    if (likedIds.length) {
      const likedRes = await q('likes', supabase.from('entry_descriptions').select('id,entry_id,user_id,body').in('id', likedIds))
      ;(likedRes?.data || []).forEach((d) => { commentById[d.id] = d })
    }
    // Bug reports: match by email only, and only for my own account.
    let reports = []
    let reportsNote = 'unavailable'
    if (profile.id === user?.id && user?.email) {
      reports = matchReportsByEmail(adminReports, user.email)
      reportsNote = 'email'
    }
    const entryMap = {}
    entries.forEach((e) => { entryMap[e.id] = e.name })
    const profileNames = {}
    adminAccounts.forEach((p) => { profileNames[p.id] = p.display_name || p.username || null })
    const merged = mergeUserActivity({ votes: votesRows, comments: descsRows, likes: likesRows, reports, entryMap, profileNames, commentById })
    setAdminUserDetail({
      loading: false, failed,
      votes: merged.votes, comments: merged.comments, likes: merged.likes, reports: merged.reports,
      totals: {
        votes: votesCount?.count ?? merged.counts.votes,
        comments: descsCount?.count ?? merged.counts.comments,
        likes: likesCount?.count ?? merged.counts.likes,
        reports: reportsNote === 'email' ? reports.length : null,
      },
      reportsNote,
    })
  }

  // Compressed activity titles: one line per run, e.g. "RoseOfDisdain
  // voted on 18 entries — S ×6 · A ×5 · B ×7". Single-item groups keep
  // their own title.
  const compressedActivityTitle = (g) => {
    if (!g || g.items.length === 1) return g.items[0].title
    const n = g.items.length
    const who = g.who || 'Someone'
    if (g.kind === 'vote') {
      const tiers = TIERS.filter((t) => g.tiers[t]).map((t) => `${t} ×${g.tiers[t]}`).join(' · ')
      return `${who} voted on ${n} entries${tiers ? ` — ${tiers}` : ''}`
    }
    if (g.kind === 'comment') return `${who} commented on ${n} entries`
    if (g.kind === 'like') return `${who} liked ${n} notes`
    if (g.kind === 'report') return `${n} bug reports`
    if (g.kind === 'account') return `${n} new accounts joined`
    return `${who} · ${n} ${g.kind} events`
  }

  // --- Admin dashboard: load everything --------------------------------
  // Runs only for admins and moderators, on demand (Account tab open
  // + Refresh).
  // Each query is independent — one failing (e.g. page_views not
  // created yet) leaves the rest of the dashboard working and names
  // the missing piece instead of blanking the whole panel. Row fetches
  // are capped; totals come from exact head-count queries so a cap
  // can never undercount them.
  const loadAdminDashboard = async () => {
    if (!supabase || !isStaff) return
    // Resolved bug reports are deleted 3 days after resolution (Dec 25, 2026).
    // Runs whenever the admin dashboard loads; failures are silent — the
    // delete needs the bug_reports_delete_admin policy (migration
    // 20261225_settings_and_bug_cleanup.sql).
    try {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
      await supabase.from('bug_reports').delete().eq('status', 'resolved').lt('resolved_at', threeDaysAgo)
    } catch {}
    setAdminLoading(true)
    setAdminError('')
    const now = new Date()
    const dayStart = new Date(now)
    dayStart.setHours(0, 0, 0, 0)
    const sevenAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const fourteenAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
    const failed = []
    const q = async (label, promise) => {
      try {
        const res = await promise
        if (res.error) { failed.push(label); return null }
        return res
      } catch { failed.push(label); return null }
    }
    const [
      profRes, profCount, votesRes, votesCount, descsRes, descsCount,
      likesRes, likesCount, reportsRes, openCount,
      viewsAllCount, views7Count, viewsTodayCount, sessionsRes,
      fraudVotesRes, fraudDescsRes,
    ] = await Promise.all([
      q('accounts', supabase.from('profiles').select('id,username,display_name,is_admin,is_moderator,created_at,floor').order('created_at', { ascending: false }).limit(500)),
      q('accounts', supabase.from('profiles').select('*', { count: 'exact', head: true })),
      q('votes', supabase.from('entry_votes').select('id,entry_id,user_id,tier,created_at').order('created_at', { ascending: false }).limit(200)),
      q('votes', supabase.from('entry_votes').select('*', { count: 'exact', head: true })),
      q('comments', supabase.from('entry_descriptions').select('id,entry_id,user_id,body,created_at').order('created_at', { ascending: false }).limit(200)),
      q('comments', supabase.from('entry_descriptions').select('*', { count: 'exact', head: true })),
      q('likes', supabase.from('comment_likes').select('id,comment_id,user_id,created_at').order('created_at', { ascending: false }).limit(200)),
      q('likes', supabase.from('comment_likes').select('*', { count: 'exact', head: true })),
      q('reports', supabase.from('bug_reports').select('id,name,email,page,message,status,screenshot_urls,created_at').order('created_at', { ascending: false }).limit(100)),
      q('reports', supabase.from('bug_reports').select('*', { count: 'exact', head: true }).eq('status', 'open')),
      isAdmin ? q('visits', supabase.from('page_views').select('*', { count: 'exact', head: true })) : Promise.resolve(null),
      isAdmin ? q('visits', supabase.from('page_views').select('*', { count: 'exact', head: true }).gte('visited_at', sevenAgo.toISOString())) : Promise.resolve(null),
      isAdmin ? q('visits', supabase.from('page_views').select('*', { count: 'exact', head: true }).gte('visited_at', dayStart.toISOString())) : Promise.resolve(null),
      isAdmin ? q('visits', supabase.from('page_views').select('visited_at,session_id').gte('visited_at', fourteenAgo.toISOString()).order('visited_at', { ascending: false }).limit(5000)) : Promise.resolve(null),
      // Vote-fraud watch (Jan 2, 2027): full vote + description rows for the
      // detection model. Separate from the capped activity-feed queries
      // above so the scan never undercounts. If either fails the scan is
      // skipped (adminFraud stays null) and the rest loads as normal.
      q('fraud', supabase.from('entry_votes').select('id,entry_id,user_id,tier,created_at').order('created_at', { ascending: false }).limit(2000)),
      q('fraud', supabase.from('entry_descriptions').select('id,entry_id,user_id,created_at,reported,hidden').order('created_at', { ascending: false }).limit(2000)),
    ])
    const profiles = profRes?.data || []
    const votesRows = votesRes?.data || []
    const descsRows = descsRes?.data || []
    const likesRows = likesRes?.data || []
    const reportsRows = reportsRes?.data || []
    const entryMap = {}
    entries.forEach((e) => { entryMap[e.id] = e.name })
    const profileNames = {}
    profiles.forEach((p) => { profileNames[p.id] = p.display_name || p.username || null })
    const commentById = {}
    descsRows.forEach((d) => { commentById[d.id] = d })
    setAdminAccounts(profiles)
    setAdminReports(reportsRows)
    // Vote-fraud watch (Jan 2, 2027): run the detection model on the full
    // vote rows. A failure here (or a failed fraud query above) leaves
    // adminFraud null and never touches the rest of the dashboard.
    if (fraudVotesRes && fraudDescsRes) {
      try {
        setAdminFraud(scanVoteFraud({ profiles, votes: fraudVotesRes.data || [], descriptions: fraudDescsRes.data || [] }))
      } catch { setAdminFraud(null) }
    } else {
      setAdminFraud(null)
    }
    setAdminActivity(mergeActivity({
      votes: votesRows, comments: descsRows, likes: likesRows,
      reports: reportsRows, accounts: profiles,
      entryMap, profileNames, commentById,
    }))
    const visitsLive = isAdmin && !failed.includes('visits')
    setAdminVisitsLive(visitsLive)
    const agg = visitsLive ? aggregateVisits(sessionsRes?.data || [], now) : null
    setAdminVisits(agg ? agg.byDay : [])
    setAdminCounts({
      accounts: profCount?.count ?? profiles.length,
      votes: votesCount?.count ?? votesRows.length,
      comments: descsCount?.count ?? descsRows.length,
      likes: likesCount?.count ?? likesRows.length,
      openReports: openCount?.count ?? reportsRows.filter((r) => r.status === 'open').length,
      viewsToday: viewsTodayCount?.count ?? 0,
      views7: views7Count?.count ?? 0,
      viewsAll: viewsAllCount?.count ?? 0,
      uniqueToday: agg ? agg.uniqueToday : 0,
      unique7: agg ? agg.unique7 : 0,
    })
    if (failed.length) {
      setAdminError(`Could not load: ${[...new Set(failed)].join(', ')}${failed.includes('visits') ? ' — visit logging needs the admin-dashboard migration run in the database' : ''}. Everything else below is live.`)
    }
    setAdminLoaded(true)
    setAdminLoading(false)
  }
  // Load the dashboard the first time staff open the Account tab.
  useEffect(() => {
    if (isStaff && section === 'account' && !adminLoaded) loadAdminDashboard()
  }, [isStaff, section])


  // Entries come ONLY from the bundled catalogue — the Supabase
  // `entries` table is never read (it is stale; see header comment).
  // Votes and descriptions are loaded independently from Supabase, so
  // a failure in one (e.g. votes denied by RLS) never wipes the other
  // or the roster. loadAll is also re-run after a vote/note write to
  // refresh the community data; entries stay bundled throughout.
  // One slow or hung query must never leave the page stuck on
  // "Loading the field guide…": the three community-data queries run
  // in parallel, each with an 8s timeout, and loading always clears.
  const timedQuery = (promise, label) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label + ' timed out')), 8000)),
  ])
  const loadAll = async () => {
    setLoading(true)
    setLoadError('')
    setEntries(bundledEntries)
    setDataSource('bundled')
    if (!supabase) {
      setLoading(false)
      return
    }
    const [votesSettled, descsSettled, likesSettled, sub1kSettled, readsSettled] = await Promise.allSettled([
      timedQuery(supabase.from('entry_votes').select('*'), 'Votes'),
      timedQuery(supabase.from('entry_descriptions').select('*').order('created_at', { ascending: false }), 'Descriptions'),
      timedQuery(supabase.from('comment_likes').select('*'), 'Likes'),
      timedQuery(supabase.from('sub1k_votes').select('*'), 'Sub1K votes'),
      timedQuery(user ? supabase.from('entry_comment_reads').select('entry_id,last_read_at').eq('user_id', user.id) : Promise.resolve({ data: [] }), 'Comment reads'),
    ])
    const votesRes = votesSettled.status === 'fulfilled' ? votesSettled.value : { error: votesSettled.reason }
    const descsRes = descsSettled.status === 'fulfilled' ? descsSettled.value : { error: descsSettled.reason }
    const likesRes = likesSettled.status === 'fulfilled' ? likesSettled.value : { error: likesSettled.reason }

    if (votesRes.error) setLoadError((prev) => prev || 'Votes: ' + (votesRes.error.message || 'could not reach the database'))
    else if (votesRes.data) setVotes(votesRes.data)
    if (descsRes.error) setLoadError((prev) => prev || 'Descriptions: ' + (descsRes.error.message || 'could not reach the database'))
    else if (descsRes.data) setDescriptions(descsRes.data)
    // Likes failing (table not created yet) is not fatal: show 0 and
    // disable the buttons; notes keep their newest-first order.
    if (likesRes.error) { setLikesAvailable(false); setCommentLikes([]) }
    else if (likesRes.data) { setLikesAvailable(true); setCommentLikes(likesRes.data) }
    // Sub 1K votes failing (table not created yet) is not fatal: the
    // Sub 1K board just shows the base tiers until the table exists.
    if (sub1kSettled.status === 'fulfilled' && !sub1kSettled.value.error && sub1kSettled.value.data) setSub1kVotes(sub1kSettled.value.data)
    // Comment reads failing (migration not run yet) is not fatal: the
    // unread stars just don't show until the table exists.
    if (readsSettled.status === 'fulfilled' && !readsSettled.value.error && Array.isArray(readsSettled.value.data)) {
      const map = {}
      readsSettled.value.data.forEach((r) => { if (r.entry_id) map[r.entry_id] = r.last_read_at })
      setCommentReads(map)
    } else setCommentReads({})
    setLoading(false)
  }
  useEffect(() => { loadAll() }, [user])
  // Mark an entry's notes read when its modal opens (Dec 27, 2026).
  // One hook covers every way in (board, search, collection, lists,
  // activity) since they all open through setSelected. The local map
  // updates at once so the star clears immediately; the upsert runs
  // in the background and is best-effort — if the migration hasn't
  // been run yet the write just fails quietly and the star stays.
  useEffect(() => {
    if (!user || !selected || !supabase) return
    const now = new Date().toISOString()
    setCommentReads((prev) => ({ ...prev, [selected.id]: now }))
    supabase.from('entry_comment_reads')
      .upsert({ user_id: user.id, entry_id: selected.id, last_read_at: now }, { onConflict: 'user_id,entry_id' })
      .then(({ error }) => { if (error) console.warn('mark notes read failed', error.message) })
      .catch(() => {})
  }, [selected, user])
  useEffect(() => { if (user) loadMyProfile(user); else { setMyUsername(''); setUsernameInput(''); setMyAvatar(''); setAvatarPreview(null); setIsAdmin(false); setIsModerator(false); setMyFloor(null); setFloorInput(''); setFloorPromptOpen(false); setBannedUsers([]); setAdminCounts(null); setAdminActivity([]); setAdminVisits([]); setAdminReports([]); setAdminAccounts([]); setAdminLoaded(false); setAdminError(''); setAdminSelectedUser(null); setAdminUserDetail(null) } }, [user])
  // Load profiles (username) for the authors of the notes
  // currently in view, in one batched query. Profiles rows are keyed
  // by `id` (= auth user id). If the query fails (e.g. the anon role
  // has no SELECT grant on public.profiles yet) this fails silently
  // and no badges or usernames are shown — the fix is the GRANT in
  // supabase/migrations/20261219_grant_profiles_select.sql.
  useEffect(() => {
    const ids = [...new Set(descriptions.map((d) => d.user_id).filter(Boolean))]
    if (!supabase || !ids.length) { if (!ids.length) setProfilesByUser({}); return }
    let cancelled = false
    supabase.from('profiles').select('id,username,display_name,floor,avatar_url').in('id', ids).then(({ data, error }) => {
      if (cancelled || error || !data) return
      const map = {}
      data.forEach((row) => { map[row.id] = { username: row.username || null, display_name: row.display_name || null, floor: row.floor ?? null, avatar_url: row.avatar_url || null } })
      setProfilesByUser(map)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [descriptions])

  // Which votes the board runs on: the main list, or the Sub 1K list
  // when that view is open. My Rankings and the Collection sheet always
  // use the main `votes` — pass them explicitly at those call sites.
  const boardMode = listsView === 'sub1k' ? 'sub1k' : 'main'
  const boardVotes = boardMode === 'sub1k' ? sub1kVotes : votes
  const voteCount = (entryId, vs = boardVotes) => vs.filter((v) => v.entry_id === entryId).length
  const myVote = (entryId, vs = boardVotes) => vs.find((v) => v.entry_id === entryId && user && v.user_id === user.id)
  // Unread field notes (Dec 27, 2026): an entry has unread notes when
  // someone else left a visible note newer than the last time this
  // account opened the entry. No read row yet means never opened, so
  // every note counts — a brand-new account sees stars on every entry
  // with notes until it opens each one. Own notes never flag, hidden
  // notes never flag anyone but their author (excluded already, since
  // the author is the viewer there), and signed-out visitors get no
  // stars at all. latestVisibleNoteAt is recomputed from the notes
  // loadAll already fetches, so this costs no extra query.
  const latestVisibleNoteAt = useMemo(() => {
    const map = {}
    for (const d of descriptions) {
      if (!d || d.hidden) continue
      if (user && d.user_id === user.id) continue
      if (!d.entry_id || !d.created_at) continue
      if (!map[d.entry_id] || d.created_at > map[d.entry_id]) map[d.entry_id] = d.created_at
    }
    return map
  }, [descriptions, user])
  const hasUnreadNotes = (entryId) => {
    if (!user) return false
    const latest = latestVisibleNoteAt[entryId]
    if (!latest) return false
    const read = commentReads[entryId]
    return !read || new Date(latest) > new Date(read)
  }
  // How the community leans against my vote: how many voted a higher tier
  // than mine, how many a lower one. Same-tier votes agree — no counter.
  const voteLean = (entryId, vs = boardVotes) => {
    const mine = myVote(entryId, vs)
    if (!mine) return { higher: 0, lower: 0 }
    const myRank = TIERS.indexOf(mine.tier)
    let higher = 0, lower = 0
    for (const v of vs) {
      if (v.entry_id !== entryId || v.user_id === mine.user_id) continue
      const r = TIERS.indexOf(v.tier)
      if (r >= 0 && r < myRank) higher++
      else if (r > myRank) lower++
    }
    return { higher, lower }
  }
  const communityTier = (entryId, vs = votes) => {
    const list = vs.filter((v) => v.entry_id === entryId)
    if (!list.length) {
      // No community votes yet: fall back to the base tier from the user's
      // tier-list screenshots (catalogue.json `base_tier`, SS-D only), else B.
      if (entryId.endsWith('-higher-form')) {
        const slug = entryId.replace(/-higher-form$/, '')
        return HF_BASE_TIER[slug] || 'B'
      }
      const entry = entries.find((e) => e.id === entryId)
      return (entry && TIERS.includes(entry.base_tier)) ? entry.base_tier : 'B'
    }
    const ranked = TIERS.map((t) => ({ tier: t, count: list.filter((v) => v.tier === t).length }))
    ranked.sort((a, b) => b.count - a.count || TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier))
    return ranked[0].tier
  }
  // Board tier: communityTier over the board's current vote source
  // (main list, or the Sub 1K votes on the Sub 1K board).
  const boardTier = (entryId) => communityTier(entryId, boardVotes)
  const hasHigherForm = (entry) =>
    entry.has_higher_form === true || HIGHER_FORM_SLUGS.includes(entry.id)

  // Support-form pets (Dec 19, 2026): pets that dual-class as Support —
  // the 9 from the user's video (supports he owns). 7 more were added from
  // a kit audit the same day and removed Dec 19, 2026 at Allen's request
  // (see SUPPORT_LIST_FROM_VIDEO.md). Each gets a separate
  // "<pet>-support" entry, ranked on its support function alone, so the
  // community can tier it apart from the base pet's role. Same pet, same
  // kit — only the role/name/id differ. Unlike Higher Forms, support
  // entries are board-only: they are NOT in collectionEntries, so they
  // can never be picked in Team Builder or ticked in My Collection.
  const hasSupportForm = (entry) => entry.has_support_form === true
  const supportFormEntry = (entry) => ({
    ...entry,
    id: `${entry.id}-support`,
    name: `${entry.name} (Support)`,
    role: 'Support',
    // Do NOT inherit the base pet's base_tier — a support entry starts
    // unranked (falls back to B) until the community votes on it.
    base_tier: null,
    summary: `Support form of ${entry.name} — ranked on its support function, separately from its ${entry.role} role.`,
  })

  // In the Legendary tab, the 6 Higher Form species appear twice:
  // once as their base form, once as a separate "HigherForm X" entry.
  // The same expansion applies in the mixed class view (below), so a
  // Higher Form shows up in its class whatever pet tab is active.
  // Support-form entries expand only in the class view (below) — the
  // Support filter is their home; they do not join the Legendary tab.
  const classView = classFilter !== 'all' && !ITEM_TABS.includes(tab)
  const visible = useMemo(() => {
    const expanded = (tab === 'legendary' || classView)
      ? entries.flatMap((entry) => {
          if (entry.category !== 'pet' || entry.id.endsWith('-higher-form')) return [entry]
          const out = [entry]
          if (hasHigherForm(entry)) {
            out.push({ ...entry, id: `${entry.id}-higher-form`, name: `HigherForm ${entry.name}`, rarity: 'Uber', base_tier: HF_BASE_TIER[entry.id] || entry.base_tier || 'B',               // Higher Form art: cropped from the user's tier-list screenshot (35820_29_rtb7.png),
              // self-hosted at /items/hf-<slug>.png — NOT the base Stage V art.
              image_url: entry.higher_form_image_url || `/items/hf-${entry.id}.png`,
              // Higher Form shows its own kit, not the base kit (see HF_KITS above).
              passive: (entry.higher_form || HF_KITS[entry.id] || {}).passive || entry.passive,
              skills: (entry.higher_form || HF_KITS[entry.id] || {}).skills || entry.skills })
          }
          if (classView && hasSupportForm(entry)) out.push(supportFormEntry(entry))
          return out
        })
      : entries
    return expanded.filter((entry) => {
    // Sub 1K list (Dec 26, 2026): epics and rares only — legendaries,
    // Ubers and Higher Forms never show, whatever tab or filter is on.
    if (listsView === 'sub1k' && (entry.rarity === 'Legendary' || entry.rarity === 'Uber' || entry.id.endsWith('-higher-form'))) return false
    if (ITEM_TABS.includes(tab)) {
      if (entry.category !== 'item') return false
      if (tab === 'items-legendary' && !['Legendary', 'Uber'].includes(entry.rarity)) return false
      if (tab === 'items-epic-rare' && !['Epic', 'Rare'].includes(entry.rarity)) return false
      const isDungeon = !!entry.item_slot
      if (collectionFilter === 'garden' && isDungeon) return false
      if (collectionFilter === 'dungeon' && !isDungeon) return false
      if (rarityFilter !== 'all' && entry.rarity !== rarityFilter) return false
      if (slotFilter !== 'all' && entry.item_slot !== slotFilter) return false
    } else if (entry.category !== 'pet') return false
    // Class view: ignore the rarity tab — Tank/Support/Attacker/Healer pets of
    // ALL rarities (Legendary, Epic, Rare, plus Higher Forms) are mixed
    // together in the same tier rows. Otherwise the rarity tab applies.
    else if (classView) { if (!classMatches(entry)) return false }
    else if (tab === 'legendary' && !(entry.rarity === 'Legendary' || entry.id.endsWith('-higher-form'))) return false
    else if (tab === 'epic-rare' && !['Epic', 'Rare'].includes(entry.rarity)) return false
    if (ownedOnly && !isOwned(entry.id)) return false
    return tierFilter === 'all' || boardTier(entry.id) === tierFilter
    })
  }, [entries, tab, tierFilter, rarityFilter, slotFilter, collectionFilter, classFilter, votes, sub1kVotes, listsView, user, owned, ownedOnly])

  const tierRows = TIERS.map((t) => ({ tier: t, entries: visible.filter((e) => boardTier(e.id) === t) }))
  // Full roster for the collection picker: base entries plus the 6
  // Higher Form entries (same synthetic ids as the tier board uses).
  const collectionEntries = useMemo(() => entries.flatMap((entry) =>
    entry.category === 'pet' && hasHigherForm(entry) && !entry.id.endsWith('-higher-form')
      ? [entry, { ...entry, id: `${entry.id}-higher-form`, name: `HigherForm ${entry.name}`, rarity: 'Uber',
                    image_url: entry.higher_form_image_url || `/items/hf-${entry.id}.png`,
          passive: (entry.higher_form || HF_KITS[entry.id] || {}).passive || entry.passive,
          skills: (entry.higher_form || HF_KITS[entry.id] || {}).skills || entry.skills }]
      : [entry]), [entries])
  // Modal swipe navigation (Dec 27, 2026): swipe left/right on an open
  // entry flips to the next/previous entry AS SHOWN ON THE BOARD — tier
  // rows top to bottom (SS first), catalogue order inside each row —
  // wrapping around at the ends. (Catalogue order alone was wrong: the
  // board shows Denial at the top of SS but Bummer, the next catalogue
  // pet, sits in the B row far below — swiping Denial -> Bummer felt
  // random. Now Denial -> HigherForm Lust, the next pet you actually
  // see.) An entry opened from anywhere else (search, collection, a
  // list, arrivals) flips through its own category in catalogue order
  // instead. A half-typed field note and any note being edited are
  // cleared on the flip, so they can never be published onto the wrong
  // entry.
  const navList = useMemo(() => {
    if (!selected) return []
    if (visible.some((e) => e.id === selected.id)) return tierRows.flatMap((r) => r.entries)
    return collectionEntries.filter((e) => e.category === selected.category)
  }, [selected, visible, tierRows, collectionEntries])
  const goToAdjacent = (dir) => {
    if (!selected || navList.length < 2) return
    const i = navList.findIndex((e) => e.id === selected.id)
    if (i < 0) return
    setDescText(''); setEditingDesc(null); setEditingText('')
    setSelected(navList[(i + dir + navList.length) % navList.length])
    modalRef.current?.scrollTo({ top: 0 })
  }
  // My rankings: every entry I voted on, grouped by my tier for the
  // personal tier list in the Account tab.
  const myRankings = useMemo(() => {
    if (!user) return []
    return votes
      .filter((v) => v.user_id === user.id)
      .map((v) => {
        let entry = collectionEntries.find((e) => e.id === v.entry_id)
        // A vote on a Support form ("<pet>-support") has no catalogue row
        // — resolve it to the support-form entry so it shows up here.
        if (!entry && v.entry_id.endsWith('-support')) {
          const base = collectionEntries.find((e) => e.id === v.entry_id.replace(/-support$/, ''))
          if (base && hasSupportForm(base)) entry = supportFormEntry(base)
        }
        return { entry, tier: v.tier }
      })
      .filter((x) => x.entry)
      .sort((a, b) => a.entry.name.localeCompare(b.entry.name))
  }, [votes, user, collectionEntries])
  const myRankingGroups = TIERS.map((t) => ({ tier: t, list: myRankings.filter((r) => r.tier === t) })).filter((g) => g.list.length)
  // My Rankings filters (Dec 26, 2026): the same filter set as the
  // community board — Pets/Items switch, rarity tabs, class filters
  // for pets (Tank/Support/Healer/Attacker, all rarities mixed) and
  // slot filters for items (Head/Neck/Trinket).
  const [rankingsSection, setRankingsSection] = useState('pets')
  const [rankingsTab, setRankingsTab] = useState('legendary')
  const [rankingsClassFilter, setRankingsClassFilter] = useState('all')
  const [rankingsSlotFilter, setRankingsSlotFilter] = useState('all')
  const switchRankingsSection = (next) => {
    setRankingsSection(next)
    setRankingsTab(next === 'pets' ? 'legendary' : 'items-legendary')
    setRankingsClassFilter('all'); setRankingsSlotFilter('all')
  }
  const rankingsFiltered = useMemo(() => {
    const classView = rankingsSection === 'pets' && rankingsClassFilter !== 'all'
    return myRankings.filter(({ entry }) => {
      if (rankingsSection === 'pets') {
        if (entry.category !== 'pet') return false
        if (classView) return (CLASS_ROLES[rankingsClassFilter] || []).includes(entry.role)
        if (rankingsTab === 'legendary') return entry.rarity === 'Legendary' || entry.id.endsWith('-higher-form')
        return ['Epic', 'Rare'].includes(entry.rarity)
      }
      if (entry.category !== 'item') return false
      if (rankingsTab === 'items-legendary' && !['Legendary', 'Uber'].includes(entry.rarity)) return false
      if (rankingsTab === 'items-epic-rare' && !['Epic', 'Rare'].includes(entry.rarity)) return false
      if (rankingsSlotFilter !== 'all' && entry.item_slot !== rankingsSlotFilter) return false
      return true
    })
  }, [myRankings, rankingsSection, rankingsTab, rankingsClassFilter, rankingsSlotFilter])
  const rankingsGroupsFiltered = TIERS.map((t) => ({ tier: t, list: rankingsFiltered.filter((r) => r.tier === t) })).filter((g) => g.list.length)
  // My comments, for the Settings → Comments sub-menu: every field note
  // I wrote, newest first.
  const myComments = useMemo(() => {
    if (!user) return []
    return descriptions.filter((d) => d.user_id === user.id)
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
  }, [descriptions, user])
  // Likes my comments have received, for the personal stats line.
  const myCommentLikes = useMemo(() => {
    if (!user) return 0
    const myNoteIds = new Set(descriptions.filter((d) => d.user_id === user.id).map((d) => d.id))
    return commentLikes.filter((l) => myNoteIds.has(l.comment_id)).length
  }, [descriptions, commentLikes, user])
  const collectionFiltered = collectionEntries.filter((e) =>
    e.name.toLowerCase().includes(collectionSearch.toLowerCase()))
  const isCollectionGroupOpen = (label) => collectionSearch.trim() !== '' || openCollectionGroups.has(label)
  const toggleCollectionGroup = (label) => {
    setOpenCollectionGroups((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }
  // No Pets/Items switch any more (Dec 26, 2026) — the groups below
  // already split pets from items, so all five show at once.
  // Pets sort by role in the site's class order (Tank, Support, Healer,
  // Attacker), then by name — so each role sits together.
  const ROLE_ORDER = { Tank: 0, Support: 1, Healer: 2, Fighter: 3 }
  const sortPetsByRole = (list) => [...list].sort((a, b) => (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9) || a.name.localeCompare(b.name))
  const sortItemsByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name))
  const collectionGroups = [
    { label: 'Legendary pets', list: sortPetsByRole(collectionFiltered.filter((e) => e.category === 'pet' && e.rarity === 'Legendary')) },
    { label: 'Higher Forms', list: sortPetsByRole(collectionFiltered.filter((e) => e.category === 'pet' && e.rarity === 'Uber')) },
    { label: 'Epic & Rare pets', list: sortPetsByRole(collectionFiltered.filter((e) => e.category === 'pet' && ['Epic', 'Rare'].includes(e.rarity))) },
    { label: 'Legendary & Uber items', list: sortItemsByName(collectionFiltered.filter((e) => e.category === 'item' && ['Legendary', 'Uber'].includes(e.rarity))) },
    { label: 'Epic & Rare items', list: sortItemsByName(collectionFiltered.filter((e) => e.category === 'item' && ['Epic', 'Rare'].includes(e.rarity))) },
  ]

  // Jump search (bottom of the tier list): searches the whole catalogue
  // — every pet and item, whatever tab or filter is showing — by name
  // or by pet type (element): typing "earth" lists every Earth pet.
  // Name matches come first, then type matches; tapping a result jumps
  // to that entry: the right section and rarity tab, every filter
  // cleared back to the "all" list, and the entry's detail open on top.
  // Type-search tier for a pet with a Support form: split the difference
  // between its base-role tier and its Support tier — e.g. an A-tier
  // healer that is C-tier as support shows as B. Only when the support
  // form has votes; otherwise the base tier stands on its own.
  const jumpTier = (entry) => {
    if (entry.category !== 'pet' || !hasSupportForm(entry)) return boardTier(entry.id)
    const supportId = `${entry.id}-support`
    if (!voteCount(supportId)) return boardTier(entry.id)
    const avg = (TIERS.indexOf(boardTier(entry.id)) + TIERS.indexOf(boardTier(supportId))) / 2
    return TIERS[Math.round(avg)]
  }
  const jumpResults = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    const byName = collectionEntries.filter((e) => e.name.toLowerCase().includes(q))
    const byElement = collectionEntries.filter((e) => !byName.includes(e) && (e.element || '').toLowerCase().includes(q))
    return [...byName, ...byElement].slice(0, 20)
  }, [search, collectionEntries])
  // A type search (fire, earth, water, wood, metal) shows every pet of
  // that type at once — no scrolling inside the results list.
  const isTypeQuery = ['fire', 'earth', 'water', 'wood', 'metal'].includes(search.trim().toLowerCase())
  const jumpToEntry = (entry) => {
    const nextSection = entry.category === 'item' ? 'items' : 'pets'
    const nextTab = entry.category === 'item'
      ? (['Legendary', 'Uber'].includes(entry.rarity) ? 'items-legendary' : 'items-epic-rare')
      : (entry.rarity === 'Legendary' || entry.id.endsWith('-higher-form') ? 'legendary' : 'epic-rare')
    setSection(nextSection)
    setTab(listsView === 'sub1k' ? (entry.category === 'item' ? 'items-epic-rare' : 'epic-rare') : nextTab)
    setTierFilter('all'); setRarityFilter('all'); setSlotFilter('all'); setCollectionFilter('all')
    setClassFilter('all'); setOwnedOnly(false); setSearch('')
    setSelected(entry)
    document.getElementById('tier-list')?.scrollIntoView({ behavior: 'smooth' })
  }
  // --- Collection sheet (Dec 23, 2026) ---------------------------------
  // Screenshot/print-friendly view of everything owned, rendered from
  // the same localStorage set. Pets grouped by community tier, items by
  // slot (Head / Neck / Trinket), each sorted by rarity then name.
  const RARITY_ORDER = { Uber: 0, Legendary: 1, Epic: 2, Rare: 3, Common: 4 }
  const sheetOwnedPets = collectionEntries.filter((e) => e.category === 'pet' && owned.has(e.id))
  const sheetOwnedItems = collectionEntries.filter((e) => e.category === 'item' && owned.has(e.id) && (!sheetHideEpicRareGear || ['Legendary', 'Uber'].includes(e.rarity)))
  const sheetItemTotal = sheetHideEpicRareGear ? 66 : 122 // 59 legendary + 7 Uber, or all 122
  const sheetPetTiers = TIERS.map((t) => ({ tier: t, list: sheetOwnedPets.filter((e) => communityTier(e.id) === t).sort((a, b) => a.name.localeCompare(b.name)) })).filter((g) => g.list.length)
  const sheetItemSlots = ['Head', 'Neck', 'Trinket'].map((slot) => ({ slot, list: sheetOwnedItems.filter((e) => e.item_slot === slot).sort((a, b) => (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) || a.name.localeCompare(b.name)) })).filter((g) => g.list.length)
  const sheetDate = new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })
  // --- Team Builder (Dec 19, 2026) -----------------------------------
  // Team = up to 4 pets (Voidpet Dungeon teams cap at 4), each with up
  // to 4 equipped items (Head / Neck / Trinket 1 / Trinket 2). Stored on this device
  // only, localStorage key `voidpets-my-team`. Item equipping is manual;
  // "Best team from my collection" picks pets only, never items.
  // Pets are the expanded roster (collectionEntries) so Higher Forms
  // can be picked too. All tiers come from communityTier(); nothing
  // here invents stats, skills or synergies.
  const TEAM_STORAGE_KEY = 'voidpets-my-team'
  const TEAM_ITEM_SLOTS = ['Head', 'Neck', 'Trinket 1', 'Trinket 2']
  // Catalogue item_slot values are Head / Neck / Trinket; both trinket
  // slots draw from the Trinket pool.
  const slotItemSlot = (s) => (s.startsWith('Trinket') ? 'Trinket' : s)
  const loadTeam = () => {
    const blank = { pets: [null, null, null, null], gear: {} }
    try {
      const raw = window.localStorage.getItem(TEAM_STORAGE_KEY)
      if (!raw) return blank
      const parsed = JSON.parse(raw)
      if (!parsed || !Array.isArray(parsed.pets)) return blank
      const pets = [0, 1, 2, 3].map((i) => (typeof parsed.pets[i] === 'string' ? parsed.pets[i] : null))
      const gear = {}
      if (parsed.gear && typeof parsed.gear === 'object') {
        Object.keys(parsed.gear).forEach((k) => {
          const idx = Number(k)
          if (!Number.isInteger(idx) || idx < 0 || idx > 3) return
          const g = parsed.gear[k]
          if (!g || typeof g !== 'object') return
          gear[idx] = {}
          TEAM_ITEM_SLOTS.forEach((s) => { gear[idx][s] = typeof g[s] === 'string' ? g[s] : null })
          // Back-compat: teams saved with a single 'Trinket' slot load
          // that item into Trinket 1, Trinket 2 empty.
          if (!gear[idx]['Trinket 1'] && typeof g['Trinket'] === 'string') gear[idx]['Trinket 1'] = g['Trinket']
        })
      }
      return { pets, gear }
    } catch { return blank }
  }
  const [team, setTeam] = useState(loadTeam)
  const [teamSearch, setTeamSearch] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerRole, setPickerRole] = useState('all')
  const [pickerElement, setPickerElement] = useState('all')
  const [pickerOwned, setPickerOwned] = useState(false)
  const [gearPicker, setGearPicker] = useState(null) // { petSlot, itemSlot } | null
  const [gearSearch, setGearSearch] = useState('')
  const [gearOwnedOnly, setGearOwnedOnly] = useState(false)
  useEffect(() => {
    try { window.localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(team)) } catch {}
  }, [team])
  const saveTeam = (next) => setTeam(next)
  const teamPetEntry = (id) => (id ? collectionEntries.find((e) => e.id === id) || null : null)
  const teamPets = team.pets.map(teamPetEntry)
  const teamFull = team.pets.every((id) => id != null)
  const itemById = useMemo(() => {
    const map = {}
    entries.forEach((e) => { if (e.category === 'item') map[e.id] = e })
    return map
  }, [entries])
  const gearFor = (slotIdx) => {
    const g = team.gear?.[slotIdx] || {}
    const out = {}
    TEAM_ITEM_SLOTS.forEach((s) => { out[s] = typeof g[s] === 'string' ? g[s] : null })
    return out
  }
  const addPetToTeam = (id) => {
    if (team.pets.includes(id)) { setToast('That pet is already on your team.'); return }
    const empty = team.pets.indexOf(null)
    if (empty === -1) { setToast('Your team is full — remove a pet first to swap it out.'); return }
    const pets = [...team.pets]
    pets[empty] = id
    saveTeam({ ...team, pets })
  }
  const removePetFromTeam = (slotIdx) => {
    const pets = [...team.pets]
    pets[slotIdx] = null
    const gear = { ...team.gear }
    delete gear[slotIdx]
    saveTeam({ pets, gear })
  }
  const equipItem = (petSlot, itemSlot, itemId) => {
    // One item, one slot on the whole team: refuse if any other slot
    // (another pet, or the same pet's other slots) already has it.
    const elsewhere = Object.entries(team.gear || {}).some(([idx, g]) =>
      g && TEAM_ITEM_SLOTS.some((s) => (Number(idx) !== petSlot || s !== itemSlot) && g[s] === itemId))
    if (elsewhere) { setToast('That item is already equipped on this team.'); return }
    const gear = { ...team.gear }
    gear[petSlot] = { ...gearFor(petSlot), [itemSlot]: itemId }
    saveTeam({ ...team, gear })
    setGearPicker(null)
  }
  const unequipItem = (petSlot, itemSlot) => {
    const gear = { ...team.gear }
    gear[petSlot] = { ...gearFor(petSlot), [itemSlot]: null }
    saveTeam({ ...team, gear })
  }
  const moveItem = (fromPetSlot, fromSlot, toPetSlot, toSlot) => {
    // Move an equipped item to another pet's slot; whatever was in the
    // destination slot swaps back to the donor's freed slot (a clean
    // move when the destination was empty).
    const movingId = gearFor(fromPetSlot)[fromSlot]
    if (!movingId) { setToast('That item is no longer equipped there.'); return }
    const displacedId = gearFor(toPetSlot)[toSlot] || null
    const gear = { ...team.gear }
    gear[fromPetSlot] = { ...gearFor(fromPetSlot), [fromSlot]: displacedId }
    gear[toPetSlot] = { ...gearFor(toPetSlot), [toSlot]: movingId }
    saveTeam({ ...team, gear })
    const it = itemById[movingId]
    setToast(`${it ? it.name : 'Item'} moved to ${teamPets[toPetSlot]?.name || 'your team'}${displacedId && itemById[displacedId] ? ` — ${itemById[displacedId].name} moved to ${teamPets[fromPetSlot]?.name || 'the other pet'}` : ''}.`)
  }
  const sortByTier = (a, b) => (TIER_VALUE[communityTier(b.id)] || 3) - (TIER_VALUE[communityTier(a.id)] || 3) || voteCount(b.id) - voteCount(a.id)

  // Live team analysis: roles, elements, average tier, capabilities
  // read from the pets' own text, and plain-worded weak spots.
  const teamAnalysis = useMemo(() => {
    const filled = teamPets.filter(Boolean)
    const roles = { Tank: 0, Fighter: 0, Healer: 0, Support: 0 }
    filled.forEach((p) => { if (roles[p.role] != null) roles[p.role] += 1 })
    const elements = [...new Set(filled.map((p) => p.element).filter(Boolean))]
    const ALL_ELEMENTS = ['Fire', 'Water', 'Wood', 'Earth', 'Metal']
    const tierNums = filled.map((p) => TIER_VALUE[communityTier(p.id)] || 3)
    const avg = tierNums.length ? tierNums.reduce((a, b) => a + b, 0) / tierNums.length : null
    const avgTier = avg == null ? null : TIERS.slice().sort((a, b) => Math.abs(TIER_VALUE[a] - avg) - Math.abs(TIER_VALUE[b] - avg))[0]
    const classicMissing = []
    if (roles.Tank < 1) classicMissing.push('a Tank')
    if (roles.Fighter < 2) classicMissing.push(roles.Fighter === 1 ? '1 more Fighter' : '2 Fighters')
    if (roles.Healer + roles.Support < 1) classicMissing.push('a Healer/Support')
    const capPets = {}
    TEAM_CAPABILITIES.forEach((cap) => { capPets[cap.label] = [] })
    capPets['Ally healing'] = []
    capPets['Self-healing'] = []
    const debuffPets = {}
    const buffPets = {}
    // Healing is split by target: "Heal an ally" is team recovery,
    // anything else ("heal for 15% HP", "Heal 3% of your max health")
    // is the pet healing itself. The old single "Healing" label let
    // a self-sustain tank read as team recovery. healTargetOf (in
    // team-swap.js) handles the two word-order traps: "heal them"
    // (Sonder's Restore, Santa Hat — the ally comes before "heal")
    // and a conditional ally heal (Santa Hat) that only fires when
    // the pet actually buffs an ally — Gluttony wearing Santa Hat
    // is not a healer at all (Dec 27, 2026).
    const critByPet = []
    // Gear warnings, shown at the bottom with the weak spots: equipped
    // items whose stats are predominantly off-role for the pet, and
    // items whose passive looks like a synergy but isn't one (Blue Tie
    // on a team-attack pet). Items with a real interaction line for the
    // pet are deliberate picks and are never warned about.
    const offRoleByPet = new Map()
    const misleadingWarnings = []
    // Signature items (Dec 27, 2026): the matrix knows which items
    // actually work with each pet. One entry per pet that wears none
    // of its signature items while the user owns one that isn't on
    // another pet — { pet, item, line }.
    const signatureMissing = []
    teamPets.forEach((p, slotIdx) => {
      if (!p) return
      const gearItems = TEAM_ITEM_SLOTS.map((s) => team.gear?.[slotIdx]?.[s]).filter(Boolean).map((id) => itemById[id]).filter(Boolean)
      const critCount = gearItems.filter((it) => statTypesOf(it).includes('Crit Chance')).length
      critByPet.push({ name: p.name, count: critCount })
      const sig = petEffectSignals(p)
      // S1 is a heal (not a damaging attack) — a "next basic attack"
      // item like Blue Tie never boosts it. Dec 27, 2026: Allen —
      // "Blue tie doesnt work with merrys s1 / At all" (Rejuvenate).
      const firstSkill = (p.skills || [])[0]
      // S1 is a heal and nothing else — the skill text starts with
      // "Heal" and deals no damage. (A skill that merely mentions
      // healing, like Denial's Probe "Reduce their healing received",
      // or an attack that also heals, like Patience's Blow Leaf, does
      // not count.)
      const s1Heals = !!firstSkill && /^\s*heal\b/i.test(firstSkill.effect || '') && !/attack an enemy|deal .* damage/i.test(firstSkill.effect || '')
      const weights = ROLE_STAT_WEIGHTS[p.role] || ROLE_STAT_WEIGHTS.Fighter
      const effW = { ...weights, 'Crit Chance': (critCount < 2 ? 3 : weights['Crit Chance']) }
      gearItems.forEach((it) => {
        const types = statTypesOf(it)
        const roleW = types.filter((t) => (effW[t] || 0) > 0).reduce((s, t) => s + effW[t], 0)
        const offW = types.filter((t) => (effW[t] || 0) < 0).reduce((s, t) => s - effW[t], 0)
        if (offW > roleW && !matrixInteractionFor(it, p, sig)) {
          const entry = offRoleByPet.get(p.name) || { role: p.role, items: [], stats: new Set() }
          entry.items.push(it.name)
          types.forEach((t) => entry.stats.add(t))
          offRoleByPet.set(p.name, entry)
        }
        // Matrix anti-synergy for this pair (Dec 27, 2026): the
        // matrix line is the sharper one, so it replaces the generic
        // "next basic attack" warning below for the same pair.
        const mw = matrixWarning(it, p)
        if (mw && !misleadingWarnings.includes(mw)) misleadingWarnings.push(mw)
        if (/next basic attack to deal .* increased damage/i.test(it.passive || '')) {
          if (mw) {
            // Already warned above, sharper — don't double up.
          } else if (s1Heals) {
            // Allen, Dec 27, 2026: "Just say that blue ties effect
            // doesnt work with merry" — Rejuvenate IS Merry's basic
            // attack, a heal, so the +100% damage boosts nothing at all.
            misleadingWarnings.push(`${it.name} doesn't work with ${p.name} — ${p.name}'s basic attack is ${firstSkill.name}, a heal.`)
          } else if (sig.teamAttack) {
            const teamSkill = (p.skills || []).find((s) => /basic attack/i.test(s.effect || ''))
            misleadingWarnings.push(`${it.name} on ${p.name} — it only boosts ${p.name}'s next basic attack after an ability, not ${teamSkill ? `${teamSkill.name}'s` : 'the'} team attacks.`)
          }
        }
        // Dead passive (Dec 27, 2026 — Allen): an equipped item
        // whose passive is a conditional trigger that can never fire
        // for this pet's kit (Wizard Cape on Cringe — nothing in his
        // kit is a periodic effect). Only when the pair has no real
        // interaction and no matrix warning — a deliberate pick is
        // never flagged.
        if (!matrixInteractionFor(it, p, sig) && !mw) {
          const dead = deadPassiveReason(it, p, sig)
          if (dead && !misleadingWarnings.includes(dead)) misleadingWarnings.push(dead)
        }
      })
      // Signature item check: the pet wears no matrix-interaction
      // item and the user owns one that isn't on another pet.
      if (!gearItems.some((it) => matrixInteraction(it, p))) {
        const equippedTeamIds = new Set()
        teamPets.forEach((_, i) => { TEAM_ITEM_SLOTS.forEach((s) => { const id = team.gear?.[i]?.[s]; if (id) equippedTeamIds.add(id) }) })
        const SRC_RANK = { community: 0, text: 1, derived: 2 }
        const slotFree = (it) => {
          const slots = it.item_slot === 'Trinket' ? ['Trinket 1', 'Trinket 2'] : [it.item_slot]
          return slots.some((s) => {
            const cur = team.gear?.[slotIdx]?.[s]
            return !cur || !matrixInteraction(itemById[cur], p)
          })
        }
        const cands = entries.filter((e) => e.category === 'item' && owned.has(e.id) && matrixPair(e, p) && !equippedTeamIds.has(e.id))
        cands.sort((a, b) => (slotFree(b) - slotFree(a)) || (SRC_RANK[matrixPair(a, p).source] - SRC_RANK[matrixPair(b, p).source]) || a.name.localeCompare(b.name))
        if (cands.length) signatureMissing.push({ pet: p.name, item: cands[0].name, line: matrixInteraction(cands[0], p) })
      }
      const gearText = gearItems.map((it) => it.passive).filter(Boolean).join(' ')
      const text = [p.passive, ...((p.skills || []).map((s) => `${s.name} ${s.effect || ''}`)), gearText].filter(Boolean).join(' ')
      TEAM_CAPABILITIES.forEach((cap) => { if (cap.label !== 'Healing' && cap.test.test(text)) capPets[cap.label].push(p.name) })
      const chunks = [p.passive, ...((p.skills || []).map((s) => s.effect || '')), ...gearItems.map((it) => it.passive)].filter(Boolean)
      chunks.forEach((chunk) => {
        const healTarget = healTargetOf(chunk, sig)
        if (healTarget === 'ally') capPets['Ally healing'].push(p.name)
        else if (healTarget === 'self') capPets['Self-healing'].push(p.name)
        const { debuffs, buffs } = parseTeamEffects(chunk)
        debuffs.forEach((d) => { (debuffPets[d] = debuffPets[d] || []).push(p.name) })
        buffs.forEach((b) => { (buffPets[b] = buffPets[b] || []).push(p.name) })
      })
    })
    const strengths = Object.entries(capPets)
      .filter(([, names]) => names.length)
      .map(([label, names]) => ({ label, pets: [...new Set(names)] }))
    const namedFirst = (a, b) => (a.includes('unnamed') ? 1 : 0) - (b.includes('unnamed') ? 1 : 0) || a.localeCompare(b)
    const debuffs = Object.entries(debuffPets)
      .sort(([a], [b]) => namedFirst(a, b))
      .map(([name, names]) => ({ name, pets: [...new Set(names)] }))
    const buffs = Object.entries(buffPets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, names]) => ({ name, pets: [...new Set(names)] }))
    const weakSpots = []
    if (!filled.length) weakSpots.push('Your team is empty — pick up to 4 pets below.')
    else {
      if (filled.length < 4) weakSpots.push(`${4 - filled.length} empty slot${filled.length === 3 ? '' : 's'} — a full team of 4 is stronger than a partial one.`)
      if (roles.Tank === 0) weakSpots.push('No Tank — nothing to soak hits while your damage pets work.')
      if (roles.Healer === 0 && roles.Support === 0) weakSpots.push('No Healer or Support — no ally recovery or team buffs if a fight drags on.')
      if (roles.Fighter === 0) weakSpots.push('No Fighter — the team has no dedicated damage dealer.')
      const allyHealers = strengths.find((s) => s.label === 'Ally healing')
      const selfHealers = strengths.find((s) => s.label === 'Self-healing')
      if (!allyHealers && selfHealers) weakSpots.push(`Self-healing only — ${selfHealers.pets.join(', ')} ${selfHealers.pets.length > 1 ? 'heal themselves' : 'heals itself'}; nothing heals the rest of the team.`)
      // Burn partner (Dec 27, 2026 — Allen): a pet that scales off
      // burn (Greed) with no teammate applying burns wants a burn
      // applier — Dauntless or Panic first when owned.
      const burnScaler = burnPartnerNeed(filled)
      if (burnScaler) {
        const prefNames = BURN_PARTNER_PREFERENCE.filter((id) => id !== burnScaler.id)
          .map((id) => id.charAt(0).toUpperCase() + id.slice(1))
        weakSpots.push(`${burnScaler.name} scales off burn, but no teammate applies it — a teammate adding burns${prefNames.length ? ` (${prefNames.join(' or ')})` : ''} would feed ${burnScaler.name === 'Greed' ? 'him' : 'it'}.`)
      }
      critByPet.forEach(({ name, count }) => {
        if (count < 2) weakSpots.push(count === 0
          ? `${name} has no item with Crit Chance — every pet should have at least 2 crit items.`
          : `${name} has only 1 item with Crit Chance — every pet should have at least 2 crit items.`)
      })
      offRoleByPet.forEach(({ role, items, stats }, petName) => {
        const roleStats = Object.entries(ROLE_STAT_WEIGHTS[role] || ROLE_STAT_WEIGHTS.Fighter).filter(([, w]) => w >= 3).map(([k]) => k).join(' and ')
        const names = items.length === 1 ? items[0] : items.length === 2 ? `${items[0]} and ${items[1]}` : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
        weakSpots.push(`${names} ${items.length > 1 ? "don't" : "doesn't"} suit ${petName} — ${items.length > 1 ? 'they boost' : 'it boosts'} ${[...stats].join(' and ')} instead of ${roleStats}.`)
      })
      misleadingWarnings.forEach((w) => weakSpots.push(w))
      const typeWeak = sharedWeakness(filled)
      if (typeWeak) weakSpots.push(`${typeWeak.count} of your pets are weak to ${typeWeak.element} — one ${typeWeak.element} attacker hits them all for double damage.`)
      if (elements.length === 1 && filled.length > 1) weakSpots.push(`All one element (${elements[0]}) — a bad elemental matchup hits the whole team at once.`)
      if (avg != null && avg <= 3) weakSpots.push('Low average tier — most of this team sits at B tier or below in the community rankings.')
    }
    return { filled, roles, elements, missingElements: ALL_ELEMENTS.filter((e) => !elements.includes(e)), avg, avgTier, classicMissing, strengths, debuffs, buffs, weakSpots, signatureMissing }
  }, [team, votes, itemById, entries, owned])

  // Suggest an add for an empty slot, or a swap for a full team.
  // Adds: fill the missing classic role first, else the strongest pet.
  // Swaps: see suggestTeamSwap in src/lib/team-swap.js — based on how
  // the pets function together (missing role, then a capability the
  // team lacks, then a same-role upgrade), never on tier alone, and a
  // swap can never leave a role uncovered.
  const teamSuggestion = useMemo(() => {
    const filled = teamPets.filter(Boolean)
    if (!filled.length) return null
    const roles = { Tank: 0, Fighter: 0, Healer: 0, Support: 0 }
    filled.forEach((p) => { if (roles[p.role] != null) roles[p.role] += 1 })
    const onTeam = new Set(team.pets.filter(Boolean))
    // Dec 27, 2026: when a Higher Form is owned, its base form is
    // never recommended — the Higher Form is the better version of
    // the same pet. (Owned state itself is untouched.)
    const candidates = collectionEntries.filter((e) => e.category === 'pet' && !onTeam.has(e.id) && !supersededByOwnedHigherForm(e.id, owned, HIGHER_FORM_SLUGS))
    const ownedCandidates = candidates.filter((e) => owned.has(e.id))
    const pool = ownedCandidates.length ? ownedCandidates : candidates
    const bestForRole = (roleList) => pool.filter((e) => roleList.includes(e.role)).sort(sortByTier)[0] || null
    const missingRole = roles.Tank === 0 ? 'Tank' : (roles.Healer === 0 && roles.Support === 0) ? 'Healer' : roles.Fighter < 2 ? 'Fighter' : null
    if (filled.length < 4) {
      // Burn partner (Dec 27, 2026 — Allen): a burn scaler with no
      // burn-applying teammate wants a burn applier in the open slot
      // — Dauntless or Panic first when owned. It must still fit the
      // missing role, if there is one.
      const burnScaler = burnPartnerNeed(filled)
      let burnPick = null
      if (burnScaler) {
        const partnerRank = (e) => {
          const pref = BURN_PARTNER_PREFERENCE.indexOf(e.id)
          return pref === -1 ? 2 : pref
        }
        const partners = pool.filter((e) => isBurnPartner(e) && (!missingRole || e.role === missingRole))
          .sort((a, b) => partnerRank(a) - partnerRank(b) || sortByTier(a, b))
        burnPick = partners[0] || null
      }
      const pick = burnPick || (missingRole ? bestForRole([missingRole]) : null) || pool.slice().sort(sortByTier)[0]
      if (!pick) return null
      if (burnPick) return { action: 'add', pet: pick, reason: `${pick.name} applies the burn ${burnScaler.name} scales off — the best fit for the empty slot.` }
      return { action: 'add', pet: pick, reason: missingRole
        ? `Your team is missing a ${missingRole} — ${pick.name} is the strongest ${missingRole}${ownedCandidates.length ? ' you own' : ' available'}.`
        : `${pick.name} is the strongest pet${ownedCandidates.length ? ' you own' : ' available'} to fill the empty slot.` }
    }
    return suggestTeamSwap({ teamPets: filled, candidates, ownedIds: owned, tierOf: communityTier, voteCountOf: voteCount })
  }, [team, votes, owned])
  const applySwap = (petId, petName, outId, outName) => {
    const pets = [...team.pets]
    const idx = pets.indexOf(outId)
    if (idx === -1) return
    pets[idx] = petId
    const gear = { ...team.gear }
    delete gear[idx]
    saveTeam({ pets, gear })
    setToast(`${petName} swapped in for ${outName}.`)
  }
  const applySuggestion = () => {
    if (!teamSuggestion) return
    const pets = [...team.pets]
    if (teamSuggestion.action === 'add') {
      const empty = pets.indexOf(null)
      if (empty === -1) return
      pets[empty] = teamSuggestion.pet.id
      saveTeam({ ...team, pets })
      setToast(`${teamSuggestion.pet.name} added to your team.`)
    } else {
      applySwap(teamSuggestion.pet.id, teamSuggestion.pet.name, teamSuggestion.out.id, teamSuggestion.out.name)
    }
  }

  // Best 4 owned pets, balancing roles: 1 Tank, 2 Fighters, 1 Healer /
  // Support, each the highest community tier owned in that role. Pets
  // only — item equipping stays manual.
  const buildBestTeamFromCollection = () => {
    // A base form whose Higher Form is owned never gets picked — the
    // Higher Form is the one that gets recommended instead.
    const ownedPets = collectionEntries.filter((e) => e.category === 'pet' && owned.has(e.id) && !supersededByOwnedHigherForm(e.id, owned, HIGHER_FORM_SLUGS))
    if (!ownedPets.length) { setToast('Add pets to your collection in the Account tab first — then this builds your best team from what you own.'); return }
    const picked = []
    const take = (roleList) => {
      const next = ownedPets.filter((e) => roleList.includes(e.role) && !picked.some((p) => p.id === e.id)).sort(sortByTier)[0]
      if (next) picked.push(next)
    }
    take(['Tank'])
    take(['Fighter'])
    take(['Fighter'])
    take(['Healer', 'Support'])
    ownedPets.filter((e) => !picked.some((p) => p.id === e.id)).sort(sortByTier).forEach((e) => { if (picked.length < 4) picked.push(e) })
    const order = { Tank: 0, Fighter: 1, Healer: 2, Support: 2 }
    picked.sort((a, b) => (order[a.role] ?? 3) - (order[b.role] ?? 3))
    const pets = [null, null, null, null]
    picked.slice(0, 4).forEach((p, i) => { pets[i] = p.id })
    saveTeam({ pets, gear: {} })
    setToast(`Best team built from your collection — ${picked.length} pet${picked.length === 1 ? '' : 's'} picked.`)
  }

  // Equipped items on the team, for the Interactions panel.
  const equippedItems = useMemo(() => {
    const list = []
    Object.entries(team.gear || {}).forEach(([idx, g]) => {
      if (!g) return
      TEAM_ITEM_SLOTS.forEach((s) => {
        const id = g[s]
        if (typeof id === 'string' && itemById[id]) list.push({ petSlot: Number(idx), slot: s, item: itemById[id] })
      })
    })
    return list
  }, [team, itemById])

  // Interactions: equipped items ↔ their pet, and pets ↔ pets — all
  // read from the actual texts (see petEffectSignals /
  // itemPetInteraction / petPetInteractions). Silent when nothing real
  // links two things; never invented.
  const teamInteractions = useMemo(() => {
    const filled = teamPets.filter(Boolean)
    const sigs = {}
    filled.forEach((p) => { sigs[p.id] = petEffectSignals(p) })
    const lines = []
    const seen = new Set()
    const push = (line) => { if (line && !seen.has(line)) { seen.add(line); lines.push(line) } }
    equippedItems.forEach(({ petSlot, item }) => {
      const pet = teamPets[petSlot]
      if (!pet) return
      // Pet-dependent items (see src/lib/pet-dependent-items.js): when
      // a pet wears one, show the per-skill lines instead of the
      // generic one-liner — the generic line says the same thing with
      // less detail (Forked Wrap, Lemon Dolphin Float, Ice Cream Hat,
      // Wizard Hat). Items with no per-skill rows for this pet keep
      // the generic line.
      const rows = petDependentEffects(item.id, pet)
      if (rows) {
        rows.forEach((row) => push(`${item.name} on ${pet.name}: ${row.label} — ${row.effect}`))
        return
      }
      push(matrixInteraction(item, pet) || itemPetInteraction(item, pet, sigs[pet.id]))
    })
    // Focus Scarf: when a pet wears it, its table effects go in as
    // lines here, one per skill/passive row (see src/lib/focus-scarf.js).
    equippedItems.forEach(({ petSlot, item }) => {
      const pet = teamPets[petSlot]
      if (!pet || item.id !== 'focus-scarf') return
      const rows = focusScarfEffects(pet)
      if (!rows) return
      rows.forEach((row) => push(`Focus Scarf on ${pet.name}: ${row.label} — ${row.effect}`))
    })
    filled.forEach((a) => {
      filled.forEach((b) => {
        if (a.id === b.id) return
        petPetInteractions(a, sigs[a.id], b, sigs[b.id]).forEach(push)
      })
    })
    // Cap raised from 12: one pet can now contribute up to 4 per-skill
    // rows (e.g. Parasite Scarf), so a full team with several
    // pet-dependent items needs the headroom.
    return lines.slice(0, 24)
  }, [team, equippedItems])

  // Recommended items, one per slot per pet (see src/lib/recommend.js):
  // best item for the pet's role and kit, from the full catalogue, with
  // a plain reason. Items equipped on OTHER pets are never recommended
  // (one item, one team); an item already on this pet stays eligible so
  // a good pick shows as already equipped. Owned recommendations sort
  // first in the list.
  // Team-level allocation (Dec 21, 2026): one item can only go on one
  // pet, and every pet wants 2 crit items — so the team is processed
  // neediest-first (fewest equipped crit items; ties keep team order)
  // and any item recommended to an earlier pet is treated as
  // unavailable for later pets, exactly like an item equipped
  // elsewhere. Crit items go to the pet that needs them first; the
  // same rule now covers every item, so no item is ever recommended to
  // two pets. Per-pet rules (cap, guard, fallback, escape hatch) are
  // unchanged — this only changes WHICH pet a contested item is
  // recommended to, never whether a pet gets one.
  const teamRecs = useMemo(() => {
    const sigs = {}
    teamPets.forEach((p) => { if (p) sigs[p.id] = petEffectSignals(p) })
    const itemList = entries.filter((e) => e.category === 'item')
    const equippedCritCount = (slotIdx) => {
      const g = gearFor(slotIdx)
      let n = 0
      TEAM_ITEM_SLOTS.forEach((s) => {
        const it = g[s] ? itemById[g[s]] : null
        if (it && statTypesOf(it).includes('Crit Chance')) n += 1
      })
      return n
    }
    const order = teamPets
      .map((p, slotIdx) => ({ p, slotIdx }))
      .filter(({ p }) => p)
      .sort((a, b) => equippedCritCount(a.slotIdx) - equippedCritCount(b.slotIdx) || a.slotIdx - b.slotIdx)
    const out = teamPets.map(() => null)
    const claimed = new Set()
    // Crit donors: a teammate can spare a crit item only while it
    // would still have 2+ afterwards. Tracked across the pets below
    // so two moves never drain the same donor under 2.
    const donorCritLeft = new Map()
    teamPets.forEach((p, i) => { if (p) donorCritLeft.set(i, equippedCritCount(i)) })
    const moveClaimed = new Set()
    order.forEach(({ p, slotIdx }) => {
      const equippedElsewhere = new Set(claimed)
      Object.entries(team.gear || {}).forEach(([idx, g]) => {
        if (Number(idx) === slotIdx || !g) return
        TEAM_ITEM_SLOTS.forEach((s) => { if (typeof g[s] === 'string') equippedElsewhere.add(g[s]) })
      })
      const recs = recommendItemsForPet(p, itemList, {
        owned,
        equippedElsewhere,
        equippedHere: team.gear[slotIdx] || {},
        equippedCrit: equippedCritCount(slotIdx),
        signals: sigs[p.id],
        tierValue: (id) => TIER_VALUE[communityTier(id)] || 3,
        interactionFor: (item, pet, sig) => matrixInteractionFor(item, pet, sig),
        interactionSourceFor: (item, pet) => matrixPair(item, pet)?.source || null,
        warningFor: (item, pet) => matrixWarning(item, pet),
      })
      recs.forEach((r) => {
        if (r && r.item) claimed.add(r.item.id)
      })
      out[slotIdx] = recs
      // Crit moves (Dec 27, 2026): a pet needs at least 2 equipped
      // Crit Chance items. When one is short, fill the gap from a
      // teammate with spare crit — see findCritMove in lib/recommend.
      const effGear = { ...gearFor(slotIdx) }
      for (let m = 0; m < 2; m += 1) {
        const effCrit = TEAM_ITEM_SLOTS.filter((s) => effGear[s] && statTypesOf(itemById[effGear[s]] || {}).includes('Crit Chance')).length
        if (effCrit >= 2) break
        const mv = findCritMove({
          targetIdx: slotIdx, teamPets, targetGear: effGear, gearFor,
          itemById, interactionFor: (item, pet, sig) => matrixInteractionFor(item, pet, sig),
          warningFor: (item, pet) => matrixWarning(item, pet),
          signals: sigs, donorCritLeft, moveClaimed,
        })
        if (!mv) break
        const displaced = effGear[mv.destSlot] ? itemById[effGear[mv.destSlot]] : null
        const donorName = teamPets[mv.fromPetIdx].name
        out[slotIdx] = [...out[slotIdx], {
          slot: mv.destSlot,
          item: mv.item,
          owned: true,
          moveFrom: { petSlot: mv.fromPetIdx, petName: donorName, slot: mv.fromSlot },
          why: `Move from ${donorName} — ${donorName} still has ${donorCritLeft.get(mv.fromPetIdx) - 1} Crit Chance items without it, and ${p.name} needs ${2 - effCrit} more to reach 2.${displaced ? ` Swaps with ${displaced.name}.` : ''}`,
        }]
        moveClaimed.add(mv.item.id)
        donorCritLeft.set(mv.fromPetIdx, donorCritLeft.get(mv.fromPetIdx) - 1)
        effGear[mv.destSlot] = mv.item.id
      }
    })
    return out
  }, [team, entries, owned, votes])

  const copyTeam = async () => {
    const lines = ['My Voidpets team:']
    teamPets.forEach((p, i) => {
      if (!p) { lines.push(`${i + 1}. (empty slot)`); return }
      lines.push(`${i + 1}. ${p.name} — ${p.role}, ${p.element}, Tier ${communityTier(p.id)}`)
      const g = gearFor(i)
      TEAM_ITEM_SLOTS.forEach((s) => {
        const it = g[s] ? itemById[g[s]] : null
        if (it) lines.push(`   ${s}: ${it.name}${it.stat_effects ? ` (${cleanStatEffects(it.stat_effects)})` : ''}`)
      })
    })
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setToast('Team copied to clipboard.')
    } catch {
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        setToast('Team copied to clipboard.')
      } catch { setToast('Could not copy — your browser blocked clipboard access.') }
    }
  }
  const clearTeam = () => { saveTeam({ pets: [null, null, null, null], gear: {} }); setToast('Team cleared.') }

  const teamPickerPets = collectionEntries.filter((e) =>
    e.category === 'pet'
    && e.name.toLowerCase().includes(teamSearch.toLowerCase())
    && (pickerRole === 'all' || e.role === pickerRole)
    && (pickerElement === 'all' || e.element === pickerElement)
    && (!pickerOwned || owned.has(e.id)))
  // The pet the gear picker is open for, and its kit signals —
  // synergy sorting and per-row synergy/warning lines read these.
  const gearPickerPet = gearPicker ? teamPets[gearPicker.petSlot] : null
  const gearPickerSig = gearPickerPet ? petEffectSignals(gearPickerPet) : null
  const gearPickerItems = gearPicker
    ? entries.filter((e) => e.category === 'item' && e.item_slot === slotItemSlot(gearPicker.itemSlot) && e.name.toLowerCase().includes(gearSearch.toLowerCase()))
        .sort((a, b) => (owned.has(b.id) ? 1 : 0) - (owned.has(a.id) ? 1 : 0)
          || ((gearPickerPet && matrixInteractionFor(b, gearPickerPet, gearPickerSig) ? 1 : 0) - (gearPickerPet && matrixInteractionFor(a, gearPickerPet, gearPickerSig) ? 1 : 0))
          || (TIER_VALUE[communityTier(b.id)] || 3) - (TIER_VALUE[communityTier(a.id)] || 3) || a.name.localeCompare(b.name))
    : []
  // One row of the item picker: owned first, equipped-elsewhere disabled.
  const gearRow = (e) => {
    const equippedElsewhere = Object.entries(team.gear || {}).some(([idx, g]) =>
      g && TEAM_ITEM_SLOTS.some((s) => (Number(idx) !== gearPicker.petSlot || s !== gearPicker.itemSlot) && g[s] === e.id))
    const equippedHere = gearPicker && gearFor(gearPicker.petSlot)[gearPicker.itemSlot] === e.id
    // Synergy with this pet (matrix first, regex fallback) and any
    // anti-synergy warning — so the picker shows which items actually
    // work with the pet, not just which have the best stats.
    const gearSyn = gearPickerPet ? matrixInteractionFor(e, gearPickerPet, gearPickerSig) : null
    const gearWarn = gearPickerPet ? matrixWarning(e, gearPickerPet) : null
    return (
      <button key={e.id} type="button" className={`collection-row gear-pick-row${rarClass(e)}`} disabled={equippedElsewhere} onClick={() => equipItem(gearPicker.petSlot, gearPicker.itemSlot, e.id)} title={equippedElsewhere ? 'Already equipped on this team' : `Equip ${e.name}`}>
        {e.image_url
          ? <img className={rarClass(e).trim()} src={e.image_url} alt={e.name} loading="lazy" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
          : <span className={`chip-symbol${rarClass(e)}`}>✧</span>}
        <span className="collection-name">{e.name}</span>
        {statBadges(e)}
        <small>{e.rarity} · Tier {communityTier(e.id)}{e.passive ? ` · ${e.passive}` : ''}</small>
        {gearSyn && <span className="gear-synergy">★ {gearSyn}</span>}
        {gearWarn && <span className="gear-warning">{gearWarn}</span>}
        {equippedHere ? <span className="owned-mark">✓ Equipped</span> : equippedElsewhere ? <span className="muted">On this team</span> : !owned.has(e.id) ? <span className="muted">Not owned</span> : null}
      </button>
    )
  }

  const itemRarities = [...new Set(entries.filter((e) => e.category === 'item').map((e) => e.rarity).filter(Boolean))].sort()
  const itemSlots = [...new Set(entries.filter((e) => e.category === 'item').map((e) => e.item_slot).filter(Boolean))].sort()

  const handleAuth = async (ev) => {
    ev.preventDefault()
    if (!supabase) { setToast('Supabase is not configured in hosting yet.'); return }
    const trimmedEmail = email.trim()
    if (!trimmedEmail) { setToast('Enter your email address first.'); return }
    if (!isValidEmail(trimmedEmail)) { setToast('Enter a valid email address — plus-addressing and subdomains are fine (e.g. you+tag@mail.example.co.uk).'); return }
    let data, error
    try {
      ;({ data, error } = authMode === 'signup'
        ? await supabase.auth.signUp({ email: trimmedEmail, password })
        : await supabase.auth.signInWithPassword({ email: trimmedEmail, password }))
    } catch (err) { setToast(err.message || 'Could not reach the sign-in service.'); return }
    if (error) { setToast(error.message); return }
    if (authMode === 'signup') setToast('Check your email to confirm your account.')
    else { setUser(data.user); setAuthOpen(false) }
  }

  // Google Identity Services credential callback: Google hands us an ID
  // token for the account the visitor picked, on this site's own domain
  // (no Supabase redirect). Exchange it with Supabase, which links the
  // same Google account to the same Supabase user as the old redirect
  // flow did. On failure say so plainly and leave the button usable
  // for a retry — never leave the visitor signed out with no way back.
  const handleGoogleCredential = async (response) => {
    const credential = response?.credential
    if (!credential) { setToast("Google sign-in didn't return an account — try again or use email sign-in."); return }
    if (!supabase) { setToast('Supabase is not configured in hosting yet.'); return }
    if (googleBusyRef.current) return
    googleBusyRef.current = true
    setGoogleBusy(true)
    try {
      const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: credential })
      if (error) {
        setToast("Google sign-in didn't work — " + (error.message || 'try email sign-in instead.'))
        return
      }
      if (data?.user) setUser(data.user)
      setAuthOpen(false)
    } catch (err) {
      setToast("Couldn't finish Google sign-in — " + (err.message || 'try email sign-in instead.'))
    } finally {
      googleBusyRef.current = false
      setGoogleBusy(false)
    }
  }

  const signOut = async () => { await supabase?.auth.signOut(); setUser(null) }

  // Writes need Supabase Auth + the database. When either is missing or
  // a write is denied, say so plainly and keep the app working — never
  // crash, and never pretend a vote/note was saved when it was not.
  const dbUnavailable = () => {
    setToast('Community votes and notes need the database connection — that vote was not saved. The roster itself is still here to browse.')
  }

  const castVote = async (entryId, tier) => {
    if (!user) { setToast('Sign in to cast a community vote.'); setAuthOpen(true); return }
    if (!supabase) { dbUnavailable(); return }
    if (boardMode === 'sub1k') {
      const baseId = entryId.replace(/-higher-form$/, '').replace(/-support$/, '')
      const base = entries.find((e) => e.id === baseId)
      if (entryId.endsWith('-higher-form') || (base && ['Legendary', 'Uber'].includes(base.rarity))) {
        setToast('Legendaries aren’t on the Sub 1K list — epics and rares only.')
        return
      }
    }
    // Ignore rapid repeat taps on the tier buttons: the first save is
    // still in flight, so a second tap would fire a second insert.
    if (voteBusyRef.current) return
    voteBusyRef.current = true
    try {
      // Upsert on (entry_id, user_id): a repeat tap for the same entry
      // updates the vote instead of tripping the one-vote-per-user
      // unique constraint with a raw database error.
      const voteTable = boardMode === 'sub1k' ? 'sub1k_votes' : 'entry_votes'
      // Hashed IP for abuse-spotting — entry_votes only (sub1k_votes
      // has no ip_hash column). A failed lookup must never block the
      // vote: ip_hash is omitted, the stored hash (if any) is kept.
      const ipHash = voteTable === 'entry_votes' ? await getIpHash() : null
      const voteRow = { entry_id: entryId, user_id: user.id, tier }
      if (ipHash) voteRow.ip_hash = ipHash
      const { error } = await supabase.from(voteTable).upsert(voteRow, { onConflict: 'entry_id,user_id' })
      if (error) throw error
      await loadAll()
      setToast(boardMode === 'sub1k' ? 'Your Sub 1K vote has been saved.' : 'Your community vote has been saved.')
    } catch (err) {
      console.error('castVote failed', err)
      setToast('Could not save your vote — please try again.')
    } finally {
      voteBusyRef.current = false
    }
  }

  const publishNote = async () => {
    if (!user) { setAuthOpen(true); return }
    if (!descText.trim() || !selected) return
    if (!supabase) { dbUnavailable(); return }
    let error
    try {
      const ipHash = await getIpHash()
      const noteRow = { entry_id: selected.id, user_id: user.id, body: descText.trim() }
      if (ipHash) noteRow.ip_hash = ipHash
      ;({ error } = await supabase.from('entry_descriptions').insert(noteRow))
    } catch (err) { setToast('Could not publish your note: ' + (err.message || 'database unreachable')); return }
    if (error) { setToast('Could not publish your note: ' + error.message); return }
    setDescText(''); await loadAll(); setToast('Your field note has been published.')
  }

  const saveEditedNote = async (desc) => {
    if (!editingText.trim()) return
    if (!supabase) { dbUnavailable(); return }
    let error
    try {
      ;({ error } = await supabase.from('entry_descriptions').update({ body: editingText.trim(), updated_at: new Date().toISOString() }).eq('id', desc.id))
    } catch (err) { setToast('Could not save your edit: ' + (err.message || 'database unreachable')); return }
    if (error) { setToast('Could not save your edit: ' + error.message); return }
    setEditingDesc(null); setEditingText(''); await loadAll(); setToast('Your field note was updated.')
  }

  const deleteNote = async (desc) => {
    if (!supabase) { dbUnavailable(); return }
    let error
    try {
      ;({ error } = await supabase.from('entry_descriptions').delete().eq('id', desc.id))
    } catch (err) { setToast('Could not delete your note: ' + (err.message || 'database unreachable')); return }
    if (error) { setToast('Could not delete your note: ' + error.message); return }
    await loadAll(); setToast('Your field note was deleted.')
  }

  // Hide / unhide one of my field notes. Hidden notes are invisible to
  // everyone else (the entry modal filters them out) but stay visible to
  // me, in the modal and in Settings → Comments. Needs the `hidden`
  // column (migration 20261225_settings_and_bug_cleanup.sql); before it
  // runs the update fails and the toast says so.
  const toggleHideNote = async (desc) => {
    if (!supabase) { dbUnavailable(); return }
    let error
    try {
      ;({ error } = await supabase.from('entry_descriptions').update({ hidden: !desc.hidden }).eq('id', desc.id))
    } catch (err) { setToast('Could not update that note: ' + (err.message || 'database unreachable')); return }
    if (error) { setToast('Could not update that note: ' + (error.message || 'database error')); return }
    await loadAll()
    setToast(desc.hidden ? 'Your field note is visible again.' : 'Your field note is hidden — only you can see it now.')
  }

  // Privacy: change password / change email (Settings → Privacy).
  // Password: works for Google accounts too — setting one also lets you
  // sign in with email + password. Email: Supabase sends a confirmation
  // link to the new address; the change only lands once it is clicked.
  const changePassword = async () => {
    if (!user || !supabase) return
    if (!newPassword || newPassword.length < 6) { setToast('Your new password needs at least 6 characters.'); return }
    if (newPassword !== confirmPassword) { setToast('The two passwords do not match.'); return }
    setPrivacySaving(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPrivacySaving(false)
    if (error) { setToast('Could not change your password: ' + (error.message || 'database error')); return }
    setNewPassword(''); setConfirmPassword('')
    setToast('Your password was changed.')
  }
  const changeEmail = async () => {
    if (!user || !supabase) return
    if (!newEmail || !/^\S+@\S+\.\S+$/.test(newEmail)) { setToast('Enter a valid email address.'); return }
    if (newEmail === user.email) { setToast('That is already your email.'); return }
    setEmailSaving(true)
    const { error } = await supabase.auth.updateUser({ email: newEmail })
    setEmailSaving(false)
    if (error) { setToast('Could not change your email: ' + (error.message || 'database error')); return }
    setNewEmail('')
    setToast('A confirmation link was sent to the new address — click it to finish the change.')
  }


  // Comment likes: count, whether the signed-in user liked this note,
  // and the toggle. One like per user per comment (UNIQUE in the DB);
  // tapping again removes it. Same gate as voting/commenting: sign-in.
  // Re-loads after the write so the sort order updates.
  const likeCount = (commentId) => commentLikes.filter((l) => l.comment_id === commentId).length
  const likedByMe = (commentId) => !!(user && commentLikes.some((l) => l.comment_id === commentId && l.user_id === user.id))
  const toggleLike = async (desc) => {
    if (!user) { setToast('Sign in to like a field note.'); setAuthOpen(true); return }
    if (!supabase) { dbUnavailable(); return }
    if (!likesAvailable) { setToast('Comment likes are not set up yet — the comment_likes table has not been created in the database.'); return }
    if (liking[desc.id]) return
    setLiking((m) => ({ ...m, [desc.id]: true }))
    let error = null
    try {
      if (likedByMe(desc.id)) {
        ;({ error } = await supabase.from('comment_likes').delete().eq('comment_id', desc.id).eq('user_id', user.id))
      } else {
        ;({ error } = await supabase.from('comment_likes').insert({ comment_id: desc.id, user_id: user.id }))
      }
    } catch (err) { error = err }
    setLiking((m) => ({ ...m, [desc.id]: false }))
    if (error) {
      const msg = error.message || ''
      // Permission denied (42501) is NOT a missing table: the table
      // exists but the roles were never granted access to it. Say so
      // plainly and do not flip likesAvailable off — the table is set
      // up, the grants are what is missing.
      if (/42501|permission denied/i.test(msg)) {
        setToast('Could not save your like: permission denied — the like permissions still need to be set up in the database.')
        return
      }
      // Most likely the table does not exist yet (migration not run).
      if (/comment_likes|relation .* does not exist|42P01/i.test(msg)) setLikesAvailable(false)
      setToast('Could not save your like: ' + (msg || 'database unreachable')); return
    }
    await loadAll()
  }

  const reportNote = async (desc) => {
    if (reporting[desc.id]) return
    if (!supabase) { dbUnavailable(); return }
    setReporting((r) => ({ ...r, [desc.id]: true }))
    let error
    try {
      ;({ error } = await supabase.from('entry_descriptions')
        .update({ reported: true, report_count: (desc.report_count || 0) + 1 })
        .eq('id', desc.id))
    } catch (err) { setToast('Could not report this note: ' + (err.message || 'database unreachable')) }
    if (error) setToast('Could not report this note: ' + error.message)
    else { await loadAll(); setToast('Thanks — this note has been flagged for review.') }
    setReporting((r) => ({ ...r, [desc.id]: false }))
  }

  // Notes are ranked by likes: most-liked first, newest first on ties.
  // Re-sorts live after a like toggle because loadAll refreshes the data.
  const entryNotes = selected
    ? descriptions.filter((d) => d.entry_id === selected.id && (!d.hidden || d.user_id === user?.id))
        .sort((a, b) => likeCount(b.id) - likeCount(a.id) || new Date(b.created_at || 0) - new Date(a.created_at || 0))
    : []
  const selectedMyVote = selected ? myVote(selected.id) : null
  const selectedLean = selected ? voteLean(selected.id) : { higher: 0, lower: 0 }

  // --- Community lists (Dec 26, 2026) --------------------------------
  // A published list is a live view of its author's main-board votes
  // (entry_votes); publishing just creates the user_lists row. Likes and
  // comments live in list_likes / list_comments. The Sub 1K board is the
  // main board with sub1k_votes as its vote source (see boardVotes).
  const loadLists = async () => {
    if (!supabase) return
    setListsLoading(true)
    try {
      const [listsRes, likesRes, commentsRes] = await Promise.allSettled([
        supabase.from('user_lists').select('*').order('created_at', { ascending: false }),
        supabase.from('list_likes').select('*'),
        supabase.from('list_comments').select('*').order('created_at', { ascending: true }),
      ])
      const lists = listsRes.status === 'fulfilled' && !listsRes.value.error ? listsRes.value.data || [] : []
      const likes = likesRes.status === 'fulfilled' && !likesRes.value.error ? likesRes.value.data || [] : []
      const comments = commentsRes.status === 'fulfilled' && !commentsRes.value.error ? commentsRes.value.data || [] : []
      setUserLists(lists); setListLikes(likes); setListComments(comments)
      const ids = [...new Set(lists.map((l) => l.user_id))]
      if (ids.length) {
        const { data: profs } = await supabase.from('profiles').select('id,username,display_name,floor,avatar_url').in('id', ids)
        const map = {}
        ;(profs || []).forEach((pr) => { map[pr.id] = { username: pr.username || null, display_name: pr.display_name || null, floor: pr.floor ?? null, avatar_url: pr.avatar_url || null } })
        setListProfiles(map)
      }
      setListsLoaded(true)
    } catch { /* feed shows its empty state */ }
    setListsLoading(false)
  }
  const loadMyList = async () => {
    if (!supabase || !user) { setMyListPublished(false); return }
    try {
      const { data } = await supabase.from('user_lists').select('id').eq('user_id', user.id).maybeSingle()
      setMyListPublished(!!data); setMyListId(data ? data.id : null)
    } catch { setMyListPublished(false); setMyListId(null) }
  }
  const publishList = async () => {
    if (!user || !myRankings.length) return
    if (!supabase) { dbUnavailable(); return }
    setListBusy(true)
    const { data, error } = await supabase.from('user_lists').upsert({ user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).select('id').single()
    setListBusy(false)
    if (error) { setToast('Could not publish your list — try again.'); return }
    setMyListPublished(true); if (data) setMyListId(data.id)
    setToast('Your list is published — it shows on the New lists page.')
    loadLists()
  }
  const unpublishList = async () => {
    if (!user || !supabase) return
    setListBusy(true)
    const { error } = await supabase.from('user_lists').delete().eq('user_id', user.id)
    setListBusy(false)
    if (error) { setToast('Could not unpublish — try again.'); return }
    setMyListPublished(false); setMyListId(null)
    setSelectedList(null)
    setToast('Your list is unpublished.')
    loadLists()
  }
  // Share my published list: copy its link (opens the list for anyone).
  const shareMyList = async () => {
    if (!myListId) return
    const url = `${window.location.origin}/#list-${myListId}`
    const done = () => setToast('Link copied — share it anywhere.')
    try {
      await navigator.clipboard.writeText(url)
      done()
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url; document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy'); done() } catch { setToast(`Could not copy automatically — your list link is ${url}`) }
      document.body.removeChild(ta)
    }
  }
  const toggleListLike = async (listId) => {
    if (!user) { setToast('Sign in to like a list.'); setAuthOpen(true); return }
    if (!supabase) { dbUnavailable(); return }
    const mine = listLikes.find((l) => l.list_id === listId && l.user_id === user.id)
    if (mine) {
      setListLikes((prev) => prev.filter((l) => l.id !== mine.id))
      const { error } = await supabase.from('list_likes').delete().eq('id', mine.id)
      if (error) { setListLikes((prev) => [...prev, mine]); setToast('Could not remove the like — try again.') }
    } else {
      const row = { id: `tmp-${Date.now()}`, list_id: listId, user_id: user.id, created_at: new Date().toISOString() }
      setListLikes((prev) => [...prev, row])
      const { data, error } = await supabase.from('list_likes').insert({ list_id: listId, user_id: user.id }).select('id').single()
      if (error || !data) { setListLikes((prev) => prev.filter((l) => l.id !== row.id)); setToast('Could not like the list — try again.') }
      else setListLikes((prev) => prev.map((l) => (l.id === row.id ? { ...l, id: data.id } : l)))
    }
  }
  const postListComment = async (listId) => {
    if (!user) { setAuthOpen(true); return }
    if (!listCommentText.trim() || !supabase) return
    const { data, error } = await supabase.from('list_comments').insert({ list_id: listId, user_id: user.id, body: listCommentText.trim() }).select('*').single()
    if (error || !data) { setToast('Could not post the comment — try again.'); return }
    setListComments((prev) => [...prev, data])
    setListCommentText('')
  }
  const listMeta = (l) => {
    const pr = listProfiles[l.user_id]
    return {
      name: pr ? (pr.display_name || pr.username) : null,
      floor: pr ? pr.floor : null,
      avatar: pr ? pr.avatar_url : null,
      likes: listLikes.filter((x) => x.list_id === l.id).length,
      comments: listComments.filter((x) => x.list_id === l.id).length,
      likedByMe: user ? listLikes.some((x) => x.list_id === l.id && x.user_id === user.id) : false,
    }
  }
  const listRankings = (l) => {
    if (!l) return []
    return votes.filter((v) => v.user_id === l.user_id)
      .map((v) => ({ entry: collectionEntries.find((e) => e.id === v.entry_id), tier: v.tier }))
      .filter((x) => x.entry)
      .sort((a, b) => a.entry.name.localeCompare(b.entry.name))
  }
  const listRankingGroups = (l) => TIERS.map((t) => ({ tier: t, list: listRankings(l).filter((r) => r.tier === t) })).filter((g) => g.list.length)
  const switchListDetailSection = (next) => {
    setListDetailSection(next)
    setListDetailTab(next === 'pets' ? 'legendary' : 'items-legendary')
    setListDetailClassFilter('all'); setListDetailSlotFilter('all')
  }
  const listDetailFiltered = useMemo(() => {
    if (!selectedList) return []
    const classView = listDetailSection === 'pets' && listDetailClassFilter !== 'all'
    return listRankings(selectedList).filter(({ entry }) => {
      if (listDetailSection === 'pets') {
        if (entry.category !== 'pet') return false
        if (classView) return (CLASS_ROLES[listDetailClassFilter] || []).includes(entry.role)
        if (listDetailTab === 'legendary') return entry.rarity === 'Legendary' || entry.id.endsWith('-higher-form')
        return ['Epic', 'Rare'].includes(entry.rarity)
      }
      if (entry.category !== 'item') return false
      if (listDetailTab === 'items-legendary' && !['Legendary', 'Uber'].includes(entry.rarity)) return false
      if (listDetailTab === 'items-epic-rare' && !['Epic', 'Rare'].includes(entry.rarity)) return false
      if (listDetailSlotFilter !== 'all' && entry.item_slot !== listDetailSlotFilter) return false
      return true
    })
  }, [selectedList, listDetailSection, listDetailTab, listDetailClassFilter, listDetailSlotFilter, votes, collectionEntries])
  const listDetailGroups = TIERS.map((t) => ({ tier: t, list: listDetailFiltered.filter((r) => r.tier === t) })).filter((g) => g.list.length)
  const topEntryForList = (l) => {
    const withEntry = votes.filter((v) => v.user_id === l.user_id)
      .map((v) => ({ entry: collectionEntries.find((e) => e.id === v.entry_id), tier: v.tier }))
      .filter((x) => x.entry)
    withEntry.sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || (a.entry.category === 'pet' ? 0 : 1) - (b.entry.category === 'pet' ? 0 : 1) || a.entry.name.localeCompare(b.entry.name))
    return withEntry[0] ? withEntry[0].entry : null
  }
  const sortedLists = useMemo(() => {
    if (!listsView || listsView === 'sub1k') return []
    const withMeta = userLists.map((l) => {
      const pr = listProfiles[l.user_id]
      return { ...l, meta: {
        name: pr ? (pr.display_name || pr.username) : null,
        floor: pr ? pr.floor : null,
        likes: listLikes.filter((x) => x.list_id === l.id).length,
        comments: listComments.filter((x) => x.list_id === l.id).length,
      } }
    })
    if (listsView === 'top') return [...withMeta].sort((a, b) => b.meta.likes - a.meta.likes || new Date(b.created_at || 0) - new Date(a.created_at || 0))
    if (listsView === 'floor') return [...withMeta].sort((a, b) => (b.meta.floor ?? -1) - (a.meta.floor ?? -1) || new Date(b.created_at || 0) - new Date(a.created_at || 0))
    return withMeta
  }, [userLists, listLikes, listComments, listProfiles, listsView])
  const openLists = (view) => {
    setSelectedList(null)
    setListsView(view)
    if (view === 'sub1k') setTab(section === 'items' ? 'items-epic-rare' : 'epic-rare')
    if (view !== 'sub1k') loadLists()
    try { window.scrollTo({ top: 0, behavior: 'smooth' }) } catch {}
  }
  // Single click opens a list (after a short delay); a fast second
  // click is a double-click, which likes instead and cancels the open.
  const onListCardClick = (l) => {
    if (listCardTimerRef.current) {
      clearTimeout(listCardTimerRef.current); listCardTimerRef.current = null
      toggleListLike(l.id)
      return
    }
    listCardTimerRef.current = setTimeout(() => { listCardTimerRef.current = null; setSelectedList(l); try { window.history.replaceState(null, '', `#list-${l.id}`) } catch {} setListDetailSection('pets'); setListDetailTab('legendary'); setListDetailClassFilter('all'); setListDetailSlotFilter('all') }, 250)
  }
  useEffect(() => { if (listsView && listsView !== 'sub1k') loadLists() }, [listsView])
  useEffect(() => { loadMyList() }, [user])
  // Shared list link: voidpetstierlist.com/#list-<id> opens that list —
  // on load, and when pasted into a tab that already has the site open
  // (a hash-only navigation never reloads the page, so the mount check
  // alone misses it).
  useEffect(() => {
    const openFromHash = () => {
      const m = window.location.hash.match(/^#list-([0-9a-f-]{36})$/i)
      if (m) { setPendingListId(m[1]); setListsView('new') }
    }
    openFromHash()
    window.addEventListener('hashchange', openFromHash)
    return () => window.removeEventListener('hashchange', openFromHash)
  }, [])
  useEffect(() => {
    if (!pendingListId || !listsLoaded) return
    const l = userLists.find((x) => x.id === pendingListId)
    if (l) setSelectedList(l)
    else setToast('That shared list could not be found.')
    setPendingListId(null)
  }, [pendingListId, listsLoaded, userLists])

  const renderListsPage = () => {
    const tabs = (
      <div className="section-switch lists-tabs" role="group" aria-label="Community lists">
        <button type="button" className={listsView === 'new' ? 'active' : ''} aria-pressed={listsView === 'new'} onClick={() => openLists('new')}><span>New lists</span></button>
        <button type="button" className={listsView === 'top' ? 'active' : ''} aria-pressed={listsView === 'top'} onClick={() => openLists('top')}><span>Top rated</span></button>
        <button type="button" className={listsView === 'floor' ? 'active' : ''} aria-pressed={listsView === 'floor'} onClick={() => openLists('floor')}><span>Highest floor</span></button>
        <button type="button" className={listsView === 'sub1k' ? 'active' : ''} aria-pressed={listsView === 'sub1k'} onClick={() => openLists('sub1k')}><span>Sub 1K</span></button>
      </div>
    )
    if (selectedList) {
      const meta = listMeta(selectedList)
      const detailRankings = listRankings(selectedList)
      const comments = listComments.filter((c) => c.list_id === selectedList.id)
      return (
        <section className="lists-page" id="lists">
          <button type="button" className="text-btn" onClick={() => { setSelectedList(null); try { window.history.replaceState(null, '', window.location.pathname + window.location.search) } catch {} }}>← All lists</button>
          {tabs}
          <h2>{meta.avatar && <img className="avatar" src={meta.avatar} alt="" />}{meta.name || 'A player'}&apos;s <em>list</em>{meta.floor != null && <span className="floor-badge">Floor {meta.floor}</span>}</h2>
          <p className="muted">{detailRankings.length} ranked · ♥ {meta.likes}{selectedList.created_at ? ` · ${fmtDate(selectedList.created_at)}` : ''}</p>
          <button type="button" className={`like-btn${meta.likedByMe ? ' liked' : ''}`} onClick={() => toggleListLike(selectedList.id)} disabled={!user} title={!user ? 'Sign in to like this list' : meta.likedByMe ? 'Unlike this list' : 'Like this list'}>
            {meta.likedByMe ? '♥' : '♡'} {meta.likes}
          </button>
          {detailRankings.length === 0 && <p className="muted">This player hasn&apos;t ranked anything yet.</p>}
          <div className="section-switch rankings-switch" role="group" aria-label="List: pets or items">
            <button type="button" className={listDetailSection === 'pets' ? 'active' : ''} aria-pressed={listDetailSection === 'pets'} onClick={() => switchListDetailSection('pets')}><span>Pets</span><small>{detailRankings.filter((r) => r.entry.category === 'pet').length} ranked</small></button>
            <button type="button" className={listDetailSection === 'items' ? 'active' : ''} aria-pressed={listDetailSection === 'items'} onClick={() => switchListDetailSection('items')}><span>Items</span><small>{detailRankings.filter((r) => r.entry.category === 'item').length} ranked</small></button>
          </div>
          <div className="tabs">
            {(listDetailSection === 'pets' ? PET_TABS : ITEM_TABS_LIST).map((t) => (
              <button key={t.id} className={listDetailTab === t.id && listDetailClassFilter === 'all' ? 'active' : ''} onClick={() => { setListDetailTab(t.id); setListDetailClassFilter('all'); setListDetailSlotFilter('all') }}>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          {listDetailSection === 'pets' ? (
            <div className="class-buttons" role="group" aria-label="Filter list pets by class">
              {['tank', 'support', 'healer', 'attacker'].map((c) => (
                <button key={c} type="button" className={listDetailClassFilter === c ? 'active' : ''} aria-pressed={listDetailClassFilter === c} onClick={() => setListDetailClassFilter(listDetailClassFilter === c ? 'all' : c)}>
                  {CLASS_LABELS[c]}
                </button>
              ))}
            </div>
          ) : (
            <div className="class-buttons" role="group" aria-label="Filter list items by equipment slot">
              {['Head', 'Neck', 'Trinket'].map((sl) => (
                <button key={sl} type="button" className={listDetailSlotFilter === sl ? 'active' : ''} aria-pressed={listDetailSlotFilter === sl} onClick={() => { if (sl === 'Trinket' && listDetailTab === 'items-legendary') setListDetailTab('items-epic-rare'); setListDetailSlotFilter(listDetailSlotFilter === sl ? 'all' : sl) }}>
                  {sl}
                </button>
              ))}
            </div>
          )}
          {detailRankings.length > 0 && listDetailFiltered.length === 0 && <p className="muted">Nothing ranked here — try another filter.</p>}
          <div className="tier-board my-rankings-board">
            {listDetailGroups.map((g) => (
              <div className="tier-row" key={g.tier}>
                <div className="tier-label" style={{ background: TIER_COLORS[g.tier] }}><b>{g.tier}</b><small>TIER</small></div>
                <div className="tier-content">
                  {g.list.map(({ entry }) => (
                    <button key={entry.id} type="button" className={`entry-chip${hfClass(entry)}`} onClick={() => setSelected(entry)} title={entry.name}>
                      {entry.image_url
                        ? <img className={chipImgClass(entry)} src={entry.image_url} alt={entry.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                        : <span className={chipSymbolClass(entry)}>{entry.category === 'item' ? '✧' : '✿'}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="field-label">COMMENTS ON THIS LIST</div>
          {comments.length === 0 && <p className="muted">No comments yet — say what you think of this list.</p>}
          {comments.map((c) => {
            const pr = listProfiles[c.user_id]
            const name = pr ? (pr.display_name || pr.username) : null
            return (
              <div key={c.id} className="note-card">
                <p className="muted">{c.body}</p>
                <p className="note-meta">by {pr && pr.avatar_url && <img className="avatar" src={pr.avatar_url} alt="" />}{name || <>contributor {shortId(c.user_id)}</>}{pr && pr.floor != null && <span className="floor-badge">Floor {pr.floor}</span>}{c.created_at ? ` · ${fmtDate(c.created_at)}` : ''}</p>
              </div>
            )
          })}
          {user ? (
            <div className="list-comment-form">
              <textarea value={listCommentText} onChange={(e) => setListCommentText(e.target.value)} placeholder="Comment on this list..." aria-label="Comment on this list" />
              <button type="button" className="primary-btn" onClick={() => postListComment(selectedList.id)} disabled={!listCommentText.trim()}>Post comment</button>
            </div>
          ) : (
            <p className="muted">Sign in to comment on this list — <button type="button" className="text-btn inline" onClick={() => setAuthOpen(true)}>sign in</button></p>
          )}
        </section>
      )
    }
    const titles = {
      new: ['New lists', 'Freshly published rankings from the community — newest first.'],
      top: ['Top rated lists', 'The lists players liked the most.'],
      floor: ['Highest floor', 'Lists from the players who climbed the furthest.'],
    }
    const [title, sub] = titles[listsView] || titles.new
    return (
      <section className="lists-page" id="lists">
        {tabs}
        <div className="eyebrow">COMMUNITY LISTS</div>
        <h2>{title}</h2>
        <p className="muted">{sub}</p>
        {listsLoading && !listsLoaded && <p className="muted">Loading lists…</p>}
        {!listsLoading && sortedLists.length === 0 && <p className="muted">No lists published yet — publish yours from My rankings in the Account tab.</p>}
        <div className="lists-grid">
          {sortedLists.map((l) => {
            const meta = listMeta(l)
            const top = topEntryForList(l)
            return (
              <button key={l.id} type="button" className="list-card" onClick={() => onListCardClick(l)} title={`${meta.name || 'A player'}'s list — click to open, double-click to like`}>
                {top && top.image_url
                  ? <img className="list-card-icon" src={top.image_url} alt={top.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                  : <span className="list-card-icon fallback">✿</span>}
                <span className="list-card-name">{meta.avatar && <img className="avatar" src={meta.avatar} alt="" />}{meta.name || 'A player'}</span>
                {meta.floor != null && <span className="floor-badge">Floor {meta.floor}</span>}
                <span className="list-card-meta">♥ {meta.likes} · ✉ {meta.comments}{l.created_at ? ` · ${fmtDate(l.created_at)}` : ''}</span>
                <span className="list-card-top">{top ? `Top pick: ${top.name}` : 'No rankings yet'}</span>
              </button>
            )
          })}
        </div>
      </section>
    )
  }

  // The four lists options — on the Sub 1K page they sit at the very top
  // (where the board heading was), on the main board under the search.
  const listsNav = (
    <div className="section-switch lists-nav" role="group" aria-label="Community lists">
      <button type="button" onClick={() => openLists('new')}><span>New lists</span></button>
      <button type="button" onClick={() => openLists('top')}><span>Top rated</span></button>
      <button type="button" onClick={() => openLists('floor')}><span>Highest floor</span></button>
      <button type="button" className={listsView === 'sub1k' ? 'active' : ''} aria-pressed={listsView === 'sub1k'} onClick={() => openLists('sub1k')}><span>Sub 1K</span></button>
    </div>
  )

  return (
    <div className="app-shell">
      <header className="topbar">
        {(section === 'account' || section === 'bug' || section === 'team' || listsView) ? (
          <button type="button" className="brand brand-back" onClick={() => goToSectionAll('pets')} title="Go back to the Voidpets Field Guide">
            <span className="brand-back-arrow">←</span><span className="brand-mark">✳</span><span>Tierlist</span>
          </button>
        ) : (
          <a className="brand" href="#"><span className="brand-mark">✳</span><span>Tierlist</span></a>
        )}
        {(section === 'pets' || section === 'items') && <nav><a href="#tier-list">Tier list</a>{TEAM_BUILDER_ENABLED && <a href="#team" onClick={(e) => { e.preventDefault(); goToTeam() }}>Team Builder</a>}<a href="#new-arrivals">New Arrivals</a><a href="#about">About</a></nav>}
        <div className="account-area">
          {section !== 'account' && (
          <button className="collection-btn" onClick={goToAccount} title="Your username and collection">
            Account
            {user && myUsername && <small>{myUsername}</small>}
          </button>
          )}
          {!user && (
            <button className="account-btn" onClick={() => setAuthOpen(true)}>
              Sign in <span>↗</span>
            </button>
          )}
        </div>
      </header>

      <main>
        <section className="tier-section" id="tier-list">
          {listsView === 'sub1k' && (section === 'pets' || section === 'items') && listsNav}
          {section !== 'bug' && section !== 'team' && !listsView && (
          <div className="section-heading">
            {section === 'account' ? (
              <div>
                <h2>Your <em>account</em></h2>
              </div>
            ) : (
              <div>
                <h2>Community <em>tier list</em></h2>
                <p>Community board, by players, for players — click on a pet to rank it.</p>
              </div>
            )}
          </div>
          )}

          {listsView === 'sub1k' && (
            <div className="sub1k-banner">
              <b>SUB 1K LIST</b> — epics and rares only. A separate board: votes here don&apos;t touch the main list or your rankings. Notes are shared with the main list.
            </div>
          )}
          {(section === 'pets' || section === 'items') && (!listsView || listsView === 'sub1k') && (
          <div className="section-switch" role="group" aria-label="Choose pets or items">
            <button
              type="button"
              className={section === 'pets' ? 'active' : ''}
             
              aria-pressed={section === 'pets'}
              onClick={() => switchSection('pets')}
            >
              <span>Pets</span>
            </button>
            <button
              type="button"
              className={section === 'items' ? 'active' : ''}
             
              aria-pressed={section === 'items'}
              onClick={() => switchSection('items')}
            >
              <span>Items</span>
            </button>
          </div>
          )}

          {section === 'account' ? (
            <div className="account-panel">
              {!user && (
                <p className="muted">Sign in to set your username — voting and commenting need a sign-in. Your collection below is saved on this device and works without signing in.{' '}
                  <button type="button" className="text-btn inline" onClick={() => setAuthOpen(true)}>Sign in ↗</button>
                </p>
              )}

              

              <h2>My <em>rankings</em></h2>
              {!user && <p className="muted">Sign in to see your rankings.</p>}
              {user && myRankings.length === 0 && <p className="muted">You haven&apos;t ranked anything yet — tap a pet or item and cast your vote.</p>}
              {user && myRankings.length > 0 && (
                <>
                  <p className="muted">{myRankings.length} ranking{myRankings.length === 1 ? '' : 's'} · {myCommentLikes} like{myCommentLikes === 1 ? '' : 's'} on your comments. A green + means someone ranked it higher than you, a red − means lower.</p>
                  <div className="section-switch rankings-switch" role="group" aria-label="Rankings: pets or items">
                    <button type="button" className={rankingsSection === 'pets' ? 'active' : ''} aria-pressed={rankingsSection === 'pets'} onClick={() => switchRankingsSection('pets')}><span>Pets</span><small>{myRankings.filter((r) => r.entry.category === 'pet').length} ranked</small></button>
                    <button type="button" className={rankingsSection === 'items' ? 'active' : ''} aria-pressed={rankingsSection === 'items'} onClick={() => switchRankingsSection('items')}><span>Items</span><small>{myRankings.filter((r) => r.entry.category === 'item').length} ranked</small></button>
                  </div>
                  <div className="tabs">
                    {(rankingsSection === 'pets' ? PET_TABS : ITEM_TABS_LIST).map((t) => (
                      <button key={t.id} className={rankingsTab === t.id && rankingsClassFilter === 'all' ? 'active' : ''} onClick={() => { setRankingsTab(t.id); setRankingsClassFilter('all'); setRankingsSlotFilter('all') }}>
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                  {rankingsSection === 'pets' ? (
                    <div className="class-buttons" role="group" aria-label="Filter ranked pets by class">
                      {['tank', 'support', 'healer', 'attacker'].map((c) => (
                        <button key={c} type="button" className={rankingsClassFilter === c ? 'active' : ''} aria-pressed={rankingsClassFilter === c} onClick={() => setRankingsClassFilter(rankingsClassFilter === c ? 'all' : c)}>
                          {CLASS_LABELS[c]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="class-buttons" role="group" aria-label="Filter ranked items by equipment slot">
                      {['Head', 'Neck', 'Trinket'].map((sl) => (
                        <button key={sl} type="button" className={rankingsSlotFilter === sl ? 'active' : ''} aria-pressed={rankingsSlotFilter === sl} onClick={() => { if (sl === 'Trinket' && rankingsTab === 'items-legendary') setRankingsTab('items-epic-rare'); setRankingsSlotFilter(rankingsSlotFilter === sl ? 'all' : sl) }}>
                          {sl}
                        </button>
                      ))}
                    </div>
                  )}
                  {rankingsFiltered.length === 0 && <p className="muted">Nothing ranked here — try another filter.</p>}
                  <div className="tier-board my-rankings-board">
                    {rankingsGroupsFiltered.map((g) => (
                      <div className="tier-row" key={g.tier}>
                        <div className="tier-label" style={{ background: TIER_COLORS[g.tier] }}><b>{g.tier}</b><small>TIER</small></div>
                        <div className="tier-content">
                          {g.list.map(({ entry, tier }) => {
                            const lean = voteLean(entry.id, votes)
                            return (
                              <button key={entry.id} type="button" className={`entry-chip${hfClass(entry)}`} onClick={() => setSelected(entry)} title={`${entry.name} — your vote: ${tier}`}>
                                {entry.image_url
                                  ? <img className={chipImgClass(entry)} src={entry.image_url} alt={entry.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                                  : <span className={chipSymbolClass(entry)}>{entry.category === 'item' ? '✧' : '✿'}</span>}
                                {lean.higher > 0 && <span className="lean-mark lean-up" title={`${lean.higher} voted higher than you`}>+{lean.higher}</span>}
                                {lean.lower > 0 && <span className="lean-mark lean-down" title={`${lean.lower} voted lower than you`}>−{lean.lower}</span>}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  {myListPublished ? (
                    <p className="muted">Your list is published ✓ — it shows on the New lists page. <button type="button" className="text-btn inline" onClick={unpublishList} disabled={listBusy}>Unpublish</button> · <button type="button" className="text-btn inline" onClick={shareMyList}>Share</button></p>
                  ) : (
                    <p><button type="button" className="primary-btn" onClick={publishList} disabled={listBusy}>{listBusy ? 'Publishing…' : 'Publish my list ↗'}</button></p>
                  )}
                </>
              )}
              <h2>My <em>Collection</em></h2>
              <p className="muted"><b>You own {ownedPetCount} of 60 pets{ownedHfCount ? ` (${ownedHfCount} of 6 Higher Forms)` : ''} · {ownedItemCount} of 122 items.</b></p>
              <label className="searchbox collection-search"><span>⌕</span>
                <input value={collectionSearch} onChange={(e) => setCollectionSearch(e.target.value)} placeholder="Search your collection..." />
              </label>
              {collectionGroups.map((g) => g.list.length > 0 && (
                <div key={g.label}>
                  <div className="collection-group-head">
                    <button type="button" className="collection-group-toggle" onClick={() => toggleCollectionGroup(g.label)} aria-expanded={isCollectionGroupOpen(g.label)}>
                      <span className="detail-heading">{g.label.toUpperCase()} · {g.list.filter((e) => isOwned(e.id)).length} / {g.list.length} OWNED</span>
                      <span aria-hidden="true">{isCollectionGroupOpen(g.label) ? '▴' : '▾'}</span>
                    </button>
                    {isCollectionGroupOpen(g.label) && (
                    <button type="button" className="primary-btn small" onClick={() => toggleGroupOwned(g.list)}>
                      {g.list.every((e) => isOwned(e.id)) ? 'Deselect all ▾' : 'Select all ▾'}
                    </button>
                    )}
                  </div>
                  {isCollectionGroupOpen(g.label) && (
                  <div className="collection-grid">
                    {g.list.map((e) => (
                      <label key={e.id} className={isOwned(e.id) ? 'collection-card owned' : 'collection-card'}>
                        <input type="checkbox" checked={isOwned(e.id)} onChange={() => toggleOwned(e.id)} aria-label={`I own ${e.name}`} />
                        <span className="collection-card-check" aria-hidden="true">{isOwned(e.id) ? '✓' : ''}</span>
                        {e.image_url
                          ? <img className={collectionImgClass(e)} src={e.image_url} alt="" loading="lazy" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                          : <span className={chipSymbolClass(e)}>{e.category === 'item' ? '✧' : '✿'}</span>}
                        <span className="collection-card-name">{e.name}</span>
                        <span className="collection-card-meta">
                          {e.rarity}{e.role ? ` · ${e.role}` : ''}{e.item_slot ? ` · ${e.item_slot}` : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                  )}
                </div>
              ))}
              {!collectionFiltered.length && <p className="muted">Nothing matches that search in this section.</p>}
              <div className="collection-actions">
                <button type="button" className="collection-btn" onClick={openSheetAsImages} title="Opens your collection as one image — pets and items together">Collection image ↗</button>
              </div>
              {!owned.size && <p className="muted">Nothing ticked yet — open a group above and tap the pets and items you own, then make your image.</p>}
              <button type="button" className="collection-group-toggle settings-toggle" onClick={() => setSettingsOpen((v) => !v)} aria-expanded={settingsOpen}>
                <span className="detail-heading">SETTINGS</span>
                <span aria-hidden="true">{settingsOpen ? '▾' : '▸'}</span>
              </button>
              {settingsOpen && (
              <>
              <h2><em>Settings</em></h2>
              <div className="section-switch settings-switch" role="group" aria-label="Settings">
                <button type="button" className={settingsTab === 'appearance' ? 'active' : ''} aria-pressed={settingsTab === 'appearance'} onClick={() => setSettingsTab('appearance')}><span>Appearance</span></button>
                <button type="button" className={settingsTab === 'privacy' ? 'active' : ''} aria-pressed={settingsTab === 'privacy'} onClick={() => setSettingsTab('privacy')}><span>Privacy</span></button>
                <button type="button" className={settingsTab === 'comments' ? 'active' : ''} aria-pressed={settingsTab === 'comments'} onClick={() => setSettingsTab('comments')}><span>Comments</span></button>
                <button type="button" className={settingsTab === 'floor' ? 'active' : ''} aria-pressed={settingsTab === 'floor'} onClick={() => setSettingsTab('floor')}><span>Floor</span></button>
                <button type="button" onClick={signOut} title="Sign out of your account"><span>Sign out</span></button>
              </div>
              {settingsTab === 'appearance' && user && (
                <div>
                  <label className="floor-control username-control" title="The name shown on your comments instead of “contributor ..xxxxxx”. 3–20 characters — letters, numbers, spaces, dots, hyphens and underscores.">
                    <span>New username</span>
                    <input
                      id="my-username-input"
                      type="text"
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveUsername() } }}
                      placeholder="e.g. Halica_"
                      aria-label="Your new username, shown on your comments"
                      maxLength={20}
                    />
                    <button type="button" className="floor-save" onClick={saveUsername} disabled={usernameSaving || usernameInput === myUsername}>
                      {usernameSaving ? 'Saving…' : 'Save'}
                    </button>
                  </label>
                  <div className="appearance-photo">
                    <span>Profile photo</span>
                    {(avatarPreview || myAvatar) ? (
                      <img className="avatar lg" src={avatarPreview || myAvatar} alt="Your profile photo" />
                    ) : (
                      <span className="avatar lg fallback">✿</span>
                    )}
                    <label className="text-btn inline" htmlFor="my-avatar-input">Choose a photo</label>
                    <input id="my-avatar-input" type="file" accept="image/*" hidden onChange={(e) => handleAvatarFile(e.target.files && e.target.files[0])} />
                    {avatarPreview && (
                      <button type="button" className="floor-save" onClick={saveAvatar} disabled={avatarSaving}>{avatarSaving ? 'Saving…' : 'Save photo'}</button>
                    )}
                    {myAvatar && !avatarPreview && (
                      <button type="button" className="text-btn inline" onClick={removeAvatar} disabled={avatarSaving}>Remove photo</button>
                    )}
                  </div>
                  <label className="floor-control username-control" title="The old dark dungeon theme — purple and black with white lettering.">
                    <span>Dark mode</span>
                    <button type="button" className="floor-save" onClick={toggleDarkMode} aria-pressed={darkMode}>
                      {darkMode ? 'On' : 'Off'}
                    </button>
                  </label>
                  {avatarPreview && <p className="muted">Preview — tap “Save photo” to use it.</p>}
                </div>
              )}
              {settingsTab === 'floor' && user && (
                <div>
                  <p className="muted">Your dungeon floor shows next to your name on your notes, so other players know how far you&apos;ve climbed.</p>
                  <label className="floor-control username-control" title="Your dungeon floor number, 1 or higher.">
                    <span>My floor</span>
                    <input
                      type="number"
                      value={floorInput}
                      onChange={(e) => setFloorInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveFloor() } }}
                      placeholder="e.g. 4120"
                      aria-label="Your dungeon floor"
                      min="1"
                    />
                    <button type="button" className="floor-save" onClick={saveFloor} disabled={floorSaving || (myFloor != null && floorInput === String(myFloor))}>
                      {floorSaving ? 'Saving…' : 'Save'}
                    </button>
                  </label>
                  {myFloor != null && <p className="muted">Your floor is {myFloor}.</p>}
                </div>
              )}
              {settingsTab === 'privacy' && user && (
                <div>
                  <div className="detail-heading">CHANGE PASSWORD</div>
                  <p className="muted">Signed in with Google? Setting a password here also lets you sign in with your email and password.</p>
                  <label className="settings-field">
                    <span>New password</span>
                    <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" />
                  </label>
                  <label className="settings-field">
                    <span>Confirm new password</span>
                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat the new password" autoComplete="new-password" />
                  </label>
                  <button type="button" className="primary-btn" onClick={changePassword} disabled={privacySaving || !newPassword || newPassword !== confirmPassword}>
                    {privacySaving ? 'Saving…' : 'Change password'}
                  </button>
                  <div className="detail-heading">CHANGE EMAIL</div>
                  <p className="muted">A confirmation link is sent to the new address — the change only takes effect once you click it. Your Google sign-in keeps working.</p>
                  <label className="floor-control" title="The email address on your account">
                    <span>New email</span>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); changeEmail() } }}
                      placeholder={user.email || 'you@example.com'}
                      aria-label="Your new email address"
                    />
                    <button type="button" className="floor-save" onClick={changeEmail} disabled={emailSaving || !newEmail || newEmail === user.email}>
                      {emailSaving ? 'Sending…' : 'Send'}
                    </button>
                  </label>
                </div>
              )}
              {settingsTab === 'comments' && user && (
                <div>
                  {myComments.length === 0 ? (
                    <p className="muted">You haven&apos;t written any field notes yet.</p>
                  ) : (
                    myComments.map((d) => {
                      const entry = collectionEntries.find((e) => e.id === d.entry_id)
                      return (
                        <div key={d.id} className="note-card">
                          <p className="muted">{d.body}</p>
                          <p className="note-meta">
                            {entry ? <button type="button" className="text-btn inline" onClick={() => setSelected(entry)}>{entry.name} ↗</button> : d.entry_id}
                            {d.created_at ? ` · ${fmtDate(d.created_at)}` : ''}{d.hidden ? ' · Hidden' : ''}
                          </p>
                          <div className="note-actions">
                            <button type="button" className="text-btn" onClick={() => toggleHideNote(d)}>{d.hidden ? 'Unhide' : 'Hide'}</button>
                            <button type="button" className="text-btn" onClick={() => deleteNote(d)}>Delete</button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              )}
              </>
              )}
{user && isStaff && (
                <div className="admin-panel">
                  <div className="eyebrow">{isAdmin ? 'ADMIN DASHBOARD' : 'MODERATOR DASHBOARD'}</div>
                  <h2>Site <em>overview</em></h2>
                  <p className="muted">{isAdmin ? 'Recent activity, web visits, submissions and accounts — everything in one place. Only you can see this.' : 'Recent activity, submissions and accounts — everything moderators need, without web visits. Only admins and moderators can see this.'}</p>
                  <button type="button" className="secondary-btn admin-refresh" onClick={() => { setAdminSelectedUser(null); setAdminUserDetail(null); loadAdminDashboard() }} disabled={adminLoading}>
                    {adminLoading ? 'Refreshing…' : 'Refresh ↻'}
                  </button>
                  {adminError && <p className="admin-warn">{adminError}</p>}

                  {adminCounts && (
                    <div className="admin-stats">
                      <div className="admin-stat"><b>{adminCounts.accounts}</b><span>Accounts</span></div>
                      <div className="admin-stat"><b>{adminCounts.votes}</b><span>Votes</span></div>
                      <div className="admin-stat"><b>{adminCounts.comments}</b><span>Comments</span></div>
                      <div className="admin-stat"><b>{adminCounts.likes}</b><span>Likes</span></div>
                      <div className="admin-stat"><b>{adminCounts.openReports}</b><span>Open bug reports</span></div>
                      {isAdmin && <div className="admin-stat"><b>{adminCounts.views7}</b><span>Page views · 7 days</span><small>{adminCounts.viewsAll} all time · {adminCounts.unique7} visitors</small></div>}
                    </div>
                  )}
                  {adminLoading && !adminCounts && <p className="muted">Loading the dashboard…</p>}

                  <div className="detail-heading">VOTE FRAUD WATCH</div>
                  {adminLoaded && !adminFraud && <p className="muted">Fraud scan unavailable — the vote data could not be loaded this time.</p>}
                  {adminFraud && (
                    <>
                      <p className="muted">{adminFraud.totals.voting_accounts} voting accounts · {adminFraud.totals.votes} votes · {adminFraud.totals.flagged} flagged · {adminFraud.totals.watched} on watch. Nothing auto-bans — flags are for manual review only.</p>
                      {adminFraud.flagged.length === 0
                        ? <p className="muted">No accounts flagged.</p>
                        : adminFraud.flagged.map((a) => (
                          <div key={a.user_id} className="admin-report">
                            <div className="admin-report-head">
                              <b>{a.name}</b>
                              <span className="admin-report-status">score {a.score}</span>
                              <span className="muted">{a.votes} votes · floor {a.floor ?? '—'}{a.is_admin ? ' · Admin' : a.is_moderator ? ' · Moderator' : ''}</span>
                            </div>
                            {a.signals.map((s, i) => (
                              <p key={i}>{s.severity} {s.code}: {s.detail}</p>
                            ))}
                          </div>
                        ))}
                      {adminFraud.watched.length > 0 && (
                        <>
                          <div className="detail-heading">ON WATCH · {adminFraud.watched.length}</div>
                          {adminFraud.watched.map((a) => (
                            <p key={a.user_id} className="muted"><b>{a.name}</b> — score {a.score}, {a.votes} votes — {a.signals.map((s) => `${s.code}: ${s.detail}`).join('; ')}</p>
                          ))}
                        </>
                      )}
                    </>
                  )}

                  {isAdmin && (
                    <>
                      <div className="detail-heading">WEB VISITS</div>
                      {!adminVisitsLive && adminLoaded && <p className="muted">Visit logging isn’t live yet — run the admin-dashboard migration in the database and visits start counting from the next page load. Past visits can’t be backfilled.</p>}
                      {adminVisitsLive && adminCounts && (
                        <>
                          <p className="muted">Today: <b>{adminCounts.viewsToday} views · {adminCounts.uniqueToday} visitors</b> · Last 7 days: <b>{adminCounts.views7} views · {adminCounts.unique7} visitors</b> · All time: <b>{adminCounts.viewsAll} views</b>. One row per page load; a visitor is one anonymous session id from their browser — no personal data.</p>
                          <div className="admin-table-wrap">
                            <table className="admin-table">
                              <thead><tr><th>Day</th><th>Views</th><th>Visitors</th></tr></thead>
                              <tbody>
                                {adminVisits.map((d) => (
                                  <tr key={d.date}><td>{d.label}</td><td>{d.views}</td><td>{d.unique}</td></tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div className="detail-heading">RECENT ACTIVITY · {adminActivity.length}</div>
                    {adminActivity.length > 1 && <button type="button" className="text-btn inline" onClick={() => setAdminCompressActivity((v) => !v)}>{adminCompressActivity ? 'Expand' : 'Compress'}</button>}
                  </div>
                  {!adminActivity.length && adminLoaded && <p className="muted">Nothing yet — votes, comments, likes, bug reports and new accounts show up here, newest first.</p>}
                  {adminActivity.length > 0 && !adminCompressActivity && (
                    <ul className="admin-activity">
                      {adminActivity.map((a) => (
                        <li key={a.key} className={`admin-event admin-event-${a.kind}`}>
                          <span className="admin-event-kind">{a.kind}</span>
                          <span className="admin-event-text">{a.title}{a.detail ? <> — <span className="muted">“{a.detail}”</span></> : ''}</span>
                          <span className="admin-event-when">{a.at ? new Date(a.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {adminActivity.length > 0 && adminCompressActivity && (
                    <ul className="admin-activity">
                      {compressActivity(adminActivity).map((g) => (
                        <li key={g.key} className={`admin-event admin-event-${g.kind}`}>
                          <span className="admin-event-kind">{g.kind}</span>
                          <span className="admin-event-text">{compressedActivityTitle(g)}{g.items.length === 1 && g.items[0].detail ? <> — <span className="muted">“{g.items[0].detail}”</span></> : ''}</span>
                          <span className="admin-event-when">{g.at ? new Date(g.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="detail-heading">BUG REPORTS · {adminReports.length}</div>
                  {!adminReports.length && adminLoaded && <p className="muted">No bug reports yet. New ones land here as well as in your email.</p>}
                  {adminReports.map((r) => (
                    <div key={r.id} className="admin-report">
                      <div className="admin-report-head">
                        <b>{r.page || 'No page given'}</b>
                        <span className={r.status === 'resolved' ? 'admin-report-status resolved' : 'admin-report-status'}>{r.status || 'open'}</span>
                        {r.status === 'open' && <button type="button" className="text-btn inline" onClick={() => resolveReport(r)}>Resolve</button>}
                        <span className="muted">{r.created_at ? fmtDate(r.created_at) : ''}</span>
                      </div>
                      <p>{r.message}</p>
                      {(r.name || r.email) && <p className="muted">{[r.name, r.email].filter(Boolean).join(' · ')}</p>}
                      {(r.screenshot_urls || []).length > 0 && (
                        <p className="muted">Screenshots: {(r.screenshot_urls || []).map((u, i) => (
                          <span key={i}><a href={u} target="_blank" rel="noreferrer">Screenshot {i + 1}</a>{i < r.screenshot_urls.length - 1 ? ' · ' : ''}</span>
                        ))}</p>
                      )}
                    </div>
                  ))}

                  <div className="detail-heading">ACCOUNTS · {adminAccounts.length}</div>
                  {!adminAccounts.length && adminLoaded && <p className="muted">No accounts found.</p>}
                  {adminAccounts.length > 0 && (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead><tr><th>Username</th><th>Joined</th><th>Role</th><th>Status</th><th></th></tr></thead>
                        <tbody>
                          {adminAccounts.map((a) => {
                            const banned = bannedUsers.find((b) => b.user_id === a.id)
                            const isOpen = adminSelectedUser?.id === a.id
                            const display = a.display_name || a.username || `user ${String(a.id).slice(0, 8)}`
                            return (
                              <tr key={a.id} className={`${banned ? 'admin-row-banned' : ''} ${isOpen ? 'admin-row-selected' : ''} admin-row-clickable`} onClick={() => loadUserDetail(a)} title={`View ${display}’s activity`}>
                                <td><button type="button" className="text-btn inline admin-user-link" onClick={(e) => { e.stopPropagation(); loadUserDetail(a) }}><b>{display}</b></button>{a.id === user.id ? ' (you)' : ''}</td>
                                <td>{a.created_at ? fmtDate(a.created_at) : '—'}</td>
                                <td>{a.is_admin ? 'Admin' : a.is_moderator ? 'Moderator' : '—'}</td>
                                <td>{banned ? 'Banned' : '—'}</td>
                                <td onClick={(e) => e.stopPropagation()}>{banned && <button type="button" className="text-btn inline" onClick={async () => { await unbanUser(banned); if (adminSelectedUser?.id === a.id) loadUserDetail(a) }}>Unban</button>}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {adminSelectedUser && (
                    <div className="admin-user-detail">
                      <div className="admin-user-head">
                        <div>
                          <div className="detail-heading">ACCOUNT · {(adminSelectedUser.display_name || adminSelectedUser.username || 'USER').toUpperCase()}</div>
                          <p className="muted">
                            {adminSelectedUser.display_name && adminSelectedUser.username
                              ? <>{adminSelectedUser.display_name} (@{adminSelectedUser.username})</>
                              : (adminSelectedUser.display_name || adminSelectedUser.username || `user ${String(adminSelectedUser.id).slice(0, 8)}`)}
                            {adminSelectedUser.created_at ? <> · Joined {fmtDate(adminSelectedUser.created_at)}</> : ''}
                            {adminSelectedUser.is_admin ? ' · Admin' : adminSelectedUser.is_moderator ? ' · Moderator' : ''}
                            {bannedUsers.find((b) => b.user_id === adminSelectedUser.id) ? ' · Banned' : ''}
                          </p>
                        </div>
                        <button type="button" className="secondary-btn" onClick={() => { setAdminSelectedUser(null); setAdminUserDetail(null) }}>← Back to accounts</button>
                      </div>
                      {adminUserDetail?.loading && <p className="muted">Loading this account’s activity…</p>}
                      {adminUserDetail && !adminUserDetail.loading && (
                        <>
                          <div className="admin-stats admin-user-stats">
                            <div className="admin-stat"><b>{adminUserDetail.totals?.votes ?? '—'}</b><span>Votes</span></div>
                            <div className="admin-stat"><b>{adminUserDetail.totals?.comments ?? '—'}</b><span>Comments</span></div>
                            <div className="admin-stat"><b>{adminUserDetail.totals?.likes ?? '—'}</b><span>Likes</span></div>
                            <div className="admin-stat"><b>{adminUserDetail.totals?.reports ?? '—'}</b><span>Bug reports</span></div>
                          </div>
                          {adminUserDetail.failed.length > 0 && <p className="admin-warn">Couldn’t load: {adminUserDetail.failed.join(', ')}. Those sections are hidden — the rest below is live.</p>}
                          {[
                            { key: 'votes', label: 'VOTES', items: adminUserDetail.votes },
                            { key: 'comments', label: 'COMMENTS', items: adminUserDetail.comments },
                            { key: 'likes', label: 'LIKES', items: adminUserDetail.likes },
                            { key: 'reports', label: 'BUG REPORTS', items: adminUserDetail.reports },
                          ].map((sec) => (
                            <div key={sec.key}>
                              <div className="detail-heading">{sec.label} · {sec.key === 'reports' && adminUserDetail.totals?.reports == null ? '—' : (adminUserDetail.totals?.[sec.key] ?? sec.items.length)}{sec.key !== 'reports' && adminUserDetail.totals && adminUserDetail.totals[sec.key] > sec.items.length ? ` (showing the ${sec.items.length} most recent)` : ''}</div>
                              {sec.key === 'reports' && adminUserDetail.reportsNote === 'email' && <p className="muted">Matched by email — bug reports aren’t linked to accounts, so these are the reports sent from the email on your own account.</p>}
                              {sec.key === 'reports' && adminUserDetail.reportsNote !== 'email' && <p className="muted">Bug reports can’t be matched to this account — reports store only a name and email, and the site can’t see other accounts’ emails.</p>}
                              {adminUserDetail.failed.includes(sec.key)
                                ? <p className="muted">Couldn’t load this section.</p>
                                : sec.items.length === 0
                                  ? <p className="muted">None yet.</p>
                                  : (
                                    <ul className="admin-activity">
                                      {sec.items.map((it) => (
                                        <li key={it.key} className={`admin-event admin-event-${it.kind}`}>
                                          <span className="admin-event-kind">{it.kind}</span>
                                          <span className="admin-event-text">{it.title}{it.detail ? <> — <span className="muted">“{it.detail}”</span></> : ''}
                                            {it.kind === 'comment' && it.entryId && entries.find((e) => e.id === it.entryId) && (
                                              <> <button type="button" className="text-btn inline" onClick={() => setSelected(entries.find((e) => e.id === it.entryId))}>View full comment ↗</button></>
                                            )}
                                          </span>
                                          <span className="admin-event-when">{it.at ? new Date(it.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                            </div>
                          ))}
                          <p className="muted">Page visits aren’t tracked per account — visits are anonymous, so there’s no visit history for this user.</p>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                            {(() => {
                              const banned = bannedUsers.find((b) => b.user_id === adminSelectedUser.id)
                              if (banned) return <button type="button" className="secondary-btn" onClick={async () => { await unbanUser(banned); loadUserDetail(adminSelectedUser) }}>Unban this account</button>
                              if (adminSelectedUser.id === user.id) return null
                              if (!isAdmin && adminSelectedUser.is_admin) return <span className="muted">Only an admin can ban an admin.</span>
                              if (!isAdmin && adminSelectedUser.is_moderator) return <span className="muted">Only an admin can ban a moderator.</span>
                              return <button type="button" className="ban-btn" onClick={async () => { await banTarget(adminSelectedUser); if (adminSelectedUser) loadUserDetail(adminSelectedUser) }} disabled={banBusy}>{banBusy ? 'Banning…' : 'Ban this account'}</button>
                            })()}
                            {isAdmin && adminSelectedUser.id !== user.id && !adminSelectedUser.is_admin && (
                              <button type="button" className="secondary-btn" onClick={() => toggleModerator(adminSelectedUser)} disabled={modBusy}>
                                {modBusy ? 'Saving…' : adminSelectedUser.is_moderator ? 'Remove moderator' : 'Make moderator'}
                              </button>
                            )}
                            {isAdmin && adminSelectedUser.id !== user.id && !adminSelectedUser.is_admin && (
                              <button type="button" className="ban-btn" onClick={() => deleteAccount(adminSelectedUser)} disabled={deleteBusy}>
                                {deleteBusy ? 'Deleting…' : 'Delete account'}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                </div>
              )}
            </div>
          ) : section === 'bug' ? (
            <section className="bug-report bug-page" id="report-bug">
              <button type="button" className="text-btn" onClick={() => goToSectionAll('pets')}>← Back to the tier list</button>
              <div className="eyebrow">SPOTTED SOMETHING?</div>
              <h2>Found a <em>bug?</em></h2>
              <p>Wrong stat, broken image, vote that wouldn&apos;t save — tell us what happened and we&apos;ll fix it.</p>
              <form onSubmit={submitBugReport}>
                <div className="bug-row">
                  <div>
                    <label htmlFor="bug-name">YOUR NAME (OPTIONAL)</label>
                    <input id="bug-name" type="text" value={bugName} onChange={(e) => setBugName(e.target.value)} placeholder="Your name" autoComplete="name" />
                  </div>
                  <div>
                    <label htmlFor="bug-email">YOUR EMAIL (OPTIONAL)</label>
                    <input id="bug-email" type="email" value={bugEmail} onChange={(e) => setBugEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                  </div>
                </div>
                <label htmlFor="bug-page">WHAT PAGE / PET OR ITEM WAS IT ON? (OPTIONAL)</label>
                <input id="bug-page" type="text" value={bugPage} onChange={(e) => setBugPage(e.target.value)} placeholder="e.g. Lust, Rubber Duck Hat, the tier board" />
                <label htmlFor="bug-message">WHAT WENT WRONG? *</label>
                <textarea id="bug-message" value={bugMessage} onChange={(e) => setBugMessage(e.target.value)} placeholder="Describe what happened — what you expected, and what you saw instead." required />
                <label htmlFor="bug-shots">SCREENSHOTS (OPTIONAL)</label>
                <input id="bug-shots" type="file" accept="image/*" multiple onChange={addBugFiles} disabled={bugSending} />
                <p className="bug-shots-hint">Up to {MAX_BUG_SCREENSHOTS} images, {Math.round(MAX_BUG_SCREENSHOT_BYTES / 1024 / 1024)} MB each. A picture of the bug helps a lot.</p>
                {bugFiles.length > 0 && (
                  <div className="bug-shots">
                    {bugFiles.map(({ id, file, preview }) => (
                      <div className="bug-shot" key={id}>
                        <img src={preview} alt={file.name} />
                        <button type="button" className="bug-shot-remove" onClick={() => removeBugFile(id)} aria-label={`Remove ${file.name}`}>×</button>
                        <span className="bug-shot-name">{file.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                {bugShotsUnavailable && <p className="bug-shots-warn">Screenshot uploads aren&apos;t available right now — your report still sends without them.</p>}
                <button type="submit" className="primary-btn full" disabled={bugSending}>{bugSending ? 'Sending…' : 'Submit bug report'}</button>
                {bugSent && <p className="bug-done">Thanks — your report was received. We&apos;ll take a look.</p>}
              </form>
            </section>
          ) : section === 'team' ? (
          <section className="team-builder" id="team-builder">
          <div className="section-heading">
            <div>
              <div className="eyebrow">02 / TEAM BUILDER</div>
              <h2>Build your <em>team</em></h2>
              <p>Pick up to four pets and see how the team holds together — roles, elements, and what the team can actually do, read straight from the pets' own skills. Then gear them up from your items, with a recommended item for each slot.</p>
            </div>
            <div className="live-pill"><i /> 4 PETS MAX</div>
          </div>

          <div className="team-slots">
            {[0, 1, 2, 3].map((slotIdx) => {
              const p = teamPets[slotIdx]
              const g = gearFor(slotIdx)
              const recs = teamRecs[slotIdx]
              return (
                <div key={slotIdx} className={p ? 'team-slot' : 'team-slot empty'}>
                  {p ? (
                    <>
                      <button type="button" className="team-slot-remove" onClick={() => removePetFromTeam(slotIdx)} aria-label={`Remove ${p.name} from team`}>×</button>
                      {p.image_url
                        ? <img className={`team-pet-img${elClass(p)}${hfClass(p)}`} src={p.image_url} alt={p.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />
                        : <span className={`chip-symbol pet${elClass(p)}`}>✿</span>}
                      <b>{p.name}</b>
                      <small>{p.role} · {p.element} · Tier {communityTier(p.id)}</small>
                      {isOwned(p.id) && <span className="owned-mark" title="You own this">✓ Owned</span>}
                      <div className="team-gear">
                        {TEAM_ITEM_SLOTS.map((s) => {
                          const it = g[s] ? itemById[g[s]] : null
                          return (
                            <div key={s} className="gear-chip-wrap">
                              <button type="button" className={it ? 'gear-chip filled' : 'gear-chip'} onClick={() => { setGearSearch(''); setGearPicker({ petSlot: slotIdx, itemSlot: s }) }} title={it ? `${it.name} — tap to change` : `Equip a ${s} item`}>
                                {it && it.image_url
                                  ? <img className={rarClass(it).trim()} src={it.image_url} alt={it.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />
                                  : <span className="gear-slot-icon">{s === 'Head' ? '⛑' : s === 'Neck' ? '♦' : '✦'}</span>}
                                <span className="gear-slot-label">{s}</span>
                                <span className="gear-item-name">{it ? it.name : 'Empty'}</span>
                                {it && statBadges(it)}
                              </button>
                              {it && (
                                <button type="button" className="gear-chip-remove" onClick={() => unequipItem(slotIdx, s)} aria-label={`Unequip ${it.name} from ${p.name}`}>×</button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                      {recs && (
                        <div className="team-recs">
                          <div className="recs-heading">RECOMMENDED ITEMS</div>
                          {ownedItemCount === 0 && (
                            <div className="rec-none">
                              Tick the items you own in the Account tab first — recommendations only use what you own.{' '}
                              <button type="button" className="text-btn inline" onClick={goToAccount}>Open the Account tab</button>
                            </div>
                          )}
                          {recs.map((rec) => {
                            const it = rec.item
                            if (!it) return (
                              <div key={rec.slot} className="rec-row rec-none">
                                <span><b>{rec.slot}</b> — <span className="muted">No owned item fits this slot yet.</span></span>
                              </div>
                            )
                            const equippedHere = gearFor(slotIdx)[rec.slot] === it.id
                            const equippedElsewhere = Object.entries(team.gear || {}).some(([idx, gg]) =>
                              gg && TEAM_ITEM_SLOTS.some((s) => (Number(idx) !== slotIdx || s !== rec.slot) && gg[s] === it.id))
                            return (
                              <div key={rec.moveFrom ? `move-${rec.slot}-${rec.item.id}` : rec.slot} className="rec-row">
                                {it.image_url
                                  ? <img className={rarClass(it).trim()} src={it.image_url} alt={it.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                                  : <span className="gear-slot-icon">✦</span>}
                                <span className="rec-main">
                                  <span className="rec-name"><b>{it.name}</b> <small>{rec.slot} · {it.rarity}</small>{rec.synergy && <span className="rec-synergy">★ Synergy</span>}</span>
                                  {statBadges(it)}
                                  <span className="rec-why">{rec.why}</span>
                                  {rec.warning && <span className="rec-warning">{rec.warning}</span>}
                                </span>
                                {equippedHere
                                  ? <span className="owned-mark">✓ Equipped</span>
                                  : rec.moveFrom
                                    ? <button type="button" className="rec-equip" onClick={() => moveItem(rec.moveFrom.petSlot, rec.moveFrom.slot, slotIdx, rec.slot)} title={`Move ${it.name} from ${rec.moveFrom.petName}`}>Move</button>
                                    : <button type="button" className="rec-equip" disabled={equippedElsewhere} onClick={() => equipItem(slotIdx, rec.slot, it.id)} title={equippedElsewhere ? 'Already equipped on this team' : `Equip ${it.name}`}>Equip</button>}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <button type="button" className="team-slot-empty-btn" onClick={() => { setPickerOpen(true); setTimeout(() => document.getElementById('team-picker-section')?.scrollIntoView({ behavior: 'smooth' }), 60) }}>
                      <span>+</span> Empty slot — pick a pet below
                    </button>
                  )}
                </div>
              )
            })}
          </div>


          <div className="team-rating">
            <div className="rating-card">
              <div className="detail-heading">ROLE COVERAGE</div>
              <div className="role-counts">
                {['Tank', 'Fighter', 'Healer', 'Support'].map((r) => (
                  <span key={r} className={teamAnalysis.roles[r] > 0 ? 'role-count has' : 'role-count'}>{r} ×{teamAnalysis.roles[r]}</span>
                ))}
              </div>
              <p className="muted">Classic shape — 1 Tank · 2 Fighters · 1 Healer/Support: <b>{teamAnalysis.classicMissing.length === 0 && teamAnalysis.filled.length === 4 ? 'covered' : 'not covered'}</b>{teamAnalysis.classicMissing.length > 0 && teamAnalysis.filled.length > 0 && ` — missing ${teamAnalysis.classicMissing.join(', ')}`}</p>
              <div className="detail-heading">ELEMENT COVERAGE</div>
              <div className="role-counts">
                {['Fire', 'Water', 'Wood', 'Earth', 'Metal'].map((el) => (
                  <span key={el} className={teamAnalysis.elements.includes(el) ? 'role-count has' : 'role-count'}>{el}</span>
                ))}
              </div>
              {teamAnalysis.missingElements.length > 0 && teamAnalysis.filled.length > 0 && <p className="muted">Missing elements: {teamAnalysis.missingElements.join(', ')}.</p>}
              <div className="detail-heading">AVERAGE COMMUNITY TIER</div>
              <p className="team-avg">{teamAnalysis.avgTier ? <>Tier <b style={{ color: TIER_COLORS[teamAnalysis.avgTier] }}>{teamAnalysis.avgTier}</b> <span className="muted">(average {teamAnalysis.avg.toFixed(1)} of 6)</span></> : <span className="muted">Add pets to see the team average.</span>}</p>
            </div>
            <div className="rating-card">
              <div className="detail-heading">WHAT THIS TEAM CAN DO</div>
              {teamAnalysis.strengths.length ? (
                <ul className="strength-list">
                  {teamAnalysis.strengths.map((s) => <li key={s.label}><b>{s.label}</b> — {s.pets.join(', ')}</li>)}
                </ul>
              ) : <p className="muted">No special capabilities detected yet — add pets with healing, buffs, debuffs or shields. Capabilities are read from the pets' own skill and passive text.</p>}
              {teamAnalysis.debuffs.length > 0 && (
                <>
                  <div className="detail-heading">DEBUFFS APPLIED</div>
                  <ul className="strength-list">
                    {teamAnalysis.debuffs.map((d) => <li key={d.name}><b>{d.name}</b> — {d.pets.join(', ')}</li>)}
                  </ul>
                </>
              )}
              {teamAnalysis.buffs.length > 0 && (
                <>
                  <div className="detail-heading">BUFFS PROVIDED</div>
                  <ul className="strength-list">
                    {teamAnalysis.buffs.map((b) => <li key={b.name}><b>{b.name}</b> — {b.pets.join(', ')}</li>)}
                  </ul>
                </>
              )}
              {teamInteractions.length > 0 && (
                <>
                  <div className="detail-heading">INTERACTIONS</div>
                  <ul className="strength-list">
                    {teamInteractions.map((line, i) => <li key={i}>{line}</li>)}
                  </ul>
                </>
              )}
              <div className="detail-heading">WEAK SPOTS</div>
              <ul className="weak-list">
                {teamAnalysis.weakSpots.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
              {teamAnalysis.signatureMissing.length > 0 && (
                <>
                  <div className="detail-heading">SIGNATURE ITEMS YOU OWN</div>
                  <ul className="strength-list">
                    {teamAnalysis.signatureMissing.map((sm) => <li key={sm.pet}><b>{sm.pet}</b> — {sm.line} You own <b>{sm.item}</b>.</li>)}
                  </ul>
                </>
              )}
              {teamSuggestion && (
                <div className="suggest-box">
                  <div className="detail-heading">{teamSuggestion.action === 'add' ? 'SUGGESTED ADD' : 'SUGGESTED SWAP'}</div>
                  <p>{teamSuggestion.reason}</p>
                  <button type="button" className="primary-btn" onClick={applySuggestion}>{teamSuggestion.action === 'add' ? `Add ${teamSuggestion.pet.name} ↗` : `Swap in ${teamSuggestion.pet.name} ↗`}</button>
                  {teamSuggestion.action === 'swap' && teamSuggestion.alternatives?.length > 0 && (
                    <p className="muted">Also consider — other {teamSuggestion.alternativesRole}s you own, ranked higher than {teamSuggestion.alternativesBar}: {teamSuggestion.alternatives.map((a, i) => (
                      <span key={a.id}>{i > 0 ? ', ' : ''}<button type="button" className="text-btn inline" onClick={() => applySwap(a.id, a.name, teamSuggestion.out.id, teamSuggestion.out.name)}>{a.name} ({a.tier})</button></span>
                    ))}</p>
                  )}
                </div>
              )}
              {!teamSuggestion && teamAnalysis.filled.length === 4 && <p className="muted">No swap suggested — this team looks solid on roles and tiers.</p>}
            </div>
          </div>

          <div className="team-actions">
            <button type="button" className="primary-btn" onClick={buildBestTeamFromCollection} disabled={!owned.size}>Best team from my collection ↗</button>
            <button type="button" className="secondary-btn" onClick={copyTeam} disabled={!teamAnalysis.filled.length}>Copy team</button>
            <button type="button" className="text-btn inline" onClick={clearTeam}>Clear team</button>
          </div>
          {!owned.size && <p className="muted">“Best team from my collection” needs pets in My Collection — tick what you own in the Account tab first.</p>}
          <div className="team-add-section" id="team-picker-section">
            {!pickerOpen ? (
              <button type="button" className="primary-btn" onClick={() => { setPickerOpen(true); setTimeout(() => document.getElementById('team-pet-search')?.focus(), 60) }}>Add pets to your team ↗</button>
            ) : (
              <>
                <div className="team-add-head">
                  <div className="detail-heading">ADD PETS TO YOUR TEAM</div>
                  <button type="button" className="text-btn" onClick={() => setPickerOpen(false)}>Hide</button>
                </div>
                <label className="searchbox team-search"><span>⌕</span>
                  <input id="team-pet-search" value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)} placeholder="Search pets to add to your team..." />
                </label>
                <div className="team-picker-filters">
                  <div className="class-buttons" role="group" aria-label="Filter pets by role">
                    {['all', 'Tank', 'Fighter', 'Healer', 'Support'].map((r) => (
                      <button key={r} type="button" className={pickerRole === r ? 'active' : ''} aria-pressed={pickerRole === r} onClick={() => setPickerRole(r)}>{r === 'all' ? 'All roles' : r}</button>
                    ))}
                  </div>
                  <div className="class-buttons" role="group" aria-label="Filter pets by element">
                    {['all', 'Fire', 'Water', 'Wood', 'Earth', 'Metal'].map((el) => (
                      <button key={el} type="button" className={pickerElement === el ? 'active' : ''} aria-pressed={pickerElement === el} onClick={() => setPickerElement(el)}>{el === 'all' ? 'All elements' : el}</button>
                    ))}
                  </div>
                  <label className="owned-check"><input type="checkbox" checked={pickerOwned} onChange={(e) => setPickerOwned(e.target.checked)} aria-label="Show only pets you own" /> Only mine</label>
                </div>
                <div className="team-picker">
                  {teamPickerPets.map((e) => {
                    const onTeam = team.pets.includes(e.id)
                    return (
                      <button key={e.id} type="button" className={onTeam ? `entry-chip team-pick on-team${hfClass(e)}` : `entry-chip team-pick${hfClass(e)}`} disabled={onTeam} onClick={() => addPetToTeam(e.id)} title={onTeam ? 'Already on your team' : `Add ${e.name} to your team`}>
                        {e.image_url
                          ? <img className={`chip-image pet${elClass(e)}${hfClass(e)}`} src={e.image_url} alt={e.name} loading="lazy" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                          : <span className={`chip-symbol pet${elClass(e)}`}>✿</span>}
                        <span>{e.name}</span>
                        <small>{e.rarity} · {e.role} · Tier {communityTier(e.id)}</small>
                        {isOwned(e.id) && <span className="owned-mark" title="You own this">✓</span>}
                      </button>
                    )
                  })}
                  {!teamPickerPets.length && <p className="muted">No pets match those filters.</p>}
                </div>
                {teamFull && <p className="muted">Team full — remove a pet to add another.</p>}
              </>
            )}
          </div>
        </section>
          ) : (
          <>{listsView && listsView !== 'sub1k' ? renderListsPage() : (<>
          {section === 'pets' && (
            <div className="class-buttons" role="group" aria-label="Filter pets by class">
              {['tank', 'support', 'healer', 'attacker'].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={classFilter === c ? 'active' : ''}
                  aria-pressed={classFilter === c}
                  title={c === 'support' ? 'Support pets' : c === 'healer' ? 'Healer pets' : c === 'attacker' ? 'Fighter pets' : 'Tank pets'}
                  onClick={() => setClassFilter(classFilter === c ? 'all' : c)}
                >
                  {CLASS_LABELS[c]}
                </button>
              ))}
              <label className="owned-check"><input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} aria-label="Show only pets you own" /> Only mine</label>
            </div>
          )}

          {section === 'items' && (
            <div className="class-buttons" role="group" aria-label="Filter items by equipment slot">
              {[...itemSlots].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={slotFilter === s ? 'active' : ''}
                  aria-pressed={slotFilter === s}
                  title={`${s} items`}
                  onClick={() => {
                    if (slotFilter === s) { setSlotFilter('all'); return }
                    setSlotFilter(s)
                    // A slot with no items on the current rarity tab (e.g. every
                    // Trinket is Epic/Rare, so the Legendary tab is empty for it)
                    // jumps to the tab that actually has that slot's items.
                    const inTab = (t) => entries.some((e) => e.category === 'item' && e.item_slot === s &&
                      (t === 'items-legendary' ? ['Legendary', 'Uber'].includes(e.rarity) : ['Epic', 'Rare'].includes(e.rarity)))
                    if (tab === 'items-legendary' && !inTab('items-legendary') && inTab('items-epic-rare')) setTab('items-epic-rare')
                    else if (tab === 'items-epic-rare' && !inTab('items-epic-rare') && inTab('items-legendary')) setTab('items-legendary')
                  }}
                >
                  {s}
                </button>
              ))}
              <label className="owned-check"><input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} aria-label="Show only items you own" /> Only mine</label>
            </div>
          )}

          <div className="tabs">
            {boardTabs.map((t) => (
              <button key={t.id} className={tab === t.id && !classView ? 'active' : ''} onClick={() => { setTab(t.id); setTierFilter('all'); setRarityFilter('all'); setSlotFilter('all'); setCollectionFilter('all'); setClassFilter('all') }}>
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {loading && <p className="muted">Loading the field guide…</p>}
          {loadError && <p className="muted">Live data note: {loadError}</p>}
          {!loading && !visible.length && (
            <p className="muted">No entries match those filters. Try clearing the search or a filter.</p>
          )}

          <div className="tier-board">
            {tierRows.map((row) => (
              <div className="tier-row" key={row.tier}>
                <div className="tier-label" style={{ background: TIER_COLORS[row.tier] }}><b>{row.tier}</b><small>TIER</small></div>
                <div className="tier-content">
                  {row.entries.length ? row.entries.map((entry) => (
                    <button key={entry.id} className={isOwned(entry.id) ? `entry-chip owned${hfClass(entry)}` : `entry-chip${hfClass(entry)}`} onClick={() => { setSelected(entry); setToast('') }}>
                      {isOwned(entry.id) && <span className="owned-mark" title="You own this">✓</span>}
                      {hasUnreadNotes(entry.id) && <span className="unread-star" title="New field note you haven't opened yet">★</span>}
                      {entry.image_url
                        ? <img className={chipImgClass(entry)} src={entry.image_url} alt={entry.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                        : <span className={chipSymbolClass(entry)}>{entry.category === 'item' ? '✧' : '✿'}</span>}
                    </button>
                  )) : <span className="empty-tier">Nothing here yet — your vote could put the first one in.</span>}
                </div>
              </div>
            ))}
          </div>
          <p className="board-footnote">
            {listsView === 'sub1k'
              ? 'Sub 1K placement is the Sub 1K vote, plain and simple — most votes wins. These votes never touch the main list.'
              : 'Tier placement is the community vote, plain and simple — most votes wins. Change your vote whenever you like.'}
          </p>
          <div className="jump-search">
            <div className="eyebrow">FIND A PET OR ITEM</div>
            <label className="searchbox"><span>⌕</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search all pets and items..." aria-label="Search all pets and items" />
            </label>
            {jumpResults.length > 0 && (
              <div className={isTypeQuery ? 'jump-results jump-results-all' : 'jump-results'} role="listbox" aria-label="Matching pets and items">
                {jumpResults.map((e) => (
                  <button key={e.id} type="button" onClick={() => jumpToEntry(e)}>
                    <span>{e.name}</span>
                    <small>{e.category === 'item' ? 'Item' : 'Pet'} · {e.rarity} · Tier {jumpTier(e)}</small>
                  </button>
                ))}
              </div>
            )}
            <p className="muted">Searches every item, pet or type.</p>
          </div>
          {listsView !== 'sub1k' && listsNav}
          </>)}
          </>
          )}
        </section>

        {(section === 'pets' || section === 'items') && TEAM_BUILDER_ENABLED && (
          <section className="team-builder-card" id="team-builder">
            <div className="eyebrow">BUILD YOUR SQUAD</div>
            <h2>Build your <em>team.</em></h2>
            <p>Pick up to four pets, gear them up, and see how the team holds together.</p>
            <button type="button" className="primary-btn" onClick={goToTeam}>Open Team Builder ↗</button>
          </section>
        )}

        {(section === 'pets' || section === 'items') && (
        <>
        <section className="contribute" id="about">
          <div>
            <div className="eyebrow">PLAYER-MADE SOLUTIONS</div>
            <h2>Stuck on a <em>floor?</em></h2>
            <p>Builds that beat the floor or boss you're stuck on, made by players who already cleared it — matched to the pets and items you own.</p>
            <a className="light-btn" href="https://voidpros.com/" target="_blank" rel="noopener noreferrer">Find a build on VoidPros <span>↗</span></a>
          </div>
        </section>

        <section className="new-arrivals" id="new-arrivals">
          <div className="section-heading">
            <div>
              <div className="eyebrow">FRESH IN THE DUNGEON</div>
              <h2>New this month — <em>January 2027</em></h2>
              <p>What just dropped. Updated at the start of every month.</p>
            </div>
            <div className="live-pill"><i /> JANUARY 2027</div>
          </div>
          <div className="arrivals-grid">
            {NEW_ARRIVALS.map(({ id, added }) => {
              const entry = collectionEntries.find((e) => e.id === id)
              if (!entry) return null
              return (
                <button key={id} type="button" className={`entry-chip arrival-chip${hfClass(entry)}`} onClick={() => setSelected(entry)} title={`Open ${entry.name}`}>
                  <span className="arrival-badge">NEW</span>
                  {entry.image_url
                    ? <img className={chipImgClass(entry)} src={entry.image_url} alt={entry.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                    : <span className={chipSymbolClass(entry)}>{entry.category === 'item' ? '✧' : '✿'}</span>}
                  <span>{entry.name}</span>
                  <small>{entry.rarity}{entry.role ? ` · ${entry.role}` : ''}{entry.item_slot ? ` · ${entry.item_slot}` : ''} · Tier {boardTier(entry.id)}</small>
                  {isOwned(entry.id) && <span className="owned-mark" title="You own this">✓</span>}
                </button>
              )
            })}
          </div>
        </section>

        <section className="bug-report bug-teaser" id="report-bug">
          <div className="eyebrow">SPOTTED SOMETHING?</div>
          <h2>Found a <em>bug?</em></h2>
          <p>Wrong stat, broken image, vote that wouldn&apos;t save — tell us what happened and we&apos;ll fix it.</p>
          <button type="button" className="primary-btn" onClick={goToBug}>Report a bug ↗</button>
        </section>
        </>
        )}
      </main>

      <footer>
        <a className="brand" href="#"><span className="brand-mark">✳</span><span>Tierlist</span></a>
        <span>Fan-made community project · Not affiliated with Voidpet</span>
        <a href="/privacy.html" style={{color: 'inherit', textDecoration: 'none'}}>Privacy policy</a>
        <span>MADE BY PLAYERS, FOR PLAYERS</span>
      </footer>

      {toast && <div className="toast" onClick={() => setToast('')}>{toast} <b>×</b></div>}

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          {navList.length > 1 && (
            <>
              <button type="button" className="modal-nav prev" aria-label="Previous entry" title="Previous entry" onClick={(e) => { e.stopPropagation(); goToAdjacent(-1) }}>‹</button>
              <button type="button" className="modal-nav next" aria-label="Next entry" title="Next entry" onClick={(e) => { e.stopPropagation(); goToAdjacent(1) }}>›</button>
            </>
          )}
          <div className="modal entry-modal" ref={modalRef} onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              // Swipes starting in a text field are cursor moves, not navigation.
              if (e.target.closest && e.target.closest('textarea, input')) { swipeStartRef.current = null; return }
              const t = e.touches[0]
              if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY }
            }}
            onTouchEnd={(e) => {
              const s = swipeStartRef.current; swipeStartRef.current = null
              if (!s) return
              const t = e.changedTouches[0]; if (!t) return
              const dx = t.clientX - s.x, dy = t.clientY - s.y
              // A real swipe: clearly horizontal and longer than a tap's wobble.
              // Anything mostly vertical is just scrolling the modal.
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) goToAdjacent(dx < 0 ? 1 : -1)
            }}>
            <button className="close" onClick={() => setSelected(null)}>×</button>
            <div className="eyebrow">FIELD ENTRY / {selected.category.toUpperCase()}</div>
            {selected.image_url
              ? <img className={entryImgClass(selected)} src={selected.image_url} alt={selected.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />
              : <div className="entry-emblem">{selected.category === 'item' ? '✧' : '✿'}</div>}
            <h2>{selected.name}</h2>
            {selected.rarity && <p className="muted">Rarity: <b>{selected.rarity}</b></p>}
            <div className="detail-tags">
              {selected.rarity && <span>{selected.rarity}</span>}
              {selected.element && <span>{selected.element} type</span>}
              {selected.role && <span>{selected.role}</span>}
              {selected.item_slot && <span>{selected.item_slot}</span>}
            </div>
            {selected.category !== 'pet' && (
              <p className="muted">{selected.summary || 'No official entry description has been added yet.'}</p>
            )}
            {selected.passive && (
              <>
                <div className="detail-heading">PASSIVE ABILITY</div>
                <p className="muted">{selected.passive}</p>
              </>
            )}
            {selected.category === 'pet' && (selected.stamina != null || selected.attack != null) && (
              <>
                <div className="detail-heading">BASE BATTLE STATS</div>
                <div className="stat-grid">
                  {[['Stamina', selected.stamina], ['Attack', selected.attack], ['Defense', selected.defense], ['Speed', selected.speed], ['Crit', selected.crit == null ? null : selected.crit + '%']]
                    .filter(([, v]) => v != null)
                    .map(([label, v]) => <div className="stat-cell" key={label}><b>{v}</b><span>{label}</span></div>)}
                </div>
              </>
            )}
            {selected.stat_effects && statEffectsPlus(selected) && <p className="muted"><b>Equipment effects:</b> {statEffectsPlus(selected)}</p>}
            {Array.isArray(selected.skills) && selected.skills.length > 0 && (
              <>
                <div className="detail-heading">ATTACKS &amp; SKILLS</div>
                {selected.skills.map((skill, i) => (
                  <div className="skill-card" key={i}>
                    <div className="skill-head">
                      <b>{skill.name}</b>
                      {skill.damage == null
                        ? <span className="skill-power skill-power-unknown" title="Power not verified yet">Power: ?</span>
                        : skill.damage === 0
                          ? <span className="skill-power skill-power-none" title="Buff / heal / utility — deals no damage">No damage</span>
                          : <span className="skill-power">Power: {skill.damage}</span>}
                      {skill.cooldown != null && <span className="skill-cooldown">Cooldown {skill.cooldown}</span>}
                    </div>
                    <p>{skill.effect}</p>
                  </div>
                ))}
              </>
            )}
            {!user && <p className="muted">Sign in to add a field note or vote.</p>}
            <div className="vote-label">CAST YOUR TIER VOTE</div>
            <div className="vote-buttons">
              {TIERS.map((t) => (
                <button key={t} style={{ background: TIER_COLORS[t], outline: selectedMyVote?.tier === t ? '3px solid #26372d' : 'none', outlineOffset: 1 }} onClick={() => castVote(selected.id, t)} disabled={!user} title={!user ? 'Sign in to vote' : `Vote ${t} tier`}>{t}</button>
              ))}
            </div>
            {/* Support-form entries are ranking entries, not ownable pets —
                no "I own this" toggle for them. */}
            {!selected.id.endsWith('-support') && (
            <button type="button" className={isOwned(selected.id) ? 'own-toggle active' : 'own-toggle'} aria-pressed={isOwned(selected.id)} onClick={() => toggleOwned(selected.id)}>
              {isOwned(selected.id) ? '✓ I own this' : 'I own this'}
            </button>
            )}
            {!user && <p className="muted">Sign in to vote — <button type="button" className="text-btn inline" onClick={() => setAuthOpen(true)}>sign in</button></p>}
            {entryNotes.length > 0 && (
              <>
                <div className="field-label">COMMUNITY DESCRIPTIONS</div>
                {entryNotes.map((d) => (
              <div key={d.id} className="note-card">
                {editingDesc === d.id ? (
                  <>
                    <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} />
                    <div className="note-actions">
                      <button className="primary-btn" onClick={() => saveEditedNote(d)}>Save</button>
                      <button className="text-btn" onClick={() => { setEditingDesc(null); setEditingText('') }}>Cancel</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="muted">{d.body}</p>
                    <p className="note-meta">by {avatarForUser(d.user_id) && <img className="avatar" src={avatarForUser(d.user_id)} alt="" />}{usernameForUser(d.user_id) || <>contributor {shortId(d.user_id)}</>}{floorForUser(d.user_id) != null && <span className="floor-badge">Floor {floorForUser(d.user_id)}</span>}{d.created_at ? ` · ${fmtDate(d.created_at)}` : ''}{d.updated_at && d.updated_at !== d.created_at ? ' · edited' : ''}{d.hidden ? ' · hidden' : ''}</p>
                    <div className="note-actions">
                      <button
                        type="button"
                        className={`like-btn${likedByMe(d.id) ? ' liked' : ''}`}
                        onClick={() => toggleLike(d)}
                        disabled={!likesAvailable || !!liking[d.id]}
                        aria-pressed={likedByMe(d.id)}
                        title={!likesAvailable ? 'Comment likes are not set up yet' : !user ? 'Sign in to like this note' : likedByMe(d.id) ? 'Unlike this note' : 'Like this note'}
                      >
                        {likedByMe(d.id) ? '♥' : '♡'} {likeCount(d.id)}
                      </button>
                      {user && d.user_id === user.id && (
                        <>
                          <button className="text-btn" onClick={() => { setEditingDesc(d.id); setEditingText(d.body) }}>Edit</button>
                          <button className="text-btn" onClick={() => deleteNote(d)}>Delete</button>
                        </>
                      )}
                      {user && d.user_id !== user.id && (
                        <button className="text-btn" onClick={() => reportNote(d)} disabled={!!reporting[d.id]}>Report</button>
                      )}
                    </div>
                  </>
                )}
              </div>
                ))}
              </>
            )}
            {user && (
              <>
                <label className="field-label" htmlFor="description">ADD A FIELD NOTE</label>
                <textarea id="description" value={descText} onChange={(e) => setDescText(e.target.value)} placeholder="Share what you know about this pet or item..." />
                <button className="primary-btn full" onClick={publishNote}>Publish field note ↗</button>
              </>
            )}
            <div className="modal-rule" />
            <p className="muted">Community votes: <b>{voteCount(selected.id)}</b> · Community tier: <b>{boardTier(selected.id)}</b>
              {selectedMyVote && <> · Your vote: <b>{selectedMyVote.tier}</b>{selectedLean.higher > 0 && <> · <b>+{selectedLean.higher}</b> higher</>}{selectedLean.lower > 0 && <> · <b>−{selectedLean.lower}</b> lower</>}</>}
            </p>
          </div>
        </div>
      )}

      {gearPicker && (
        <div className="overlay" onClick={() => setGearPicker(null)}>
          <div className="modal collection-modal" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setGearPicker(null)}>×</button>
            <div className="eyebrow">EQUIP {gearPicker.itemSlot.toUpperCase()}</div>
            <h2>{teamPets[gearPicker.petSlot]?.name || 'Pet'} <em>· {gearPicker.itemSlot}</em></h2>
            <p className="muted">Items from your collection first. Anything not in your collection is marked — picking it will not add it to your collection. One item can only be equipped once on the whole team.</p>
            <label className="searchbox collection-search"><span>⌕</span>
              <input value={gearSearch} onChange={(e) => setGearSearch(e.target.value)} placeholder={`Search ${gearPicker.itemSlot} items...`} />
            </label>
            <label className="owned-check"><input type="checkbox" checked={gearOwnedOnly} onChange={(e) => setGearOwnedOnly(e.target.checked)} aria-label="Show only items you own" /> Only mine</label>
            {gearPickerItems.filter((e) => owned.has(e.id)).length > 0 && (
              <>
                <div className="detail-heading">FROM YOUR COLLECTION</div>
                <div className="collection-list">
                  {gearPickerItems.filter((e) => owned.has(e.id)).map((e) => gearRow(e))}
                </div>
              </>
            )}
            {!gearOwnedOnly && (
              <>
                <div className="detail-heading">FULL CATALOGUE{owned.size ? ' — NOT IN YOUR COLLECTION' : ''}</div>
                <div className="collection-list">
                  {gearPickerItems.filter((e) => !owned.has(e.id)).map((e) => gearRow(e))}
                </div>
              </>
            )}
            {!gearPickerItems.filter((e) => !gearOwnedOnly || owned.has(e.id)).length && <p className="muted">No {gearPicker.itemSlot} items match that search.</p>}
            {gearFor(gearPicker.petSlot)[gearPicker.itemSlot] && (
              <div className="collection-actions">
                <button type="button" className="text-btn" onClick={() => { unequipItem(gearPicker.petSlot, gearPicker.itemSlot); setGearPicker(null) }}>Remove equipped item</button>
              </div>
            )}
          </div>
        </div>
      )}

      {authOpen && (
        <div className="overlay" onClick={() => setAuthOpen(false)}>
          <form className="modal auth-modal" onSubmit={handleAuth} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setAuthOpen(false)}>×</button>
            <div className="eyebrow">BECOME A CONTRIBUTOR</div>
            <h2>Join the <em>field guide.</em></h2>
            <p className="muted">Sign in to vote, write notes and move the rankings.</p>
            {user && <p className="muted">Signed in as <b>{user.email}</b></p>}
            <div ref={googleBtnRef} className="google-btn-wrap" aria-label="Sign in with Google" />
            {googleBusy && <p className="muted google-status">Signing you in…</p>}
            {googleError && <p className="muted google-error">{googleError}</p>}
            <div className="auth-divider"><span>OR WITH EMAIL</span></div>
            <label className="field-label">EMAIL</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            <label className="field-label">PASSWORD</label>
            <input type="password" required minLength="6" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
            <button className="primary-btn full" type="submit">{authMode === 'signup' ? 'Create account' : 'Sign in'} ↗</button>
            <button type="button" className="text-btn" onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}>
              {authMode === 'signup' ? 'Already registered? Sign in' : 'New here? Create an account'}
            </button>
          </form>
        </div>
      )}

      {floorPromptOpen && user && (
        <div className="overlay" onClick={skipFloorPrompt}>
          <form className="modal auth-modal" onSubmit={(e) => { e.preventDefault(); saveFloor() }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="close" onClick={skipFloorPrompt}>×</button>
            <div className="eyebrow">WELCOME TO THE FIELD GUIDE</div>
            <h2>What floor are you on?</h2>
            <p className="muted">Your floor shows next to your name on your notes, so other players know how far you&apos;ve climbed. You can change it anytime in Settings.</p>
            <label className="field-label">YOUR FLOOR</label>
            <input type="number" value={floorInput} onChange={(e) => setFloorInput(e.target.value)} placeholder="e.g. 4120" min="1" autoFocus />
            <button className="primary-btn full" type="submit" disabled={floorSaving}>{floorSaving ? 'Saving…' : 'Save my floor ↗'}</button>
            <button type="button" className="text-btn" onClick={skipFloorPrompt}>Skip for now</button>
          </form>
        </div>
      )}

      {sheetOpen && (
        <div className="overlay sheet-overlay" onClick={() => setSheetOpen(false)}>
          <div className="modal sheet-modal collection-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="My collection image">
            <button type="button" className="close sheet-close" onClick={() => setSheetOpen(false)}>×</button>
            <h2>Collection <em>image</em></h2>
            {sheetImage ? (
              <div className="sheet-images">
                <figure className="sheet-image">
                  <img src={sheetImage} alt="My collection" />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <a className="primary-btn small" href={sheetImage} download="voidpets-collection.png">Save collection image ↓</a>
                    <label className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input type="checkbox" checked={sheetHideEpicRareGear} onChange={toggleSheetHideEpicRareGearInModal} disabled={sheetMaking} />
                      Don&apos;t include epic/rare gear
                    </label>
                  </div>
                </figure>
              </div>
            ) : (
              <>
                {sheetMaking && <p className="muted">Making your image…</p>}
                <div ref={sheetRef} className="sheet-capture">
                  <div className="eyebrow">VOIDPETS FIELD GUIDE · MY COLLECTION</div>
                  <p className="muted sheet-sub">
                    {myUsername ? `${myUsername} · ` : ''}{sheetDate} — {ownedPetCount} of 60 pets{ownedHfCount ? ` (${ownedHfCount} of 6 Higher Forms)` : ''} · {sheetOwnedItems.length} of {sheetItemTotal} items
                  </p>
                  <div className="detail-heading">PETS · {ownedPetCount} OWNED</div>
                {sheetPetTiers.map((g) => (
                  <div className="sheet-group" key={g.tier}>
                    <div className="sheet-tier-label" style={{ background: TIER_COLORS[g.tier] }}>{g.tier}</div>
                    <div className="sheet-tiles">
                      {g.list.map((e) => (
                        <span key={e.id} className="sheet-tile" title={`${e.name} · ${e.rarity} · Tier ${communityTier(e.id)}`}>
                          {e.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                {!sheetPetTiers.length && <p className="muted">No pets owned yet.</p>}
                  <div className="detail-heading" style={{ marginTop: 18 }}>ITEMS · {sheetOwnedItems.length} OWNED</div>
                {sheetItemSlots.map((g) => (
                  <div className="sheet-group" key={g.slot}>
                    <div className="sheet-slot-label">{g.slot.toUpperCase()}</div>
                    <div className="sheet-tiles">
                      {g.list.map((e) => (
                        <span key={e.id} className="sheet-tile" title={`${e.name} · ${e.rarity} · ${e.item_slot}`}>
                          {e.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                {!sheetItemSlots.length && <p className="muted">{sheetHideEpicRareGear ? 'No legendary or Uber gear owned yet.' : 'No items owned yet.'}</p>}
                </div>
              </>
            )}
            <div className="sheet-actions">
              <button type="button" className="text-btn" onClick={() => setSheetOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
