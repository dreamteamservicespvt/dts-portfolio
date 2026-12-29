import { createPublicKey, verify, type webcrypto } from 'node:crypto'

// Same public values as .env.production (not secrets).
const PROJECT = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'dts-review'
const KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
type Key = webcrypto.JsonWebKey & { kid: string }
let keys: { at: number; list: Key[] } | null = null

async function key(kid: string) {
  if (!keys || Date.now() - keys.at > 3_600_000 || !keys.list.some((k) => k.kid === kid)) {
    const r = await fetch(KEYS, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error('Google sign-in keys are not reachable')
    keys = { at: Date.now(), list: ((await r.json()) as { keys: Key[] }).keys }
  }
  return keys.list.find((k) => k.kid === kid)
}

const part = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Record<string, unknown>

/** The admin's email when the request carries a valid Firebase sign-in from the allowed list, else null. */
export async function adminEmail(req: Request): Promise<string | null> {
  const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1]
  const [h, p, sig] = (token ?? '').split('.')
  if (!h || !p || !sig) return null
  let head, c
  try {
    head = part(h)
    c = part(p)
  } catch {
    return null
  }
  if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null
  const jwk = await key(head.kid)
  if (!jwk || !verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(sig, 'base64url'))) return null
  const now = Date.now() / 1000
  if (c.aud !== PROJECT || c.iss !== `https://securetoken.google.com/${PROJECT}` || !c.sub || !(Number(c.exp) > now) || !(Number(c.iat) <= now + 60)) return null
  const allowed = (process.env.ADMIN_EMAILS || process.env.VITE_ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)
  const email = String(c.email ?? '').toLowerCase()
  return c.email_verified === true && allowed.includes(email) ? email : null
}
