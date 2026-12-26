// Admin dashboard helpers (Dec 19, 2026) — pure logic, unit-tested in
// Node. The dashboard itself lives in the admin-only Account tab
// section of App.jsx; these helpers merge the activity feed and
// aggregate the anonymous page-view log. Nothing here touches the
// network or the DOM (except getOrCreateSessionId, which uses
// localStorage and is guarded for non-browser use).

// Anonymous session id for page-view logging: a random uuid stored in
// localStorage. No personal data, no IP, no user id — it only exists
// so repeat loads from the same browser count as one session.
export const SESSION_STORAGE_KEY = 'voidpets-session-id'
export const getOrCreateSessionId = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    let id = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!id) {
      id = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.floor(Math.random() * 1e9)}`
      window.localStorage.setItem(SESSION_STORAGE_KEY, id)
    }
    return id
  } catch { return null }
}

// Display name for an entry id in the activity feed. Support-form and
// Higher Form ids are synthetic (`<slug>-support`, `<slug>-higher-form`)
// and are not in the catalogue map, so fall back to the base pet.
export const entryDisplayName = (entryId, entryMap) => {
  if (!entryId) return 'an entry'
  if (entryMap[entryId]) return entryMap[entryId]
  if (entryId.endsWith('-higher-form')) {
    const base = entryMap[entryId.replace(/-higher-form$/, '')]
    return base ? `HigherForm ${base}` : 'a Higher Form'
  }
  if (entryId.endsWith('-support')) {
    const base = entryMap[entryId.replace(/-support$/, '')]
    return base ? `${base} (Support)` : 'a Support form'
  }
  return entryId
}

const trunc = (s, n = 80) => {
  const t = String(s || '').trim().replace(/\s+/g, ' ')
  if (!t) return ''
  return t.length > n ? `${t.slice(0, n)}…` : t
}

// Merge votes, comments, likes, bug reports and new accounts into one
// feed, newest first, capped at 30. `profileNames` maps user id ->
// display name (or null); `commentById` maps comment id -> the
// description row ({ entry_id, user_id }). Unknown users degrade to
// "Someone" / "a new account" instead of breaking the feed.
export const mergeActivity = ({ votes = [], comments = [], likes = [], reports = [], accounts = [], entryMap = {}, profileNames = {}, commentById = {} }) => {
  const items = []
  votes.forEach((v) => {
    if (!v || !v.created_at) return
    const who = profileNames[v.user_id] || 'Someone'
    items.push({
      key: `vote-${v.id}`,
      kind: 'vote',
      who,
      tier: v.tier || '?',
      at: new Date(v.created_at).getTime(),
      title: `${who} voted ${v.tier || '?'} on ${entryDisplayName(v.entry_id, entryMap)}`,
      detail: '',
    })
  })
  comments.forEach((c) => {
    if (!c || !c.created_at) return
    const who = profileNames[c.user_id] || 'Someone'
    items.push({
      key: `comment-${c.id}`,
      kind: 'comment',
      who,
      at: new Date(c.created_at).getTime(),
      title: `${who} commented on ${entryDisplayName(c.entry_id, entryMap)}`,
      detail: trunc(c.body),
    })
  })
  likes.forEach((l) => {
    if (!l || !l.created_at) return
    const who = profileNames[l.user_id] || 'Someone'
    const c = commentById[l.comment_id]
    const onWhat = c
      ? `${entryDisplayName(c.entry_id, entryMap)}${profileNames[c.user_id] ? ` — ${profileNames[c.user_id]}’s note` : ''}`
      : 'a field note'
    items.push({
      key: `like-${l.id}`,
      kind: 'like',
      who,
      at: new Date(l.created_at).getTime(),
      title: `${who} liked a note on ${onWhat}`,
      detail: '',
    })
  })
  reports.forEach((r) => {
    if (!r || !r.created_at) return
    items.push({
      key: `report-${r.id}`,
      kind: 'report',
      who: null,
      at: new Date(r.created_at).getTime(),
      title: `Bug report${r.page ? ` on ${r.page}` : ''}`,
      detail: trunc(r.message),
    })
  })
  accounts.forEach((a) => {
    if (!a || !a.created_at) return
    const name = profileNames[a.id]
    items.push({
      key: `account-${a.id}`,
      kind: 'account',
      who: name || null,
      at: new Date(a.created_at).getTime(),
      title: name ? `${name} joined` : 'A new account joined',
      detail: '',
    })
  })
  items.sort((a, b) => (b.at || 0) - (a.at || 0))
  return items.slice(0, 30)
}

// Compress a newest-first feed: consecutive items with the same kind
// and actor collapse into one group (tier counts kept for votes).
// Non-consecutive repeats stay separate, so time order is preserved.
export const compressActivity = (items) => {
  const groups = []
  for (const it of items || []) {
    const last = groups[groups.length - 1]
    if (last && last.kind === it.kind && (last.who || null) === (it.who || null)) {
      last.items.push(it)
      if (it.tier) last.tiers[it.tier] = (last.tiers[it.tier] || 0) + 1
      last.at = Math.max(last.at || 0, it.at || 0)
    } else {
      groups.push({ key: `g-${it.key}`, kind: it.kind, who: it.who || null, at: it.at || 0, items: [it], tiers: it.tier ? { [it.tier]: 1 } : {} })
    }
  }
  return groups
}

// --- Per-account drill-down (Dec 19, 2026) --------------------------
// Merge one user's votes, comments, likes and bug reports into
// grouped sections, newest first. `commentById` maps comment id -> the
// description row ({ entry_id, user_id }). Bug reports are matched by
// email only (they carry no user id) — see matchReportsByEmail.
export const mergeUserActivity = ({ votes = [], comments = [], likes = [], reports = [], entryMap = {}, profileNames = {}, commentById = {} }) => {
  const ts = (v) => {
    const t = new Date(v || 0).getTime()
    return Number.isNaN(t) ? 0 : t
  }
  const byNewest = (a, b) => (b.at || 0) - (a.at || 0)
  const voteItems = (votes || []).filter((v) => v && v.created_at).map((v) => ({
    key: `vote-${v.id}`,
    kind: 'vote',
    at: ts(v.created_at),
    title: `Voted ${v.tier || '?'} on ${entryDisplayName(v.entry_id, entryMap)}`,
    detail: '',
    entryId: v.entry_id || null,
  })).sort(byNewest)
  const commentItems = (comments || []).filter((c) => c && c.created_at).map((c) => ({
    key: `comment-${c.id}`,
    kind: 'comment',
    at: ts(c.created_at),
    title: `Commented on ${entryDisplayName(c.entry_id, entryMap)}`,
    detail: trunc(c.body, 200),
    full: String(c.body || ''),
    entryId: c.entry_id || null,
  })).sort(byNewest)
  const likeItems = (likes || []).filter((l) => l && l.created_at).map((l) => {
    const c = commentById[l.comment_id]
    const onWhat = c
      ? `${entryDisplayName(c.entry_id, entryMap)}${profileNames[c.user_id] ? ` — ${profileNames[c.user_id]}’s note` : ''}`
      : 'a field note'
    return {
      key: `like-${l.id}`,
      kind: 'like',
      at: ts(l.created_at),
      title: `Liked a note on ${onWhat}`,
      detail: '',
      entryId: c ? c.entry_id : null,
    }
  }).sort(byNewest)
  const reportItems = (reports || []).filter((r) => r && r.created_at).map((r) => ({
    key: `report-${r.id}`,
    kind: 'report',
    at: ts(r.created_at),
    title: `Bug report${r.page ? ` on ${r.page}` : ''} — ${r.status || 'open'}`,
    detail: trunc(r.message, 200),
    full: String(r.message || ''),
    entryId: null,
  })).sort(byNewest)
  const all = [...voteItems, ...commentItems, ...likeItems, ...reportItems].sort(byNewest)
  return {
    votes: voteItems,
    comments: commentItems,
    likes: likeItems,
    reports: reportItems,
    all,
    counts: {
      votes: voteItems.length,
      comments: commentItems.length,
      likes: likeItems.length,
      reports: reportItems.length,
      total: all.length,
    },
  }
}

// Bug reports carry no user id — only a free-text name and email.
// Match them to an account by email (case-insensitive, trimmed).
// Returns [] when no email is given, so nothing is ever matched on a
// name alone.
export const matchReportsByEmail = (reports = [], email) => {
  const want = String(email || '').trim().toLowerCase()
  if (!want) return []
  return (reports || []).filter((r) => r && String(r.email || '').trim().toLowerCase() === want)
}

// and a per-day table for the last 14 days. `now` defaults to the
// current time; pass it in tests for stable dates. All day boundaries
// are local time, matching how the admin reads the dates.
export const aggregateVisits = (rows = [], now = new Date()) => {
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const dayLabel = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const sevenAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const fourteenAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  const days = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    days.push({ key: dayKey(d), label: dayLabel(d), views: 0, sessions: new Set() })
  }
  const byKey = {}
  days.forEach((d) => { byKey[d.key] = d })

  let today = 0
  let last7 = 0
  const uniqToday = new Set()
  const uniq7 = new Set()
  const uniq14 = new Set()
  ;(rows || []).forEach((r) => {
    if (!r || !r.visited_at) return
    const at = new Date(r.visited_at)
    if (Number.isNaN(at.getTime())) return
    if (at >= startOfToday) { today += 1; if (r.session_id) uniqToday.add(r.session_id) }
    if (at >= sevenAgo) { last7 += 1; if (r.session_id) uniq7.add(r.session_id) }
    if (at >= fourteenAgo && r.session_id) uniq14.add(r.session_id)
    const bucket = byKey[dayKey(at)]
    if (bucket) {
      bucket.views += 1
      if (r.session_id) bucket.sessions.add(r.session_id)
    }
  })
  return {
    today,
    last7,
    all: (rows || []).length,
    uniqueToday: uniqToday.size,
    unique7: uniq7.size,
    unique14: uniq14.size,
    byDay: days.map((d) => ({ date: d.key, label: d.label, views: d.views, unique: d.sessions.size })),
  }
}
