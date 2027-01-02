import { configured, drive, json } from './_lib/drive.js'
import { rank, searchWords, type SearchRow, unit, unpack, wordSet } from './_lib/rank.js'

// GET /api/search?q=jewellery shop bhimavaram -> { ids } best first
// GET /api/search?words=1 -> { words: [[word, videos], ...] } for the search box suggestions and spelling
export const maxDuration = 30

type Index = { model: string; dims: number; rows: { id: string; words: Set<string>; v: Float32Array }[]; texts: string[] }
let index: { at: number; data: Promise<Index> } | null = null

function load() {
  if (!index || Date.now() - index.at > 600_000) {
    const data = drive<{ model: string; dims: number; rows: SearchRow[] }>({ action: 'search' }, 25_000).then((j) => ({ model: j.model, dims: j.dims, rows: j.rows.map(([id, t, e]) => ({ id, words: wordSet(t), v: unpack(e) })), texts: j.rows.map((r) => r[1]) }))
    index = { at: Date.now(), data }
    data.catch(() => (index = null))
  }
  return index.data
}

export async function GET(req: Request) {
  const url = new URL(req.url, 'http://x')
  if (url.searchParams.has('words')) {
    if (!configured()) return json({ words: [] })
    try {
      return json({ words: searchWords((await load()).texts) }, 200, 'public, max-age=3600, s-maxage=21600')
    } catch (e) {
      console.error('[search words]', (e as Error).message)
      return json({ words: [] }, 502)
    }
  }
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80)
  if (q.length < 3) return json({ ids: [] })
  if (!configured() || !process.env.GEMINI_API_KEY) return json({ error: 'not set up' }, 503)
  try {
    const ix = await load()
    if (!ix.rows.length) return json({ ids: [] })
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${ix.model}:embedContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ model: `models/${ix.model}`, content: { parts: [{ text: `task: search result | query: ${q}` }] }, outputDimensionality: ix.dims }),
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) throw new Error(`Gemini ${r.status}`)
    const { embedding } = (await r.json()) as { embedding: { values: number[] } }
    return json({ ids: rank(q, unit(Float32Array.from(embedding.values)), ix.rows) }, 200, 'public, max-age=300, s-maxage=3600')
  } catch (e) {
    console.error('[search]', (e as Error).message)
    return json({ error: 'not available' }, 502)
  }
}
