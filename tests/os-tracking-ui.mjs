// /admin > DTS OS Sales Tracking in a real browser. Google, the portfolio sign-in and the OS are all answered here: nothing reaches a live system.
// Needs the local site with the real config: npx vite --port 5173, with .env.development.local (docs/HANDOFF.md, Gotchas)
// Run: ENGINE=chromium|webkit node tests/os-tracking-ui.mjs [--shots]
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const BASE = process.env.BASE || 'http://localhost:5173'
const SHOTS = process.argv.includes('--shots')
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const name = engine.name()
const ADMIN = /VITE_ADMIN_EMAILS=([^,\s]+)/.exec(readFileSync('.env.production', 'utf8'))[1]
const NOW = Date.parse('2027-01-20T12:00:00+05:30') // the browser gets the same clock
const D = 86_400_000, at = (d) => new Date(NOW - d * D)
const day = (d) => new Date(NOW - d * D + 19_800_000).toISOString().slice(0, 10)

const BOSS = 'boss@os.test', tech = { role: 'tech_member', createdBy: BOSS, isActive: true }
const users = { [BOSS]: { name: 'Boss', role: 'tech_admin' }, m1: { name: 'Ravi Kumar', phone: '9848012345', ...tech }, m2: { name: 'Bhavani', phone: '', ...tech }, m3: { name: 'Other Team', ...tech, createdBy: 'someone' }, s1: { name: 'Siri', role: 'sales_member' } }
const O = (id, biz, o = {}) => [id, { businessName: biz, category: 'promotional', status: 'completed', soldByName: 'Siri', createdAt: at(o.sold ?? 2), saleSubmittedAtMs: +at(o.sold ?? 2), ...o }]
const J = (id, orderId, who, code, biz, o = {}) => [id, { orderId, assignedTo: who, uniqueId: code, businessName: biz, category: 'promotional', status: 'completed', date: day(2), clipCount: 4, assignedAt: at(2), completedAt: at(1), ...o }]
const orders = Object.fromEntries([
  O('o1', 'Sri Sai Silks and Sarees Wholesale Shopping Mall'), O('o2', 'Jemini Tiffins'), O('o3', 'Anusha Europe Fashion'), O('o4', 'Kalyan Motors', { status: 'assigned' }),
  O('o5', 'New Shop', { status: 'unassigned', sold: 0 }), O('o6', 'Poster Shop', { category: 'poster', status: 'unassigned' }), O('o7', 'Gone', { status: 'cancelled' }), O('o8', 'Old Sale', { sold: 20 }), O('o9', 'Started Later', { sold: 21, status: 'assigned' }), // sold 30 Dec, made in January
])
const jobs = Object.fromEntries([
  J('j1', 'o1', 'm1', 'P201', orders.o1.businessName), J('j2', 'o2', 'm1', 'P202', 'Jemini Tiffins', { driveUploadedAt: at(1), status: 'verified', clipCount: 6 }), J('j3', 'o3', 'm2', 'P203', 'Anusha Europe Fashion'),
  J('j4', 'o4', 'm2', 'P204', 'Kalyan Motors', { status: 'in_progress', completedAt: null }), J('j5', null, 'm1', 'W050', 'Nani Birthday', { category: 'wishes', completedAt: at(0) }), J('j8', 'o8', 'm1', 'P150', 'Old Sale', { date: day(20), completedAt: at(19) }), J('j9', null, 'm3', 'P999', 'Not ours'), J('p1', null, 'm1', 'PS10', 'Poster Job', { category: 'poster' }), J('w1', null, 'm1', 'WB10', 'Website Job', { category: 'website' }), J('j10', 'o9', 'm2', 'P205', 'Started Later', { status: 'in_progress', completedAt: null }),
])
const siteFiles = { [day(1)]: [{ src: 'x', id: 'copyA', name: 'Jemini-Santa.mp4', date: day(1), status: 'live' }, { src: 'y', id: 'copyB', name: 'P203 - Anusha.mp4', date: day(1), status: 'live' }] }

