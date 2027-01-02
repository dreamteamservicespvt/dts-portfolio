// node --test tests/drive-sync.test.mjs : the Google script against a fake Drive + fake AI, the search ranking and the admin sign-in check.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { generateKeyPairSync, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const src = readFileSync('scripts/drive-sync/Code.gs', 'utf8')
const DAY = 864e5
const iso = (d) => new Date(Date.now() - d * DAY).toISOString()

function world() {
  const w = { now: Date.now(), files: {}, stored: {}, props: { GEMINI_API_KEY: 'k' }, public: [], sharing: {}, ai: {}, aiFail: 0, aiCode: 429, clock: 0, copies: 0, lockBusy: false, triggers: [] }
  const cats = vm.runInNewContext(src + ';CATS')
  const F = 'application/vnd.google-apps.folder'
  const add = (id, o) => (w.files[id] = { id, trashed: false, mine: false, ...o })
  add('ROOT', { name: 'ADS FROM THE TRACKING WEBISTE', mimeType: F, mine: true, parents: ['my'] })
  add('PORT', { name: 'Portfolio', mimeType: F, mine: true, parents: ['my'] })
  cats.forEach((c, i) => add('cat' + i, { name: c, mimeType: F, mine: true, parents: ['PORT'] }))
  add('17c9SEyP4bq7jSvGEoFdZmlU0X9zTtNFr', { name: 'old', mimeType: 'video/mp4', md5Checksum: 'old-md5-000000000000', parents: ['cat18'], createdTime: iso(12) })
  add('member', { name: 'Bhanu', mimeType: F, parents: ['ROOT'] })
  add('day', { name: '28-12-2026', mimeType: F, parents: ['member'] })
  add('client', { name: 'Client folder', mimeType: F, parents: ['elsewhere'] })
  let len = 30000 // every test video gets its own length: same client + same length = the same ad
  w.video = (id, o = {}) => add(id, { name: id + '.mp4', mimeType: 'video/mp4', md5Checksum: 'md5-' + id + '-0000000000000', parents: ['day'], createdTime: iso(1), size: '30000000', videoMediaMetadata: { durationMillis: String((len += 500)) }, thumbnailLink: 'https://t/' + id + '=s220', ...o })
  const list = ({ q }) => {
    let out = Object.values(w.files).filter((f) => !f.trashed)
    if (q.includes("mimeType = '" + F)) out = out.filter((f) => f.mimeType === F)
    if (q.includes("mimeType contains 'video/'")) out = out.filter((f) => f.mimeType === 'video/mp4')
    if (q.includes("'me' in owners")) out = out.filter((f) => f.mine)
    const name = /name = '([^']+)'/.exec(q)
    if (name) out = out.filter((f) => f.name === name[1])
    const par = [...q.matchAll(/'([^']+)' in parents/g)].map((m) => m[1])
    if (par.length) out = out.filter((f) => par.includes(f.parents?.[0]))
    const since = /createdTime > '([^']+)'/.exec(q)
    if (since) out = out.filter((f) => f.createdTime > since[1])
    const app = /key='src' and value='([^']+)'/.exec(q)
    if (app) out = out.filter((f) => f.appProperties?.src === app[1])
    return { files: out }
  }
  const res = (code, o) => ({ getResponseCode: () => code, getContentText: () => (typeof o === 'string' ? o : JSON.stringify(o)), getContent: () => [1], getBlob: () => ({ getContentType: () => 'image/jpeg' }) })
  const answer = (r) => {
    if (w.aiFail > 0) { w.aiFail--; return res(w.aiCode, { error: { message: 'quota' } }) }
    const b = JSON.parse(r.payload)
    if (r.url.includes('batchEmbed')) return res(200, { embeddings: b.requests.map(() => ({ values: Array.from({ length: 256 }, (_, i) => Math.sin(i)) })) })
    const name = /File name: "([^"]*)"/.exec(b.contents[0].parts[0].text)[1].replace('.mp4', '')
    return res(200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ kind: 'business_ad', sure: true, category: 'Jewellery', business: 'Sri Devi', city: 'Bhimavaram', summary: 'Gold offer. Call 99599 35203 now', keywords: ['gold', 'నగలు'], ...w.ai[name] }) }] } }] })
  }
  const g = {
    console, JSON, Math, String,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [Date.now() + w.clock])) } static now() { return Date.now() + w.clock } },
    Number, Object, Error,
    Drive: {
      Files: {
        list,
        get: (id) => { if (!w.files[id]) throw new Error('File not found: ' + id); return w.files[id] },
        copy: (o, from) => { w.copies++; const id = 'copy-' + from; add(id, { ...w.files[from], ...o, id, mine: true, createdTime: new Date().toISOString() }); return { id } },
        update: (_o, id, _b, { addParents }) => { w.files[id].parents = [addParents] },
      },
      Permissions: { create: (p, id) => w.public.push([id, p.role, p.type]) },
    },
    DriveApp: { Access: { PRIVATE: 'private', ANYONE_WITH_LINK: 'link' }, Permission: { NONE: 'none', VIEW: 'view' }, getFileById: (id) => ({ setSharing: (a, r) => { if (!w.files[id]) throw new Error('No item with the given ID'); w.sharing[id] = `${a}/${r}` }, getBlob: () => ({ getDataAsString: () => w.stored[id] }), setContent: (t) => (w.stored[id] = t) }), createFile: (n, t) => { w.stored[n] = t; return { getId: () => n } } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => w.props[k] ?? null, setProperty: (k, v) => (w.props[k] = v), setProperties: (o) => Object.assign(w.props, o), deleteProperty: (k) => delete w.props[k] }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !w.lockBusy, releaseLock() {} }) },
    UrlFetchApp: { fetch: (u) => (u.includes('/data/videos.json') ? res(200, w.site ?? []) : res(200, 'img')), fetchAll: (rs) => rs.map(answer) },
    Utilities: { formatDate: (d) => new Date(d.getTime() + 5.5 * 36e5).toISOString().slice(0, 10), base64Encode: (a) => Buffer.from(Int8Array.from(a).buffer).toString('base64'), getUuid: () => 'aaaa-bbbb', sleep() {} },
    ScriptApp: { getOAuthToken: () => 't', getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: (fn) => { w.triggers.push(fn); const c = new Proxy({}, { get: () => () => c }); return c } },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    Logger: { log() {} },
  }
  vm.createContext(g)
  vm.runInContext(src, g)
  g.setup()
  w.g = g
  w.post = (b) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ secret: w.props.SECRET, ...b }) } }))
  w.start = () => g.startRun('daily')
  w.sync = () => { let v = w.start(); for (let i = 0; v.run.active && i < 50; i++) v = w.post({ action: 'step' }); assert.equal(v.run.active, false); return v }
  return w
}

