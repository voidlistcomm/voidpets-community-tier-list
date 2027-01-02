// vote-fraud.js — v1 detection model for the Voidpets Community Tier List.
// Pure ES module, no imports. Shared by two callers:
//   - the admin dashboard (App.jsx) — runs the scan live on the data it loads
//   - the standalone scanner (detection/vote-fraud-scan.mjs) — same logic, CLI report
// Keep the thresholds and the signal logic identical in both; this file is the
// single source of truth. Nothing here auto-bans — it only flags accounts for
// manual review.
//
// Signals (calibrated Jan 2, 2027 against the live data — see NOTES below):
//   FLOOR_IMPOSSIBLE  (HIGH)  floor above FLOOR_CAP — no legit floor is near it.
//   SAME_TIER         (HIGH)  >90% of votes at one tier, with >=10 votes.
//   VELOCITY          (MED)   >100 votes in any 60-minute window.
//   NEW_ACCOUNT_BURST (MED)   first vote within 1h of profile creation AND >20 votes in first 24h.
//   COPYCAT           (HIGH)  two accounts with near-identical vote sets (Jaccard > 0.9, >=10 votes each).
//   REPORTED          (MED)   >=2 reported descriptions, or any hidden description.
//   NO_FLOOR_HEAVY    (LOW)   no floor set and >20 votes (weak, informational only).
//
// Scoring: HIGH = 5, MED = 3, LOW = 1. Flagged if score >= 5.
// An account is only listed as FLAGGED when it trips at least one HIGH signal
// or two MEDIUM signals. LOW signals alone never flag.
//
// NOTES (calibration, Jan 2, 2027 — 310 votes, 16 profiles, 9 floors 2226–6600):
// - Velocity alone is NOT a bot signal here: halica_'s 64 legit votes were posted
//   in about an hour (max 64/hr) and Spaceranger hit 58/hr. Threshold is set at
//   100/hr, above both, so neither trips it.
// - Profile created_at is NOT a reliable account age: Spaceranger and Voidling-7812
//   have created_at AFTER their first vote (auto-created profiles). The age signal
//   only fires when created_at <= first vote; otherwise it is skipped, not flagged.
// - Same-tier max among real users is 56% (9 votes). 90% is far above that.
// - No copycat pair above Jaccard 0.5 exists among accounts with >=10 votes.
// - The Dec 20 fake account (floor 125554, no votes) was deleted before this scan
//   existed; a floor that absurd trips FLOOR_IMPOSSIBLE on sight.

// ---- Tunable thresholds (change these, not the logic below) ----
export const FRAUD_THRESHOLDS = {
  FLOOR_CAP: 10000,        // floors above this are impossible
  SAME_TIER_MIN_VOTES: 10, // need at least this many votes to judge concentration
  SAME_TIER_FRAC: 0.9,     // >90% of votes at one tier
  VELOCITY_WINDOW_MS: 60 * 60 * 1000, // 60 minutes
  VELOCITY_MAX: 100,       // >100 votes inside any 60-min window
  NEW_ACCOUNT_HOURS: 1,    // first vote within 1h of profile creation
  NEW_ACCOUNT_DAY_VOTES: 20, // ...and >20 votes in the first 24h
  COPYCAT_MIN_VOTES: 10,
  COPYCAT_JACCARD: 0.9,
  NO_FLOOR_HEAVY_VOTES: 20,
  FLAG_SCORE: 5,
}

const POINTS = { HIGH: 5, MED: 3, LOW: 1 }

const ts = (s) => new Date(s).getTime()
const fmtDate = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')

function maxInWindow(times, windowMs) {
  let best = 0
  for (let i = 0; i < times.length; i++) {
    let j = i
    while (j < times.length && times[j] - times[i] <= windowMs) j++
    best = Math.max(best, j - i)
  }
  return best
}

function jaccard(a, b) {
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  const union = a.size + b.size - inter
  return union ? inter / union : 0
}

