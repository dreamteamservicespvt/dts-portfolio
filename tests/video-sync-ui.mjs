// /admin > Videos and the search on /ads/videos, with the Google side faked. Needs the emulators + dev server of tests/admin-e2e.mjs.
// Run: node tests/video-sync-ui.mjs [--shots]   (ENGINE=webkit for the iPhone engine)
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const BASE = process.env.BASE || 'http://localhost:5180'
const SHOTS = process.argv.includes('--shots')
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const name = engine.name()
const cats = ['Jewellery', 'Travel', 'Gym & Fitness']
const item = (i, status, o = {}) => ({ src: `s${i}`, id: status === 'live' ? `copy${i}` : '', name: `video-${i}.mp4`, status, why: '', category: 'Jewellery', festival: '', language: 'Telugu', text: 'Gold ornaments festival offer for a jewellery shop', date: '2026-12-28', hidden: false, ...o })
let run = null, live = [], check = [item(90, 'check', { category: '', why: 'no picture' })], calls = [], drop = 0, setup = false
const dayOf = (date, skipped) => { const l = live.filter((x) => x.date === date); return { date, found: l.length + skipped, live: l.length, skipped, fest: l.filter((x) => x.festival).length } }
const view = () => ({ run, live: live.length, found: live.length + 2, fest: live.filter((x) => x.festival).length, festivals: ['New Year'], languages: ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'English'], check, held: [item(91, 'hold', { name: 'Jan 3', why: '2027-01-03' })], failed: [item(92, 'error', { name: 'sonalika.mp4', why: 'AI 503: high demand' })], days: [dayOf('2026-12-28', 2), dayOf('2026-12-27', 0)], categories: cats, searchReady: 640, searchLeft: 1456 })