test('a run adds new team videos as view-only copies, once', () => {
  const w = world()
  w.video('up'); w.video('cab', { createdTime: iso(2) })
  w.video('notours', { parents: ['client'] })
  w.video('ancient', { createdTime: '2026-11-01T00:00:00Z' })
  const v = w.sync()
  assert.deepEqual([v.run.total, v.run.done, v.run.added], [2, 2, 2])
  const pub = w.post({ action: 'public' })
  assert.deepEqual(pub.videos.map((x) => x.id), ['copy-up', 'copy-cab'], 'newest first')
  assert.deepEqual(w.public.map((p) => p.slice(1).join()), ['reader,anyone', 'reader,anyone'])
  assert.equal(pub.videos[0].duration, 30.5)
  assert.ok(!/99599/.test(JSON.stringify(pub)), 'no phone number')
  assert.ok(!/"up"|member|"day"|src/.test(JSON.stringify(pub)), 'no team file or folder id is public')
  assert.equal(w.sync().run.total, 0)
  assert.equal(w.copies, 2)
})

test('personal, duplicate and future-dated videos stay off the site; unsure ones go on without asking', () => {
  const w = world()
  w.ai.bday = { kind: 'personal' }; w.ai.blur = { sure: false }; w.ai.odd = { kind: 'other' }
  w.video('bday'); w.video('blur'); w.video('odd')
  w.video('again', { md5Checksum: 'old-md5-000000000000' })
  w.video('a1', { md5Checksum: 'same-000000000000000' }); w.video('a2', { md5Checksum: 'same-000000000000000' })
  const M = new Date(Date.now() + 3 * DAY)
  w.video('later', { name: `${M.toLocaleString('en', { month: 'short', timeZone: 'UTC' })} ${M.getUTCDate()}` })
  const v = w.sync()
  assert.deepEqual([v.run.added, v.run.check, v.run.skipped, v.run.held], [3, 0, 3, 1])
  assert.deepEqual(w.post({ action: 'public' }).videos.map((x) => x.id).sort(), ['copy-a1', 'copy-blur', 'copy-odd'])
})

