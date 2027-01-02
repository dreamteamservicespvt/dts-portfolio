// The videos search box (founder 2 Jan 2027: "a wrong spelling still finds it, suggestions like Amazon / Flipkart").
// Runs in the browser, at once: words that name a language, festival, price or business type become filters; other
// words are spelled against the site's own words and go to the meaning search (/api/search, Gemini vectors).
import te from '../data/te.json'
import { FESTIVALS, LANGS, VIDEO_CATS } from './videos'

const CAT_TE: Record<string, string> = (te as { videoCategories?: Record<string, string> }).videoCategories ?? {}

/** What customers type for a business type: English, Telugu in English letters, Telugu. One word = one type. */
const SYN: Record<string, string[]> = {
  'Food & Restaurant': ['hotel', 'biryani', 'tiffin', 'bakery', 'sweets', 'cafe', 'mess', 'dhaba', 'pizza', 'curry', 'pickles', 'tiffins', 'హోటల్', 'బిర్యానీ', 'స్వీట్స్', 'భోజనం'],
  Education: ['school', 'college', 'coaching', 'academy', 'institute', 'tuition', 'classes', 'admissions', 'university', 'playschool', 'స్కూల్', 'కాలేజ్', 'పాఠశాల'],
  'Real Estate & Construction': ['plots', 'villas', 'apartments', 'flats', 'venture', 'layout', 'builders', 'property', 'ప్లాట్లు', 'స్థలాలు'],
  'Home, Interiors & Hardware': ['furniture', 'paints', 'tiles', 'granite', 'sanitary', 'modular', 'cement', 'plywood', 'doors', 'steel', 'ఫర్నిచర్'],
  'Clothing & Textiles': ['sarees', 'saree', 'dresses', 'fashion', 'boutique', 'garments', 'kurtis', 'shirts', 'silk', 'menswear', 'చీరలు', 'బట్టలు'],
  Automobile: ['car', 'cars', 'bike', 'bikes', 'showroom', 'scooty', 'tractor', 'tyres', 'garage', 'బైక్', 'కార్'],
  'Hospital & Health': ['clinic', 'doctor', 'dental', 'pharmacy', 'medical', 'diagnostic', 'diagnostics', 'physiotherapy', 'ayurveda', 'ఆసుపత్రి', 'హాస్పిటల్', 'డాక్టర్'],
  'Solar, Water & Industrial': ['purifier', 'borewell', 'factory', 'machinery', 'pumps', 'inverter', 'battery', 'సోలార్'],
  'Events & Catering': ['wedding', 'decoration', 'decorations', 'photography', 'banquet', 'tenthouse', 'functionhall', 'ఫంక్షన్', 'క్యాటరింగ్'],
  'Retail, Gifts & Crackers': ['supermarket', 'mart', 'toys', 'fancy', 'టపాసులు', 'గిఫ్ట్స్'],
  'Agriculture, Dairy & Aqua': ['farming', 'milk', 'fish', 'prawns', 'seeds', 'fertilizers', 'poultry', 'feed', 'పాలు', 'చేపలు'],
  'Electronics & Mobiles': ['mobile', 'phones', 'laptop', 'laptops', 'appliances', 'cctv', 'computer', 'computers', 'మొబైల్స్'],
  'Software & Business Services': ['website', 'app', 'marketing', 'consultancy', 'courier', 'printing'],
  Travel: ['tours', 'travels', 'bus', 'cab', 'taxi', 'holiday', 'flight', 'tickets', 'visa', 'ట్రావెల్స్'],
  Jewellery: ['jewelry', 'jewellers', 'jewelers', 'gold', 'silver', 'diamond', 'ornaments', 'bangles', 'nagalu', 'బంగారం', 'వెండి'],
  'Beauty & Salon': ['parlour', 'parlor', 'spa', 'makeup', 'bridal', 'hair', 'skin', 'unisex', 'బ్యూటీ'],
  'Insurance & Finance': ['loans', 'loan', 'bank', 'chit', 'chits', 'investment', 'tax', 'లోన్'],
  'Temple & Devotional': ['god', 'pooja', 'puja', 'bhakti', 'church', 'గుడి', 'పూజ'],
  'Gym & Fitness': ['workout', 'yoga', 'zumba', 'crossfit', 'జిమ్'],
  'Home Services & Cleaning': ['pest', 'laundry', 'plumbing', 'repairs', 'packers', 'movers'],
  'DTS Own Promos': ['dream', 'dreamteam'],
  Hostel: ['pg', 'rooms'],
  'Marriage & Matrimony': ['matrimonial', 'bureau', 'pelli', 'సంబంధాలు'],
}
/** Words of the type names that say nothing alone ("Home" is two types). */
const WEAK = new Set(['real', 'own', 'home', 'business', 'services', 'water', 'and', 'dts'])
const FEST_WORDS: Record<string, string[]> = { 'New Year': ['new year', 'newyear', 'happy new year', 'hny', 'ny', 'న్యూ ఇయర్', 'నూతన సంవత్సరం', 'సంవత్సరం', '2027'] }
const FILLER = new Set(['ad', 'ads', 'add', 'adds', 'video', 'videos', 'the', 'for', 'in', 'of', 'and', 'with', 'a', 'an', 'lo', 'ki', 'kosam', 'kavali', 'promo', 'promos', 'advertisement', 'wishes', 'wish', 'యాడ్', 'యాడ్స్', 'వీడియో', 'వీడియోలు'])

