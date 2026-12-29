// /ads/videos on phones + desktop: category share link, landing on the list, the hero moving on by itself, the browser's own Install.
// Needs a build with VITE_SITE_URL = BASE and `node tests/serve-dist.mjs 4180`. ENGINE=chromium|webkit, OUT=<folder> for pictures.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:4180'
const OUT = process.env.OUT
const name = process.env.ENGINE || 'chromium'
const browser = await { chromium, webkit }[name].launch()
const ok = (s) => console.log(`PASS ${name}: ${s}`)
const y = (page, id) => page.getByTestId(id).evaluate((e) => Math.round(e.getBoundingClientRect().top))
const open = async (path, { w = 390, h = 844, lang = 'en', ...o } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768, ...o })
  await ctx.addInitScript((l) => { sessionStorage.setItem('dts.intro', '1'); localStorage.setItem('dts.lang', l) }, lang)
  const page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  await page.goto(BASE + path)
  await page.getByTestId('video-grid').waitFor()
  return page
}
const shot = (page, n) => OUT && page.screenshot({ path: `${OUT}/${name}-${n}.png` })

const landing = async (w, h, lang) => {
  const page = await open('/ads/videos/food-restaurant', { w, h, lang })
  await page.waitForTimeout(900)
  assert.ok(Math.abs((await y(page, 'video-bar')) - (w < 768 ? 0 : 72)) <= 1, `${w}: the list section is on top`)
  assert.equal(await page.getByTestId('video-chip-food-restaurant').getAttribute('aria-pressed'), 'true')
  const bad = await page.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.video-act')].filter((b) => b.scrollWidth > b.clientWidth + 1).length }))
  assert.deepEqual(bad, { side: 0, cut: 0 }, `${w} ${lang}`)
  await shot(page, `land-${w}-${lang}`)
  assert.deepEqual(page.errors, [])
  await page.context().close()
}
const sharing = async () => {
  const page = await open('/ads/videos/food-restaurant', { w: 1440, h: 900 })
  await page.locator('.video-act[data-share]').click()
  const wa = decodeURIComponent(await page.getByTestId('share-wa').getAttribute('href'))
  assert.ok(wa.includes(`${BASE}/ads/videos/food-restaurant`) && wa.includes('Food & Restaurant'), wa)
  ok('share: link and text carry the chosen type')
  await page.context().close()
}
const idle = async () => {
  const page = await open('/ads/videos')
  await page.waitForTimeout(2500) // the 5 s start once the list has loaded
  assert.equal(await page.evaluate(() => scrollY), 0, 'waits first')
  await page.waitForFunction(() => Math.abs(document.querySelector('[data-testid="video-bar"]').getBoundingClientRect().top) <= 1, null, { timeout: 12000 })
  await page.waitForTimeout(600)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(8500)
  assert.equal(await page.evaluate(() => scrollY), 0, 'only once per page load')
  ok('hero: moves on after 5 s without a touch, once')
  await page.context().close()
}
const offline = async () => {
  if (name !== 'chromium') return
  const page = await open('/ads/videos')
  const cdp = await page.context().newCDPSession(page)
  assert.deepEqual((await cdp.send('Page.getAppManifest')).errors, [])
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), [])
  await page.evaluate(async () => {
    for (let i = 0; i < 100; i++) {
      const files = await (await caches.open('dts-files-1')).keys()
      if (navigator.serviceWorker.controller && files.length > 5 && (await caches.match('/data/videos.json')) && (await caches.match('/ads/videos'))) return
      await new Promise((r) => setTimeout(r, 200))
    }
    throw new Error('the page was not kept for offline within 20 s')
  })
  await page.waitForTimeout(1500)
  await page.context().setOffline(true)
  await page.goto(BASE + '/ads/videos/food-restaurant')
  await page.getByTestId('video-grid').waitFor()
  ok('app: installable, and the page opens without internet')
  await page.context().close()
}
// The browser's Install takes the type on screen: right in the shipped page, and after picking another type
const install = async () => {
  const page = await open('/ads/videos/food-restaurant')
  assert.equal(await page.getByText('Install app').count(), 0, 'no button on the page')
  const html = await (await page.request.get(`${BASE}/ads/videos/food-restaurant`)).text()
  assert.ok(html.includes('rel="manifest" href="/app/food-restaurant.webmanifest"'), 'shipped page')
  const slugs = await page.locator('[data-testid^="video-chip-"]').evaluateAll((l) => l.map((e) => e.dataset.testid.slice(11)).filter((x) => x !== 'all'))
  const apps = await Promise.all([...slugs, 'videos'].map(async (x) => (await page.request.get(`${BASE}/app/${x}.webmanifest`)).json()))
  apps.forEach((m, i) => assert.equal(m.start_url, slugs[i] ? `/ads/videos/${slugs[i]}` : '/ads/videos'))
  assert.equal(new Set(apps.map((m) => m.id)).size, slugs.length + 1)
  assert.equal(new Set(apps.map((m) => m.name)).size, slugs.length + 1, 'every app has its own name')
  await page.evaluate(() => document.querySelector('[data-testid="video-chip-education"]').click())
  await page.waitForURL('**/education')
  await page.waitForFunction(() => document.querySelector('link[rel=manifest]').getAttribute('href') === '/app/education.webmanifest')
  if (name === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    const m = await cdp.send('Page.getAppManifest')
    assert.ok(m.url.endsWith('/app/education.webmanifest') && !m.errors.length, m.url)
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), [])
  }
  ok(`install: ${apps.length} apps, always the type on screen (${apps[0].name}, ${apps[1].name})`)
  await page.context().close()
}
const all = await Promise.allSettled([
  (async () => {
    for (const [w, h, l] of [[360, 640, 'te'], [390, 844, 'en'], [430, 932, 'te'], [820, 1180, 'en'], [1440, 900, 'en']]) await landing(w, h, l)
    ok('category link opens on its videos at 360, 390, 430, 820 and 1440')
  })(),
  sharing(), idle(), offline(), install(),
])
await browser.close()
const bad = all.filter((r) => r.status === 'rejected')
bad.forEach((r) => console.log(`FAIL ${name}:`, r.reason?.message?.slice(0, 600)))
process.exit(bad.length ? 1 : 0)
