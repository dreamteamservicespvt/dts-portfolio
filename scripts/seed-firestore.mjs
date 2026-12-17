// Seeds every pf_* collection from src/data/data.json (+ te.json). Idempotent (doc id = slug/id).
//
// Emulator:   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seed-firestore.mjs --project demo-dts
// Live:       SERVICE_ACCOUNT=path/to/key.json node scripts/seed-firestore.mjs --project dts-review
// Admin list: ADMIN_EMAILS="a@x.com,b@y.com" (written to pf_settings/admins; default = VITE_ADMIN_EMAILS from .env.production)
// Simpler for live: sign in at /admin and press "Import starter data" (no service account needed),
// then add pf_settings/admins { emails: [...] } in the Firebase console.
import { readFileSync } from 'node:fs'
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { buildContent } from '../src/data/bundle.js'

const arg = (k) => {
  const i = process.argv.indexOf(k)
  return i > -1 ? process.argv[i + 1] : undefined
}
const projectId = arg('--project') || process.env.FIREBASE_PROJECT || 'demo-dts'
const sa = process.env.SERVICE_ACCOUNT
if (!process.env.FIRESTORE_EMULATOR_HOST && !sa && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Set FIRESTORE_EMULATOR_HOST (emulator) or SERVICE_ACCOUNT=<key.json> (live).')
  process.exit(1)
}
const opts = { projectId }
if (sa) opts.credential = cert(JSON.parse(readFileSync(sa, 'utf8')))
else if (!process.env.FIRESTORE_EMULATOR_HOST) opts.credential = applicationDefault()
initializeApp(opts)
const db = getFirestore()
db.settings({ ignoreUndefinedProperties: true })

const raw = JSON.parse(readFileSync('src/data/data.json', 'utf8'))
const te = JSON.parse(readFileSync('src/data/te.json', 'utf8'))
const links = JSON.parse(readFileSync('src/data/social-links.json', 'utf8'))
const c = buildContent(raw, te, links)
const envProd = (() => {
  try {
    return readFileSync('.env.production', 'utf8')
  } catch {
    return ''
  }
})()
const emails = (process.env.ADMIN_EMAILS || /VITE_ADMIN_EMAILS=(.*)/.exec(envProd)?.[1] || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)

const cols = { services: 'id', adPackages: 'id', adSamples: 'id', websites: 'slug', software: 'slug', socialPackages: 'id', clients: 'slug', designItems: 'id', combos: 'id' }
let n = 0
for (const [name, key] of Object.entries(cols)) {
  const batch = db.batch()
  for (const r of c[name]) {
    batch.set(db.collection(`pf_${name}`).doc(String(r[key])), { ...r, updatedAt: FieldValue.serverTimestamp() })
    n++
  }
  await batch.commit()
  console.log(`pf_${name}: ${c[name].length}`)
}
await db.doc('pf_settings/company').set({ ...c.company, updatedAt: FieldValue.serverTimestamp() })
if (emails.length) await db.doc('pf_settings/admins').set({ emails }, { merge: true })
console.log(`Seeded ${n} docs + pf_settings/company${emails.length ? ` + admins (${emails.join(', ')})` : ''} into ${projectId}`)
