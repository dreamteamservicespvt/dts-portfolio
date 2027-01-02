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
    // a word spelled one letter off still counts, a bit less ("jewelery", "bhimavram")
    const hit = qw.length ? qw.reduce((a, w) => a + (r.words.has(w) ? 1 : near(w, r.words) ? 0.6 : 0), 0) / qw.length : 0
    return { id: r.id, s: dot + 0.25 * hit }
  })
  scored.sort((a, b) => b.s - a.s)
  const floor = (scored[0]?.s ?? 0) * 0.8
  return scored.filter((x) => x.s >= floor).slice(0, max).map((x) => x.id)
}
export const wordSet = (t: string) => new Set(words(t))

/** One letter added, dropped, changed or two swapped, for words of 5+ letters with the same first letter. */
function near(w: string, set: Set<string>) {
  if (w.length < 5) return false
  for (const x of set) if (x[0] === w[0] && Math.abs(x.length - w.length) <= 1 && one(w, x)) return true
  return false
}
function one(a: string, b: string) {
  if (a.length === b.length) {
    const d: number[] = []
    for (let i = 0; i < a.length && d.length < 3; i++) if (a[i] !== b[i]) d.push(i)
    return d.length === 1 || (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]])
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a]
  let i = 0
  while (i < s.length && s[i] === l[i]) i++
  return s.slice(i) === l.slice(i + 1)
}

/** The words a customer may type, most used first: keywords, business names and towns of every video. */
export function searchWords(texts: string[], max = 3000): [string, number][] {
  const n = new Map<string, { w: string; c: number }>()
  const add = (w: string) => {
    const t = w.trim().replace(/\s+/g, ' ')
    if (t.length < 3 || t.length > 40 || /\d{5,}/.test(t)) return
    const k = t.toLowerCase()
    const e = n.get(k)
    if (e) e.c++
    else n.set(k, { w: t, c: 1 })
  }
  for (const t of texts) {
    const parts = t.split(/\.\s+/)
    parts[parts.length - 1].split(/,\s*/).forEach(add) // keywords
    for (const p of parts.slice(1, 4)) { // festival, business, town: short names before the summary sentence
      if (p.split(' ').length > 4) break
      add(p)
    }
  }
  return [...n.values()].sort((a, b) => b.c - a.c).slice(0, max).map((e) => [e.w, e.c])
}