const isLatin = (w: string) => /^[a-z0-9]+$/.test(w)
export const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[₹]/g, ' ₹').split(/[^\p{L}\p{M}\p{N}₹]+/u).filter(Boolean)
/** Telugu in English letters is spelled many ways: "biriyani", "briyani", "nagaloo" -> one key. */
export function key(w: string) {
  if (!isLatin(w)) return w
  return w
    .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/([tdbkgps])h/g, '$1').replace(/ck/g, 'k').replace(/q/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j').replace(/y$/, 'i')
    .replace(/(.)\1+/g, '$1')
}
/** Letters that may be wrong in a word of this length. */
const allow = (n: number) => (n <= 3 ? 0 : n <= 5 ? 1 : n <= 8 ? 2 : 3)

/** Damerau-Levenshtein (swapped neighbours = 1), stops early past `max`. */
export function dist(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let pp: number[] = []
  let p = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const c = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1)
      c[j] = v
      if (v < best) best = v
    }
    if (best > max) return max + 1
    pp = p
    p = c
  }
  return p[b.length]
}

export type Kind = 'cat' | 'fest' | 'lang' | 'word'
/** One thing the box can suggest. value = the type / festival / language name, or the word itself. */
export interface Term {
  text: string
  kind: Kind
  value: string
  n: number
  /** the business type a word belongs to, shown beside it */
  cat?: string
}
interface Trigger {
  kind: Exclude<Kind, 'word'>
  value: string
}
export interface Vocab {
  terms: Term[]
  /** one-word and two-word keys that set a filter */
  triggers: Map<string, Trigger>
  /** every known word key -> its display spelling, for "showing results for" */
  words: Map<string, string>
}

