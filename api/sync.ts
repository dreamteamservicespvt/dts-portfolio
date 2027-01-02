import { adminEmail } from './_lib/auth.js'
import { configured, drive, json } from './_lib/drive.js'

// /admin > Videos: status, day (the videos of one day), step (moves a running sync along while the page is open), set (hide, show, change type or festival).
// Runs start by themselves at 2 PM (scripts/drive-sync/Code.gs `daily`).
export const maxDuration = 60

const ACTIONS = ['status', 'day', 'step', 'set']

export async function POST(req: Request) {
  try {
    if (!configured()) return json({ error: 'setup' }, 503)
    if (!(await adminEmail(req))) return json({ error: 'Please sign in again with the admin account.' }, 401)
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    if (!ACTIONS.includes(String(b.action))) return json({ error: 'unknown action' }, 400)
    const s = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).slice(0, 120) : undefined)
    return json(await drive({ action: b.action, what: s('what'), day: s('day'), id: s('id'), src: s('src'), category: s('category'), festival: s('festival'), price: s('price'), language: s('language') }))
  } catch (e) {
    return json({ error: (e as Error).message }, 502)
  }
}
