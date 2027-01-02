import { col, getAuthMod, getDb } from '../../lib/firebase'

/** The website's own server, which talks to the Google script (videos). */
export async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { auth } = await getAuthMod()
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
  const j = (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as T & { error?: string }
  if (j.error) throw new Error(j.error)
  return j
}

export async function hiddenPageVideos(): Promise<string[]> {
  const { db, fs } = await getDb()
  return ((await fs.getDoc(fs.doc(db, col('settings'), 'site'))).data()?.hiddenVideos as string[] | undefined) ?? []
}

export async function setPageVideo(id: string, hide: boolean) {
  const { db, fs } = await getDb()
  await fs.setDoc(fs.doc(db, col('settings'), 'site'), { hiddenVideos: hide ? fs.arrayUnion(id) : fs.arrayRemove(id), updatedAt: fs.serverTimestamp() }, { merge: true })
}

export const errText = (e: unknown) => {
  const x = e as { code?: string; message: string }
  return x.code === 'permission-denied' ? 'Save avvaledu: ee ID ki database lo admin permission inka ledu.' : x.message
}

export function signInError(e: unknown) {
  const code = (e as { code?: string }).code ?? ''
  if (['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)) return 'ID leka password thappu.'
  if (code === 'auth/too-many-requests') return 'Chala sarlu try chesaru. Konni nimishalu aagi malli try cheyyandi.'
  if (code === 'auth/network-request-failed') return 'Internet connection chusi malli try cheyyandi.'
  return (e as Error).message
}
