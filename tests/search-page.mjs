// BASE=http://localhost:5173 ENGINE=chromium|webkit node tests/search-page.mjs [shots-dir]
// The videos search box (founder 2 Jan 2027): suggestions, wrong spellings, filters from words, the language chip.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:5173'
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const name = process.env.ENGINE || 'chromium'
const shots = process.argv[2]
const browser = await engine.launch()
const count = (page) => page.getAttribute('[data-testid="video-grid"]', 'data-count').then(Number)
for (const [w, h] of [[390, 844], [1440, 900], [360, 640]]) {
  const phone = w < 1024
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark', isMobile: w < 800, hasTouch: w < 800 })
  await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
  const page = await ctx.newPage()
  await page.goto(`${BASE}/ads/videos`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-testid="video-grid"]', { timeout: 30000 })
  const all = await count(page)

  // empty box: popular searches
  await page.click('[data-testid="video-search"]')
  await page.waitForSelector('[data-testid="search-panel"]')
  assert.ok(await page.isVisible('[data-testid^="search-pop-"]'), 'popular searches')
  if (phone) {
    const box = await page.$eval('[data-testid="video-search-box"]', (e) => { const r = e.getBoundingClientRect(); return [getComputedStyle(e).position, r.top, r.height] })
    assert.equal(box[0], 'fixed', 'phones: the search fills the screen')
    assert.ok(box[1] <= 1 && box[2] >= h - 2, `full screen: ${box}`)
  }

  // a wrong spelling: suggestions + results for the right word
  await page.fill('[data-testid="video-search"]', 'jewlery')
  await page.waitForSelector('[data-testid="search-opt-cat"]')
  const first = await page.textContent('[data-testid="search-panel"] [role="option"]')
  assert.match(first, /Jewellery/, `first suggestion: ${first}`)
  if (shots) await page.screenshot({ path: `${shots}/search-${w}-${name}.png` })
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-testid="search-panel"]', { state: 'detached' })
  await page.waitForFunction(() => new URL(location.href).searchParams.get('q'))
  const jew = await count(page)
  assert.ok(jew > 0 && jew < all, `jewellery ads: ${jew}`)
  assert.match(await page.textContent('[data-testid="search-understood"]'), /Jewellery/)
  const cats = await page.$$eval('[data-testid="video-grid"] li', (els) => els.length)
  assert.ok(cats > 0)
  if (shots) await page.screenshot({ path: `${shots}/search-result-${w}-${name}.png` })

  // keyboard: arrow down + Enter picks a suggestion (laptops)
  if (!phone) {
    await page.fill('[data-testid="video-search"]', 'food')
    await page.waitForSelector('[data-testid="search-opt-cat"]')
    await page.keyboard.press('ArrowDown')
    assert.equal(await page.getAttribute('[role="option"]:first-child', 'aria-selected'), 'true')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-testid="search-panel"]', { state: 'detached' })
    // outside click closes it
    await page.click('[data-testid="video-search"]')
    await page.waitForSelector('[data-testid="search-panel"]')
    await page.mouse.click(1300, 850)
    await page.waitForSelector('[data-testid="search-panel"]', { state: 'detached' })
  }

  // clear, then the language chip
  await page.fill('[data-testid="video-search"]', '')
  if (phone) await page.click('[data-testid="search-back"]')
  else await page.keyboard.press('Escape')
  await page.waitForFunction((n) => Number(document.querySelector('[data-testid="video-grid"]')?.getAttribute('data-count')) === n, all)
  await page.click('[data-testid="lang-menu"]')
  await page.waitForSelector('[data-testid="fest-filters"]')
  if (shots) await page.screenshot({ path: `${shots}/lang-${w}-${name}.png` })
  const other = page.locator('[data-testid^="lang-"]:not([data-testid="lang-all"]):not([data-testid="lang-menu"]):not([data-testid="lang-telugu"])').first()
  const label = (await other.textContent()).replace(/[\d,]+\s*$/, '').trim()
  await other.click()
  await page.waitForFunction(() => new URL(location.href).searchParams.get('lang'))
  const n = await count(page)
  assert.ok(n > 0 && n < all, `${label}: ${n}`)
  assert.match(await page.textContent('[data-testid="lang-menu"]'), new RegExp(label))
  // the language stays when the business type changes
  await page.click('[data-testid="video-chip-all"]')
  assert.ok(new URL(page.url()).searchParams.get('lang'), 'language kept')
  console.log(`${name} ${w}: all ${all}, jewellery ${jew}, ${label} ${n} OK`)
  await ctx.close()
}
await browser.close()
console.log('ALL PASS')
