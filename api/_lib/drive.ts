// The Google script (scripts/drive-sync/Code.gs) that holds the synced videos. Server only.
export const configured = () => Boolean(process.env.DRIVE_SYNC_URL && process.env.DRIVE_SYNC_SECRET)

export async function drive<T>(body: Record<string, unknown>, ms = 55_000): Promise<T> {
  const r = await fetch(process.env.DRIVE_SYNC_URL!, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ ...body, secret: process.env.DRIVE_SYNC_SECRET }),
    signal: AbortSignal.timeout(ms),
  })
  const text = await r.text()
  let j: T & { error?: string }
  try {
    j = JSON.parse(text)
  } catch {
    throw new Error(`The Google script did not answer properly (HTTP ${r.status}). Check its deployment.`)
  }
  if (j.error) throw new Error(j.error)
  return j
}

export const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } })
