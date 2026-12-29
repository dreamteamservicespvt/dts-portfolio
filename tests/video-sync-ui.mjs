// /admin > Videos and the search on /ads/videos, with the Google side faked. Needs the emulators + dev server of tests/admin-e2e.mjs.
// Run: node tests/video-sync-ui.mjs [--shots]   (ENGINE=webkit for the iPhone engine)
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const BASE = process.env.BASE || 'http://localhost:5180'
const SHOTS = process.argv.includes('--shots')
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const name = engine.name()
const cats = ['Jewellery', 'Travel', 'Gym & Fitness']
const item = (i, status, o = {}) => ({ src: `s${i}`, id: status === 'live' ? `copy${i}` : '', name: `video-${i}.mp4`, status, why: '', category: 'Jewellery', text: 'Gold ornaments festival offer for a jewellery shop', date: '2026-12-28', hidden: false, ...o })
let run = null, live = [], check = [item(90, 'check', { category: 'Travel' })], calls = [], drop = 0, setup = false
const view = () => ({ run, live: live.length, check, held: [item(91, 'hold', { name: 'Jan 3', why: '2027-01-03' })], failed: [], recent: live, categories: cats, searchReady: 640, searchLeft: 1456 })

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
    if (b.action === 'start') { live = []; run = { active: true, phase: 'scan', total: 0, done: 0, added: 0, check: 0, skipped: 0, held: 0, failed: 0, now: '', error: '' } }
    else if (b.action === 'step') {
      await new Promise((x) => setTimeout(x, 900))
      if (run.phase === 'scan') run = { ...run, phase: 'copy', total: 12, now: 'up.mp4' }
      else { for (let i = 0; i < 4; i++) live.push(item(live.length, 'live')); run = { ...run, done: run.done + 4, added: run.added + 4, now: 'cab.mp4' }; if (run.done === 12) run = { ...run, active: false, now: '', skipped: 2, held: 1, check: 1, endedAt: Date.now() } }
    } else if (b.action === 'set') {
      if (b.what === 'hide') live = live.map((x) => (x.id === b.id ? { ...x, hidden: true } : x))
      if (b.what === 'skip') check = []
    }
    return r.fulfill({ json: view() })
  })
}
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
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
  const btn = page.getByTestId('sync-button'), text = page.getByTestId('sync-text')
  await btn.waitFor({ timeout: 20000 })
  await fakeGoogle()
  await page.reload()
  await btn.waitFor({ timeout: 20000 })
  await page.waitForFunction(() => !document.querySelector('[data-testid=sync-button]').disabled)
  console.log('PASS Videos is the first thing after sign-in, one button')

  await btn.click()
  await text.filter({ hasText: 'vethukuthundi' }).waitFor()
  await text.filter({ hasText: '4 / 12 ayyayi · inka 8 · 33%' }).waitFor()
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '33')
  assert.ok(await btn.isDisabled())
  drop = 2 // two failed answers in the middle must not stop it
  await shot('running')
  await text.filter({ hasText: '12 kotha videos website lo add ayyayi' }).waitFor({ timeout: 30000 })
  assert.equal(calls.filter((c) => c.action === 'start').length, 1)
  console.log('PASS progress: searching, 4 / 12 · 33%, survives 2 network drops, 12 added')

  for (const w of [360, 390, 412, 430, 1440]) {
    await page.setViewportSize({ width: w, height: 844 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll at ${w}`)
    const small = await page.locator('[data-testid=sync-row] button').evaluateAll((l) => l.filter((x) => x.getBoundingClientRect().height < 43.5).length)
    assert.equal(small, 0, `small buttons at ${w}`)
  }
  await shot('done')
  await page.getByTestId('sync-hide').first().click()
  await page.getByTestId('sync-row').filter({ hasText: 'video-0.mp4' }).getByRole('button', { name: 'Show' }).waitFor()
  assert.deepEqual([calls.at(-1).what, calls.at(-1).id], ['hide', 'copy0'])
  await page.getByRole('button', { name: 'Vaddu' }).click()
  await page.getByText('Check cheyyandi').waitFor({ state: 'detached' })
  console.log('PASS no sideways scroll 360-1440, hide, check list')

  run = { ...run, active: true, phase: 'copy', total: 12, done: 8 }; live = live.slice(0, 8)
  await page.reload()
  await text.filter({ hasText: 'kotha videos website lo add ayyayi' }).waitFor({ timeout: 20000 })
  console.log('PASS page reopened during a run: it carries on')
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