const browser = await engine.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
const fakeGoogle = async () => {
  await ctx.route('**/drive.google.com/**', (r) => r.abort())
  await ctx.route('**/api/sync', async (r) => {
    const b = r.request().postDataJSON()
    calls.push(b)
    assert.match(r.request().headers().authorization, /^Bearer .+/)
    if (setup) return r.fulfill({ status: 503, json: { error: 'setup' } })
    if (drop > 0) { drop--; return r.fulfill({ status: 502, json: { error: 'network' } }) }
    if (b.action === 'day') return r.fulfill({ json: { day: b.day, items: live.filter((x) => x.date === b.day) } })
    if (b.action === 'step' && !(run.pausedUntil > Date.now())) {
      await new Promise((x) => setTimeout(x, 900))
      if (run.phase === 'scan') run = { ...run, phase: 'copy', total: 12, now: 'up.mp4' }
      else { for (let i = 0; i < 4; i++) live.push(item(live.length, 'live', { date: live.length % 3 ? '2026-12-28' : '2026-12-27' })); run = { ...run, done: run.done + 4, added: run.added + 4, now: 'cab.mp4' }; if (run.done === 12) run = { ...run, active: false, now: '', skipped: 2, held: 1, check: 1, endedAt: Date.now() } }
    } else if (b.action === 'set') {
      if (b.what === 'festival') live = live.map((x) => (x.src === b.src ? { ...x, festival: b.festival } : x))
      if (b.what === 'language') live = live.map((x) => (x.src === b.src ? { ...x, language: b.language, languageSet: true } : x))
      if (b.what === 'hide') live = live.map((x) => (x.id === b.id ? { ...x, hidden: true } : x))
      if (b.what === 'show') { assert.equal(b.category, 'Travel'); check = [] }
    }
    return r.fulfill({ json: view() })
  })
}
const page = await ctx.newPage()
const errors = []
// WebKit words a request cut off by a reload as "access control checks"; on our own address it can't be a real one
page.on('pageerror', (e) => /localhost:\d+\/\S* due to access control checks/.test(e.message) || errors.push(e.message))
const shot = async (n) => {
  if (!SHOTS) return
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const scheme of ['light', 'dark']) {
    await page.setViewportSize({ width: w, height: h })
    await page.evaluate((s) => { document.documentElement.classList.toggle('dark', s === 'dark'); document.documentElement.dataset.theme = s }, scheme)
    await page.waitForTimeout(900) // colours fade when the theme changes
    await page.screenshot({ path: `shots-review/sync-${n}-${name}-${w}-${scheme}.png` })
  }
}
try {
  await page.goto(BASE + '/admin')
  const api = (path, body, headers = {}) => fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/' + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }).then((r) => r.json())
  const ID = `owner@dts.test`, PW = 'emulator-only-1', admin = { authorization: 'Bearer owner' }
  await api('accounts:signUp?key=demo-key', { email: ID, password: PW })
  const { users } = await api('projects/demo-dts/accounts:lookup', { email: [ID] }, admin)
  await api('projects/demo-dts/accounts:update', { localId: users[0].localId, password: PW, emailVerified: true }, admin)
  if (SHOTS) await shot('signin')
  await page.getByTestId('admin-id').fill(ID)
  await page.getByTestId('admin-password').fill(PW)
  await page.getByTestId('admin-submit').click()
  const title = page.getByTestId('sync-title'), text = page.getByTestId('sync-text')
  await title.waitFor({ timeout: 20000 })
  await fakeGoogle()
  await page.reload()
  await page.getByText('Choose a business type').waitFor({ timeout: 20000 })
  assert.equal(await page.getByRole('button', { name: /sync/i }).count(), 0)
  assert.match(await title.innerText(), /^Next sync: (today|tomorrow) 2 PM$/)
  assert.ok(calls.every((c) => ['status', 'day'].includes(c.action)), 'opening the page starts nothing')
  assert.equal(await page.getByText('AI 503').count(), 0)
  console.log('PASS Videos is the first thing after sign-in, no sync button, nothing starts by itself')

  run = { active: true, phase: 'scan', total: 0, done: 0, added: 0, check: 0, skipped: 0, held: 0, failed: 0, now: '', error: '' } // 2 PM
  await page.reload()
  await text.filter({ hasText: 'Looking for new videos' }).waitFor()
  await text.filter({ hasText: '4 / 12 done · 8 left · 33%' }).waitFor()
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '33')
  drop = 2 // two failed answers in the middle must not stop it
  await shot('running')
  await text.filter({ hasText: '12 new videos added to the website' }).waitFor({ timeout: 30000 })
  console.log('PASS progress: searching, 4 / 12 · 33%, survives 2 network drops, 12 added')

  const days = page.getByTestId('sync-day'), rows = (i) => days.nth(i).getByTestId('sync-row')
  await rows(0).nth(7).waitFor()
  assert.equal(await rows(0).count(), 8)
  assert.equal(await days.getByRole('alert').count(), 0, 'a network drop shows no error in a folder')
  assert.match(await days.nth(0).innerText(), /28 Dec,? 2026[\s\S]*10 in Drive · 8 on the website[\s\S]*2 not on the website/)
  assert.match(await page.getByTestId('sync-totals').innerText(), /14\s*Found in Drive\s*12\s*On the website\s*0\s*In New Year/)
  await rows(0).first().getByTestId('sync-festival').selectOption('New Year')
  await days.nth(0).getByText('1 in New Year').waitFor()
  await rows(0).first().getByTestId('sync-language').selectOption('Hindi')
  for (let i = 0; i < 50 && !calls.some((c) => c.what === 'language'); i++) await page.waitForTimeout(100)
  assert.equal(await rows(0).first().getByTestId('sync-language').inputValue(), 'Hindi', 'shown as the admin set it')
  assert.deepEqual(calls.filter((c) => c.what === 'language').map((c) => c.language), ['Hindi'])
  assert.deepEqual(calls.filter((c) => c.what === 'festival').map((c) => [c.src, c.festival]), [[live.find((x) => x.festival).src, 'New Year']])
  assert.equal(await rows(1).count(), 0, 'older days start closed')
  await days.nth(1).getByRole('button', { expanded: false }).click()
  await rows(1).nth(3).waitFor()
  assert.equal(await rows(1).count(), 4)
  console.log('PASS a folder per day: newest open, older ones open on tap, each with its own videos')

  await page.waitForTimeout(1100) // the posters grow in; measure them at rest
  for (const w of [360, 390, 412, 430, 1440]) {
    await page.setViewportSize({ width: w, height: 844 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll at ${w}`)
    const small = await page.locator('[data-testid=sync-row] button').evaluateAll((l) => l.filter((x) => x.getBoundingClientRect().height < 43.5).length)
    assert.equal(small, 0, `small buttons at ${w}`)
  }
  await shot('done')
  await page.getByTestId('sync-hide').first().click()
  await rows(0).filter({ hasText: 'video-1.mp4' }).getByRole('button', { name: 'Unhide' }).waitFor()
  const hid = calls.filter((c) => c.action === 'set').at(-1)
  assert.deepEqual([hid.what, hid.id], ['hide', 'copy1'])
  await page.getByTestId('sync-row').filter({ hasText: 'video-90.mp4' }).getByLabel('Business type').selectOption('Travel')
  await page.getByText('Choose a business type').waitFor({ state: 'detached' })
  console.log('PASS no sideways scroll 360-1440, hide, type for one without a picture')

  run = { ...run, active: true, phase: 'copy', total: 12, done: 8 }; live = live.slice(0, 8)
  await page.reload()
  await text.filter({ hasText: 'added to the website' }).waitFor({ timeout: 20000 })
  console.log('PASS page reopened during a run: it carries on')
  run = { ...run, active: true, phase: 'copy', total: 12, done: 8, error: 'AI 503: high demand', pausedUntil: Date.now() + 480000 }
  await page.reload()
  await text.filter({ hasText: '8 / 12 done · paused for a moment' }).waitFor({ timeout: 20000 })
  await page.waitForTimeout(1500)
  const n = calls.length
  await page.waitForTimeout(2500)
  assert.equal(calls.length, n, 'no hammering while it waits')
  assert.ok(await page.getByTestId('sync-hide').first().isEnabled())
  await shot('waiting')
  console.log('PASS AI busy: says so, waits quietly, the list still works')
  setup = true
  await page.reload()
  await page.getByTestId('sync-setup').waitFor({ timeout: 15000 })
  console.log('PASS before setup: a clear note, no error')

  // public page: synced videos first, hidden ones gone, search by meaning
  const old = await (await fetch(BASE + '/data/videos.json')).json()
  const gone = old[0].id
  let searchOk = true
  await ctx.route('**/api/videos', (r) => r.fulfill({ json: { videos: [{ id: 'NEW1', category: 'Travel', date: '2026-12-29', duration: 30, sizeMB: 20, desc: 'Cab service ad' }], hidden: [gone] } }))
  await ctx.route('**/api/search**', (r) => (searchOk ? r.fulfill({ json: { ids: [old[5].id, 'NEW1', gone] } }) : r.abort()))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/ads/videos')
  const grid = page.getByTestId('video-grid')
  await grid.waitFor({ timeout: 20000 })
  assert.equal(await grid.getAttribute('data-count'), String(old.length))
  assert.match(await page.getByTestId('video-card').first().getAttribute('aria-label'), /^Cab service ad/)
  await page.getByTestId('video-search').fill('car hire for wedding')
  await page.waitForFunction(() => document.querySelector('[data-testid=video-grid]')?.dataset.count === '2')
  assert.match(await page.getByTestId('video-card').nth(1).getAttribute('aria-label'), /^Cab service ad/, 'best match first, not newest')
  searchOk = false
  await page.getByTestId('video-search').fill('something else entirely')
  await page.getByText('No ad matches').waitFor()
  await page.getByTestId('video-search').fill('best jewellery offer')
  await page.waitForFunction((n) => document.querySelector('[data-testid=video-grid]')?.dataset.count === String(n), old.filter((v) => v.category === 'Jewellery' && v.id !== gone).length)
  await page.getByTestId('video-search').fill('')
  await page.waitForFunction((n) => document.querySelector('[data-testid=video-grid]')?.dataset.count === String(n), old.length)
  console.log('PASS /ads/videos: new video first, hidden gone, meaning search, search failure is harmless')
  assert.deepEqual(errors, [])
  console.log(`ALL PASS (${name})`)
} catch (e) {
  await page.screenshot({ path: 'shots-review/sync-fail.png' })
  console.error('FAIL', e.message, errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
