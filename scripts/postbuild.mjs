// After vite build: per-route static HTML (title/description/og/canonical without JS, for WhatsApp/Google
// previews), sitemap.xml, robots.txt, llms.txt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { buildContent } from '../src/data/bundle.js'
import { routeList } from '../src/seo/meta.js'

const env = Object.fromEntries(
  ['.env', '.env.production', '.env.local', '.env.production.local'].flatMap((f) => {
    try {
      return readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split('=')[0], l.slice(l.indexOf('=') + 1).trim()])
    } catch {
      return []
    }
  }),
)
const SITE = (process.env.VITE_SITE_URL || env.VITE_SITE_URL || 'https://dts-portfolio.vercel.app').replace(/\/+$/, '')
const raw = JSON.parse(readFileSync('src/data/data.json', 'utf8'))
const te = JSON.parse(readFileSync('src/data/te.json', 'utf8'))
const links = JSON.parse(readFileSync('src/data/social-links.json', 'utf8'))
const content = buildContent(raw, te, links)
const videoCats = JSON.parse(readFileSync('src/data/video-cats.json', 'utf8'))
const routes = routeList(content, videoCats)
const base = readFileSync('dist/index.html', 'utf8')
const cmap = JSON.parse(readFileSync('src/data/cloudinary-map.json', 'utf8'))
// Link-preview image: Cloudinary JPEG 1200x630 crop of the screenshot (WhatsApp/Facebook handle JPEG best)
const ogFor = (local) =>
  /^https?:\/\//.test(local) ? { url: local, w: 1200, h: 630 } : cmap[local] ? { url: cmap[local].replace('/image/upload/', '/image/upload/f_jpg,q_80,w_1200,h_630,c_fill,g_north/').replace(/\.webp$/, '.jpg'), w: 1200, h: 630 } : { url: `${SITE}${local}`, w: 1440, h: 900 }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function page(r) {
  const url = `${SITE}${r.path === '/' ? '/' : r.path}`
  const og = r.image ? ogFor(r.image) : null
  const image = og ? og.url : `${SITE}/og.png`
  let h = base
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(r.title)}</title>`)
  h = h.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
  h = h.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
  h = h.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(r.title)}$2`)
  h = h.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
  h = h.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
  h = h.replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(r.title)}$2`)
  h = h.replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
  if (r.image) {
    h = h.replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${image}$2`)
    h = h.replace(/(<meta property="og:image:width" content=")[^"]*(")/, (_m, a, b) => a + og.w + b).replace(/(<meta property="og:image:height" content=")[^"]*(")/, (_m, a, b) => a + og.h + b)
    h = h.replace(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${image}$2`)
  }
  return h
}

for (const r of routes) {
  const file = r.path === '/' ? 'dist/index.html' : `dist${r.path}.html`
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, page(r))
}

const today = new Date().toISOString().slice(0, 10)
writeFileSync(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
    .map((r) => `  <url><loc>${SITE}${r.path === '/' ? '/' : r.path}</loc><lastmod>${today}</lastmod><priority>${r.path === '/' ? '1.0' : r.path.split('/').length > 2 ? '0.6' : '0.8'}</priority></url>`)
    .join('\n')}\n</urlset>\n`,
)
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${SITE}/sitemap.xml\n`)

const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(n)
const c = content
writeFileSync(
  'dist/llms.txt',
  `# Dream Team Services

> Digital agency in Kakinada, Andhra Pradesh, India. AI video ads, business websites, custom software (school and gym management), social media management, and design & branding. Contact: WhatsApp / phone +91 99599 35203 (https://wa.me/919959935203). Languages: English, Telugu.

## Services and prices (INR)
${c.services.map((s) => `- [${s.name}](${SITE}/${s.id}): ${s.blurb} ${s.fromPrice != null ? `From ${inr(s.fromPrice)}.` : 'Price on request.'}`).join('\n')}

## Video ad prices
${c.adPackages.map((p) => `- [${p.duration}](${SITE}/ads/${p.id}): Promotional ${inr(p.promotional)}, Cinematic ${inr(p.cinematic)}. 1 free poster with every ad.`).join('\n')}
- Bulk: ${c.company.adBulkOffer}

## Social media packages (per month)
${c.socialPackages.map((p) => `- [${p.name}](${SITE}/social/${p.id}): ${inr(p.price)} – ${p.items.join(', ')}`).join('\n')}

## Design & branding
${c.designItems.map((d) => `- ${d.name}: ${inr(d.price)}${d.unit ? ` ${d.unit}` : ''}`).join('\n')}

## Combo offers
${c.combos.map((k) => `- [${k.name}](${SITE}/offers/${k.id}): ${k.items}. ${inr(k.now)} (was ${inr(k.was)})`).join('\n')}

## Websites built (${c.websites.length})
${c.websites.map((w) => `- [${w.name}](${SITE}/websites/p/${w.slug}) – ${w.kind}: ${w.desc} Live: ${w.url}`).join('\n')}

## Clients (${c.clients.length})
${c.clients.map((x) => `- [${x.name}](${SITE}/clients/${x.slug})${x.kind ? ` – ${x.kind}` : ''}: ${x.services.join(', ')}${x.social.length ? `. Social: ${x.social.map((s) => s.url).join(', ')}` : ''}${x.testimonials.length ? `. Video review: ${x.testimonials[0].videoUrl}` : ''}`).join('\n')}

## Software
${c.software.map((s) => `- [${s.name}](${SITE}/software/${s.slug}): ${s.desc}`).join('\n')}
`,
)
console.log(`postbuild: ${routes.length} route pages, sitemap, robots, llms.txt (site ${SITE})`)
