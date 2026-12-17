// Copies assets-raw/{shots,logos} into public/, picks up social profile screenshots + links from assets-raw/social,
// and writes src/data/assets.json (files present at build time) + src/data/social-links.json.
//
// Social input (written by whoever captures the profiles):
//   assets-raw/social/<slug>-<ig|fb|yt>-<desktop|mobile>.webp
//   assets-raw/social/social.json  [{ client, slug, instagram, facebook, youtube }]   (null = no account found)
// <slug> may be the client slug, an alias, a linked website slug or the slugified client name; files are renamed to the
// client's own slug in public/social/ so the app finds them by convention (/social/<slug>-<ig|fb|yt>-<view>.webp).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { buildContent, matchClient } from '../src/data/bundle.js'

const pairs = [['assets-raw/shots', 'public/shots'], ['assets-raw/logos', 'public/logos']]
for (const [from, to] of pairs) {
  if (!existsSync(from)) continue
  mkdirSync(to, { recursive: true })
  for (const f of readdirSync(from)) if (!f.startsWith('anand-travels')) cpSync(`${from}/${f}`, `${to}/${f}`)
}
if (existsSync('assets-raw/school-software.jpg')) cpSync('assets-raw/school-software.jpg', 'public/shots/school-software.jpg')
if (existsSync('assets-raw/gym-software.jpg')) cpSync('assets-raw/gym-software.jpg', 'public/shots/gym-software.jpg')

// --- social profiles ---
const SRC = 'assets-raw/social'
if (existsSync(SRC)) {
  const raw = JSON.parse(readFileSync('src/data/data.json', 'utf8'))
  const te = JSON.parse(readFileSync('src/data/te.json', 'utf8'))
  const clients = buildContent(raw, te, {}).clients
  const links = {}
  const unmatched = []
  const jsonFile = `${SRC}/social.json`
  // meta.json: { order: [slug...] strongest first, facebookVerified: [slug...] } (optional)
  const meta = existsSync(`${SRC}/meta.json`) ? JSON.parse(readFileSync(`${SRC}/meta.json`, 'utf8')) : {}
  const fbOk = Array.isArray(meta.facebookVerified) ? new Set(meta.facebookVerified) : null
  const order = Array.isArray(meta.order) ? meta.order : []
  if (existsSync(jsonFile)) {
    const list = JSON.parse(readFileSync(jsonFile, 'utf8'))
    for (const e of Array.isArray(list) ? list : []) {
      const c = matchClient(clients, e.slug, e.client || e.name)
      if (!c) {
        unmatched.push(`social.json: ${e.slug || e.client}`)
        continue
      }
      for (const p of ['instagram', 'facebook', 'youtube']) {
        if (p === 'facebook' && fbOk && !fbOk.has(e.slug) && !fbOk.has(c.slug)) continue
        if (typeof e[p] === 'string' && /^https?:\/\//.test(e[p].trim())) (links[c.slug] ||= {})[p] = e[p].trim()
      }
      const r = Math.max(order.indexOf(e.slug), order.indexOf(c.slug))
      if (links[c.slug] && r >= 0) links[c.slug].rank = r + 1
      if (links[c.slug] && e.handles && typeof e.handles === 'object') links[c.slug].handles = e.handles
    }
  }
  writeFileSync('src/data/social-links.json', JSON.stringify(links, null, 2) + '\n')
  rmSync('public/social', { recursive: true, force: true })
  mkdirSync('public/social', { recursive: true })
  let n = 0
  for (const f of readdirSync(SRC)) {
    const m = /^(.+)-(ig|fb|yt)-(desktop|mobile)\.(webp|png|jpe?g)$/i.exec(f)
    if (!m) continue
    const c = matchClient(clients, m[1], '')
    if (!c) {
      unmatched.push(`file: ${f}`)
      continue
    }
    cpSync(`${SRC}/${f}`, `public/social/${c.slug}-${m[2].toLowerCase()}-${m[3].toLowerCase()}.${m[4].toLowerCase()}`)
    n++
  }
  console.log(`social: ${Object.keys(links).length} clients with links, ${n} screenshots${unmatched.length ? `\n  unmatched (fix the slug): ${unmatched.join(', ')}` : ''}`)
}

const files = []
for (const dir of ['shots', 'logos', 'brand', 'social']) {
  if (!existsSync(`public/${dir}`)) continue
  for (const f of readdirSync(`public/${dir}`)) files.push(`/${dir}/${f}`)
}
writeFileSync('src/data/assets.json', JSON.stringify({ files: files.sort() }, null, 1) + '\n')
console.log(`assets.json: ${files.length} files`)
