import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import catalogue from './data/catalogue.json'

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
// entry_descriptions, comment_likes, profiles (floor), and Auth. Those are read from it when available
// and, when writes fail, the app says so instead of crashing or
// silently dropping the vote/note.
// ---------------------------------------------------------------------------

const HIGHER_FORM_SLUGS = ['lust', 'greed', 'down-bad', 'sloth', 'estrangement', 'pride']
const HIGHER_FORM_DUST = 16000
// Base tiers for the 6 Uber Higher Forms, from the user's HF tier-list
// screenshot 35820_31_emf6.png (SSS/SS map to S; the site only has S-D tiers).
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
const TIERS = ['S', 'A', 'B', 'C', 'D']
const TIER_COLORS = { S: '#d88d70', A: '#d9b76e', B: '#8eaa83', C: '#8ca6a2', D: '#a3a09a' }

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
const fmtDate = (iso) => {
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return '' }
}

export default function App() {
  const [tab, setTab] = useState('legendary')
  // Top-level Pets / Items switch. `tab` is the rarity sub-tab within
  // the current section: pets = 'legendary' | 'epic-rare',
  // items = 'items-legendary' | 'items-epic-rare'.
  const [section, setSection] = useState('pets')
  const [entries, setEntries] = useState(bundledEntries)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(null)
  const [toast, setToast] = useState('')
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
  const [collectionOpen, setCollectionOpen] = useState(false)
  const [collectionSearch, setCollectionSearch] = useState('')
  const [collectionSection, setCollectionSection] = useState('pets')
  const toggleOwned = (id) => {
    setOwned((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      try { window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify([...next])) } catch {}
      return next
    })
  }
  const isOwned = (id) => owned.has(id)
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
  const [descriptions, setDescriptions] = useState([])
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
  // Profile floor (Voidpet Dungeon floor the signed-in user is on,
  // 1 and up, no upper limit, blank = not set). Stored in Supabase `profiles` when that
  // table has a `floor` column; falls back to localStorage on this device when it
  // does not (SQL not run yet), so the control never breaks the app.
  // LIVE TABLE (verified Dec 18, 2026): public.profiles is keyed by `id`
  // (= auth.users id), NOT `user_id` — columns id, username, display_name,
  // avatar_url, floor_layout, created_at, updated_at. All queries below
  // therefore use `id`, and the floor column is added by migration
  // 20261218_add_floor_column_to_profiles.sql.
  const [myFloor, setMyFloor] = useState('')
  const [floorInput, setFloorInput] = useState('')
  const [floorSaving, setFloorSaving] = useState(false)
  const [floorSource, setFloorSource] = useState('') // 'db' | 'local' | ''
  const [profilesByUser, setProfilesByUser] = useState({})

  // --- Bug report ----------------------------------------------------
  // No sign-in required. The report is saved to Supabase (bug_reports)
  // and the reporter's own email app opens a prefilled message to
  // voidlistcomm@gmail.com — a static site has no server to send
  // email silently, so the mailto step is the actual delivery.
  const [bugName, setBugName] = useState('')
  const [bugEmail, setBugEmail] = useState('')
  const [bugPage, setBugPage] = useState('')
  const [bugMessage, setBugMessage] = useState('')
  const [bugSending, setBugSending] = useState(false)
  const [bugSent, setBugSent] = useState(false)

  const submitBugReport = async (e) => {
    e.preventDefault()
    const message = bugMessage.trim()
    if (!message) { setToast('Please describe what went wrong.'); return }
    setBugSending(true)
    let saved = false
    if (supabase) {
      try {
        const { error } = await supabase.from('bug_reports').insert({
          name: bugName.trim() || null,
          email: bugEmail.trim() || null,
          page: bugPage.trim() || null,
          message,
        })
        saved = !error
      } catch { saved = false }
    }
    const lines = [
      `What went wrong: ${message}`,
      bugPage.trim() ? `Page / pet or item: ${bugPage.trim()}` : null,
      bugName.trim() ? `Name: ${bugName.trim()}` : null,
      bugEmail.trim() ? `Email: ${bugEmail.trim()}` : null,
      `Sent from: https://voidpets-community-tier-list-woad.vercel.app/`,
    ].filter(Boolean)
    const mailto = `mailto:voidlistcomm@gmail.com?subject=${encodeURIComponent('Voidpets bug report')}&body=${encodeURIComponent(lines.join('\n\n'))}`
    window.location.href = mailto
    setBugSending(false)
    setBugSent(true)
    setToast(saved
      ? 'Saved — your email app will open to send it to voidlistcomm@gmail.com.'
      : 'Your email app will open to send the report to voidlistcomm@gmail.com.')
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
  const switchSection = (next) => {
    if (next === section) return
    setSection(next)
    setTab(next === 'pets' ? 'legendary' : 'items-legendary')
    setTierFilter('all'); setRarityFilter('all'); setSlotFilter('all'); setCollectionFilter('all')
    if (next === 'items') setClassFilter('all')
    // Search text is kept across the switch.
  }
  const ITEM_TABS = ['items-legendary', 'items-epic-rare']

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user || null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user || null))
    return () => subscription.unsubscribe()
  }, [])


  // --- Profile floor -------------------------------------------------
  const FLOOR_STORAGE_KEY = 'voidpets-my-floor'
  const parseFloor = (v) => {
    if (v === '' || v == null) return null
    const n = Number(v)
    return Number.isInteger(n) && n >= 1 ? n : null
  }
  // Floor to show for a given author: their profile row if loaded,
  // otherwise (for the signed-in user) the floor held locally.
  const floorForUser = (userId) => {
    if (userId && profilesByUser[userId] != null) return profilesByUser[userId]
    if (user && userId === user.id && parseFloor(myFloor) != null) return parseFloor(myFloor)
    return null
  }
  // Gate: voting and commenting require a floor (in addition to sign-in).
  // hasFloor is derived from myFloor, which is loaded from the DB or
  // localStorage on sign-in, so a returning user with a saved floor is
  // never wrongly gated.
  const hasFloor = parseFloor(myFloor) != null
  const focusFloorInput = () => {
    const el = document.getElementById('my-floor-input')
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }) }
    setToast('Set your floor above the tier list first — then you can vote and comment.')
  }
  const loadMyFloor = async (u) => {
    if (!u) { setMyFloor(''); setFloorInput(''); setFloorSource(''); return }
    // Local copy first so the control shows something immediately.
    let local = null
    try { local = window.localStorage.getItem(FLOOR_STORAGE_KEY) } catch {}
    if (parseFloor(local) != null) { setMyFloor(local); setFloorInput(local); setFloorSource('local') }
    if (!supabase) return
    try {
      const { data, error } = await supabase.from('profiles').select('floor').eq('id', u.id).maybeSingle()
      if (error) return // floor column / table missing, or RLS: stay on the local copy
      if (data && parseFloor(data.floor) != null) {
        setMyFloor(String(data.floor)); setFloorInput(String(data.floor)); setFloorSource('db')
        try { window.localStorage.setItem(FLOOR_STORAGE_KEY, String(data.floor)) } catch {}
      } else if (parseFloor(local) != null) {
        // Floor was set locally before the floor column existed: push it up.
        await supabase.from('profiles').upsert({ id: u.id, floor: parseFloor(local), updated_at: new Date().toISOString() })
        setFloorSource('db')
      }
    } catch { /* keep the local copy */ }
  }
  const saveFloor = async () => {
    if (!user) { setToast('Sign in to set your floor.'); return }
    const n = parseFloor(floorInput)
    if (floorInput !== '' && n == null) { setToast('Floor must be a whole number of 1 or higher.'); return }
    setFloorSaving(true)
    setMyFloor(n == null ? '' : String(n))
    try { window.localStorage.setItem(FLOOR_STORAGE_KEY, n == null ? '' : String(n)) } catch {}
    if (n == null) { try { window.localStorage.removeItem(FLOOR_STORAGE_KEY) } catch {} }
    let savedToDb = false
    if (supabase) {
      try {
        const { error } = n == null
          ? await supabase.from('profiles').delete().eq('id', user.id)
          : await supabase.from('profiles').upsert({ id: user.id, floor: n, updated_at: new Date().toISOString() })
        savedToDb = !error
      } catch { savedToDb = false }
    }
    setFloorSource(savedToDb ? 'db' : (n == null ? '' : 'local'))
    setFloorSaving(false)
    setToast(n == null
      ? 'Your floor was cleared.'
      : savedToDb ? `Your floor is set to ${n}.` : `Floor ${n} saved on this device only — the floor column is not set up yet, so other visitors won't see it.`)
  }

  // Entries come ONLY from the bundled catalogue — the Supabase
  // `entries` table is never read (it is stale; see header comment).
  // Votes and descriptions are loaded independently from Supabase, so
  // a failure in one (e.g. votes denied by RLS) never wipes the other
  // or the roster. loadAll is also re-run after a vote/note write to
  // refresh the community data; entries stay bundled throughout.
  const loadAll = async () => {
    setLoading(true)
    setLoadError('')
    setEntries(bundledEntries)
    setDataSource('bundled')
    if (!supabase) {
      setLoading(false)
      return
    }
    let votesRes, descsRes, likesRes
    try { votesRes = await supabase.from('entry_votes').select('*') } catch (err) { votesRes = { error: err } }
    try { descsRes = await supabase.from('entry_descriptions').select('*').order('created_at', { ascending: false }) } catch (err) { descsRes = { error: err } }
    try { likesRes = await supabase.from('comment_likes').select('*') } catch (err) { likesRes = { error: err } }

    if (votesRes.error) setLoadError((prev) => prev || 'Votes: ' + (votesRes.error.message || 'could not reach the database'))
    else if (votesRes.data) setVotes(votesRes.data)
    if (descsRes.error) setLoadError((prev) => prev || 'Descriptions: ' + (descsRes.error.message || 'could not reach the database'))
    else if (descsRes.data) setDescriptions(descsRes.data)
    // Likes failing (table not created yet) is not fatal: show 0 and
    // disable the buttons; notes keep their newest-first order.
    if (likesRes.error) { setLikesAvailable(false); setCommentLikes([]) }
    else if (likesRes.data) { setLikesAvailable(true); setCommentLikes(likesRes.data) }
    setLoading(false)
  }
  useEffect(() => { loadAll() }, [user])
  useEffect(() => { if (user) loadMyFloor(user); else { setMyFloor(''); setFloorInput(''); setFloorSource('') } }, [user])
  // Load floors for the authors of the notes currently in view, in
  // one batched query. Profiles rows are keyed by `id` (= auth user id).
  // If the floor column does not exist yet this fails silently and no
  // badges are shown.
  useEffect(() => {
    const ids = [...new Set(descriptions.map((d) => d.user_id).filter(Boolean))]
    if (!supabase || !ids.length) { if (!ids.length) setProfilesByUser({}); return }
    let cancelled = false
    supabase.from('profiles').select('id,floor').in('id', ids).then(({ data, error }) => {
      if (cancelled || error || !data) return
      const map = {}
      data.forEach((row) => { if (parseFloor(row.floor) != null) map[row.id] = parseFloor(row.floor) })
      setProfilesByUser(map)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [descriptions])

  const voteCount = (entryId) => votes.filter((v) => v.entry_id === entryId).length
  const myVote = (entryId) => votes.find((v) => v.entry_id === entryId && user && v.user_id === user.id)
  const communityTier = (entryId) => {
    const list = votes.filter((v) => v.entry_id === entryId)
    if (!list.length) {
      // No community votes yet: fall back to the base tier from the user's
      // tier-list screenshots (catalogue.json `base_tier`, S-D only), else B.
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
  const hasHigherForm = (entry) =>
    entry.has_higher_form === true || HIGHER_FORM_SLUGS.includes(entry.id)

  // In the Legendary tab, the 6 Higher Form species appear twice:
  // once as their base form, once as a separate "HigherForm X" entry.
  // The same expansion applies in the mixed class view (below), so a
  // Higher Form shows up in its class whatever pet tab is active.
  const classView = classFilter !== 'all' && !ITEM_TABS.includes(tab)
  const visible = useMemo(() => {
    const expanded = (tab === 'legendary' || classView)
      ? entries.flatMap((entry) => entry.category === 'pet' && hasHigherForm(entry) && !entry.id.endsWith('-higher-form')
        ? [entry, { ...entry, id: `${entry.id}-higher-form`, name: `HigherForm ${entry.name}`, rarity: 'Uber', base_tier: HF_BASE_TIER[entry.id] || entry.base_tier || 'B', summary: `Higher Form of ${entry.name} — Uber variant, costs 16,000 Vivid Dust.`,
            // Higher Form art: cropped from the user's tier-list screenshot (35820_29_rtb7.png),
            // self-hosted at /items/hf-<slug>.png — NOT the base Stage V art.
            image_url: entry.higher_form_image_url || `/items/hf-${entry.id}.png`,
            // Higher Form shows its own kit, not the base kit (see HF_KITS above).
            passive: (entry.higher_form || HF_KITS[entry.id] || {}).passive || entry.passive,
            skills: (entry.higher_form || HF_KITS[entry.id] || {}).skills || entry.skills }]
        : [entry])
      : entries
    return expanded.filter((entry) => {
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
    if (ownedOnly && !owned.has(entry.id)) return false
    return entry.name.toLowerCase().includes(search.toLowerCase())
      && (tierFilter === 'all' || communityTier(entry.id) === tierFilter)
    })
  }, [entries, tab, search, tierFilter, rarityFilter, slotFilter, collectionFilter, classFilter, votes, user, owned, ownedOnly])

  const tierRows = TIERS.map((t) => ({ tier: t, entries: visible.filter((e) => communityTier(e.id) === t) }))
  // Full roster for the collection picker: base entries plus the 6
  // Higher Form entries (same synthetic ids as the tier board uses).
  const collectionEntries = useMemo(() => entries.flatMap((entry) =>
    entry.category === 'pet' && hasHigherForm(entry) && !entry.id.endsWith('-higher-form')
      ? [entry, { ...entry, id: `${entry.id}-higher-form`, name: `HigherForm ${entry.name}`, rarity: 'Uber',
          summary: `Higher Form of ${entry.name} — Uber variant, costs 16,000 Vivid Dust.`,
          image_url: entry.higher_form_image_url || `/items/hf-${entry.id}.png`,
          passive: (entry.higher_form || HF_KITS[entry.id] || {}).passive || entry.passive,
          skills: (entry.higher_form || HF_KITS[entry.id] || {}).skills || entry.skills }]
      : [entry]), [entries])
  const collectionFiltered = collectionEntries.filter((e) =>
    (collectionSection === 'pets' ? e.category === 'pet' : e.category === 'item') &&
    e.name.toLowerCase().includes(collectionSearch.toLowerCase()))
  const collectionGroups = collectionSection === 'pets'
    ? [{ label: 'Legendary pets', list: collectionFiltered.filter((e) => e.rarity === 'Legendary') },
       { label: 'Higher Forms', list: collectionFiltered.filter((e) => e.rarity === 'Uber') },
       { label: 'Epic & Rare pets', list: collectionFiltered.filter((e) => ['Epic', 'Rare'].includes(e.rarity)) }]
    : [{ label: 'Legendary & Uber items', list: collectionFiltered.filter((e) => ['Legendary', 'Uber'].includes(e.rarity)) },
       { label: 'Epic & Rare items', list: collectionFiltered.filter((e) => ['Epic', 'Rare'].includes(e.rarity)) }]
  const itemRarities = [...new Set(entries.filter((e) => e.category === 'item').map((e) => e.rarity).filter(Boolean))].sort()
  const itemSlots = [...new Set(entries.filter((e) => e.category === 'item').map((e) => e.item_slot).filter(Boolean))].sort()

  const handleAuth = async (ev) => {
    ev.preventDefault()
    if (!supabase) { setToast('Supabase is not configured in hosting yet.'); return }
    let data, error
    try {
      ;({ data, error } = authMode === 'signup'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password }))
    } catch (err) { setToast(err.message || 'Could not reach the sign-in service.'); return }
    if (error) { setToast(error.message); return }
    if (authMode === 'signup') setToast('Check your email to confirm your account.')
    else { setUser(data.user); setAuthOpen(false) }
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
    if (!hasFloor) { focusFloorInput(); return }
    if (!supabase) { dbUnavailable(); return }
    const existing = votes.find((v) => v.entry_id === entryId && v.user_id === user.id)
    let res
    try {
      res = existing
        ? await supabase.from('entry_votes').update({ tier }).eq('id', existing.id)
        : await supabase.from('entry_votes').insert({ entry_id: entryId, user_id: user.id, tier })
    } catch (err) { setToast('Could not save your vote: ' + (err.message || 'database unreachable')); return }
    if (res.error) { setToast('Could not save your vote: ' + res.error.message); return }
    await loadAll()
    setToast('Your community vote has been saved.')
  }

  const publishNote = async () => {
    if (!user) { setAuthOpen(true); return }
    if (!hasFloor) { focusFloorInput(); return }
    if (!descText.trim() || !selected) return
    if (!supabase) { dbUnavailable(); return }
    let error
    try {
      ;({ error } = await supabase.from('entry_descriptions').insert({ entry_id: selected.id, user_id: user.id, body: descText.trim() }))
    } catch (err) { setToast('Could not publish your note: ' + (err.message || 'database unreachable')); return }
    if (error) { setToast('Could not publish your note: ' + error.message); return }
    setDescText(''); await loadAll(); setToast('Your field note has been published.')
  }

  const saveEditedNote = async (desc) => {
    if (!hasFloor) { focusFloorInput(); return }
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


  // Comment likes: count, whether the signed-in user liked this note,
  // and the toggle. One like per user per comment (UNIQUE in the DB);
  // tapping again removes it. Same gate as voting/commenting: sign-in
  // + a floor set. Re-loads after the write so the sort order updates.
  const likeCount = (commentId) => commentLikes.filter((l) => l.comment_id === commentId).length
  const likedByMe = (commentId) => !!(user && commentLikes.some((l) => l.comment_id === commentId && l.user_id === user.id))
  const toggleLike = async (desc) => {
    if (!user) { setToast('Sign in to like a field note.'); setAuthOpen(true); return }
    if (!hasFloor) { focusFloorInput(); return }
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
      // Most likely the table does not exist yet (migration not run).
      if (/comment_likes|relation .* does not exist|42P01/i.test(error.message || '')) setLikesAvailable(false)
      setToast('Could not save your like: ' + (error.message || 'database unreachable')); return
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
    ? descriptions.filter((d) => d.entry_id === selected.id)
        .sort((a, b) => likeCount(b.id) - likeCount(a.id) || new Date(b.created_at || 0) - new Date(a.created_at || 0))
    : []
  const selectedMyVote = selected ? myVote(selected.id) : null

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">✳</span><span>VOIDPETS <small>FIELD GUIDE</small></span></a>
        <nav><a href="#tier-list">Tier list</a><a href="#about">About</a></nav>
        <div className="account-area">
          <button className="collection-btn" onClick={() => setCollectionOpen(true)} title="Pick the pets and items you own, then filter the tier list to just those">
            My Collection {ownedTotal > 0 && <span className="collection-count">{ownedTotal}</span>}
          </button>
          <button className="account-btn" onClick={() => user ? signOut() : setAuthOpen(true)}>
            {user ? 'Sign out' : 'Sign in'} <span>↗</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span /> THE COMMUNITY COMPENDIUM</div>
            <h1>Every feeling has<br /><em>a place in the wild.</em></h1>
            <p>A living field guide to Voidpets, shaped by the people who know them best. Explore the roster, compare community rankings, and add your own observations.</p>
            <div className="hero-actions">
              <a className="primary-btn" href="#tier-list">Explore the tiers <span>↓</span></a>
              <span className="roster-note">60 species · full Dungeon equipment index · community ranked</span>
            </div>
          </div>
          <div className="hero-art">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <div className="art-center"><span>✺</span><small>FIELD<br />NOTES<br />№ 001</small></div>
            <div className="floating-tag tag-a">VOL. 01 / PETS</div>
            <div className="floating-tag tag-b">A COMMUNITY ATLAS</div>
          </div>
        </section>

        <section className="stats-strip">
          <div><strong>60</strong><span>Known species</span></div>
          <div><strong>300</strong><span>Evolution forms</span></div>
          <div><strong>{entries.filter((e) => e.category === 'item').length}</strong><span>Catalogued items</span></div>
          <div><strong>6</strong><span>Higher Forms</span></div>
        </section>

        <section className="tier-section" id="tier-list">
          <div className="section-heading">
            <div>
              <div className="eyebrow">01 / THE INDEX</div>
              <h2>Community <em>rankings</em></h2>
              <p>Vote on what belongs at the top. Rankings grow with every voice.</p>
            </div>
            <div className="live-pill"><i /> COMMUNITY BOARD</div>
          </div>

          {user && (
            <label className={`floor-control${user && !hasFloor ? ' floor-needed' : ''}`} title="What floor are you on in Voidpet Dungeon? Set it to vote and comment.">
              <span>My floor</span>
              <input
                id="my-floor-input"
                type="number" min="1" inputMode="numeric"
                value={floorInput}
                onChange={(e) => setFloorInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveFloor() } }}
                onBlur={() => { if (floorInput !== myFloor) saveFloor() }}
                placeholder="—" aria-label="Your current floor in Voidpet Dungeon"
              />
              <button type="button" className="floor-save" onClick={saveFloor} disabled={floorSaving || floorInput === myFloor}>
                {floorSaving ? 'Saving…' : 'Save'}
              </button>
              {floorSource === 'local' && floorInput && <span className="floor-local-note" title="Saved on this device only until the floor column is set up">this device only</span>}
              {user && !hasFloor && <span className="floor-needed-note">Set to vote &amp; comment</span>}
            </label>
          )}

          <div className="section-switch" role="group" aria-label="Choose pets or items">
            <button
              type="button"
              className={section === 'pets' ? 'active' : ''}
              aria-pressed={section === 'pets'}
              onClick={() => switchSection('pets')}
            >
              <span>Pets</span><small>60 species · 6 Higher Forms</small>
            </button>
            <button
              type="button"
              className={section === 'items' ? 'active' : ''}
              aria-pressed={section === 'items'}
              onClick={() => switchSection('items')}
            >
              <span>Items</span><small>120 catalogued items</small>
            </button>
          </div>

          {section === 'pets' && (
            <div className="class-buttons" role="group" aria-label="Filter pets by class">
              <span>CLASS</span>
              {['all', 'tank', 'support', 'healer', 'attacker'].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={classFilter === c ? 'active' : ''}
                  aria-pressed={classFilter === c}
                  title={c === 'support' ? 'Support pets' : c === 'healer' ? 'Healer pets' : c === 'attacker' ? 'Fighter pets' : c === 'all' ? 'Show all pets' : 'Tank pets'}
                  onClick={() => setClassFilter(classFilter === c ? 'all' : c)}
                >
                  {c === 'all' ? 'All' : CLASS_LABELS[c]}
                </button>
              ))}
            </div>
          )}

          <div className="tabs">
            {tabs.map((t) => (
              <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => { setTab(t.id); setTierFilter('all'); setRarityFilter('all'); setSlotFilter('all'); setCollectionFilter('all'); if (ITEM_TABS.includes(t.id)) setClassFilter('all') }}>
                <span>{t.label}</span><small>{t.sub}</small>
              </button>
            ))}
          </div>

          <div className="toolbar">
            <label className="searchbox"><span>⌕</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the field guide..." />
            </label>
            <div className="filter-wrap"><span>SHOW</span>
              <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} aria-label="Filter by tier">
                <option value="all">All tiers</option>
                {TIERS.map((t) => <option key={t} value={t}>Tier {t}</option>)}
              </select>
            </div>
            {ITEM_TABS.includes(tab) && (
              <>
                <div className="filter-wrap"><span>COLLECTION</span>
                  <select value={collectionFilter} onChange={(e) => setCollectionFilter(e.target.value)} aria-label="Filter by collection">
                    <option value="all">All items</option>
                    <option value="dungeon">Dungeon equipment</option>
                    <option value="garden">Garden cosmetics</option>
                  </select>
                </div>
                <div className="filter-wrap"><span>RARITY</span>
                  <select value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value)} aria-label="Filter by rarity">
                    <option value="all">All rarities</option>
                    {itemRarities.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="filter-wrap"><span>SLOT</span>
                  <select value={slotFilter} onChange={(e) => setSlotFilter(e.target.value)} aria-label="Filter by equipment slot">
                    <option value="all">All slots</option>
                    {itemSlots.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </>
            )}
            <button type="button" className={ownedOnly ? 'owned-toggle active' : 'owned-toggle'} aria-pressed={ownedOnly}
              onClick={() => setOwnedOnly(!ownedOnly)} title="Show only the pets and items you own">
              {ownedOnly ? '✓ Only mine' : 'Only mine'}
            </button>
            <span className="result-count">{visible.length} ENTRIES</span>
          </div>

          {loading && <p className="muted">Loading the field guide…</p>}
          {!loading && classView && (
            <p className="muted">Showing all {CLASS_LABELS[classFilter]} pets — Legendary, Epic and Rare mixed, plus Higher Forms. Tap {CLASS_LABELS[classFilter]} again or All to go back to the rarity tabs.</p>
          )}
          {!loading && ownedOnly && (
            <p className="muted">Showing only what you own — {ownedPetCount} of 60 pets, {ownedItemCount} of 120 items{ownedHfCount ? `, ${ownedHfCount} of 6 Higher Forms` : ''}. <button type="button" className="text-btn inline" onClick={() => setOwnedOnly(false)}>Show everything</button> <button type="button" className="text-btn inline" onClick={() => setCollectionOpen(true)}>Edit my collection</button></p>
          )}
          {!loading && dataSource === 'bundled' && (
            <p className="muted">Roster, artwork, stats and skills come from the bundled catalogue. Community votes and field notes live in the database.</p>
          )}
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
                    <button key={entry.id} className={isOwned(entry.id) ? 'entry-chip owned' : 'entry-chip'} onClick={() => { setSelected(entry); setToast('') }}>
                      {isOwned(entry.id) && <span className="owned-mark" title="You own this">✓</span>}
                      {entry.image_url
                        ? <img className="chip-image" src={entry.image_url} alt={entry.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                        : <span className="chip-symbol">{entry.category === 'item' ? '✧' : '✿'}</span>}
                      <span>{entry.name}</span>
                      <small>{entry.rarity || communityTier(entry.id)} · {voteCount(entry.id)} votes</small>
                    </button>
                  )) : <span className="empty-tier">No entries in this tier yet — be the first to shape it.</span>}
                </div>
              </div>
            ))}
          </div>
          <p className="board-footnote">
            Tier placement reflects the community-wide vote plurality; your personal vote is editable at any time. Votes and descriptions are stored in the community database.
          </p>
        </section>

        <section className="contribute" id="about">
          <div>
            <div className="eyebrow">02 / YOUR FIELD NOTES</div>
            <h2>Know something<br /><em>we missed?</em></h2>
            <p>Every entry deserves more than a name. Add observations, explain an ability, or make the case for a different tier. The guide gets better when the community contributes.</p>
            <button className="light-btn" onClick={() => setAuthOpen(true)}>Join the community <span>↗</span></button>
          </div>
          <div className="contribute-stamp">OPEN<br />FIELD<br />NOTES<span>✳</span></div>
        </section>

        <section className="bug-report" id="report-bug">
          <div className="eyebrow">03 / REPORT A BUG</div>
          <h2>Something <em>not working?</em></h2>
          <p>Spotted a wrong stat, a broken image, a vote that would not save, or something else off? Tell us what happened and we will look into it.</p>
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
            <button type="submit" className="primary-btn full" disabled={bugSending}>{bugSending ? 'Sending…' : 'Submit bug report'}</button>
            <p className="bug-note">Submitting saves your report here and opens your email app with a prefilled message to voidlistcomm@gmail.com — just press send in your email app to deliver it. No sign-in needed.</p>
            {bugSent && <p className="bug-done">Thanks — your report was saved. If your email app opened, press send there to deliver it to voidlistcomm@gmail.com. If it did not open, you can email the details to voidlistcomm@gmail.com directly.</p>}
          </form>
        </section>
      </main>

      <footer>
        <a className="brand" href="#"><span className="brand-mark">✳</span><span>VOIDPETS <small>FIELD GUIDE</small></span></a>
        <span>Fan-made community project · Not affiliated with Voidpet</span>
        <span>BUILT TO GROW ↗</span>
      </footer>

      {toast && <div className="toast" onClick={() => setToast('')}>{toast} <b>×</b></div>}

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <div className="modal entry-modal" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setSelected(null)}>×</button>
            <div className="eyebrow">FIELD ENTRY / {selected.category.toUpperCase()}</div>
            {selected.image_url
              ? <img className="entry-image" src={selected.image_url} alt={selected.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />
              : <div className="entry-emblem">{selected.category === 'item' ? '✧' : '✿'}</div>}
            <h2>{selected.name}</h2>
            <p className="muted">{selected.summary || 'No official entry description has been added yet.'}</p>
            {selected.rarity && <p className="muted">Rarity: <b>{selected.rarity}</b></p>}
            <button type="button" className={isOwned(selected.id) ? 'own-toggle active' : 'own-toggle'} aria-pressed={isOwned(selected.id)} onClick={() => toggleOwned(selected.id)}>
              {isOwned(selected.id) ? '✓ I own this' : 'I own this'}
            </button>
            {hasHigherForm(selected) && selected.category === 'pet' && (
              <p className="muted">Higher Form available — Uber variant, {HIGHER_FORM_DUST.toLocaleString()} Vivid Dust.</p>
            )}
            <div className="detail-tags">
              {selected.rarity && <span>{selected.rarity}</span>}
              {selected.element && <span>{selected.element} type</span>}
              {selected.role && <span>{selected.role}</span>}
              {selected.item_slot && <span>{selected.item_slot}</span>}
            </div>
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
            {selected.stat_effects && <p className="muted"><b>Equipment effects:</b> {cleanStatEffects(selected.stat_effects)}</p>}
            {selected.passive && (
              <>
                <div className="detail-heading">PASSIVE ABILITY</div>
                <p className="muted">{selected.passive}</p>
              </>
            )}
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
            <p className="muted">Community votes: <b>{voteCount(selected.id)}</b> · Community tier: <b>{communityTier(selected.id)}</b>
              {selectedMyVote && <> · Your vote: <b>{selectedMyVote.tier}</b></>}
            </p>
            <div className="modal-rule" />
            <div className="field-label">COMMUNITY DESCRIPTIONS</div>
            {entryNotes.length ? entryNotes.map((d) => (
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
                    <p className="note-meta">by contributor {shortId(d.user_id)}{floorForUser(d.user_id) != null && <> · <span className="floor-badge">Floor {floorForUser(d.user_id)}</span></>}{d.created_at ? ` · ${fmtDate(d.created_at)}` : ''}{d.updated_at && d.updated_at !== d.created_at ? ' · edited' : ''}</p>
                    <div className="note-actions">
                      <button
                        type="button"
                        className={`like-btn${likedByMe(d.id) ? ' liked' : ''}`}
                        onClick={() => toggleLike(d)}
                        disabled={(!!user && !hasFloor) || !likesAvailable || !!liking[d.id]}
                        aria-pressed={likedByMe(d.id)}
                        title={!likesAvailable ? 'Comment likes are not set up yet' : user && !hasFloor ? 'Set your floor first to like' : !user ? 'Sign in to like this note' : likedByMe(d.id) ? 'Unlike this note' : 'Like this note'}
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
            )) : <p className="muted">No field notes yet — be the first to describe this entry.</p>}
            {user && hasFloor && (
              <>
                <label className="field-label" htmlFor="description">ADD A FIELD NOTE</label>
                <textarea id="description" value={descText} onChange={(e) => setDescText(e.target.value)} placeholder="Share what you know about this pet or item..." />
                <button className="primary-btn full" onClick={publishNote}>Publish field note ↗</button>
              </>
            )}
            {user && !hasFloor && (
              <>
                <label className="field-label" htmlFor="description">ADD A FIELD NOTE</label>
                <textarea id="description" value={descText} onChange={(e) => setDescText(e.target.value)} placeholder="Share what you know about this pet or item..." disabled />
                <button className="primary-btn full" onClick={focusFloorInput} disabled>Publish field note ↗</button>
                <p className="muted floor-gate-hint">Set your floor first to comment — <button type="button" className="text-btn inline" onClick={focusFloorInput}>add it above the tier list ↑</button></p>
              </>
            )}
            {!user && <p className="muted">Sign in to add a field note or vote.</p>}
            <div className="vote-label">CAST YOUR TIER VOTE</div>
            <div className="vote-buttons">
              {TIERS.map((t) => (
                <button key={t} style={{ background: TIER_COLORS[t], outline: selectedMyVote?.tier === t ? '3px solid #26372d' : 'none', outlineOffset: 1 }} onClick={() => castVote(selected.id, t)} disabled={!!user && !hasFloor} title={user && !hasFloor ? 'Set your floor first to vote' : `Vote ${t} tier`}>{t}</button>
              ))}
            </div>
            {user && !hasFloor && <p className="muted floor-gate-hint">Set your floor first to vote — <button type="button" className="text-btn inline" onClick={focusFloorInput}>add it above the tier list ↑</button></p>}
          </div>
        </div>
      )}

      {collectionOpen && (
        <div className="overlay" onClick={() => setCollectionOpen(false)}>
          <div className="modal collection-modal" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setCollectionOpen(false)}>×</button>
            <div className="eyebrow">YOUR ROSTER</div>
            <h2>My <em>Collection</em></h2>
            <p className="muted">Tick what you own, then turn on “Only mine” on the tier list to see the ranking based on what you have. Saved on this device — no sign-in needed.</p>
            <p className="muted"><b>You own {ownedPetCount} of 60 pets{ownedHfCount ? ` (${ownedHfCount} of 6 Higher Forms)` : ''} · {ownedItemCount} of 120 items.</b></p>
            <div className="section-switch collection-switch" role="group" aria-label="Choose pets or items in your collection">
              <button type="button" className={collectionSection === 'pets' ? 'active' : ''} aria-pressed={collectionSection === 'pets'} onClick={() => setCollectionSection('pets')}><span>Pets</span><small>{ownedPetCount} of 60 owned</small></button>
              <button type="button" className={collectionSection === 'items' ? 'active' : ''} aria-pressed={collectionSection === 'items'} onClick={() => setCollectionSection('items')}><span>Items</span><small>{ownedItemCount} of 120 owned</small></button>
            </div>
            <label className="searchbox collection-search"><span>⌕</span>
              <input value={collectionSearch} onChange={(e) => setCollectionSearch(e.target.value)} placeholder="Search your collection..." />
            </label>
            {collectionGroups.map((g) => g.list.length > 0 && (
              <div key={g.label}>
                <div className="collection-group-head">
                  <div className="detail-heading">{g.label.toUpperCase()} · {g.list.filter((e) => isOwned(e.id)).length} / {g.list.length} OWNED</div>
                  <button type="button" className="text-btn inline" onClick={() => toggleGroupOwned(g.list)}>
                    {g.list.every((e) => isOwned(e.id)) ? 'Deselect all' : 'Select all'}
                  </button>
                </div>
                <div className="collection-list">
                  {g.list.map((e) => (
                    <label key={e.id} className={isOwned(e.id) ? 'collection-row owned' : 'collection-row'}>
                      <input type="checkbox" checked={isOwned(e.id)} onChange={() => toggleOwned(e.id)} />
                      {e.image_url
                        ? <img src={e.image_url} alt={e.name} loading="lazy" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                        : <span className="chip-symbol">{e.category === 'item' ? '✧' : '✿'}</span>}
                      <span className="collection-name">{e.name}</span>
                      <small>{e.rarity}{e.role ? ` · ${e.role}` : ''}{e.item_slot ? ` · ${e.item_slot}` : ''} · Tier {communityTier(e.id)}</small>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {!collectionFiltered.length && <p className="muted">Nothing matches that search in this section.</p>}
            <div className="collection-actions">
              <button type="button" className="primary-btn" onClick={() => { setCollectionOpen(false); setOwnedOnly(true) }}>Show my ranking ↗</button>
              <button type="button" className="text-btn" onClick={() => { setOwned(new Set()); try { window.localStorage.removeItem(COLLECTION_STORAGE_KEY) } catch {} }}>Clear all</button>
            </div>
          </div>
        </div>
      )}

      {authOpen && (
        <div className="overlay" onClick={() => setAuthOpen(false)}>
          <form className="modal auth-modal" onSubmit={handleAuth} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setAuthOpen(false)}>×</button>
            <div className="eyebrow">BECOME A CONTRIBUTOR</div>
            <h2>Join the <em>field guide.</em></h2>
            <p className="muted">Sign in to vote, write descriptions, and help shape the community rankings.</p>
            {user && <p className="muted">Signed in as <b>{user.email}</b></p>}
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
    </div>
  )
}