test('the same ad exported again is not added twice; another ad of that client is', () => {
  const w = world(), ms = (n) => ({ durationMillis: String(n) })
  w.ai.Jemini_Flying_Food_v9 = { business: '' } // a dark first picture: only the file name tells
  w.video('a', { name: 'Jemini Tiffins - Flying Food Video.mp4', createdTime: iso(4), videoMediaMetadata: ms(37700) })
  w.video('b', { name: 'Jemini_Flying_Food_v9.mp4', createdTime: iso(3), videoMediaMetadata: ms(37800) })
  w.video('c', { name: 'up.mp4', createdTime: iso(2.5), videoMediaMetadata: ms(37740) }) // same client by the AI
  w.video('d', { name: 'Jemini Flying Food part two.mp4', createdTime: iso(2), videoMediaMetadata: ms(41000) })
  w.ai.other = { business: 'Vanitha' }
  w.video('e', { name: 'other.mp4', createdTime: iso(1), videoMediaMetadata: ms(37700) })
  w.g.daily()
  const items = JSON.parse(w.stored[w.props.FILE_state]).items
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map((k) => items[k].status + items[k].why), ['live', 'skipduplicate', 'skipduplicate', 'live', 'live'])
  assert.equal(w.copies, 3)
})

test('one that waited for a yes under the old rule goes on the site at the next run', () => {
  const w = world()
  w.video('blur'); w.sync()
  const s = JSON.parse(w.stored[w.props.FILE_state])
  Object.assign(s.items.blur, { status: 'check', why: 'not sure', copy: undefined })
  w.stored[w.props.FILE_state] = JSON.stringify(s)
  assert.equal(w.post({ action: 'status' }).check.length, 1)
  const v = w.sync()
  assert.deepEqual([v.check.length, v.live, w.copies], [0, 1, 1])
})

test('no picture after 3 tries: the admin picks the type', () => {
  const w = world()
  w.video('dark', { thumbnailLink: undefined })
  w.sync(); w.sync()
  assert.equal(w.sync().check.length, 1)
})

test('a folder per day (IST) with only that day in it', () => {
  const w = world()
  w.video('late', { createdTime: '2026-12-27T19:00:00Z' }) // 28 Dec, 00:30 in India
  w.video('noon', { createdTime: '2026-12-28T06:00:00Z' }); w.video('wish', { createdTime: '2026-12-28T07:00:00Z' })
  w.video('old', { createdTime: '2026-12-26T06:00:00Z' })
  w.ai.wish = { kind: 'personal' }
  assert.deepEqual(w.sync().days, [{ date: '2026-12-28', found: 3, live: 2, skipped: 1, fest: 0 }, { date: '2026-12-26', found: 1, live: 1, skipped: 0, fest: 0 }])
  assert.deepEqual(w.post({ action: 'day', day: '2026-12-28' }).items.map((x) => x.src), ['noon', 'late'])
})

