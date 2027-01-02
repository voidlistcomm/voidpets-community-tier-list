// Ask the ip-hash Edge Function for a salted hash of this visitor's IP.
//
// The raw IP is never sent to, or stored by, the site: the function
// hashes the connection IP server-side and returns only the hash.
// Any failure (function not deployed yet, secret not set, network
// error) means "no hash" — callers must save the vote/note anyway
// with ip_hash omitted, never block on IP logging.
//
// The hash is cached per page load: one lookup covers a vote and a
// note in the same session. It is NOT persisted — a fresh lookup each
// visit keeps the stored hash current if the visitor's IP changed.
import { supabase } from './supabase'

let cachedIpHash = null
let lookupDone = false

export async function getIpHash() {
  if (lookupDone) return cachedIpHash
  lookupDone = true
  if (!supabase) return null
  try {
    const { data, error } = await supabase.functions.invoke('ip-hash', {
      method: 'POST',
      body: {},
    })
    if (error || !data || typeof data.ip_hash !== 'string') return null
    cachedIpHash = data.ip_hash
    return cachedIpHash
  } catch {
    return null
  }
}
