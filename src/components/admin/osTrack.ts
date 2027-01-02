// What the DTS OS sales tracking counts. No network here, so tests/os-track.test.mjs can check every rule.
// One row = one ad: a job in the OS, or a sale that nobody has been given yet.

/** yyyy-mm-dd in India */
export const istDay = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10)
/** Midnight in India, `days` days back, today included (1 = today only) */
export const periodStart = (days: number, now = Date.now()) => Date.parse(`${istDay(now)}T00:00:00+05:30`) - (days - 1) * 86_400_000

type Doc = Record<string, unknown> & { id: string }
export interface Person {
  name: string
  phone: string
}
export interface SiteFile {
  id: string
  name: string
  date: string
}
/** wait = no one has it · work = being made · pending = finished, video not uploaded · uploaded */
export type Stage = 'wait' | 'work' | 'pending' | 'uploaded'
export interface Ad {
  key: string
  code: string // W123
  business: string
  category: string
  stage: Stage
  sale: boolean // a sale of this period (not work given without one)
  soldAt: number
  seller: string
  memberId: string
  member: string
  doneAt: number
  uploadedAt: number
  site?: { id: string; sure: boolean }
}
export interface Track {
  ads: Ad[]
  sales: number
  extra: number // jobs given without a sale of this period
  left: { posters: number; other: number; cancelled: number; byHand: number }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
export const ms = (v: unknown): number => {
  if (!v) return 0
  if (typeof v === 'number') return v
  const t = v as { toMillis?: () => number; seconds?: number }
  return t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : 0
}

const VIDEO = ['wishes', 'promotional', 'cinematic', 'bulk_ads', 'social_media_management']
/** What is made for this sale or job: only videos belong on the portfolio's video page. */
export function kindOf(d: Record<string, unknown>): 'video' | 'poster' | 'other' {
  const cat = d.category === 'custom' ? str(d.customBaseCategory) : str(d.category)
  const bulk = d.category === 'bulk_ads' && str(d.bulkAdType) === 'poster'
  if (cat === 'poster' || bulk) return 'poster'
  const tracks = Array.isArray(d.tracks) ? (d.tracks as string[]) : null
  if (tracks?.length) return tracks.includes('ad_creation') ? 'video' : 'other'
  return VIDEO.includes(cat) ? 'video' : 'other'
}

export function buildTrack(orders: Doc[], jobs: Doc[], people: Record<string, Person>, since: number): Track {
  const byOrder = new Map<string, Doc[]>()
  const byId = new Map(jobs.map((j) => [j.id, j]))
  for (const j of jobs) {
    const o = str(j.orderId)
    if (o) byOrder.set(o, [...(byOrder.get(o) ?? []), j])
  }
  const t: Track = { ads: [], sales: 0, extra: 0, left: { posters: 0, other: 0, cancelled: 0, byHand: 0 } }
  const used = new Set<string>()
  const leave = (k: 'poster' | 'other') => (k === 'poster' ? t.left.posters++ : t.left.other++)

  const row = (j: Doc, o?: Doc): Ad => {
    const done = j.status === 'completed' || j.status === 'verified'
    const uploadedAt = ms(j.driveUploadedAt)
    const who = str(j.assignedTo)
    return {
      key: j.id,
      code: str(j.uniqueId),
      business: str(j.businessName) || str(o?.businessName) || str(j.displayTitle) || str(o?.clientName) || 'Peru ledu',
      category: str(j.category),
      stage: !done ? 'work' : uploadedAt ? 'uploaded' : 'pending',
      sale: !!o,
      soldAt: ms(o?.createdAt) || ms(j.assignedAt),
      seller: str(o?.soldByName),
      memberId: who,
      member: people[who]?.name || str(o?.assignedToName) || 'Peru ledu',
      doneAt: done ? ms(j.completedAt) || ms(j.verifiedAt) : 0,
      uploadedAt: done ? uploadedAt : 0,
    }
  }

  for (const o of orders) {
    if (ms(o.createdAt) < since) continue
    const linked = byId.get(str(o.workAssignmentId))
    const mine = byOrder.get(o.id) ?? (linked ? [linked] : [])
    mine.forEach((j) => used.add(j.id))
    if (o.deleted || o.status === 'deleted' || o.status === 'cancelled') {
      t.left.cancelled++
      continue
    }
    if (mine.length) {
      const videos = mine.filter((j) => kindOf(j) === 'video')
      if (!videos.length) {
        leave(mine.some((j) => kindOf(j) === 'poster') ? 'poster' : 'other')
        continue
      }
      t.sales++
      videos.forEach((j) => t.ads.push(row(j, o)))
      continue
    }
    const kind = kindOf(o)
    if (kind !== 'video') leave(kind)
    else if (o.status === 'completed' || o.status === 'verified') t.left.byHand++ // closed in the OS without a job: nothing to follow
    else {
      t.sales++
      const given = o.status === 'assigned'
      const who = str(o.assignedTo)
      t.ads.push({ key: o.id, code: '', business: str(o.businessName) || str(o.clientName) || 'Peru ledu', category: str(o.category), stage: given ? 'work' : 'wait', sale: true, soldAt: ms(o.createdAt), seller: str(o.soldByName), memberId: given ? who : '', member: given ? people[who]?.name || str(o.assignedToName) || 'Peru ledu' : '', doneAt: 0, uploadedAt: 0 })
    }
  }
  for (const j of jobs) {
    if (used.has(j.id) || ms(j.assignedAt) < since) continue
    const kind = kindOf(j)
    if (kind !== 'video') leave(kind)
    else {
      t.extra++
      t.ads.push(row(j))
    }
  }
  return t
}

// Words that say nothing about WHICH business it is: two of them must match, one is not enough.
const PLAIN = new Set('video final promo promotional wishes wish cinematic edit copy whatsapp shop store stores hotel restaurant tiffins tiffin foods food school college hospital clinic silks sarees textiles fashion fashions jewellery jewellers gold works work services service group company enterprises traders agencies agency motors mobiles electronics furniture interiors constructions builders real estate events catering bakery sweets medical dental academy institute christmas year happy sankranthi pongal diwali dasara lakshmi laxmi durga venkateswara balaji ganesh ganesha krishna rama shiva siva srinivasa satya vijaya surya kakinada andhra india telugu'.split(' '))
const words = (s: string) => [...new Set(s.toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').split(/[^a-z]+/).filter((w) => w.length > 3))]
const DAY = 86_400_000

/** Which finished ads are on the website? The job id in the file name is certain; the business name is a good guess. One file answers for one ad. */
export function matchSite(ads: Ad[], files: SiteFile[]): Ad[] {
  const pairs: { ad: Ad; f: SiteFile; score: number }[] = []
  for (const ad of ads) {
    if (!ad.doneAt) continue
    const mine = words(ad.business)
    for (const f of files) {
      const gap = (Date.parse(f.date) - Date.parse(istDay(ad.uploadedAt || ad.doneAt))) / DAY
      if (gap < -2 || gap > 4) continue
      if (/^[A-Z]{1,2}\d{2,}$/i.test(ad.code) && new RegExp(`(^|[^a-z0-9])${ad.code}([^a-z0-9]|$)`, 'i').test(f.name)) {
        pairs.push({ ad, f, score: 100 - Math.abs(gap) })
        continue
      }
      const theirs = words(f.name)
      const hit = mine.filter((w) => theirs.includes(w))
      if (hit.some((w) => !PLAIN.has(w)) || hit.length > 1) pairs.push({ ad, f, score: hit.length * 10 - Math.abs(gap) })
    }
  }
  pairs.sort((a, b) => b.score - a.score)
  const found = new Map<string, Ad['site']>()
  const taken = new Set<string>()
  for (const { ad, f, score } of pairs) {
    if (found.has(ad.key) || taken.has(f.id)) continue
    found.set(ad.key, { id: f.id, sure: score > 90 })
    taken.add(f.id)
  }
  return ads.map((a) => (found.has(a.key) ? { ...a, site: found.get(a.key) } : a))
}

export const daysSince = (at: number, now = Date.now()) => Math.max(0, Math.round((Date.parse(istDay(now)) - Date.parse(istDay(at))) / DAY))

/** wa.me link with the reminder ready; without a number the sender picks the chat. */
export function remindLink(p: Person, ads: Ad[], date: (ms: number) => string): string {
  const n = ads.length
  const list = ads.slice(0, 15).map((a, i) => `${i + 1}. ${[a.code, a.business].filter(Boolean).join(' - ')} (${date(a.doneAt)})`)
  if (n > 15) list.push(`+ inka ${n - 15}`)
  const text = [`Hi ${p.name},`, `mee ${n === 1 ? 'ad okati' : `${n} ads`} complete ayyayi, kani video inka Drive lo upload avvaledu:`, '', ...list, '', 'DTS OS > My Work lo "Upload to Drive" nokki ee roju upload cheyyandi.'].join('\n')
  const d = p.phone.replace(/\D/g, '').replace(/^0+/, '')
  return `https://wa.me/${d.length === 10 ? `91${d}` : d.length > 10 ? d : ''}?text=${encodeURIComponent(text)}`
}