test('hide, unhide and change of business type', () => {
  const w = world()
  w.video('up'); w.sync()
  w.post({ action: 'set', what: 'category', src: 'up', category: 'Travel' })
  assert.equal(w.post({ action: 'public' }).videos[0].category, 'Travel')
  assert.equal(w.files['copy-up'].parents[0], 'cat13')
  assert.match(w.post({ action: 'search' }).rows[0][1], /^Travel/)
  w.post({ action: 'set', what: 'hide', id: 'copy-up' })
  assert.deepEqual(w.post({ action: 'public' }), { videos: [], langs: {}, hidden: [] }, 'a hidden new video is not even named')
  assert.equal(w.sharing['copy-up'], 'private/none', 'its Drive link is closed too')
  assert.equal(w.post({ action: 'search' }).rows.length, 0)
  w.post({ action: 'set', what: 'unhide', id: 'copy-up' })
  assert.equal(w.post({ action: 'public' }).videos.length, 1)
  assert.equal(w.sharing['copy-up'], 'link/view')
  w.post({ action: 'set', what: 'hide', id: '17c9SEyP4bq7jSvGEoFdZmlU0X9zTtNFr' })
  assert.deepEqual(w.post({ action: 'public' }).hidden, ['17c9SEyP4bq7jSvGEoFdZmlU0X9zTtNFr'], 'one of the older 2,096')
  assert.ok(w.post({ action: 'set', what: 'category', src: 'up', category: 'Nope' }).error)
})

test('AI busy or at its limit: the run waits and goes on by itself at a later tick, nothing lost or doubled', () => {
  for (const code of [429, 503, 403]) {
    const w = world()
    for (const n of ['a', 'b', 'c', 'd']) w.video(n)
    w.start(); w.aiFail = 99; w.aiCode = code
    w.g.tick()
    let v = w.post({ action: 'status' })
    assert.deepEqual([v.run.active, v.run.done, v.run.total, v.failed.length, v.run.error.slice(0, 6)], [true, 0, 4, 0, 'AI ' + code])
    const left = w.aiFail
    w.g.tick(); w.post({ action: 'step' })
    assert.equal(w.aiFail, left, 'no question while it waits')
    w.aiFail = 0; w.clock = 10 * 60e3
    w.g.tick()
    v = w.post({ action: 'status' })
    assert.deepEqual([v.run.active, v.run.added, w.copies, v.run.error], [false, 4, 4, ''])
  }
})

test('a short AI hiccup is not even noticed; a Drive hiccup is picked up at the next tick', () => {
  const w = world()
  w.video('a'); w.aiFail = 2; w.aiCode = 503
  assert.equal(w.sync().run.added, 1)
  w.video('b')
  const list = w.g.Drive.Files.list
  w.g.Drive.Files.list = () => { throw new Error('Drive is away') }
  w.start(); w.g.tick()
  let v = w.post({ action: 'status' })
  assert.deepEqual([v.run.active, v.run.error], [true, 'Drive is away'])
  w.g.Drive.Files.list = list; w.clock = 10 * 60e3
  w.g.tick()
  v = w.post({ action: 'status' })
  assert.deepEqual([v.run.active, v.run.added], [false, 1])
})

test('a video that failed is tried again after an hour without anybody, 3 times at most', () => {
  const w = world()
  w.video('new', { thumbnailLink: undefined }) // Google has not made the picture yet
  w.g.daily()
  assert.equal(w.post({ action: 'status' }).failed.length, 1)
  w.files.new.thumbnailLink = 'https://t/new=s220'
  w.clock = 30 * 60e3; w.g.tick()
  assert.equal(w.post({ action: 'status' }).live, 0, 'not before the hour')
  w.clock = 61 * 60e3; w.g.tick()
  assert.deepEqual([w.post({ action: 'status' }).live, w.props.RETRY_AT], [1, undefined])
})

test('a run still waiting the next day starts afresh and takes the new videos too', () => {
  const w = world()
  w.video('a'); w.start(); w.aiFail = 9; w.g.tick()
  w.aiFail = 0; w.clock = 24 * 36e5
  w.video('b'); w.g.daily()
  const v = w.post({ action: 'status' })
  assert.deepEqual([v.run.active, v.live, w.copies], [false, 2, 2])
})

