// What the DTS OS sales tracking counts. No network here, so tests/os-track.test.mjs can check every rule.
// The rules are the OS's own (its Tech Dashboard): the month runs 10th -> 9th, a job counts on the day it was given, only the
// admin's own active team counts, posters and services are jobs too. So the numbers here and there are the same numbers.

/** yyyy-mm-dd in India */
export const istDay = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10)
const DAY = 86_400_000
const noon = (day: string) => Date.parse(`${day}T12:00:00+05:30`)

export type PeriodKey = 'today' | 'week' | 'month' | 'last'
export interface Period {
  from: string
  to: string // may be ahead of today: month plans carry jobs for the coming days, the OS counts them too
}
export function periodOf(k: PeriodKey, now = Date.now()): Period {
  const today = istDay(now)
  if (k === 'today') return { from: today, to: today }
  if (k === 'week') return { from: istDay(noon(today) - 6 * DAY), to: today }
  const [y, m, d] = today.split('-').map(Number)
  const start = m - 1 - (d >= 10 ? 0 : 1) - (k === 'last' ? 1 : 0)
  const day = (month: number, date: number) => new Date(Date.UTC(y, month, date)).toISOString().slice(0, 10)
  return { from: day(start, 10), to: day(start + 1, 9) }
}

type Doc = Record<string, unknown> & { id: string }
export interface Person {
  name: string
  phone: string
  role?: string
  createdBy?: string
  active?: boolean
  outside?: boolean // the OS keeps these creators out of the team numbers
}
export interface SiteFile {
  id: string
  name: string
  date: string
}
/** wait = no one has it · work = being made · pending = finished, file not uploaded · uploaded · done = finished, nothing to upload */
export type Stage = 'wait' | 'work' | 'pending' | 'uploaded' | 'done'
export interface Ad {
  key: string
  code: string // W123
  business: string
  category: string
  video: boolean
  stage: Stage
  soldAt: number
  seller: string
  memberId: string
  member: string
  doneAt: number
  uploadedAt: number
  site?: { id: string; sure: boolean }
}
export interface Track {
  sales: Ad[] // one per sale made in the period
  jobs: Ad[] // one per job of the team in the period
  unassigned: number // every sale nobody has, however old (the OS Orders page: Not assigned)
  verified: number
  toVerify: number
  inProgress: number
  changes: number // sent back
  clips: number // what the OS calls Total Videos: the clips of the verified ads
  others: number // jobs of people outside this admin's team
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
export const ms = (v: unknown): number => {
  if (!v) return 0
  if (typeof v === 'number') return v
  const t = v as { toMillis?: () => number; seconds?: number }
  return t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : 0
}

const VIDEO = ['wishes', 'promotional', 'cinematic', 'bulk_ads', 'social_media_management']
const jobDay = (j: Doc) => str(j.date) || (ms(j.assignedAt) ? istDay(ms(j.assignedAt)) : '')
const madeAsAds = (j: Doc) => Array.isArray(j.tracks) && (j.tracks as string[]).includes('ad_creation')
/** The OS asks for an upload for every job except a service (website, logo...). */
const needsUpload = (j: Doc) => VIDEO.includes(str(j.category)) || j.category === 'poster' || madeAsAds(j)
const isVideo = (j: Doc) => (VIDEO.includes(str(j.category)) && (!Array.isArray(j.tracks) || !j.tracks.length || madeAsAds(j))) || madeAsAds(j)
const finished = (j: Doc) => j.status === 'completed' || j.status === 'verified'
const stageOf = (j: Doc): Stage => (!finished(j) ? 'work' : !needsUpload(j) ? 'done' : ms(j.driveUploadedAt) ? 'uploaded' : 'pending')

/** Is this person in the numbers of the signed-in OS admin? A tech admin has an own team; everybody else sees all teams. */
const inTeam = (p: Person | undefined, me: { uid: string; role: string }) => !!p && p.role === 'tech_member' && p.active !== false && !p.outside && (me.role !== 'tech_admin' || p.createdBy === me.uid)

/** `jobs` may run past the period: a sale of the period can be made later. `waiting` = all sales nobody has. */
export function buildTrack(orders: Doc[], jobs: Doc[], waiting: Doc[], people: Record<string, Person>, me: { uid: string; role: string }, period: Period): Track {
  const within = (day: string) => day >= period.from && day <= period.to
  const orderById = new Map([...waiting, ...orders].map((o) => [o.id, o]))
  const jobById = new Map(jobs.map((j) => [j.id, j]))
  const byOrder = new Map<string, Doc[]>()
  for (const j of jobs) {
    const o = str(j.orderId)
    if (o) byOrder.set(o, [...(byOrder.get(o) ?? []), j])
  }
  const row = (j: Doc, o?: Doc): Ad => {
    const who = str(j.assignedTo)
    return {
      key: j.id,
      code: str(j.uniqueId),
      business: str(j.businessName) || str(o?.businessName) || str(j.displayTitle) || str(o?.clientName) || 'No name',
      category: str(j.category),
      video: isVideo(j),
      stage: stageOf(j),
      soldAt: ms(o?.createdAt) || ms(j.assignedAt) || noon(jobDay(j)),
      seller: str(o?.soldByName),
      memberId: who,
      member: people[who]?.name || 'No name',
      doneAt: finished(j) ? ms(j.completedAt) || ms(j.verifiedAt) : 0,
      uploadedAt: finished(j) ? ms(j.driveUploadedAt) : 0,
    }
  }
  const t: Track = { sales: [], jobs: [], unassigned: 0, verified: 0, toVerify: 0, inProgress: 0, changes: 0, clips: 0, others: 0 }

  for (const j of jobs) {
    if (!within(jobDay(j))) continue
    if (!inTeam(people[str(j.assignedTo)], me)) {
      t.others++
      continue
    }
    if (j.status === 'verified') {
      t.verified++
      t.clips += Number(j.clipCount) || 0
    } else if (j.status === 'completed') t.toVerify++
    else if (j.status === 'editing') t.changes++
    else t.inProgress++
    t.jobs.push(row(j, orderById.get(str(j.orderId))))
  }

  const gone = (o: Doc) => !!o.deleted || o.status === 'deleted' || o.status === 'cancelled'
  const ORDER: Stage[] = ['pending', 'work', 'uploaded', 'done'] // a sale with several jobs stands where its slowest job stands
  for (const o of orders) {
    if (gone(o) || !within(istDay(ms(o.createdAt)))) continue
    const tied = jobById.get(str(o.workAssignmentId))
    const mine = (byOrder.get(o.id) ?? (tied ? [tied] : [])).map((j) => row(j, o)).sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage))
    const first = mine[0]
    const given = o.status !== 'unassigned'
    t.sales.push({
      ...(first ?? { code: '', category: str(o.category), video: false, memberId: '', member: given ? people[str(o.assignedTo)]?.name || str(o.assignedToName) : '', doneAt: 0, uploadedAt: 0, stage: (!given ? 'wait' : finished(o) ? 'done' : 'work') as Stage }),
      key: o.id,
      business: str(o.businessName) || first?.business || str(o.clientName) || 'No name',
      soldAt: ms(o.createdAt),
      seller: str(o.soldByName),
    })
  }
  t.unassigned = waiting.filter((o) => !gone(o)).length
  return t
}

