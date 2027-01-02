# Hashed IP logging — deploy guide

Allen decided Jan 2, 2027: start storing IPs going forward so repeat
abusers from one IP can be spotted, but **raw IPs must never be stored**
— only a salted hash. The site is a static SPA with no backend server,
so the hashing happens in a Supabase Edge Function.

## What exists already (written, NOT deployed)

- `supabase/functions/ip-hash/index.ts` — the Edge Function. Reads the
  caller IP from `x-forwarded-for`, hashes it SHA-256 with the
  `IP_HASH_SALT` secret, returns `{ ip_hash }`. Never reads an IP from
  the request body, so it cannot hash anyone else's address.
- `supabase/migrations/20270102_add_ip_hash.sql` — adds nullable
  `ip_hash text` to `entry_votes` and `entry_descriptions`, plus column
  grants and indexes for the follow-up SHARED_IP signal.
- `src/lib/ip-hash.js` — client helper `getIpHash()`. Calls the function,
  caches the hash per page load, returns `null` on ANY failure. The
  vote/note must still save when it returns null.

## Required order (mandatory)

1. **Run the migration** (SQL Editor) — FIRST.
2. **Deploy the Edge Function + set the secret** — SECOND.
3. **Apply the App.jsx patch + deploy the client** — LAST.

If the client sends `ip_hash` before the column exists, the insert
fails with "column does not exist" and the vote is LOST. The client
only falls back when the *hash lookup* fails, not when the insert
fails. Migration first, no exceptions.

## Step 1 — Run the migration

Supabase Dashboard > SQL Editor > New query, paste
`supabase/migrations/20270102_add_ip_hash.sql` in full, Run. The file
ends with a sanity check — expect two rows, both `text`.

## Step 2 — Deploy the Edge Function (Dashboard)

There is no Supabase CLI or access token on the dev VM, so this step
is Dashboard-only:

1. Dashboard > Edge Functions > **Create a new function**, name
   `ip-hash`.
2. Paste the contents of `supabase/functions/ip-hash/index.ts` as the
   function code, Deploy.
3. Dashboard > Edge Functions > **Secrets** (or Settings > Edge
   Functions) > add secret `IP_HASH_SALT` = a long random string
   (e.g. 32+ characters from a password generator). **Do not put this
   value in the repo, the bundle, or any chat message.** If it ever
   changes, old hashes become incomparable with new ones — rotate only
   knowing the history resets.
4. Leave **Verify JWT** ON (the default). The anon key in the browser
   bundle is enough to call the function, and a caller can only ever
   get a hash of their own IP.
5. Verify it works — in the Dashboard function page, or with curl
   (replace `YOUR_ANON_KEY` with the publishable key):
   ```
   curl -X POST https://ewcqmkjkvborcvsryyxk.supabase.co/functions/v1/ip-hash \
     -H "Authorization: Bearer YOUR_ANON_KEY" \
     -H "apikey: YOUR_ANON_KEY" \
     -H "Content-Type: application/json" -d '{}'
   ```
   Expect `{"ip_hash":"<64 hex chars>"}`. Call it twice from the same
   network — the hash must be identical both times. A `500` with
   "IP_HASH_SALT is not set" means step 3 above was missed.

## Step 3 — Apply the App.jsx patch, then build + push

Apply this patch to `src/App.jsx` (line numbers are for the live
commit 13ea4faf; `src/lib/vote-fraud.js` is untouched):

```diff
 --- a/src/App.jsx
 +++ b/src/App.jsx
 @@ -7,6 +7,7 @@
  import { getOrCreateSessionId, mergeActivity, aggregateVisits, mergeUserActivity, matchReportsByEmail, compressActivity } from './lib/admin-dashboard'
  import { scanVoteFraud } from './lib/vote-fraud'
 +import { getIpHash } from './lib/ip-hash'
  import catalogue from './data/catalogue.json'
  import itemInteractions from './data/item-interactions.json'
 @@ -2458,7 +2459,13 @@
        // Upsert on (entry_id, user_id): a repeat tap for the same entry
        // updates the vote instead of tripping the one-vote-per-user
        // unique constraint with a raw database error.
        const voteTable = boardMode === 'sub1k' ? 'sub1k_votes' : 'entry_votes'
 -      const { error } = await supabase.from(voteTable).upsert({ entry_id: entryId, user_id: user.id, tier }, { onConflict: 'entry_id,user_id' })
 +      // Hashed IP for abuse-spotting — entry_votes only (sub1k_votes
 +      // has no ip_hash column). A failed lookup must never block the
 +      // vote: ip_hash is omitted, the stored hash (if any) is kept.
 +      const ipHash = voteTable === 'entry_votes' ? await getIpHash() : null
 +      const voteRow = { entry_id: entryId, user_id: user.id, tier }
 +      if (ipHash) voteRow.ip_hash = ipHash
 +      const { error } = await supabase.from(voteTable).upsert(voteRow, { onConflict: 'entry_id,user_id' })
        if (error) throw error
        await loadAll()
        setToast(boardMode === 'sub1k' ? 'Your Sub 1K vote has been saved.' : 'Your community vote has been saved.')
 @@ -2476,7 +2483,10 @@
      let error
      try {
 -      ;({ error } = await supabase.from('entry_descriptions').insert({ entry_id: selected.id, user_id: user.id, body: descText.trim() }))
 +      const ipHash = await getIpHash()
 +      const noteRow = { entry_id: selected.id, user_id: user.id, body: descText.trim() }
 +      if (ipHash) noteRow.ip_hash = ipHash
 +      ;({ error } = await supabase.from('entry_descriptions').insert(noteRow))
      } catch (err) { setToast('Could not publish your note: ' + (err.message || 'database unreachable')); return }
```

Then, as usual: build with the Supabase env vars, verify the bundle
contains `entry_votes`, jsdom-check (0 errors), push via `github
push-files --owner voidlistcomm --repo voidpets-community-tier-list
--branch main --account efb9e3906f7142d9937ffc9521989414`, verify the
live bundle via curl.

## Step 4 — Verify live (after the client deploy)

1. Vote on an entry as Spaceranger, then in the SQL Editor:
   `select entry_id, tier, ip_hash from entry_votes order by created_at desc limit 1;`
   — `ip_hash` should be a 64-char hex string, never an IP.
2. Post a field note, same check on `entry_descriptions`.
3. Confirm an old vote still shows `ip_hash` NULL (backfill is NOT
   wanted — history stays hash-free).

## Follow-ups (not this change)

- **SHARED_IP signal** in `src/lib/vote-fraud.js`: flag accounts whose
  `ip_hash` matches other accounts voting the same tier on many
  entries. Needs `ip_hash` added to the fraud queries' selects in
  `loadAdminDashboard` (they currently select a fixed column list).
  Only worth building once real hash data exists.
- **sub1k_votes**: the Sub 1K board has no `ip_hash` column and the
  patch deliberately skips it. Add the column + include the hash in the
  upsert if Sub 1K abuse-spotting is wanted.
- **Read access**: `ip_hash` is readable via the anon key like every
  other vote column (public-read policies). Acceptable — a salted
  SHA-256 hash cannot be reversed to an IP without the secret — but if
  that ever becomes a concern, the fix is a view/column restriction,
  not a client change.
