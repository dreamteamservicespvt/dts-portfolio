import { col, COLLECTIONS, getDb, type CollectionName } from '../lib/firebase'
import type { Company, Content } from './types'

type Doc = Record<string, unknown> & { order?: number; active?: boolean }

/** Reads active docs from every collection; falls back per collection to the bundled data when empty. */
export async function fetchContent(fallback: Content): Promise<Content | null> {
  const { db, fs } = await getDb()
  const read = async (name: CollectionName) => {
    const snap = await fs.getDocs(fs.query(fs.collection(db, col(name)), fs.where('active', '==', true)))
    return snap.docs
      .map((d) => ({ ...(d.data() as Doc), _id: d.id }))
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
  }
  const [companySnap, ...lists] = await Promise.all([
    fs.getDoc(fs.doc(db, col('settings'), 'company')),
    ...COLLECTIONS.map(read),
  ])
  const by = Object.fromEntries(COLLECTIONS.map((c, i) => [c, lists[i]])) as unknown as Record<CollectionName, Doc[]>
  const total = Object.values(by).reduce((n, l) => n + l.length, 0)
  if (!companySnap.exists() && total === 0) return null // project not seeded yet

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
    smmClients: pick('smmClients'),
    designItems: pick('designItems'),
    combos: pick('combos'),
  }
}
