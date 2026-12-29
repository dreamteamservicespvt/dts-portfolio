import { col, COLLECTIONS, getApp, useEmulator, type CollectionName } from '../lib/firebase'
import type { Company, Content } from './types'

type Doc = Record<string, unknown> & { order?: number; active?: boolean }

/** Reads active docs from every collection; falls back per collection to the bundled data when empty. */
export async function fetchContent(fallback: Content): Promise<Content | null> {
  // Firestore Lite: read-only REST client, ~4x smaller than the full SDK
  const fs = await import('firebase/firestore/lite')
  const db = fs.getFirestore(await getApp())
  if (useEmulator) {
    try { fs.connectFirestoreEmulator(db, '127.0.0.1', 8080) } catch { /* already connected */ }
  }
  const read = async (name: CollectionName) => {
    try {
      const snap = await fs.getDocs(fs.query(fs.collection(db, col(name)), fs.where('active', '==', true)))
      return snap.docs
        .map((d) => ({ ...(d.data() as Doc), _id: d.id }))
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    } catch {
      return [] as Doc[] // one unreadable collection (e.g. rules not yet updated) must not hide the rest
    }
  }
  const [companySnap, hiddenVideos, ...lists] = await Promise.all([
    fs.getDoc(fs.doc(db, col('settings'), 'company')),
    fs.getDoc(fs.doc(db, col('settings'), 'site')).then((d) => (d.data()?.hiddenVideos as string[] | undefined) ?? [], () => [] as string[]),
    ...COLLECTIONS.map(read),
  ])
  const by = Object.fromEntries(COLLECTIONS.map((c, i) => [c, lists[i]])) as unknown as Record<CollectionName, Doc[]>
  const total = Object.values(by).reduce((n, l) => n + l.length, 0)
  if (!companySnap.exists() && total === 0 && !hiddenVideos.length) return null // project not seeded yet

  const pick = <K extends keyof Content>(k: K & CollectionName): Content[K] =>
    (by[k].length ? by[k] : fallback[k]) as unknown as Content[K]
  return {
    company: companySnap.exists() ? ({ ...fallback.company, ...(companySnap.data() as Partial<Company>) } as Company) : fallback.company,
    services: pick('services'),
    adPackages: pick('adPackages'),
    adSamples: by.adSamples as unknown as Content['adSamples'], // empty is a valid state
    websites: pick('websites'),
    software: pick('software'),
    socialPackages: pick('socialPackages'),
    clients: normClients(pick('clients')),
    designItems: pick('designItems'),
    combos: pick('combos'),
    hiddenVideos,
  }
}

/** Firestore docs may miss array fields: never let the UI see undefined. */
function normClients(list: Content['clients']): Content['clients'] {
  return list.map((c) => ({ ...c, services: c.services ?? [], websites: c.websites ?? [], software: c.software ?? [], social: c.social ?? [], testimonials: c.testimonials ?? [] }))
}
