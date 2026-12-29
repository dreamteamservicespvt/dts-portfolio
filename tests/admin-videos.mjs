// /admin: all videos since the first upload + page videos + company, and what the public pages then show.
// Needs the emulators and the dev server of tests/admin-e2e.mjs. Run: node tests/admin-videos.mjs [--shots]   (ENGINE=webkit for the iPhone engine)
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099'
const BASE = process.env.BASE || 'http://localhost:5180'
const SHOTS = process.argv.includes('--shots')
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const old = JSON.parse(readFileSync('public/data/videos.json', 'utf8'))
const reel = JSON.parse(readFileSync('src/data/ad-carousel.json', 'utf8'))
const films = JSON.parse(readFileSync('src/data/cinematic.json', 'utf8'))
const fresh = [1, 2, 3].map((i) => ({ id: `freshcopy${i}`, category: 'Jewellery', date: '2026-12-28', at: '', duration: 20, sizeMB: 9, desc: `Gold offer ${i}` }))

await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-dts/databases/(default)/documents', { method: 'DELETE' })
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-dts/accounts', { method: 'DELETE' })
initializeApp({ projectId: 'demo-dts' })
const db = getFirestore()
await db.doc('pf_settings/admins').set({ emails: ['owner@dts.test'] })
await getAuth().createUser({ email: 'owner@dts.test', password: 'emulator-only-1', emailVerified: true })
const site = async () => (await db.doc('pf_settings/site').get()).data()?.hiddenVideos ?? []

async function until(fn) {
  for (let i = 0; i < 50; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)) }
  throw new Error('never became true: ' + fn)
}

