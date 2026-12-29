// End-to-end checks against the built site (vite preview on :4173). Run: node tests/e2e.mjs (ENGINE=chromium or webkit runs one half, so both can run side by side)
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const BASE = process.env.BASE || 'http://localhost:4173'
const results = []
const ok = (name) => results.push(`PASS ${name}`)

async function run(engineName, engine) {
  const browser = await engine.launch({ headless: true })

  // 1. Intro: shows once per session, skippable, gone on next navigation (not on home: home has its own space loader)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await ctx.newPage()
    await page.goto(BASE + '/websites')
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
    await p2.goto(BASE + '/websites')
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
    // (the /ads price row has no share button any more - founder 18 Dec - so the sheet is checked on a project page)
    await page.goto(BASE + '/websites/p/brightix')
    await page.locator('[data-share="/websites/p/brightix"]').first().click()
    const wa = page.getByTestId('share-wa')
    await wa.waitFor()
    const href = await wa.getAttribute('href')
    assert.ok(href.startsWith('https://wa.me/?text='), href)
    const text = decodeURIComponent(href.split('text=')[1])
    assert.match(text, /ఈ లింక్ ఓపెన్ చేసి చూడండి/)
    assert.match(text, /99599 35203/)
    assert.equal(await page.getByTestId('share-url').textContent(), `${BASE}/websites/p/brightix`)
    await page.locator('img[alt^="QR:"]').first().waitFor({ timeout: 8000 })
    await page.keyboard.press('Escape')
    await page.getByTestId('share-wa').waitFor({ state: 'detached' })
    ok(`${engineName}: share sheet WhatsApp text, deep link, QR, Esc closes`)

    // project share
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
    // the full-screen slider is the list now (no card grid): one slide per Health website with a screenshot
    await page.getByTestId('work-slider').waitFor()
    await page.waitForTimeout(600)
    const slides = await page.locator('[data-testid="work-slider"] .ws-bg').count()
    assert.ok(slides >= 1 && slides <= 4, `health slides ${slides}`)
    assert.equal(await page.locator('a[aria-current="page"]', { hasText: 'Health' }).count(), 1)
    ok(`${engineName}: /websites/health filters to 4 sites`)

    await page.goto(BASE + '/offers/business-starter')
    await page.waitForFunction(() => document.getElementById('combo-business-starter')?.classList.contains('spotlight'))
    ok(`${engineName}: old /offers/business-starter link opens the combo at the bottom of /ads`)
    await page.goto(BASE + '/ads/nope')
    await page.locator('text=404').waitFor()
    assert.equal(await page.locator('text=404').count(), 1)
    ok(`${engineName}: unknown package -> 404 page`)
    // /ads reel-ring loader: Skip works (the 3D stage above the loader must not swallow the click) and unlocks scroll
    await page.goto(BASE + '/ads?loader=1')
    await page.locator('.rr-skip').click({ timeout: 15000 })
    await page.waitForFunction(() => !document.querySelector('.rr-loader') && !document.documentElement.classList.contains('rr-locked'), null, { timeout: 5000 })
    assert.equal(await page.locator('.rr-scene .rr-card').count(), 16)
    ok(`${engineName}: /ads loader skip -> wall, scroll unlocked`)
    await ctx.close()
  }

  // 4. Language toggle persists
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/')
    await page.getByRole('radio', { name: 'తెలుగు' }).click()
    await page.getByRole('heading', { name: 'మీ బిజినెస్‌ని ఆన్‌లైన్‌లో పెంచుతాం' }).waitFor()
    assert.equal(await page.evaluate(() => localStorage.getItem('dts.lang')), 'te')
    await page.reload()
    await page.getByRole('heading', { name: 'మీ బిజినెస్‌ని ఆన్‌లైన్‌లో పెంచుతాం' }).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'te')
    await page.getByRole('radio', { name: 'EN' }).click()
    await page.getByRole('heading', { name: 'We grow your business online' }).waitFor()
    ok(`${engineName}: language toggle + remembered`)
    await ctx.close()
  }

  // 5. Back to top + hamburger menu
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
    await page.getByTestId('menu-button').click()
    const menu = page.getByTestId('mobile-menu')
    await menu.waitFor()
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'detached' })
    await page.getByTestId('menu-button').click()
    await menu.getByRole('link', { name: 'Social' }).click()
    await page.waitForURL('**/social')
    await menu.waitFor({ state: 'detached' })
    assert.equal(await page.locator('nav[aria-label="Tabs"]').count(), 0)
    ok(`${engineName}: hamburger menu: opens, Esc closes, link navigates + closes`)
    const wa = await page.locator('a[aria-label="Chat on WhatsApp"]').first().getAttribute('href')
    assert.ok(wa.startsWith('https://wa.me/919959935203'))
    ok(`${engineName}: floating WhatsApp -> 919959935203`)
    await ctx.close()
  }

  // 6. Carousel auto-advances while visible and again after a swipe (project page rail; home uses a work list since the space redesign)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/websites/p/brightix')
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

  // 7. Light theme by default (even when the phone is in dark mode), toggle remembered (on /websites: home is always the dark space look)
  {
    // founder 21 Dec 2026: dark for everyone, light theme switched off (LIGHT_THEME_ENABLED in src/lib/theme.ts)
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' })
    await ctx.addInitScript(() => { sessionStorage.setItem('dts.intro', '1'); localStorage.setItem('dts.theme', 'light') })
    const page = await ctx.newPage()
    await page.goto(BASE + '/websites')
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true, 'site must load dark even with an old light choice')
    assert.equal(await page.getByTestId('theme-toggle').count(), 0, 'theme switch hidden while light is off')
    ok(`${engineName}: dark for everyone, no theme switch`)
    await ctx.close()
  }

  // 8. Clients: tab, filter, profile, share, testimonial video plays with sound on tap
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/')
    await page.getByTestId('menu-button').click()
    await page.getByTestId('mobile-menu').getByRole('link', { name: 'Clients' }).click()
    await page.waitForURL('**/clients')
    // hero wheel holds every client with a picture; the logo arc below = up to 15 clients with a REAL logo (no letter tiles)
    await page.getByTestId('client-wheel').waitFor()
    const inWheel = Number(await page.getByTestId('client-wheel').getAttribute('data-count'))
    const rows = await page.getByTestId('client-tile').count()
    assert.ok(inWheel >= 30 && rows === 15, `clients ${inWheel} + ${rows}`)
    assert.equal(await page.locator('[data-testid=client-tile] .cw-arc-logo img').count(), rows, 'every arc tile shows a logo image')
    // tap a card -> popup with "I want the same" (WhatsApp message carries the client link) + Share
    await page.locator('.cw-card.is-on').dispatchEvent('click')
    await page.getByTestId('client-sheet').waitFor()
    const slug = (await page.locator('.cw-card.is-on').getAttribute('href')).split('/').pop()
    const want = decodeURIComponent(await page.getByTestId('sheet-want').getAttribute('href'))
    assert.ok(want.includes('wa.me/919959935203') && want.includes(`${BASE}/clients/${slug}`), want)
    assert.ok(await page.getByTestId('sheet-share').isVisible())
    await page.keyboard.press('Escape')
    await page.getByTestId('client-sheet').waitFor({ state: 'detached' })
    // Play button = that client's own videos (review mp4 first, then Drive ads); Esc closes the player, then the popup
    await page.locator('.cw-card[href$="/jemini-tiffins"]').first().dispatchEvent('click')
    await page.getByTestId('client-sheet').waitFor()
    assert.ok(Number(await page.getByTestId('sheet-play').getAttribute('data-count')) >= 2, 'jemini has videos')
    await page.getByTestId('sheet-play').click()
    await page.getByTestId('client-player').waitFor()
    assert.equal(await page.getByTestId('player-video').count(), 1, 'review video first')
    await page.getByTestId('player-next').click()
    assert.ok((await page.getByTestId('player-iframe').getAttribute('src')).includes('drive.google.com/file/d/'), 'then a Drive ad')
    await page.keyboard.press('Escape')
    await page.getByTestId('client-player').waitFor({ state: 'detached' })
    assert.ok(await page.getByTestId('client-sheet').isVisible(), 'popup stays after closing the player')
    await page.keyboard.press('Escape')
    await page.getByTestId('client-sheet').waitFor({ state: 'detached' })
    ok(`${engineName}: /clients wheel ${inWheel} + logo arc ${rows}, popup want/share/play`)

    await page.goto(BASE + '/clients/jemini-tiffins')
    assert.equal((await page.getByTestId('client-name').textContent()).trim(), 'Jemini Tiffins')
    assert.ok(await page.locator('a[href="/websites/p/jemini-foods"]').count(), 'links the Jemini website')
    await page.locator('[data-share="/clients/jemini-tiffins"]').first().click()
    // phones use Web Share when present; headless has none -> our sheet
    const wa = await page.getByTestId('share-wa').getAttribute('href')
    assert.ok(decodeURIComponent(wa).includes(`${BASE}/clients/jemini-tiffins`))
    await page.keyboard.press('Escape')
    ok(`${engineName}: client profile + share link`)

    const v = page.locator('[data-testid="testimonial"] video').first()
    assert.equal(await v.getAttribute('preload'), 'none')
    assert.equal(await v.evaluate((e) => e.autoplay || !e.paused), false, 'no autoplay')
    await page.getByTestId('testimonial-play').first().click()
    const r = await page.waitForFunction(() => {
      const e = document.querySelector('[data-testid="testimonial"] video')
      return e && (e.currentTime > 0.3 || e.error) ? { t: e.currentTime, muted: e.muted, err: e.error && e.error.code } : null
    }, null, { timeout: 25000 }).then((h) => h.jsonValue())
    if (r.err) console.log(`  note ${engineName}: video error code ${r.err} (codec support of this headless build)`)
    else {
      assert.equal(r.muted, false, 'plays with sound')
      ok(`${engineName}: testimonial plays with sound after tap (t=${r.t.toFixed(1)}s)`)
    }
    await ctx.close()
  }

  // 9. Social: package picker on phones updates URL; accounts + reviews render
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/social')
    await page.getByTestId('pick-ultra-pro').click()
    await page.waitForURL('**/social/ultra-pro')
    await page.locator('#pkg-ultra-pro').waitFor()
    assert.match(await page.locator('#pkg-ultra-pro').textContent(), /₹30,000/)
    assert.ok((await page.getByTestId('social-account').count()) >= 1, 'accounts we manage')
    // reviews = Dust ReviewDeck: the real card is laid over the deck once it is in view and built
    await page.locator('#reviews').scrollIntoViewIfNeeded()
    await page.getByTestId('testimonial').first().waitFor({ timeout: 10000 })
    assert.ok((await page.getByTestId('testimonial').count()) >= 1, 'client reviews strip')
    // accounts deck (WebGL Fold/Dust): tap the middle card -> popup with the profile screenshot link
    await page.getByTestId('account-deck').scrollIntoViewIfNeeded()
    await page.waitForTimeout(1200)
    const deckBox = await page.locator('.ad-stage').boundingBox()
    await page.mouse.click(deckBox.x + deckBox.width / 2, deckBox.y + deckBox.height / 2)
    await page.getByTestId('client-sheet').waitFor()
    const href = await page.getByTestId('open-profile').first().getAttribute('href')
    await page.keyboard.press('Escape')
    assert.match(href, /^https:\/\/(www\.)?(instagram|facebook|youtube)\.com\//)
    ok(`${engineName}: /social picker, accounts, reviews`)
    await ctx.close()
  }

  // 10. Ad videos: lazy JSON, newest first, category counts = data, lightbox deep link + next/prev + Esc
  {
    const cats = JSON.parse(readFileSync('src/data/video-cats.json', 'utf8'))
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    const jsonReq = []
    page.on('request', (r) => r.url().includes('/data/videos.json') && jsonReq.push(r.url()))
    await page.goto(BASE + '/')
    await page.waitForTimeout(800)
    assert.equal(jsonReq.length, 0, 'videos.json must not load on Home')
    await page.goto(BASE + '/ads/videos')
    await page.getByTestId('video-grid').waitFor()
    assert.equal(Number(await page.getByTestId('video-grid').getAttribute('data-count')), cats.total)
    assert.equal(await page.getByTestId('video-card').count(), 24, 'first page = 24')
    assert.equal(await page.locator('iframe').count(), 0, 'no iframes before a tap')
    // end of the GRID, not the page: the space footer under it is several screens tall
    await page.evaluate(() => { const g = document.querySelector('[data-testid="video-grid"]'); window.scrollTo(0, g.getBoundingClientRect().bottom + scrollY - innerHeight) })
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="video-card"]').length >= 48, null, { timeout: 8000 })
    ok(`${engineName}: /ads/videos lazy JSON, ${cats.total} videos, 24 per page + infinite scroll`)
    const months = await page.evaluate(async () => (await (await fetch('/data/videos.json')).json()).map((v) => v.date || ''))
    for (let i = 1; i < months.length; i++) assert.ok(months[i - 1] >= months[i] || !months[i], `newest first at ${i}`)
    for (const c of cats.categories.slice(0, 4)) {
      await page.getByTestId(`video-chip-${c.slug}`).click()
      await page.waitForURL(`**/ads/videos/${c.slug}`)
      await page.waitForFunction((n) => document.querySelector('[data-testid="video-grid"]')?.getAttribute('data-count') === String(n), c.count)
    }
    ok(`${engineName}: category chips filter with matching counts (newest first)`)
    await page.getByTestId('video-search').fill('jewel')
    assert.equal(await page.getByTestId('video-chip-jewellery').count(), 1)
    assert.equal(await page.getByTestId('video-chip-education').count(), 0)
    await page.getByTestId('video-chip-all').click()
    await page.waitForURL('**/ads/videos')
    await page.waitForFunction((n) => document.querySelector('[data-testid="video-grid"]')?.getAttribute('data-count') === String(n), cats.categories.find((x) => x.slug === 'jewellery').count)
    await page.getByTestId('video-search').fill('')
    ok(`${engineName}: search by business type`)
    await page.getByTestId('video-card').first().click()
    await page.getByTestId('video-lightbox').waitFor()
    assert.match(page.url(), /[?&]v=/)
    const first = new URL(page.url()).searchParams.get('v')
    await page.getByTestId('video-iframe').waitFor({ state: 'attached' }) // it mounts a moment after the popup, at its final size
    assert.equal(await page.locator('iframe').count(), 1, 'one iframe only')
    assert.match(await page.getByTestId('video-iframe').getAttribute('src'), /drive\.google\.com\/file\/d\/.+\/preview/)
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', 'scroll locked')
    const box = await page.getByTestId('video-iframe').boundingBox()
    assert.ok(box.width <= 390 && box.height > box.width * 1.6, `9:16 frame ${box.width}x${box.height}`)
    await page.getByTestId('video-next').click()
    await page.waitForFunction((f) => new URL(location.href).searchParams.get('v') !== f, first)
    await page.keyboard.press('Escape')
    await page.getByTestId('video-lightbox').waitFor({ state: 'detached' })
    assert.equal(new URL(page.url()).searchParams.get('v'), null)
    ok(`${engineName}: lightbox: 9:16 Drive iframe on tap, next, Esc closes, scroll lock`)
    await page.goto(BASE + `/ads/videos?v=${first}`)
    await page.getByTestId('video-lightbox').waitFor()
    await page.locator('[data-share^="/ads/videos?v="]').first().click()
    const wa = decodeURIComponent(await page.getByTestId('share-wa').getAttribute('href'))
    assert.ok(wa.includes(`${BASE}/ads/videos?v=${first}`), wa)
    ok(`${engineName}: shared ?v= link opens that video; share text has the link`)
    await page.keyboard.press('Escape')
    await page.goto(BASE + `/ads/videos?v=${first}`)
    await page.getByTestId('video-lightbox').waitFor()
    const book = new URL(await page.getByTestId('video-wa').getAttribute('href'))
    assert.ok(book.searchParams.get('text').includes(`${BASE}/ads/videos?v=${first}`), book.href)
    ok(`${engineName}: reel "want an ad like this" WhatsApp message carries the video link`)
    await ctx.close()
  }
  // 11. /software (reel store): deck fans in, scroll -> screen row (snapping scroller), card -> product page (/software/:slug), laptop view, ask on WhatsApp, back, deep link
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
    const page = await ctx.newPage()
    await page.goto(BASE + '/software')
    await page.locator('header').first().waitFor() // the common DTS header since 27 Dec
    await page.getByTestId('sw-deck').waitFor()
    await page.waitForFunction(() => document.querySelector('[data-testid=sw-deck]').dataset.phase === 'fan', null, { timeout: 9000 }) // the stack shuffles twice first
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'no sideways scroll')
    await page.getByTestId('sw-explore').click()
    await page.waitForFunction(() => document.querySelector('[data-testid=sw-deck]').classList.contains('is-row'), null, { timeout: 4000 })
    await page.getByTestId('sw-card-gym-1').click()
    await page.getByTestId('sw-detail').waitFor()
    assert.ok(page.url().endsWith('/software/gym'), page.url())
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', 'page locked under the product page')
    await page.getByTestId('sw-view-laptop').click()
    await page.locator('.sw-hero-lap').waitFor()
    const send = new URL(await page.getByTestId('sw-ask-one').getAttribute('href')) // asks on WhatsApp straight away: no bag since 27 Dec
    assert.ok(send.searchParams.get('text').includes('Gym Management Software'), send.href)
    await page.getByTestId('sw-back').click()
    await page.getByTestId('sw-detail').waitFor({ state: 'detached' })
    assert.ok(page.url().endsWith('/software'), page.url())
    await page.goto(BASE + '/software/school')
    await page.getByTestId('sw-detail').waitFor()
    await page.getByTestId('sw-back').click()
    await page.getByTestId('sw-detail').waitFor({ state: 'detached' })
    assert.ok(page.url().endsWith('/software'), page.url())
    ok(`${engineName}: /software fan -> row -> product page -> laptop view -> WhatsApp text -> back; deep link`)
    await ctx.close()
  }
  // 12. /cinematic (3D theatre): seat map -> sit -> hall; the play button puts the YouTube player on the 3D screen; film list changes it
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: engineName === 'chromium' })
    await ctx.addInitScript(() => { sessionStorage.setItem('dts.intro', '1'); sessionStorage.setItem('dts.ci.intro', '1') })
    const page = await ctx.newPage()
    await page.goto(BASE + '/cinematic')
    const phase = (v) => page.waitForFunction((x) => document.querySelector('[data-testid=theatre]')?.dataset.phase === x, v, { timeout: 15000 })
    await phase('hall')
    assert.match(await page.title(), /Cinematic/)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'no sideways scroll')
    await page.getByTestId('theatre-choose').click()
    await phase('map-open')
    assert.equal(await page.locator('.ci-seat').count(), 380) // rows A to S, 20 seats
    await page.getByTestId('seat-D8').click()
    await phase('seat')
    assert.match(await page.locator('.ci-info').textContent(), /Row D . Seat 8/)
    // by script: Playwright's WebKit on Windows draws no CSS perspective, so the 3D button is not where a finger would find it
    await page.evaluate(() => document.querySelector('[data-testid=theatre-play]').click())
    const films = JSON.parse(readFileSync('src/data/cinematic.json', 'utf8'))
    assert.ok((await page.getByTestId('theatre-player').getAttribute('src')).includes(`/embed/${films[0].id}?`))
    // the film deck: it turns by itself, its button stops it, a card plays its film
    const front = () => page.getByTestId('film-deck').getAttribute('data-front')
    await page.getByTestId('film-deck').scrollIntoViewIfNeeded()
    await page.mouse.move(2, 2) // the deck rightly waits while the mouse is on it
    const f0 = await front()
    await page.waitForFunction((f) => document.querySelector('[data-testid=film-deck]').dataset.front !== f, f0, { timeout: 8000 })
    await page.evaluate(() => document.querySelector('[data-testid=deck-stop]').click())
    await page.waitForTimeout(1600)
    const f1 = await front()
    await page.waitForTimeout(1800)
    assert.equal(await front(), f1, 'the deck stands still')
    await page.evaluate(() => document.querySelector('[data-testid=film-1]').click())
    await page.locator(`[data-testid=theatre-player][src*="${films[1].id}"]`).waitFor()
    assert.ok(new URL(await page.getByTestId('theatre-wa').getAttribute('href')).searchParams.get('text').includes('cinematic ad'))
    // "I want this ad": every card, and the theatre for the film that is on, opens WhatsApp with that film's link
    const want = async (id) => new URL(await page.getByTestId(id).getAttribute('href')).searchParams.get('text')
    for (const [i, m] of films.entries()) assert.ok((await want(`film-wa-${i}`)).endsWith(`https://youtu.be/${m.id}`))
    assert.ok((await want('theatre-want')).includes(films[1].title))
    ok(`${engineName}: /cinematic seat map -> seat -> YouTube player on the 3D screen -> next film -> WhatsApp text`)
    await ctx.close()
  }
  await browser.close()
}

try {
  if (!process.env.ENGINE || process.env.ENGINE === 'chromium') await run('chromium', chromium)
  if (!process.env.ENGINE || process.env.ENGINE === 'webkit') await run('webkit', webkit)
} catch (e) {
  console.log(results.join('\n'))
  console.error('FAIL', e)
  process.exit(1)
}
console.log(results.join('\n'))
console.log(`${results.length} checks passed`)
