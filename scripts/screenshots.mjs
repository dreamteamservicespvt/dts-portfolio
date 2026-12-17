// Screenshots + layout checks. Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/screenshots.mjs [--quick]
// Writes shots-review/<engine>/<scheme>/<width>/<route>.png and prints any horizontal overflow / broken image.
import { chromium, webkit } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { buildContent } from '../src/data/bundle.js'
import { routeList } from '../src/seo/meta.js'

const BASE = process.env.BASE || 'http://localhost:4173'
const quick = process.argv.includes('--quick')
const c = buildContent(JSON.parse(readFileSync('src/data/data.json', 'utf8')), JSON.parse(readFileSync('src/data/te.json', 'utf8')), JSON.parse(readFileSync('src/data/social-links.json', 'utf8')))
const all = [...routeList(c, JSON.parse(readFileSync('src/data/video-cats.json', 'utf8'))).map((r) => r.path), '/admin', '/does-not-exist']
const shotRoutes = ['/', '/ads', '/ads/30-sec', '/ads/videos', '/ads/videos/jewellery', '/websites', '/websites/health', '/websites/p/indus-crop-care', '/websites/p/rebuild-womens', '/software', '/software/school', '/social', '/social/plus', '/clients', '/clients/jemini-tiffins', '/clients/standard-elevators', '/clients/lk-chemicals', '/design', '/offers', '/offers/branding-kit', '/admin', '/does-not-exist']
const widths = quick ? [390, 1440] : [360, 390, 430, 768, 1440]
const only = (process.argv.find((a) => a.startsWith('--engine=')) || '').split('=')[1]
const engines = (quick ? [['chromium', chromium]] : [['chromium', chromium], ['webkit', webkit]]).filter(([n]) => !only || n === only)
const schemes = ['light', 'dark']
const issues = []
const slug = (p) => (p === '/' ? 'home' : p.slice(1).replace(/\//g, '_'))

async function settle(page) {
  await page.evaluate(async () => {
    const h = () => document.documentElement.scrollHeight
    for (let y = 0; y < h(); y += Math.round(innerHeight * 0.7)) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 90))
    }
    window.scrollTo(0, 0)
    await new Promise((r) => setTimeout(r, 400))
  })
  await page.waitForTimeout(500)
}

async function check(page, label) {
  const r = await page.evaluate(() => {
    const out = []
    const vw = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > vw + 1) out.push(`page scrollWidth ${document.documentElement.scrollWidth} > ${vw}`)
    for (const el of document.querySelectorAll('main *, header *, footer *')) {
      const b = el.getBoundingClientRect()
      if (b.width && b.right > vw + 1 && !el.closest('.overflow-x-auto, .no-scrollbar, [aria-roledescription="carousel"], iframe, .overflow-hidden')) {
        out.push(`overflow: <${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}"> right=${Math.round(b.right)}`)
        if (out.length > 4) break
      }
    }
    for (const img of document.images) if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) out.push(`broken img ${img.getAttribute('src')}`)
    return out
  })
  for (const x of r) issues.push(`${label}: ${x}`)
}

for (const [ename, engine] of engines) {
  const browser = await engine.launch({ headless: true })
  for (const scheme of schemes) {
    for (const w of widths) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, colorScheme: scheme, deviceScaleFactor: 1, isMobile: ename === 'chromium' && w < 768, hasTouch: w < 768 })
      await ctx.addInitScript((sc) => {
        sessionStorage.setItem('dts.intro', '1')
        localStorage.setItem('dts.theme', sc)
      }, scheme)
      const page = await ctx.newPage()
      const routes = quick || ename === 'webkit' || scheme === 'dark' || (w !== 360 && w !== 1440) ? shotRoutes : all
      for (const route of routes) {
        await page.goto(BASE + route, { waitUntil: 'load' }); await page.waitForTimeout(600)
        await settle(page)
        await check(page, `${ename}/${scheme}/${w}${route}`)
        if (shotRoutes.includes(route)) {
          const dir = `shots-review/${ename}/${scheme}/${w}`
          mkdirSync(dir, { recursive: true })
          await page.screenshot({ path: `${dir}/${slug(route)}.png`, fullPage: true })
        }
      }
      await ctx.close()
    }
  }
  // Telugu pass
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 860 }, colorScheme: 'light', isMobile: ename === 'chromium' && w < 768, hasTouch: w < 768 })
    await ctx.addInitScript(() => {
      sessionStorage.setItem('dts.intro', '1')
      localStorage.setItem('dts.lang', 'te')
    })
    const page = await ctx.newPage()
    for (const route of shotRoutes.filter((r) => r !== '/admin')) {
      await page.goto(BASE + route, { waitUntil: 'load' }); await page.waitForTimeout(600)
      await settle(page)
      await check(page, `${ename}/te/${w}${route}`)
      const dir = `shots-review/${ename}/te/${w}`
      mkdirSync(dir, { recursive: true })
      await page.screenshot({ path: `${dir}/${slug(route)}.png`, fullPage: true })
    }
    await ctx.close()
  }
  await browser.close()
}
writeFileSync(`shots-review/issues-${only || 'all'}.txt`, issues.join('\n') + '\n')
console.log(issues.length ? `${issues.length} issues:\n${issues.slice(0, 60).join('\n')}` : 'no layout issues found')