const browser = await engine.launch()
const hidden = new Set([old[5].id]), sets = []
async function open(viewport) {
  const ctx = await browser.newContext({ viewport })
  await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
  await ctx.route(/drive\.google\.com|ytimg\.com/, (r) => r.abort())
  await ctx.route('**/api/videos*', (r) => r.fulfill({ json: { videos: fresh.filter((v) => !hidden.has(v.id)), hidden: [...hidden].filter((id) => !id.startsWith('fresh')) } }))
  await ctx.route('**/api/search*', (r) => r.fulfill({ json: { ids: [old[100].id, fresh[1].id] } }))
  await ctx.route('**/api/sync', (r) => {
    const b = r.request().postDataJSON()
    if (b.action === 'set') { sets.push(b); hidden[b.what === 'hide' ? 'add' : 'delete'](b.id) }
    return r.fulfill({ json: { run: null, live: 3, check: [], held: [], failed: [], categories: ['Jewellery'], hidden: fresh.filter((v) => hidden.has(v.id)).map((v) => ({ ...v, text: v.desc, hidden: true })) } })
  })
  return ctx.newPage()
}
const page = await open({ width: 1440, height: 900 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const card = (text) => page.getByTestId('video-card').filter({ hasText: text })
async function shots(n) {
  if (!SHOTS) return
  for (const w of [390, 1440]) for (const scheme of ['light', 'dark']) {
    await page.setViewportSize({ width: w, height: 900 })
    await page.evaluate((x) => { document.documentElement.classList.toggle('dark', x === 'dark'); document.documentElement.dataset.theme = x }, scheme)
    await page.waitForTimeout(700)
    await page.screenshot({ path: `shots-review/admin-${n}-${engine.name()}-${w}-${scheme}.png` })
  }
}
async function noSideScroll() {
  for (const width of [360, 390, 412, 430, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll at ${width}`)
  }
}
try {
  await page.goto(BASE + '/admin')
  await page.getByTestId('admin-id').fill('owner')
  await page.getByTestId('admin-password').fill('emulator-only-1')
  await page.getByTestId('admin-submit').click()
  await page.getByTestId('library-on').filter({ hasText: /^2,098$/ }).waitFor({ timeout: 25000 })
  await page.getByTestId('library-off').filter({ hasText: /^1$/ }).waitFor()
  const first = page.getByTestId('library-day').first()
  assert.match(await first.innerText(), /28 Dec,? 2026[\s\S]*3 videos/)
  await first.getByRole('button', { expanded: false }).click()
  assert.equal(await first.getByTestId('video-card').count(), 3)
  let seen = 0
  while (await page.getByRole('button', { name: /^Inka chupinchu/ }).count()) await page.getByRole('button', { name: /^Inka chupinchu/ }).click()
  for (const t of await page.getByTestId('library-day').allInnerTexts()) seen += Number(/(\d+) videos?$/.exec(t.trim().split('\n').find((l) => /^\d+ videos?$/.test(l)))[1])
  assert.equal(seen, old.length + 3)
  console.log(`PASS all ${seen} videos are in day folders, ${await page.getByTestId('library-day').count()} days`)
  await noSideScroll()
  if (SHOTS) await page.evaluate(() => document.querySelector('[data-testid=library]').scrollIntoView())
  await shots('library')

  await first.getByTestId('video-card').filter({ hasText: 'Gold offer 1' }).getByRole('button', { name: 'Hide' }).click()
  await card('Gold offer 1').getByRole('button', { name: 'Show' }).waitFor()
  await page.getByLabel('Shown or hidden').selectOption('off')
  assert.equal(await page.getByTestId('video-card').count(), 2)
  await card('Gold offer 1').getByRole('button', { name: 'Show' }).click()
  await page.getByTestId('library-found').filter({ hasText: /^1 videos/ }).waitFor()
  await page.getByLabel('Shown or hidden').selectOption('all')
  await page.getByLabel('Business type filter').selectOption('Gym & Fitness')
  await page.getByTestId('library-found').filter({ hasText: new RegExp(`^${old.filter((v) => v.category === 'Gym & Fitness').length} videos`) }).waitFor()
  await page.getByLabel('Business type filter').selectOption('')
  await page.getByLabel('Search videos').fill('zzz')
  await page.getByTestId('library-found').filter({ hasText: /^2 videos/ }).waitFor()
  await page.getByLabel('Search videos').fill('')
  assert.deepEqual(sets.map((s) => [s.what, s.id]), [['hide', 'freshcopy1'], ['unhide', 'freshcopy1']])
  console.log('PASS hide, show, hidden list, business type filter, search by meaning')

  // an old video that also plays in the Home reel goes from both places
  const both = old.find((v) => v.id === reel[1].id || v.id === reel[0].id)
  await page.getByLabel('Search videos').fill(both.date)
  await page.locator(`[data-testid=video-card]:has(a[href*="${both.id}"])`).getByRole('button', { name: 'Hide' }).click()
  await page.locator(`[data-testid=video-card]:has(a[href*="${both.id}"])`).getByRole('button', { name: 'Show' }).waitFor()
  await until(async () => (await site()).join() === both.id)
  await page.locator(`[data-testid=video-card]:has(a[href*="${both.id}"])`).getByRole('button', { name: 'Show' }).click()
  await page.locator(`[data-testid=video-card]:has(a[href*="${both.id}"])`).getByRole('button', { name: 'Hide' }).waitFor()
  await until(async () => (await site()).length === 0)
  console.log('PASS an old video used on Home hides in both places and comes back')

  await page.getByRole('tab', { name: 'Page videos' }).click()
  const grp = (k) => page.getByTestId(`page-${k}`).getByTestId('video-card')
  assert.deepEqual([await grp('reel').count(), await grp('films').count(), await grp('clients').count()], [reel.length, films.length, 64])
  await noSideScroll()
  await shots('pages')
  for (let i = 0; i < reel.length - 8; i++) {
    await grp('reel').nth(i).getByRole('button', { name: 'Hide' }).click()
    await grp('reel').nth(i).getByRole('button', { name: 'Show' }).waitFor()
  }
  await grp('reel').nth(10).getByRole('button', { name: 'Hide' }).click()
  await page.getByRole('alert').filter({ hasText: 'kaneesam 8' }).waitFor()
  await grp('films').nth(0).getByRole('button', { name: 'Hide' }).click()
  await grp('films').nth(0).getByRole('button', { name: 'Show' }).waitFor()
  assert.equal((await site()).length, reel.length - 8 + 1)
  console.log('PASS page videos: 3 lists, hide, not below what the page needs')

  await page.getByRole('tab', { name: 'Company' }).click()
  await page.getByTestId('company-edit').click()
  await page.locator('#f-whatsapp').fill('12')
  await page.getByTestId('admin-save').click()
  await page.getByTestId('admin-msg').filter({ hasText: 'Error' }).waitFor()
  await shots('company')
  await page.getByTestId('company-edit').click()
  await page.locator('#f-city').fill('కాకినాడ సిటీ')
  await page.getByTestId('admin-save').click()
  await page.getByTestId('admin-msg').filter({ hasText: 'Saved' }).waitFor()
  const co = (await db.doc('pf_settings/company').get()).data()
  assert.equal(co.city, 'కాకినాడ సిటీ')
  assert.match(co.whatsapp, /^91\d{10}$/)
  assert.ok(co.social.instagram)
  assert.equal(co.websiteSectors, undefined)
  console.log('PASS company: bad number refused, edit saved, links kept')

  // public pages: the hidden ones are gone, the rest works
  const pub = await open({ width: 390, height: 844 })
  pub.on('pageerror', (e) => errors.push('public: ' + e.message))
  await pub.goto(BASE + '/cinematic')
  await pub.waitForFunction(([gone, next]) => document.body.innerHTML.includes(next) && !document.body.innerHTML.includes(gone), [films[0].title, films[1].title], { timeout: 20000 })
  await pub.goto(BASE + '/')
  for (let y = 0; y < 12 && !(await pub.locator('.gr-all').count()); y++) { await pub.mouse.wheel(0, 900); await pub.waitForTimeout(250) }
  await pub.locator('.gr-all').waitFor({ state: 'attached' })
  await pub.waitForFunction((src) => !document.querySelector(`img[src="${src}"]`), reel[0].poster, { timeout: 10000 })
  assert.ok(await pub.locator(`img[src="${reel[8].poster}"]`).count(), 'the other cards are there')
  assert.deepEqual(errors, [])
  console.log('PASS public: hidden film and hidden reel cards are gone, the others play on, no page errors')
  console.log(`ALL PASS (${engine.name()})`)
} catch (e) {
  await page.screenshot({ path: 'shots-review/admin-videos-fail.png' })
  console.log('FAIL', e.message, errors)
  process.exitCode = 1
}
await browser.close()
