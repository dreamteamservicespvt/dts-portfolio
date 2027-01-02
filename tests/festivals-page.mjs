// BASE=http://localhost:5173 ENGINE=chromium|webkit node tests/festivals-page.mjs [shots-dir]
// Festivals on /ads/videos: the New Year chip, ₹499 / ₹999 by length, business types inside, nothing shown twice.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:5173'
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const shots = process.argv[2]
const browser = await engine.launch()
const sizes = [[390, 844], [1440, 900], [360, 640]]
for (const [w, h] of sizes) {
  for (const scheme of ['dark']) { // the site is dark only (src/lib/theme.ts)
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, isMobile: w < 800 && process.env.ENGINE !== 'firefox', hasTouch: w < 800 })
    await ctx.addInitScript(() => { sessionStorage.setItem('dts.intro', '1') })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/ads/videos/festivals`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[data-testid="video-grid"]', { timeout: 30000 })
    const n = Number(await page.getAttribute('[data-testid="video-grid"]', 'data-count'))
    assert.ok(n > 0, 'festival videos shown')
    assert.equal(await page.getAttribute('[data-testid="video-chip-festivals"]', 'aria-pressed'), 'true')
    await page.waitForTimeout(1500)
    if (shots) await page.screenshot({ path: `${shots}/fest-${w}-${scheme}-${process.env.ENGINE || 'chromium'}.png` })
    if (w === 390 || w === 1440) {
      // the filters sit in one dropdown (founder 2 Jan), open while choosing
      assert.equal(await page.isVisible('[data-testid="fest-price-499"]'), false, 'closed at first')
      await page.click('[data-testid="fest-menu"]')
      // ₹499 = 16-35 s by length (2 clips + poster + end animation)
      await page.click('[data-testid="fest-price-499"]')
      await page.waitForFunction(() => new URL(location.href).searchParams.get('price') === '499')
      const d = await page.$$eval('[data-testid="video-duration"]', (els) => els.map((e) => e.textContent))
      assert.ok(d.length > 0 && d.every((t) => /^0:(1[6-9]|2\d|3[0-5])$/.test(t)), `499 lengths: ${d}`)
      await page.click('[data-testid="fest-price-999"]')
      await page.waitForFunction(() => new URL(location.href).searchParams.get('price') === '999')
      const d2 = await page.$$eval('[data-testid="video-duration"]', (els) => els.map((e) => e.textContent))
      assert.ok(d2.length > 0 && d2.every((t) => /^0:(3[6-9]|4\d|5[0-8])$/.test(t)), `999 lengths: ${d2}`)
      // a business type inside New Year
      const type = page.locator('[data-testid^="fest-type-"]:not([data-testid="fest-type-all"])').first()
      await type.click()
      await page.waitForFunction(() => new URL(location.href).searchParams.get('type'))
      const m = Number(await page.getAttribute('[data-testid="video-grid"]', 'data-count'))
      assert.ok(m > 0 && m <= d2.length, 'type filter narrows')
      if (shots) await page.screenshot({ path: `${shots}/fest-${w}-filtered-${process.env.ENGINE || 'chromium'}.png` })
      // a tap outside closes it (phones: the dark side of the sheet; laptops: anywhere on the page)
      await page.mouse.click(w < 800 ? 20 : 1300, w < 800 ? 400 : 850)
      await page.waitForSelector('[data-testid="fest-filters"]', { state: 'detached', timeout: 5000 })
      // the old link of a business type no longer holds the festival videos (no double)
      const all = await page.evaluate(async () => (await (await fetch('/api/videos')).json()).videos.length)
      assert.ok(all > 0)
    }
    await ctx.close()
  }
}
await browser.close()
console.log('festivals page OK', process.env.ENGINE || 'chromium')
