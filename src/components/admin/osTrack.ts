// What the DTS OS sales tracking counts. No network here, so tests/os-track.test.mjs can check every rule.
// Months are calendar months, 1st to last day (founder, 2 Jan 2027). Everything else is the OS's own rule: a sale counts on the day it
// was submitted, a job on the day it was given, only the admin's own active team counts, posters and services are jobs too. So the OS
// Tech Dashboard with Range 1 - 31 (or Day) shows the same numbers.

/** yyyy-mm-dd in India */
export const istDay = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10)
const DAY = 86_400_000
export const noon = (day: string) => Date.parse(`${day}T12:00:00+05:30`)

/** The first month of the tracking */
export const FIRST_MONTH = '2026-12'
export interface Period {
  from: string
  to: string
}
/** '2026-12' -> 1 Dec to 31 Dec */
export function monthOf(month: string): Period {
  const [y, m] = month.split('-').map(Number)
  return { from: `${month}-01`, to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) }
}
export const stepMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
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
  day: string // the day it counts on
  status: string // the OS's word
  clips: number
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
  sales: Ad[] // one per sale
  jobs: Ad[] // one per job of the team
  others: string[] // days of the jobs of people outside this admin's team
  removed: string[] // days of the sales whose order was cancelled or deleted
}
/** Only one day of a month. */
export const onDay = (t: Track, day: string): Track => (day ? { sales: t.sales.filter((a) => a.day === day), jobs: t.jobs.filter((a) => a.day === day), others: t.others.filter((d) => d === day), removed: t.removed.filter((d) => d === day) } : t)
/** The numbers of the OS Tech Dashboard. `clips` is what it calls Total Videos: the clips of the verified ads. */
export function countJobs(jobs: Ad[]) {
  const n = { verified: 0, toVerify: 0, changes: 0, inProgress: 0, clips: 0 }
  for (const j of jobs) {
    if (j.status === 'verified') {
      n.verified++
      n.clips += j.clips
    } else if (j.status === 'completed') n.toVerify++
    else if (j.status === 'editing') n.changes++
    else n.inProgress++
  }
  return n
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
export const ms = (v: unknown): number => {
  if (!v) return 0
  if (typeof v === 'number') return v
  const t = v as { toMillis?: () => number; seconds?: number }
  return t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : 0
}

const VIDEO = ['wishes', 'promotional', 'cinematic', 'bulk_ads', 'social_media_management']
/** The day a sale counts on: when it was submitted, as on the OS sales pages. */
const soldOn = (o: Doc) => Number(o.saleSubmittedAtMs) || ms(o.createdAt)
const jobDay = (j: Doc) => str(j.date) || (ms(j.assignedAt) ? istDay(ms(j.assignedAt)) : '')
const madeAsAds = (j: Doc) => Array.isArray(j.tracks) && (j.tracks as string[]).includes('ad_creation')
/** The OS asks for an upload for every job except a service (website, logo...). */
const needsUpload = (j: Doc) => VIDEO.includes(str(j.category)) || j.category === 'poster' || madeAsAds(j)
const isVideo = (j: Doc) => (VIDEO.includes(str(j.category)) && (!Array.isArray(j.tracks) || !j.tracks.length || madeAsAds(j))) || madeAsAds(j)
const finished = (j: Doc) => j.status === 'completed' || j.status === 'verified'
const stageOf = (j: Doc): Stage => (!finished(j) ? 'work' : !needsUpload(j) ? 'done' : ms(j.driveUploadedAt) ? 'uploaded' : 'pending')

/** Is this person in the numbers of the signed-in OS admin? A tech admin has an own team; everybody else sees all teams. */
const inTeam = (p: Person | undefined, me: { uid: string; role: string }) => !!p && p.role === 'tech_member' && p.active !== false && !p.outside && (me.role !== 'tech_admin' || p.createdBy === me.uid)

/** `jobs` may hold more than the period: a sale can be made in the next month. */
export function buildTrack(orders: Doc[], jobs: Doc[], people: Record<string, Person>, me: { uid: string; role: string }, period: Period): Track {
  const within = (day: string) => day >= period.from && day <= period.to
  const orderById = new Map(orders.map((o) => [o.id, o]))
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
      day: jobDay(j),
      status: str(j.status),
      clips: Number(j.clipCount) || 0,
      code: str(j.uniqueId),
      business: str(j.businessName) || str(o?.businessName) || str(j.displayTitle) || str(o?.clientName) || 'No name',
      category: str(j.category),
      video: isVideo(j),
      stage: stageOf(j),
      soldAt: (o && soldOn(o)) || ms(j.assignedAt) || noon(jobDay(j)),
      seller: str(o?.soldByName),
      memberId: who,
      member: people[who]?.name || 'No name',
      doneAt: finished(j) ? ms(j.completedAt) || ms(j.verifiedAt) : 0,
      uploadedAt: finished(j) ? ms(j.driveUploadedAt) : 0,
    }
  }
  const t: Track = { sales: [], jobs: [], others: [], removed: [] }

  for (const j of jobs) {
    const day = jobDay(j)
    if (!within(day)) continue
    if (inTeam(people[str(j.assignedTo)], me)) t.jobs.push(row(j, orderById.get(str(j.orderId))))
    else t.others.push(day)
  }

  const gone = (o: Doc) => !!o.deleted || o.status === 'deleted' || o.status === 'cancelled'
  const ORDER: Stage[] = ['pending', 'work', 'uploaded', 'done'] // a sale with several jobs stands where its slowest job stands
  for (const o of orders) {
    const day = istDay(soldOn(o))
    if (!within(day)) continue
    if (gone(o)) {
      t.removed.push(day)
      continue
    }
    const tied = jobById.get(str(o.workAssignmentId))
    const mine = (byOrder.get(o.id) ?? (tied ? [tied] : [])).map((j) => row(j, o)).sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage))
    const first = mine[0]
    const given = o.status !== 'unassigned'
    t.sales.push({
      ...(first ?? { clips: 0, code: '', category: str(o.category), video: false, memberId: '', member: given ? people[str(o.assignedTo)]?.name || str(o.assignedToName) : '', doneAt: 0, uploadedAt: 0, stage: (!given ? 'wait' : finished(o) ? 'done' : 'work') as Stage }),
      key: o.id,
      day,
      status: str(o.status),
      business: str(o.businessName) || first?.business || str(o.clientName) || 'No name',
      soldAt: soldOn(o),
      seller: str(o.soldByName),
    })
  }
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

/** The DTS OS notification for files that are not in Drive yet. The OS's own daily reminder uses the same words (its utils/driveUpload). */
export function uploadReminder(ads: Pick<Ad, 'code' | 'business'>[]): { title: string; message: string } {
  const n = ads.length
  const names = ads.slice(0, 3).map((a) => [a.code, a.business].filter(Boolean).join(' '))
  return {
    title: n === 1 ? 'Upload your video to Drive' : `${n} files are not in Drive yet`,
    message: `${names.join(', ')}${n > 3 ? ` and ${n - 3} more` : ''}. Open My Work, upload and tap "It's uploaded".`,
  }
}
