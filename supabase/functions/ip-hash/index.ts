// ip-hash — Supabase Edge Function (Deno).
//
// Returns a salted SHA-256 hash of the CALLER's IP address, so the site
// can spot repeat abusers voting from one IP without ever storing a raw
// IP anywhere. The raw IP is read from the connection headers only —
// the request body is never inspected for an IP, so the function cannot
// be used to hash anyone else's address.
//
// Salt: the IP_HASH_SALT Edge Function secret (Dashboard > Edge
// Functions > Secrets). It is NEVER in the repo or the browser bundle.
// If the salt ever changes, old hashes become incomparable with new
// ones — rotate only knowing that history resets.
//
// Auth: keep "Verify JWT" ON (the default). The anon key in the browser
// bundle is enough to call it, and a caller can only ever get a hash of
// their own IP, so there is nothing useful for an attacker here.
//
// Deploy: Supabase Dashboard > Edge Functions > Create function (name
// "ip-hash") and paste this file, or `supabase functions deploy ip-hash`
// from a machine with the CLI + access token. Then set the IP_HASH_SALT
// secret. See supabase/IP_HASH_DEPLOY.md for the full steps and the
// required order (migration first, function second, client code last).

const SITE_ORIGIN = 'https://www.voidpetstierlist.com'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': SITE_ORIGIN,
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })

// Edge Functions sit behind the Supabase proxy: the real client IP is
// the first entry of x-forwarded-for.
function clientIp(req: Request): string | null {
  const xff = req.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return (
    req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? null
  )
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(input),
  )
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }
  if (req.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405)
  }
  const salt = Deno.env.get('IP_HASH_SALT')
  if (!salt) {
    // Secret not set yet — the client treats this as "no hash" and
    // saves the vote/note anyway (ip_hash null). Never block voting.
    return json({ error: 'IP_HASH_SALT is not set' }, 500)
  }
  const ip = clientIp(req)
  if (!ip) {
    return json({ error: 'could not determine client IP' }, 400)
  }
  // The ':' separator keeps salt and IP unambiguous in the hashed input.
  const ip_hash = await sha256Hex(`${salt}:${ip}`)
  return json({ ip_hash })
})