const enc = (v) => (v === null ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v })
const docOf = (c, id, d) => ({ name: `projects/dts-manager/databases/(default)/documents/${c}/${id}`, fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, enc(v)])), createTime: at(1).toISOString(), updateTime: at(1).toISOString() })
const jwt = (c) => ['{"alg":"none"}', JSON.stringify(c), 'x'].map((x) => Buffer.from(x).toString('base64url')).join('.')

const browser = await engine.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.clock.setFixedTime(NOW)
await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
let osMode = 'ok', osReads = [], writes = 0, reads = 0
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
await ctx.route((u) => u.host !== new URL(BASE).host || u.pathname.startsWith('/api/'), async (r) => {
  const q = r.request(), url = q.url()
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
  const ok = (json, status = 200) => r.fulfill({ status, json, headers: cors })
  if (url.includes('/api/sync')) {
    const b = q.postDataJSON()
    assert.ok(['status', 'day'].includes(b.action), 'the tracking never changes the video sync')
    if (b.action === 'day') return ok({ day: b.day, items: siteFiles[b.day] ?? [] })
    return ok({ run: null, live: 2, check: [], held: [], failed: [], hidden: [], categories: [], days: Object.keys(siteFiles).map((date) => ({ date, live: siteFiles[date].length, skipped: 0 })) })
  }
  if (/signInWithPassword/.test(url)) {
    const b = q.postDataJSON()
    if (b.password !== 'right') return ok({ error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }, 400)
    const now = Math.floor(NOW / 1000)
    return ok({ localId: b.email, email: b.email, idToken: jwt({ sub: b.email, user_id: b.email, email: b.email, iat: now, exp: now + 3600 }), refreshToken: 'r', expiresIn: '3600', registered: true })
  }
  if (/accounts:lookup/.test(url)) {
    const c = JSON.parse(Buffer.from(q.postDataJSON().idToken.split('.')[1], 'base64url'))
    return ok({ users: [{ localId: c.sub, email: c.email, emailVerified: true, providerUserInfo: [], createdAt: '1', lastLoginAt: '1' }] })
  }
  if (url.includes('firestore') && url.includes('dts-manager')) {
    if (!/:runQuery|:batchGet/.test(url)) { writes++; return ok({}, 403) }
    if (osMode === 'denied') return ok({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'no' } }, 403)
    if (osMode === 'quota') return ok({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'quota' } }, 429)
    const as = JSON.parse(Buffer.from(q.headers().authorization.split('.')[1], 'base64url')).email
    if (as === 'low@os.test') return ok({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'no' } }, 403)
    if (osMode === 'slow') await new Promise((x) => setTimeout(x, 2500))
    const body = JSON.parse(q.postData())
    reads++
    if (body.documents) return ok(body.documents.map((d) => ({ missing: d, readTime: at(0).toISOString() })))
    const s = body.structuredQuery, c = s.from[0].collectionId
    const fs = s.where?.compositeFilter ? s.where.compositeFilter.filters.map((x) => x.fieldFilter) : s.where ? [s.where.fieldFilter] : []
    osReads.push([c, ...fs.map((f) => `${f.field.fieldPath} ${f.op}`)].join(' '))
    const val = (x) => (x.arrayValue ? x.arrayValue.values.map(val) : x.integerValue ? Number(x.integerValue) : x.timestampValue ? new Date(x.timestampValue) : x.stringValue)
    const test = (d, f) => { const v = d[f.field.fieldPath], w = val(f.value); return { IN: () => w.includes(v), LESS_THAN: () => v < w, GREATER_THAN: () => v > w, LESS_THAN_OR_EQUAL: () => v <= w, GREATER_THAN_OR_EQUAL: () => v >= w }[f.op]() }
    const rows = Object.entries({ users, orders, work_assignments: jobs }[c]).filter(([, d]) => fs.every((f) => test(d, f)))
    return ok(rows.length ? rows.map(([id, d]) => ({ document: docOf(c, id, d), readTime: at(0).toISOString() })) : [{ readTime: at(0).toISOString() }])
  }
  return r.abort()
})
const page = await ctx.newPage()
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const num = async (k) => { await page.waitForTimeout(0); return (await page.getByTestId(`os-${k}`).locator('.adm-count').innerText()).trim() }
const nums = async () => Promise.all(['sales', 'assigned', 'done', 'uploaded', 'pending', 'site'].map(num))
const until = async (want) => { for (let i = 0; i < 60; i++) { if (JSON.stringify(await nums()) === JSON.stringify(want)) return; await page.waitForTimeout(100) } assert.deepEqual(await nums(), want) }
const shot = async (n, sizes = [[390, 844], [1440, 900]]) => {
  if (!SHOTS) return
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(500)
    await page.screenshot({ path: `shots-review/os-${n}-${name}-${w}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
}
try {
  await page.goto(BASE + '/admin')
  await page.getByTestId('admin-id').fill(ADMIN)
  await page.getByTestId('admin-password').fill('right')
  await page.getByTestId('admin-submit').click()
  await page.getByRole('tab', { name: 'DTS OS Sales Tracking' }).click({ timeout: 20000 })
  await page.getByTestId('os-signin').waitFor()
  await shot('signin')
  await page.getByTestId('os-email').fill('boss@os.test')
  await page.getByTestId('os-password').fill('wrong')
  await page.getByTestId('os-submit').click()
  await page.getByText('Wrong ID or password.').waitFor()
  await page.getByTestId('os-password').fill('right')
  await page.getByTestId('os-submit').click()
  await page.getByTestId('os-board').waitFor()
  console.log('PASS asks for the OS sign-in once, a wrong password is explained')

  const JAN = ['6', '6', '4', '1', '3', '2'] // the poster sale counts, the cancelled one and the other team's job do not
  const month = page.getByTestId('os-month'), dates = page.getByTestId('os-dates')
  const day1 = (d) => page.getByTestId('os-calendar').getByRole('button', { name: d, exact: true })
  const pickDates = async (...list) => { await dates.click(); for (const d of list) { await day1(d).click() } }
  await until(JAN)
  assert.equal(await month.innerText(), 'January 2027') // opens on this month
  assert.ok(await page.getByRole('button', { name: 'Next month' }).isDisabled())
  assert.match(await page.getByTestId('os-sales').innerText(), /2 not assigned yet · 5 videos · 1 poster or service/)
  assert.match(await page.getByTestId('os-same').innerText(), /Left out: 2 posters and services/)
  assert.match(await page.getByTestId('os-same').innerText(), /Assigned 6 = 4 for sales of January \+ 1 for sales of other dates \+ 1 given without a sale[\s\S]*Total Videos for Range 1 Jan – 31 Jan: 4\.[\s\S]*not counted: 1[\s\S]*outside your team, not counted: 1/)
  assert.match(await page.getByTestId('os-done').innerText(), /1 Verified · 3 to verify/)
  assert.doesNotMatch(await page.getByTestId('os-board').innerText(), /clip/i)
  osReads = []
  await page.getByRole('button', { name: 'Previous month' }).click()
  await until(['2', '1', '1', '0', '1', '0'])
  assert.equal(await month.innerText(), 'December 2026')
  assert.ok(await page.getByRole('button', { name: 'Previous month' }).isDisabled(), 'December 2026 is the first month')
  assert.deepEqual(osReads.sort(), ['orders saleSubmittedAtMs GREATER_THAN_OR_EQUAL saleSubmittedAtMs LESS_THAN', 'work_assignments date GREATER_THAN_OR_EQUAL date LESS_THAN_OR_EQUAL', 'work_assignments orderId IN'])
  console.log('PASS calendar months from December 2026, six numbers by the OS rules, no second read of the team')
  await shot('december')
  const dayReads = reads
  await pickDates('31 December 2026')
  await until(['1', '1', '1', '0', '1', '0']) // the first tap already shows that day
  assert.equal(await dates.innerText(), '31 Dec 2026')
  await page.getByText('Now tap the last day.').waitFor()
  await shot('calendar')
  await day1('30 December 2026').click() // backwards is fine too
  await until(['2', '1', '1', '0', '1', '0'])
  assert.equal(await dates.innerText(), '30 Dec – 31 Dec 2026')
  assert.equal(await page.getByTestId('os-calendar').count(), 0, 'closes after the last day')
  await pickDates('30 December 2026', '30 December 2026')
  await until(['1', '0', '0', '0', '0', '0'])
  await page.getByTestId('os-sales').click()
  await page.getByText('In progress').first().waitFor() // its job was given in January
  await dates.click()
  await day1('31 December 2026').click()
  await page.getByRole('button', { name: 'Later month' }).click()
  assert.ok(await day1('21 January 2027').isDisabled(), 'no dates after today')
  await day1('18 January 2027').click() // over two months
  await until(['6', '7', '5', '1', '4', '2'])
  assert.equal(await dates.innerText(), '31 Dec 2026 – 18 Jan 2027')
  await shot('range')
  await dates.click()
  await page.keyboard.press('Escape')
  await page.getByTestId('os-calendar').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Show the whole month' }).click()
  await until(JAN)
  assert.equal(reads, dayReads, 'dates and months already seen cost no OS reads')
  await page.getByTestId('os-pending').click()
  console.log('PASS one day or a range, also over two months, back to the whole month, no extra OS reads')

  const who = page.getByTestId('os-person')
  assert.match(await who.nth(0).innerText(), /^2\s+Ravi Kumar[\s\S]*Sri Sai Silks[\s\S]*Nani Birthday/)
  assert.equal(await page.getByRole('button', { name: /remind|refresh|test/i }).count(), 0, 'nothing to press: the OS reminds by itself')
  assert.equal(await page.locator('a[href*="wa.me"]').count(), 0)
  await who.nth(1).getByRole('button', { expanded: false }).click()
  await who.nth(1).getByText('On the website', { exact: true }).waitFor()
  console.log('PASS who did not upload, most first, nothing to press; a video already on the website is marked')
  await shot('pending')
  await page.getByTestId('os-sales').click()
  assert.match(await who.nth(0).innerText(), /Siri[\s\S]*New Shop[\s\S]*Not assigned/)
  await shot('sales')
  await page.getByTestId('os-site').click()
  assert.ok((await page.getByText('Not found on the website').count()) >= 1)

  // By itself: a file uploaded and a new sale made in the OS appear, and only what changed is read.
  const all = reads, back = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await back()
  await page.waitForTimeout(300)
  assert.equal(reads, all, 'asked again within a minute: nothing is read')
  jobs.j1.driveUploadedAt = at(0)
  Object.assign(orders, Object.fromEntries([O('o10', 'Brand New', { sold: 0, status: 'unassigned', updatedAt: at(0) })]))
  await page.clock.setFixedTime(NOW + 60_000)
  osReads = []
  await back()
  await until(['7', '6', '4', '2', '2', '2'])
  assert.equal(reads - all, 6)
  assert.ok(osReads.every((q) => / GREATER_THAN$/.test(q)), 'only changes')
  osMode = 'quota'
  await page.clock.setFixedTime(NOW + 120_000)
  await back()
  await page.waitForTimeout(1200)
  await until(['7', '6', '4', '2', '2', '2']) // a failed look keeps the numbers
  osMode = 'ok'
  delete jobs.j1.driveUploadedAt
  delete orders.o10
  console.log('PASS updates by itself, reading only what changed')

  const telugu = /\b(ayyayi|ayyindi|avvaledu|ledu|levu|peru|unnayi|undi|cheyyandi|kotha|inka|malli|anni|roju|repu|vasthayi|chudandi|matrame)\b/i
  for (const tab of ['Videos', 'Page videos', 'Websites', 'Clients', 'Services', 'Company', 'DTS OS Sales Tracking']) {
    await page.getByRole('tab', { name: tab, exact: true }).click()
    await page.waitForTimeout(700)
    const hit = telugu.exec(await page.locator('.adm').innerText())
    assert.equal(hit?.[0], undefined, `${tab} is not in English`)
  }
  await page.getByTestId('os-board').waitFor()
  console.log('PASS every admin page speaks English')

  await page.getByTestId('os-pending').click()
  await dates.click()
  for (const w of [360, 390, 412, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width: w, height: 844 })
    await page.waitForTimeout(120)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll at ${w}`)
    const bad = await page.locator('[data-testid=os-board] button, [data-testid=os-board] a[data-testid]').evaluateAll((l) => l.filter((x) => { const b = x.getBoundingClientRect(); return b.height < 43.5 || b.right > innerWidth || x.scrollWidth > x.clientWidth + 1 }).map((x) => x.innerText))
    assert.deepEqual(bad, [], `small or cut buttons at ${w}`)
    const cut = await page.locator('.adm-title h1').evaluate((h) => ((l) => l.some((s) => s.right > innerWidth || Math.abs(s.top - l[0].top) > 8))([...h.querySelectorAll('span')].map((s) => s.getBoundingClientRect())))
    assert.equal(cut, false, `title cut at ${w}`)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  console.log('PASS 360-1440: no sideways scroll, no cut title, buttons 44 px')

  osMode = 'quota'
  await page.reload()
  await page.getByRole('tab', { name: 'DTS OS Sales Tracking' }).click({ timeout: 20000 })
  await page.getByText('free limit for today').waitFor({ timeout: 20000 })
  osMode = 'denied'
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('cannot see orders').waitFor({ timeout: 20000 })
  osMode = 'ok'
  await page.getByRole('button', { name: 'Try again' }).click()
  await until(JAN)
  osMode = 'slow' // change the ID while a read is still on its way: the next person must not get its answer
  await page.getByRole('button', { name: 'Previous month' }).click()
  await page.getByTestId('os-signout').click()
  await page.getByTestId('os-email').fill('low@os.test')
  await page.getByTestId('os-password').fill('right')
  await page.getByTestId('os-submit').click()
  await page.getByText('cannot see orders').waitFor()
  await page.waitForTimeout(3000)
  await page.getByRole('button', { name: 'Previous month' }).click()
  await page.getByRole('button', { name: 'Next month' }).click()
  await page.getByText('cannot see orders').waitFor()
  assert.equal(await page.getByTestId('os-pending').count(), 0, "the last ID's numbers must be gone")
  osMode = 'ok'
  console.log('PASS another OS ID never sees what the last one loaded')
  await page.getByTestId('os-signout').click()
  await page.getByTestId('os-signin').waitFor()
  await page.getByTestId('os-email').fill('boss@os.test')
  await page.getByTestId('os-password').fill('right')
  await page.getByTestId('os-submit').click()
  await page.getByTestId('os-board').waitFor()
  await page.getByTestId('admin-signout').click()
  await page.getByTestId('admin-id').fill(ADMIN)
  await page.getByTestId('admin-password').fill('right')
  await page.getByTestId('admin-submit').click()
  await page.getByRole('tab', { name: 'DTS OS Sales Tracking' }).click({ timeout: 20000 })
  await page.getByTestId('os-signin').waitFor() // leaving the admin also leaves the OS
  assert.equal(writes, 0, 'nothing may be written to the OS')
  assert.deepEqual(errors, [])
  console.log('PASS stays signed in after a reload, limit and permission errors explained, other ID, no writes to the OS, no page errors')
} catch (e) {
  await page.screenshot({ path: `shots-review/os-FAIL-${name}.png` }).catch(() => {})
  console.log('errors:', errors)
  throw e
} finally {
  await browser.close()
}
