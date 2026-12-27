// The written page (#pre) must never be seen by a visitor, must go away when the app starts, and must be readable without JS.
// BASE=http://localhost:4180 node tests/start.mjs [chromium|webkit]
import { chromium, webkit } from 'playwright'
const BASE = process.env.BASE || 'http://localhost:4180'
const only = process.argv[2]
const paths = ['/', '/ads', '/ads/videos/automobile', '/cinematic', '/websites', '/websites/p/grt-packers', '/software', '/social', '/design', '/ads?offer=branding-kit', '/clients', '/clients/gt-grounds', '/no-such-page', '/admin']
let bad = 0
for (const [name, engine] of Object.entries({ chromium, webkit })) {
  if (only && only !== name) continue
  const b = await engine.launch()
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } })
    await ctx.addInitScript(() => {
      window.__seen = 0
      const look = () => { const p = document.getElementById('pre'); if (p && p.getClientRects().length) window.__seen++; requestAnimationFrame(look) }
      requestAnimationFrame(look)
    })
    await Promise.all([0, 1, 2].map(async (lane) => {
      for (const p of paths.filter((_, i) => i % 3 === lane)) {
        const page = await ctx.newPage(), errs = []
        page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)))
        try {
          await page.goto(BASE + p, { waitUntil: 'domcontentloaded' })
          await page.waitForFunction(() => !document.getElementById('pre'), null, { timeout: 30000 })
          if (p !== '/admin') await page.locator('h1').first().waitFor({ state: 'attached', timeout: 20000 })
          const r = await page.evaluate(() => ({ seen: window.__seen, h1: document.querySelectorAll('h1').length, wide: document.documentElement.scrollWidth - innerWidth }))
          const ok = !r.seen && !errs.length && (p === '/admin' || r.h1 === 1)
          if (!ok) bad++
          console.log(ok ? 'PASS' : 'FAIL', name, width, p, JSON.stringify(r), errs.join(' | '))
        } catch (e) { bad++; console.log('FAIL', name, width, p, String(e).slice(0, 200), errs.join(' | ')) }
        await page.close()
      }
    }))
    await ctx.close()
  }
  const off = await (await b.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })).newPage()
  for (const p of ['/', '/clients/gt-grounds']) {
    await off.goto(BASE + p)
    const ok = await off.locator('h1').first().isVisible()
    if (!ok) bad++
    console.log(ok ? 'PASS' : 'FAIL', name, 'no JavaScript', p)
  }
  await b.close()
}
console.log(bad ? `${bad} FAIL` : 'ALL PASS')
process.exit(bad ? 1 : 0)