// scanVoteFraud({ profiles, votes, descriptions }) ->
//   { flagged, watched, all_accounts, totals, copycat_pairs, thresholds, no_vote_profiles }
// profiles: [{ id, username, display_name, is_admin, is_moderator, floor, created_at }]
// votes: [{ entry_id, user_id, tier, created_at }]
// descriptions: [{ user_id, reported, hidden }]
export function scanVoteFraud({ profiles, votes, descriptions }) {
  const T = FRAUD_THRESHOLDS
  const profById = new Map(profiles.map((p) => [p.id, p]))
  const votesByUser = new Map()
  for (const v of votes) {
    if (!votesByUser.has(v.user_id)) votesByUser.set(v.user_id, [])
    votesByUser.get(v.user_id).push(v)
  }
  const descsByUser = new Map()
  for (const d of descriptions) {
    if (!descsByUser.has(d.user_id)) descsByUser.set(d.user_id, [])
    descsByUser.get(d.user_id).push(d)
  }

  const accounts = []
  for (const [uid, vs] of votesByUser) {
    const p = profById.get(uid) || {}
    const name = p.username || p.display_name || uid.slice(0, 8)
    const times = vs.map((v) => ts(v.created_at)).sort((a, b) => a - b)
    const tiers = {}
    for (const v of vs) tiers[v.tier] = (tiers[v.tier] || 0) + 1
    const topTier = Object.entries(tiers).sort((a, b) => b[1] - a[1])[0]
    const topFrac = topTier ? topTier[1] / vs.length : 0
    const maxHr = maxInWindow(times, T.VELOCITY_WINDOW_MS)
    const dayMs = 24 * 60 * 60 * 1000
    const firstDay = times.filter((t) => t - times[0] <= dayMs).length
    const createdMs = p.created_at ? ts(p.created_at) : null
    // Profile created_at is unreliable (auto-created profiles can postdate the
    // first vote). Only use it when it is at or before the first vote.
    const ageAtFirstH = createdMs !== null && createdMs <= times[0]
      ? (times[0] - createdMs) / 3600000
      : null
    const descs = descsByUser.get(uid) || []
    const reported = descs.filter((d) => d.reported).length
    const hidden = descs.filter((d) => d.hidden).length

    const signals = []
    const add = (sev, code, detail) => signals.push({ severity: sev, code, detail, points: POINTS[sev] })

    if (p.floor !== null && p.floor !== undefined && p.floor > T.FLOOR_CAP) {
      add('HIGH', 'FLOOR_IMPOSSIBLE', `floor ${p.floor} is above the ${T.FLOOR_CAP} cap`)
    }
    if (vs.length >= T.SAME_TIER_MIN_VOTES && topFrac > T.SAME_TIER_FRAC) {
      add('HIGH', 'SAME_TIER', `${topTier[1]}/${vs.length} votes (${Math.round(topFrac * 100)}%) at tier ${topTier[0]}`)
    }
    if (maxHr > T.VELOCITY_MAX) {
      add('MED', 'VELOCITY', `${maxHr} votes inside a 60-minute window`)
    }
    if (ageAtFirstH !== null && ageAtFirstH <= T.NEW_ACCOUNT_HOURS && firstDay > T.NEW_ACCOUNT_DAY_VOTES) {
      add('MED', 'NEW_ACCOUNT_BURST', `first vote ${ageAtFirstH.toFixed(1)}h after signup, ${firstDay} votes in first 24h`)
    }
    if (reported >= 2 || hidden > 0) {
      add('MED', 'REPORTED', `${reported} reported, ${hidden} hidden descriptions`)
    }
    if ((p.floor === null || p.floor === undefined) && vs.length > T.NO_FLOOR_HEAVY_VOTES) {
      add('LOW', 'NO_FLOOR_HEAVY', `no floor set, ${vs.length} votes`)
    }

    accounts.push({
      user_id: uid, name, floor: p.floor ?? null,
      is_admin: !!p.is_admin, is_moderator: !!p.is_moderator,
      votes: vs.length, top_tier: topTier ? topTier[0] : null,
      top_frac: +topFrac.toFixed(2), max_per_hour: maxHr,
      first_vote: fmtDate(times[0]), last_vote: fmtDate(times[times.length - 1]),
      age_at_first_h: ageAtFirstH === null ? null : +ageAtFirstH.toFixed(1),
      descriptions: descs.length, reported, hidden,
      signals, score: signals.reduce((s, x) => s + x.points, 0),
    })
  }

  // Copycat: near-identical vote sets between accounts with enough votes.
  const sets = new Map()
  for (const a of accounts) {
    if (a.votes < T.COPYCAT_MIN_VOTES) continue
    sets.set(a.user_id, new Set(votesByUser.get(a.user_id).map((v) => `${v.entry_id}|${v.tier}`)))
  }
  const ids = [...sets.keys()]
  const copycatPairs = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const jac = jaccard(sets.get(ids[i]), sets.get(ids[j]))
      if (jac > T.COPYCAT_JACCARD) {
        copycatPairs.push({ a: ids[i], b: ids[j], jaccard: +jac.toFixed(2) })
        for (const uid of [ids[i], ids[j]]) {
          const acc = accounts.find((x) => x.user_id === uid)
          const other = accounts.find((x) => x.user_id === (uid === ids[i] ? ids[j] : ids[i]))
          acc.signals.push({ severity: 'HIGH', code: 'COPYCAT', detail: `vote set ${Math.round(jac * 100)}% identical to ${other.name}`, points: POINTS.HIGH })
          acc.score += POINTS.HIGH
        }
      }
    }
  }

  // Accounts with a profile but no votes (floor-only, or idle).
  const votedIds = new Set(votesByUser.keys())
  const noVoteProfiles = profiles.filter((p) => !votedIds.has(p.id))

  const flagged = accounts
    .filter((a) => a.score >= T.FLAG_SCORE)
    .sort((a, b) => b.score - a.score || b.votes - a.votes)
  const watched = accounts
    .filter((a) => a.score > 0 && a.score < T.FLAG_SCORE)
    .sort((a, b) => b.score - a.score)

  return {
    flagged,
    watched,
    all_accounts: accounts.sort((a, b) => b.votes - a.votes),
    totals: {
      profiles: profiles.length,
      voting_accounts: accounts.length,
      votes: votes.length,
      descriptions: descriptions.length,
      profiles_with_floor: profiles.filter((p) => p.floor !== null && p.floor !== undefined).length,
      max_floor: Math.max(...profiles.map((p) => p.floor).filter((f) => f !== null && f !== undefined), 0),
      flagged: flagged.length,
      watched: watched.length,
    },
    copycat_pairs: copycatPairs,
    thresholds: { ...T },
    no_vote_profiles: noVoteProfiles.map((p) => ({ user_id: p.id, name: p.username || p.display_name, floor: p.floor ?? null, created_at: p.created_at })),
  }
}