test('wrong secret, busy lock, and the tick finishing a run after the page closed', () => {
  const w = world()
  assert.deepEqual(w.post({ action: 'public', secret: 'x' }), { error: 'denied' })
  w.video('up')
  assert.deepEqual(w.post({ action: 'start' }), { error: 'unknown action' }, 'only the 2 PM trigger starts a run')
  w.start()
  w.lockBusy = true
  assert.equal(w.post({ action: 'step' }).busy, true)
  w.lockBusy = false
  w.g.tick()
  const v = w.post({ action: 'status' })
  assert.deepEqual([v.run.active, v.live], [false, 1])
  assert.deepEqual(w.triggers, ['daily', 'tick'])
})

test('older videos get search data; ones without a picture are tried 3 times', () => {
  const w = world()
  w.site = [{ id: 'o1', category: 'Travel' }, { id: 'gone', category: 'Travel' }]
  w.video('o1', { parents: ['cat13'], createdTime: iso(12) })
  w.g.tick()
  assert.deepEqual(w.post({ action: 'search' }).rows.map((r) => r[0]), ['o1'])
  w.props.BACKFILL = 'on'; w.g.tick(); w.props.BACKFILL = 'on'; w.g.tick()
  assert.equal(JSON.parse(w.stored[w.props.FILE_search]).bad.gone, 3)
})

test('dates in names', () => {
  const { g } = world()
  const up = '2026-12-26T06:00:00Z'
  for (const [n, want] of [['Dec 31', '2026-12-31'], ['28 Dec', '2026-12-28'], ['Jan 3', '2027-01-03'], ['3rd January 2027.mp4', '2027-01-03'], ['up.mp4', null], ['March Fashions', null], ['May 5 Star Hotel', null], ['WhatsApp Video 2026-12-24 at 2.32.08 PM (1).mp4', null]]) assert.equal(g.dateInName(n, up), want, n)
})

const load = async (f) => {
  const r = await build({ entryPoints: [f], bundle: true, platform: 'node', format: 'esm', write: false })
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'))
}

test('search ranking: meaning first, exact words help, weak ones cut', async () => {
  const { rank, unit, wordSet, unpack } = await load('api/_lib/rank.ts')
  const v = (...a) => unit(Float32Array.from(a))
  const rows = [{ id: 'gold', words: wordSet('Jewellery gold Kakinada'), v: v(1, 0.1, 0) }, { id: 'goldBvm', words: wordSet('Jewellery Bhimavaram'), v: v(1, 0.2, 0) }, { id: 'gym', words: wordSet('Gym'), v: v(0, 0, 1) }]
  assert.deepEqual(rank('nagalu bhimavaram', v(1, 0, 0), rows), ['goldBvm', 'gold'])
  assert.ok(wordSet('నగలు షాప్').has('నగలు'))
  const back = unpack(Buffer.from(Int8Array.from([100, -50]).buffer).toString('base64'))
  assert.ok(Math.abs(back[0] - 0.894) < 0.01 && Math.abs(back[1] + 0.447) < 0.01)
})

test('admin sign-in: only a genuine, current, verified, listed account', async () => {
  process.env.ADMIN_EMAILS = 'Owner@dts.test'
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const real = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }))
  const { adminEmail } = await load('api/_lib/auth.ts')
  const now = Math.floor(Date.now() / 1000)
  const good = { aud: 'dts-review', iss: 'https://securetoken.google.com/dts-review', sub: 'u', iat: now, exp: now + 3600, email: 'owner@dts.test', email_verified: true }
  const e = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const tok = (c, h = { alg: 'RS256', kid: 'k1' }) => { const m = `${e(h)}.${e({ ...good, ...c })}`; return `${m}.${sign('RSA-SHA256', Buffer.from(m), privateKey).toString('base64url')}` }
  const ask = (t) => adminEmail(new Request('http://x', { headers: t ? { authorization: `Bearer ${t}` } : {} }))
  assert.equal(await ask(tok({})), 'owner@dts.test')
  for (const bad of [null, 'a.b.c', tok({ exp: now - 1 }), tok({ aud: 'other' }), tok({ iss: 'x' }), tok({ email: 'x@y.z' }), tok({ email_verified: false }), tok({}, { alg: 'none', kid: 'k1' }), tok({}, { alg: 'RS256', kid: 'zz' }), tok({}).slice(0, -8) + 'AAAAAAAA']) assert.equal(await ask(bad), null)
  globalThis.fetch = real
})