/** counts: videos per business type / festival / language on the site now. extra: [word, videos] from the search index. */
export function buildVocab(counts: { cat: Map<string, number>; fest: Map<string, number>; lang: Map<string, number> }, extra: [string, number][] = []): Vocab {
  const terms: Term[] = []
  const triggers = new Map<string, Trigger>()
  const words = new Map<string, string>()
  const trig = (phrase: string, t: Trigger) => {
    const k = norm(phrase).map(key).join(' ')
    if (k && !triggers.has(k)) triggers.set(k, t)
  }
  const know = (w: string) => norm(w).forEach((x) => !words.has(key(x)) && words.set(key(x), x))
  for (const c of VIDEO_CATS.categories) {
    const n = counts.cat.get(c.category) ?? 0
    terms.push({ text: c.category, kind: 'cat', value: c.category, n })
    if (CAT_TE[c.category]) terms.push({ text: CAT_TE[c.category], kind: 'cat', value: c.category, n })
    for (const w of [...norm(c.category), ...norm(CAT_TE[c.category] ?? '')]) if (!WEAK.has(w) && w.length > 2) trig(w, { kind: 'cat', value: c.category })
    trig('real estate', { kind: 'cat', value: 'Real Estate & Construction' })
    trig('home services', { kind: 'cat', value: 'Home Services & Cleaning' })
    trig('interiors', { kind: 'cat', value: 'Home, Interiors & Hardware' })
    know(c.category)
    for (const s of SYN[c.category] ?? []) {
      terms.push({ text: s, kind: 'word', value: s, n: 0, cat: c.category })
      know(s)
    }
  }
  for (const f of FESTIVALS) {
    const n = counts.fest.get(f.name) ?? 0
    if (!n) continue
    terms.push({ text: f.name, kind: 'fest', value: f.name, n }, { text: f.te, kind: 'fest', value: f.name, n })
    for (const w of FEST_WORDS[f.name] ?? []) trig(w, { kind: 'fest', value: f.name })
    trig(f.name, { kind: 'fest', value: f.name })
  }
  for (const l of LANGS) {
    const n = counts.lang.get(l.name) ?? 0
    if (!n) continue
    terms.push({ text: `${l.name} ads`, kind: 'lang', value: l.name, n }, { text: `${l.te} యాడ్స్`, kind: 'lang', value: l.name, n })
    for (const w of l.words) trig(w, { kind: 'lang', value: l.name })
  }
  const seen = new Set(terms.map((t) => t.text.toLowerCase()))
  for (const [w, n] of extra) {
    if (seen.has(w.toLowerCase()) || w.length < 3 || w.length > 40) continue
    seen.add(w.toLowerCase())
    terms.push({ text: w, kind: 'word', value: w, n })
    know(w)
  }
  return { terms, triggers, words }
}

export interface Intent {
  lang?: string
  fest?: string
  price?: number
  cats: string[]
  /** words for the meaning search, spelling fixed */
  rest: string
  /** the whole query as understood, for "Showing results for" */
  fixed: string
  /** a word was spelled differently from every known word and was fixed */
  corrected: boolean
}

/** Best trigger for one word: exact key, else one close enough (words of 4+ letters). */
function findTrigger(v: Vocab, k: string) {
  const hit = v.triggers.get(k)
  if (hit || k.length < 4 || !isLatin(k)) return hit ? { t: hit, d: 0 } : null
  let best: { t: Trigger; d: number } | null = null
  for (const [tk, t] of v.triggers) {
    if (tk.includes(' ') || tk[0] !== k[0]) continue
    const max = tk.length <= 4 ? 0 : tk.length <= 8 ? 1 : 2 // a filter only for a near-certain spelling ("rental" is not "retail")
    const d = dist(k, tk, max)
    if (d <= max && (!best || d < best.d)) best = { t, d }
  }
  return best
}

/** "telugu jewlery shop bhimavaram 499" -> Telugu + Jewellery + ₹499, meaning search "shop bhimavaram". */
export function parseQuery(q: string, v: Vocab | null, exact = false): Intent {
  const tokens = norm(q)
  const out: Intent = { cats: [], rest: '', fixed: '', corrected: false }
  const rest: string[] = []
  const shown: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i]
    const price = /^₹?(499|999|1499)$/.exec(w)
    if (price) {
      out.price = Number(price[1])
      shown.push(`₹${price[1]}`)
      continue
    }
    if (w === '₹' || w === 'rs') continue
    if (v) {
      // two words first ("new year", "real estate")
      const two = tokens[i + 1] ? v.triggers.get(`${key(w)} ${key(tokens[i + 1])}`) : undefined
      const three = tokens[i + 2] ? v.triggers.get(`${key(w)} ${key(tokens[i + 1])} ${key(tokens[i + 2])}`) : undefined
      const many = three ?? two
      if (many) {
        apply(out, many)
        shown.push(tokens.slice(i, i + (three ? 3 : 2)).join(' '))
        i += three ? 2 : 1
        continue
      }
      const one = findTrigger(v, key(w))
      if (one) {
        apply(out, one.t)
        if (one.d) out.corrected = true
        shown.push(one.d ? spell(one.t) : w)
        continue
      }
    }
    if (FILLER.has(w)) {
      shown.push(w)
      continue
    }
    const fix = v && !exact ? fixWord(v, w) : w
    if (fix !== w) out.corrected = true
    rest.push(fix)
    shown.push(fix)
  }
  out.rest = rest.join(' ')
  out.fixed = shown.join(' ')
  return out
}

