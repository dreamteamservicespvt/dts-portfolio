// Meaning (vectors) + the exact words, so "Bhimavaram" or a shop's name also counts.
export type SearchRow = [id: string, text: string, vector: string]

/** base64 int8 -> unit vector */
export function unpack(b64: string): Float32Array {
  const b = Buffer.from(b64, 'base64')
  return unit(Float32Array.from(new Int8Array(b.buffer, b.byteOffset, b.length)))
}
export function unit(v: Float32Array): Float32Array {
  let n = 0
  for (const x of v) n += x * x
  n = Math.sqrt(n) || 1
  return v.map((x) => x / n)
}

const words = (s: string) => s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 2)
const FILLER = new Set(['the', 'for', 'and', 'with', 'video', 'videos', 'ads', 'shop', 'need', 'want', 'lo', 'kosam', 'kavali'])

export function rank(q: string, qv: Float32Array, rows: { id: string; words: Set<string>; v: Float32Array }[], max = 60): string[] {
  const qw = words(q).filter((w) => !FILLER.has(w))
  const scored = rows.map((r) => {
    let dot = 0
    for (let i = 0; i < qv.length; i++) dot += qv[i] * r.v[i]
    const hit = qw.length ? qw.filter((w) => r.words.has(w)).length / qw.length : 0
    return { id: r.id, s: dot + 0.25 * hit }
  })
  scored.sort((a, b) => b.s - a.s)
  const floor = (scored[0]?.s ?? 0) * 0.8
  return scored.filter((x) => x.s >= floor).slice(0, max).map((x) => x.id)
}
export const wordSet = (t: string) => new Set(words(t))
