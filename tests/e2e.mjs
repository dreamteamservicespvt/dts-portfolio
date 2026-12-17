// End-to-end checks against the built site (vite preview on :4173). Run: node tests/e2e.mjs
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const BASE = process.env.BASE || 'http://localhost:4173'
const results = []
const ok = (name) => results.push(`PASS ${name}`)

async function run(engineName, engine) {
  const browser = await engine.launch({ headless: true })

  // 1. Intro: shows once per session, skippable, gone on next navigation
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await ctx.newPage()
    await page.goto(BASE + '/')
    await page.getByTestId('intro').waitFor({ state: 'visible', timeout: 4000 })
    const t0 = Date.now()
    await page.getByTestId('intro-skip').click()
    await page.getByTestId('intro').waitFor({ state: 'detached', timeout: 3000 })
    assert.ok(Date.now() - t0 < 3000)
    await page.goto(BASE + '/ads')
    await page.waitForTimeout(500)
    assert.equal(await page.getByTestId('intro').count(), 0, 'intro must not replay in the same session')
    ok(`${engineName}: intro once per session + skippable`)
    // auto-dismiss within 2.5 s in a fresh session
    const ctx2 = await browser.newContext()
    const p2 = await ctx2.newPage()
    await p2.goto(BASE + '/')
    await p2.getByTestId('intro').waitFor({ state: 'visible', timeout: 4000 })
    await p2.getByTestId('intro').waitFor({ state: 'detached', timeout: 3500 })
    ok(`${engineName}: intro auto-closes <= ~2.8 s`)
    await ctx2.close()
    await ctx.close()
  }

  // 2. Share sheet (desktop: no Web Share) - wa.me text + deep link + copy + QR
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/ads/45-sec')
    await page.locator('[data-share="/ads/45-sec"]').first().click()
    const wa = page.getByTestId('share-wa')
    await wa.waitFor()
    const href = await wa.getAttribute('href')
    assert.ok(href.startsWith('https://wa.me/?text='), href)
    const text = decodeURIComponent(href.split('text=')[1])
    assert.match(text, /45 sec Promotional Video Ad – ₹1,499 \+ 1 FREE poster/)
    assert.match(text, /ఈ లింక్ ఓపెన్ చేసి చూడండి/)
    assert.ok(text.includes(`${BASE}/ads/45-sec`), text)
    assert.match(text, /99599 35203/)
    assert.equal(await page.getByTestId('share-url').textContent(), `${BASE}/ads/45-sec`)
    assert.ok(await page.locator('img[alt^="QR:"]').count())
    await page.keyboard.press('Escape')
    await page.getByTestId('share-wa').waitFor({ state: 'detached' })
    ok(`${engineName}: share sheet WhatsApp text, deep link, QR, Esc closes`)

    // project share
    await page.goto(BASE + '/websites/p/brightix')
    await page.locator('[data-share="/websites/p/brightix"]').first().click()
    const h2 = decodeURIComponent((await page.getByTestId('share-wa').getAttribute('href')).split('text=')[1])
    assert.ok(h2.includes(`${BASE}/websites/p/brightix`) && h2.includes('Brightix Cleaning Solutions'))
    ok(`${engineName}: project share link`)
    await ctx.close()
  }

  // 3. Deep links land on the right item, highlighted
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/ads/1-min')
    assert.equal(await page.getByTestId('dur-1-min').getAttribute('aria-checked'), 'true')
    assert.match(await page.getByTestId('price-promotional').textContent(), /₹1,999/)
    assert.match(await page.getByTestId('price-cinematic').textContent(), /₹3,999/)
    await page.waitForFunction(() => document.getElementById('ad-panel')?.classList.contains('spotlight'))
    ok(`${engineName}: /ads/1-min selects 1 min and highlights`)
    await page.getByTestId('dur-15-sec').click()
    await page.waitForURL('**/ads/15-sec')
    assert.match(await page.getByTestId('price-promotional').textContent(), /₹499/)
    ok(`${engineName}: duration picker updates URL + price`)

    await page.goto(BASE + '/social/pro')
    await page.waitForFunction(() => document.getElementById('pkg-pro')?.classList.contains('spotlight'))
    await page.waitForTimeout(1500)
    const box = await page.locator('#pkg-pro').boundingBox()
    assert.ok(box && box.y < 844 && box.y + box.height > 0, 'pro card scrolled into view')
    ok(`${engineName}: /social/pro scrolls to Pro + highlights`)

    await page.goto(BASE + '/websites/health')
    await page.locator('#sector-grid article').first().waitFor()
    await page.waitForTimeout(600)
    const cards = await page.locator('#sector-grid article').count()
    assert.equal(cards, 4)
    assert.equal(await page.locator('a[aria-current="page"]', { hasText: 'Health' }).count(), 1)
    ok(`${engineName}: /websites/health filters to 4 sites`)

    await page.goto(BASE + '/offers/business-starter')
    await page.waitForFunction(() => document.getElementById('combo-business-starter')?.classList.contains('spotlight'))
    ok(`${engineName}: /offers/business-starter highlights`)
    await page.goto(BASE + '/ads/nope')
    await page.locator('text=404').waitFor()
    assert.equal(await page.locator('text=404').count(), 1)
    ok(`${engineName}: unknown package -> 404 page`)
    await ctx.close()
  }

  // 4. Language toggle persists
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/')
    await page.getByRole('radio', { name: 'తెలుగు' }).click()
    await page.getByRole('heading', { name: 'మీకు ఏం కావాలి?' }).waitFor()
    assert.equal(await page.evaluate(() => localStorage.getItem('dts.lang')), 'te')
    await page.reload()
    await page.getByRole('heading', { name: 'మీకు ఏం కావాలి?' }).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'te')
    await page.getByRole('radio', { name: 'EN' }).click()
    await page.getByRole('heading', { name: 'What do you need?' }).waitFor()
    ok(`${engineName}: language toggle + remembered`)
    await ctx.close()
  }

  // 5. Back to top + tab bar
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/')
    await page.mouse.wheel(0, 3000)
    await page.waitForTimeout(400)
    await page.evaluate(() => window.scrollTo(0, 3000))
    const btn = page.getByRole('button', { name: 'Back to top' })
    await btn.waitFor()
    await btn.click()
    await page.waitForFunction(() => window.scrollY < 5, null, { timeout: 4000 })
    ok(`${engineName}: back-to-top`)
    await page.getByRole('navigation', { name: 'Tabs' }).getByRole('link', { name: 'Social' }).click()
    await page.waitForURL('**/social')
    ok(`${engineName}: tab bar navigation`)
    const wa = await page.locator('a[aria-label="Chat on WhatsApp"]').first().getAttribute('href')
    assert.ok(wa.startsWith('https://wa.me/919959935203'))
    ok(`${engineName}: floating WhatsApp -> 919959935203`)
    await ctx.close()
  }

  // 6. Carousel auto-advances while visible and again after a swipe
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/')
    const rail = page.locator('[aria-roledescription="carousel"] > div').first()
    await rail.scrollIntoViewIfNeeded()
    const x0 = await rail.evaluate((e) => e.scrollLeft)
    await page.waitForTimeout(4800)
    const x1 = await rail.evaluate((e) => e.scrollLeft)
    assert.ok(x1 > x0, `auto-advance ${x0} -> ${x1}`)
    await rail.evaluate((e) => {
      e.dispatchEvent(new Event('touchstart'))
      e.dispatchEvent(new Event('touchend'))
    })
    await page.waitForTimeout(7000)
    const x2 = await rail.evaluate((e) => e.scrollLeft)
    assert.notEqual(x2, x1, 'resumes after touch')
    ok(`${engineName}: carousel auto-advance + resume after touch`)
    await ctx.close()
  }
  await browser.close()
}

try {
  await run('chromium', chromium)
  await run('webkit', webkit)
} catch (e) {
  console.log(results.join('\n'))
  console.error('FAIL', e)
  process.exit(1)
}
console.log(results.join('\n'))
console.log(`${results.length} checks passed`)