function apply(o: Intent, t: Trigger) {
  if (t.kind === 'lang') o.lang = t.value
  else if (t.kind === 'fest') o.fest = t.value
  else if (!o.cats.includes(t.value)) o.cats.push(t.value)
}
const spell = (t: Trigger) => (t.kind === 'cat' ? t.value.split(/[ ,&]+/)[0].toLowerCase() : t.value.toLowerCase())

/** A word nobody on the site uses -> the nearest word that is used ("jewlery" -> "jewellery"). */
function fixWord(v: Vocab, w: string) {
  const k = key(w)
  if (!isLatin(w) || k.length < 4 || v.words.has(k) || /\d/.test(w)) return w
  let best = w
  let bd = Math.min(allow(k.length), 2) + 1
  for (const [wk, shown] of v.words) {
    if (wk[0] !== k[0]) continue
    const d = dist(k, wk, bd - 1)
    if (d < bd) {
      bd = d
      best = shown
    }
  }
  return best
}

export interface Suggestion {
  /** the full query this suggestion puts in the box */
  q: string
  text: string
  kind: Kind
  value: string
  n: number
  cat?: string
}

/** What the box shows while typing: completions of the last word (and close spellings), most used first. */
export function suggest(q: string, v: Vocab, max = 8): Suggestion[] {
  const tokens = norm(q)
  if (!tokens.length) return []
  const last = tokens[tokens.length - 1]
  const lk = key(last)
  const head = tokens.slice(0, -1).join(' ')
  const whole = tokens.join(' ')
  const scored: { s: number; t: Term }[] = []
  for (const t of v.terms) {
    const text = t.text.toLowerCase()
    const tw = norm(text)
    let s = -1
    if (text.startsWith(whole)) s = 100
    else if (tw.some((x) => x.startsWith(last))) s = 80
    else if (last.length >= 3 && text.includes(last)) s = 60
    else if (last.length >= 3 && isLatin(last)) {
      const d = Math.min(...tw.map((x) => dist(lk, key(x).slice(0, Math.max(lk.length, 4)), allow(Math.max(lk.length, 4)))))
      if (d <= allow(Math.max(lk.length, 4))) s = 40 - d * 8
    }
    if (s < 0) continue
    s += (t.kind === 'cat' ? 6 : t.kind === 'fest' || t.kind === 'lang' ? 5 : 0) + Math.log10(t.n + 1) * 4
    scored.push({ s, t })
  }
  scored.sort((a, b) => b.s - a.s)
  const out: Suggestion[] = []
  const seen = new Set<string>()
  for (const { t } of scored) {
    const full = !head || t.text.toLowerCase().startsWith(whole) ? t.text : `${head} ${t.text}`
    const id = `${t.kind}|${t.value}`
    if (seen.has(id) || seen.has(full.toLowerCase()) || (t.cat && seen.has(`cat|${t.cat}`))) continue // "jewelry" adds nothing under "Jewellery"
    seen.add(id)
    seen.add(full.toLowerCase())
    out.push({ q: full, text: t.text, kind: t.kind, value: t.value, n: t.n, cat: t.cat })
    if (out.length >= max) break
  }
  return out
}

const RECENT = 'dts.recent'
export function recentSearches(): string[] {
  try {
    const r = JSON.parse(localStorage.getItem(RECENT) ?? '[]')
    return Array.isArray(r) ? r.filter((x) => typeof x === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}
export function saveSearch(q: string) {
  const s = q.trim()
  if (s.length < 2) return
  try {
    localStorage.setItem(RECENT, JSON.stringify([s, ...recentSearches().filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 6)))
  } catch {
    /* private mode */
  }
}
export function forgetSearch(q: string) {
  try {
    localStorage.setItem(RECENT, JSON.stringify(recentSearches().filter((x) => x !== q)))
  } catch {
    /* private mode */
  }
}

let words: Promise<[string, number][]> | null = null
/** Business names, towns and keywords from the search index (once per visit). Not there yet = type names only. */
export function loadSearchWords(): Promise<[string, number][]> {
  if (!words)
    words = fetch('/api/search?words=1')
      .then((r) => (r.ok ? r.json() : { words: [] }))
      .then((j: { words?: [string, number][] }) => (Array.isArray(j.words) ? j.words : []))
      .catch(() => [])
  return words
}