test('New Year videos: by file name, by the AI, or by the admin; counted per day; older ones asked once more', () => {
  const w = world()
  w.video('W1_Chittibabu_NewYear_v6')
  w.video('NY1 KALPANA COLLECTION')
  w.ai.wish = { festival: 'New Year' }
  w.video('wish')
  w.video('Sony Mobiles') // "ny" inside a word is not New Year
  w.video('plain')
  const v = w.sync()
  assert.equal(v.run.fest, 3)
  const pub = w.post({ action: 'public' }).videos
  const fest = Object.fromEntries(pub.map((x) => [x.id, x.festival]))
  assert.deepEqual(fest, { 'copy-W1_Chittibabu_NewYear_v6': 'New Year', 'copy-NY1 KALPANA COLLECTION': 'New Year', 'copy-wish': 'New Year', 'copy-Sony Mobiles': '', 'copy-plain': '' })
  assert.equal(pub[0].category, 'Jewellery', 'a festival video keeps its business type')
  assert.deepEqual([v.fest, v.found, v.days[0].found, v.days[0].live, v.days[0].fest], [3, 5, 5, 5, 3])
  // the admin takes one out and puts one in
  w.post({ action: 'set', what: 'festival', src: 'wish', festival: '' })
  const after = w.post({ action: 'set', what: 'festival', src: 'plain', festival: 'New Year' })
  assert.equal(after.fest, 3)
  assert.throws(() => w.g.setItem({ what: 'festival', src: 'plain', festival: 'Diwali' }), /Unknown festival/)
  // a video added before the question existed: asked again once, in the 10-minute tick
  const s = JSON.parse(w.stored[w.props.FILE_state])
  delete s.items['Sony Mobiles'].info.festival
  w.stored[w.props.FILE_state] = JSON.stringify(s)
  w.ai['Sony Mobiles'] = { festival: 'New Year' }
  w.g.tick()
  assert.equal(w.props.FEST_PASS, 'done')
  assert.equal(w.post({ action: 'public' }).videos.find((x) => x.id === 'copy-Sony Mobiles').festival, 'New Year')
})

test('package price: from the file name, set or cleared by the admin, else left to the website', () => {
  const w = world()
  w.video('Sri Sai_NewYear_499'); w.video('KKEnterprises_NewYear_v2'); w.video('call 9949991499 now')
  w.sync()
  const price = () => Object.fromEntries(w.post({ action: 'public' }).videos.map((x) => [x.id, x.price]))
  assert.deepEqual(price(), { 'copy-Sri Sai_NewYear_499': 499, 'copy-KKEnterprises_NewYear_v2': null, 'copy-call 9949991499 now': null })
  w.post({ action: 'set', what: 'price', src: 'KKEnterprises_NewYear_v2', price: '999' })
  w.post({ action: 'set', what: 'price', src: 'Sri Sai_NewYear_499', price: '0' })
  assert.deepEqual(price(), { 'copy-Sri Sai_NewYear_499': 0, 'copy-KKEnterprises_NewYear_v2': 999, 'copy-call 9949991499 now': null })
  w.post({ action: 'set', what: 'price', src: 'Sri Sai_NewYear_499', price: '' })
  assert.equal(price()['copy-Sri Sai_NewYear_499'], 499, 'back to the file name')
  assert.throws(() => w.g.setItem({ what: 'price', src: 'Sri Sai_NewYear_499', price: '750' }), /Unknown price/)
})

