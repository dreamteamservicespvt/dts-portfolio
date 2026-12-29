import { configured, drive, json } from './_lib/drive.js'

// Videos added by the sync + ids hidden in /admin. The older 2,096 are in public/data/videos.json.
export const maxDuration = 30

export async function GET() {
  if (!configured()) return json({ videos: [], hidden: [] }, 200, 'public, s-maxage=300')
  try {
    return json(await drive({ action: 'public' }, 25_000), 200, 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400')
  } catch (e) {
    console.error('[videos]', (e as Error).message)
    return json({ error: 'not available' }, 502)
  }
}
