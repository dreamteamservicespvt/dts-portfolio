// Uploads public/shots, public/logos, public/social, public/worlds (the /ads/videos planets) and the DTS logo through the unsigned preset and writes
// src/data/cloudinary-map.json ("/shots/x.webp" -> secure_url). Re-run safe: skips files already in the map
// unless --force. Run after `npm run sync-assets`.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname } from 'node:path'

const CLOUD = process.env.VITE_CLOUDINARY_CLOUD_NAME || 'dvmrhs2ek'
const PRESET = process.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'dts_portfolio'
const force = process.argv.includes('--force')
const MAP_FILE = 'src/data/cloudinary-map.json'
const map = existsSync(MAP_FILE) ? JSON.parse(readFileSync(MAP_FILE, 'utf8')) : {}

const files = []
for (const dir of ['shots', 'logos', 'social', 'worlds']) {
  if (!existsSync(`public/${dir}`)) continue
  for (const f of readdirSync(`public/${dir}`)) if (/\.(png|jpe?g|webp|svg|ico)$/i.test(f)) files.push(`/${dir}/${f}`)
}
for (const f of ['logo-on-light.png', 'logo-on-dark.png', 'mark-on-light.png', 'mark-on-dark.png']) files.push(`/brand/${f}`)

const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' }
let ok = 0
let fail = 0
async function upload(path, withId) {
  const ext = extname(path).toLowerCase()
  const body = new FormData()
  body.append('file', new Blob([readFileSync(`public${path}`)], { type: types[ext] || 'application/octet-stream' }), basename(path))
  body.append('upload_preset', PRESET)
  if (withId) body.append('public_id', `dts-portfolio${path.slice(0, -ext.length)}`)
  const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body })
  const j = await r.json()
  if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`)
  return j.secure_url
}
for (const p of files) {
  if (map[p] && !force) continue
  if (/\.(ico|svg)$/.test(p)) continue // favicons/SVG stay local (already tiny and sharp)
  try {
    let url
    try {
      url = await upload(p, true)
    } catch (e) {
      // preset may forbid a custom public_id: keep whatever Cloudinary assigns
      url = await upload(p, false)
    }
    map[p] = url
    ok++
    process.stdout.write('.')
  } catch (e) {
    fail++
    console.error(`\n${p}: ${e.message}`)
  }
  writeFileSync(MAP_FILE, JSON.stringify(map, null, 1) + '\n')
}
console.log(`\nuploaded ${ok}, failed ${fail}, map has ${Object.keys(map).length} entries -> ${MAP_FILE}`)