test('language: file name, then folder, then the letters on screen, else Telugu; the admin can change it; older videos once', () => {
  const w = world()
  w.files.hindiDir = { id: 'hindiDir', name: 'HINDI', mimeType: 'application/vnd.google-apps.folder', parents: ['member'], trashed: false }
  w.files.portrait = { id: 'portrait', name: '9:16(PORTRAIT)', mimeType: 'application/vnd.google-apps.folder', parents: ['hindiDir'], trashed: false }
  w.video('tarazz hindi'); w.video('ROYAL_ENGLISH'); w.video('Fly ad', { parents: ['portrait'] }); w.video('Gowtham English Medium School')
  w.ai['kannada shop'] = { language: 'Kannada' }; w.video('kannada shop') // name wins anyway
  w.ai.tamilframe = { language: 'Tamil' }; w.video('tamilframe')
  w.video('Sri Sai Engineering') // "eng" only as its own word
  w.video('MIRACLE telugu english') // two languages in a name: no answer from the name
  w.sync()
  const lang = () => Object.fromEntries(w.post({ action: 'public' }).videos.map((x) => [x.id.replace('copy-', ''), x.language]))
  assert.deepEqual(lang(), { 'tarazz hindi': 'Hindi', ROYAL_ENGLISH: 'English', 'Fly ad': 'Hindi', 'kannada shop': 'Kannada', tamilframe: 'Tamil', 'Sri Sai Engineering': 'Telugu', 'MIRACLE telugu english': 'Telugu', 'Gowtham English Medium School': 'Telugu' })
  w.post({ action: 'set', what: 'language', src: 'Sri Sai Engineering', language: 'English' })
  assert.equal(lang()['Sri Sai Engineering'], 'English')
  w.post({ action: 'set', what: 'language', src: 'Sri Sai Engineering', language: '' })
  assert.equal(lang()['Sri Sai Engineering'], 'Telugu', 'back to automatic')
  assert.throws(() => w.g.setItem({ what: 'language', src: 'tamilframe', language: 'French' }), /Unknown language/)
  // older videos: by the Drive name, else the AI; only the ones not in Telugu go to the site
  w.video('oldHin', { name: 'visiontek hindi.mp4' }); w.video('oldTam'); w.video('oldTel')
  w.ai.oldTam = { language: 'Tamil' }
  // an older site video named by its type; the team's file of the same video (same md5) says Kannada
  w.files.oldKan = { id: 'oldKan', name: 'Jewellery ad.mp4', mimeType: 'video/mp4', md5Checksum: 'md5-kanSrc-0000000000000', parents: ['cat18'], trashed: false }
  const st = JSON.parse(w.stored[w.props.FILE_state])
  st.items.kanSrc = { file: { id: 'kanSrc', name: 'Kannada 2.mp4', md5: 'md5-kanSrc-00000', parent: 'day' }, status: 'skip', why: 'duplicate' }
  w.stored[w.props.FILE_state] = JSON.stringify(st)
  w.site = [{ id: 'oldHin', category: 'Jewellery' }, { id: 'oldTam', category: 'Jewellery' }, { id: 'oldTel', category: 'Jewellery' }, { id: 'oldKan', category: 'Jewellery' }]
  w.g.tick()
  assert.equal(w.props.LANG_PASS, 'done')
  assert.deepEqual(w.post({ action: 'public' }).langs, { oldHin: 'Hindi', oldTam: 'Tamil', oldKan: 'Kannada' })
})

test('language of older videos: names and md5 are read while the AI is busy, the AI ones come later', () => {
  const w = world()
  w.video('oldHin', { name: 'visiontek hindi.mp4' }); w.video('oldTam'); w.video('oldTel')
  w.ai.oldTam = { language: 'Tamil' }
  w.site = [{ id: 'oldHin', category: 'Jewellery' }, { id: 'oldTam', category: 'Jewellery' }, { id: 'oldTel', category: 'Jewellery' }]
  w.aiFail = 99
  w.g.tick()
  assert.deepEqual(w.post({ action: 'public' }).langs, { oldHin: 'Hindi' }, 'the name needs no AI')
  assert.notEqual(w.props.LANG_PASS, 'done')
  w.aiFail = 0
  w.g.tick()
  assert.equal(w.props.LANG_PASS, 'done')
  assert.deepEqual(w.post({ action: 'public' }).langs, { oldHin: 'Hindi', oldTam: 'Tamil' })
})