// Words that say nothing about WHICH business it is: two of them must match, one is not enough.
const PLAIN = new Set('video final promo promotional wishes wish cinematic edit copy whatsapp shop store stores hotel restaurant tiffins tiffin foods food school college hospital clinic silks sarees textiles fashion fashions jewellery jewellers gold works work services service group company enterprises traders agencies agency motors mobiles electronics furniture interiors constructions builders real estate events catering bakery sweets medical dental academy institute christmas year happy sankranthi pongal diwali dasara lakshmi laxmi durga venkateswara balaji ganesh ganesha krishna rama shiva siva srinivasa satya vijaya surya kakinada andhra india telugu'.split(' '))
const words = (s: string) => [...new Set(s.toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').split(/[^a-z]+/).filter((w) => w.length > 3))]

/** Which finished ads are on the website? The job id in the file name is certain; the business name is a good guess. One file answers for one ad. */
export function matchSite(ads: Ad[], files: SiteFile[]): Ad[] {
  const pairs: { ad: Ad; f: SiteFile; score: number }[] = []
  for (const ad of ads) {
    if (!ad.doneAt || !ad.video) continue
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
  if (n > 15) list.push(`+ ${n - 15} more`)
  const text = [`Hi ${p.name},`, `${n === 1 ? 'This work is' : `These ${n} works are`} complete, but the file is not in Drive yet:`, '', ...list, '', 'Please open DTS OS > My Work, tap "Upload to Drive" and upload today.'].join('\n')
  const d = p.phone.replace(/\D/g, '').replace(/^0+/, '')
  return `https://wa.me/${d.length === 10 ? `91${d}` : d.length > 10 ? d : ''}?text=${encodeURIComponent(text)}`
}
