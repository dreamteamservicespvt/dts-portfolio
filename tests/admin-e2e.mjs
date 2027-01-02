// Admin flow on the Firebase emulators. Needs:
//   firebase emulators:start --only auth,firestore --project demo-dts   (Java 11+)
//   VITE_USE_EMULATOR=1 VITE_FIREBASE_PROJECT_ID=demo-dts VITE_FIREBASE_API_KEY=demo-key VITE_FIREBASE_AUTH_DOMAIN=demo-dts.firebaseapp.com VITE_FIREBASE_APP_ID=1:1:web:1 VITE_ADMIN_EMAILS=owner@dts.test npx vite --port 5180
// Run: node tests/admin-e2e.mjs
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080'
const BASE = process.env.BASE || 'http://localhost:5180'
const log = []
const ok = (m) => log.push(`PASS ${m}`)

await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-dts/databases/(default)/documents', { method: 'DELETE' })
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-dts/accounts', { method: 'DELETE' })
initializeApp({ projectId: 'demo-dts' })
const db = getFirestore()
await db.doc('pf_settings/admins').set({ emails: ['owner@dts.test'] })

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
await ctx.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
const page = await ctx.newPage()
page.on('dialog', (d) => d.accept())

const PW = 'emulator-only-1'
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts'
const account = (email) => fetch(`${AUTH}:signUp?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) })
const mails = async () => (await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-dts/oobCodes')).json()).oobCodes ?? []
async function signIn(id, pw = PW) {
  await page.goto(BASE + '/admin')
  await page.getByTestId('admin-id').fill(id)
  await page.getByTestId('admin-password').fill(pw)
  await page.getByTestId('admin-submit').click()
}

try {
  // 1. strangers and wrong passwords are refused, no Google button
  await account('stranger@gmail.com')
  await signIn('stranger@gmail.com')
  await page.getByTestId('admin-denied').waitFor({ timeout: 15000 })
  ok('account outside the team list sees "Not allowed"')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByTestId('admin-signin').waitFor() // signing out takes a moment; a reload before that keeps the session
  await signIn('stranger@gmail.com', 'wrong-one')
  await page.getByTestId('admin-error').filter({ hasText: 'Wrong ID or password' }).waitFor()
  assert.equal(await page.getByText('Google').count(), 0)
  await page.getByTestId('admin-id').fill('stranger2@gmail.com')
  await page.getByTestId('admin-forgot').click()
  await page.getByTestId('admin-note').waitFor()
  assert.equal((await mails()).length, 0)
  ok('wrong password refused, no Google button, no mail for an ID outside the list')

  // 1b. a stranger made an account with the owner's email first: it never gets in and never causes a "verify" mail
  const deleteAll = () => fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-dts/accounts', { method: 'DELETE' })
  await account('owner@dts.test')
  await signIn('owner')
  await page.getByTestId('admin-note').waitFor()
  const [planted, ...more] = await mails()
  assert.equal(planted.requestType, 'PASSWORD_RESET')
  assert.equal(more.length, 0)
  await fetch(`${AUTH}:resetPassword?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ oobCode: planted.oobCode, newPassword: 'the-real-owner-1' }) })
  await signIn('owner')
  await page.getByTestId('admin-error').filter({ hasText: 'Wrong ID or password' }).waitFor()
  await deleteAll()
  ok('planted account: only a reset mail, the planted password stops working')

  // 2. first time: no account yet -> mail link sets the password -> short ID signs in
  await page.getByTestId('admin-id').fill('owner')
  await page.getByTestId('admin-forgot').click()
  await page.getByTestId('admin-forgot').filter({ hasText: 'Set or forgot' }).waitFor()
  await page.waitForFunction(async () => ((await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-dts/oobCodes')).json()).oobCodes ?? []).length === 1)
  const [mail] = await mails()
  assert.equal(mail.email, 'owner@dts.test')
  assert.equal(mail.requestType, 'PASSWORD_RESET')
  assert.equal(await page.getByTestId('admin-signin').count(), 1)
  await fetch(`${AUTH}:resetPassword?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ oobCode: mail.oobCode, newPassword: PW }) })
  await signIn('owner')
  await page.getByRole('tab', { name: 'Websites' }).click({ timeout: 15000 }) // Videos is the first tab since 29 Dec
  await page.getByTestId('admin-row').nth(26).waitFor({ timeout: 15000 })
  ok('password set through the mail link, short ID reaches the dashboard')
  assert.equal(await page.getByTestId('admin-row').count(), 27)
  for (const [tab, count] of [['Clients', 45], ['Software', 2], ['Ad prices', 4], ['Social media packages', 4], ['Design prices', 5], ['Combo offers', 2], ['Services', 5]]) {
    await page.getByRole('tab', { name: tab, exact: true }).click()
    await page.getByTestId('admin-row').nth(count - 1).waitFor()
    assert.equal(await page.getByTestId('admin-row').count(), count, tab)
  }
  assert.equal((await db.collection('pf_websites').get()).size, 0)
  ok('every tab shows what the website shows, and looking saves nothing')
  await page.getByRole('tab', { name: 'Websites' }).click()
  await page.getByTestId('admin-row').nth(26).waitFor()

  // 3. hide one website, check public site hides it
  await page.getByTestId('admin-row').first().getByRole('button', { name: 'Hide' }).click()
  await page.getByTestId('admin-msg').filter({ hasText: 'Saved' }).waitFor()
  assert.equal((await db.doc('pf_websites/indus-crop-care').get()).data().active, false)
  assert.equal((await db.collection('pf_websites').get()).size, 27, 'the first change saves the whole list')
  assert.equal(await page.getByTestId('admin-row').count(), 27)
  ok('hide toggle writes active=false, the other 26 stay')

  // 4. add a client with an Instagram account + a video testimonial
  await page.getByRole('tab', { name: 'Clients' }).click()
  await page.getByTestId('admin-add').click()
  const ed = page.getByTestId('admin-editor')
  await ed.locator('#f-slug').fill('test-client')
  await ed.locator('#f-name').fill('Test Client Kakinada')
  await ed.getByText('social', { exact: true }).click()
  await ed.getByRole('button', { name: 'Add account' }).click()
  await ed.getByLabel('Profile link').fill('https://www.instagram.com/test.client/')
  await ed.getByRole('button', { name: 'Add video testimonial' }).click()
  await ed.getByLabel('Video (mp4) *').fill('https://res.cloudinary.com/demo/video/upload/dog.mp4')
  await ed.getByLabel('Title', { exact: true }).fill('Test review')
  await ed.getByLabel('Person').fill('Test Owner')
  await page.getByTestId('admin-save').click()
  await page.getByTestId('admin-editor').waitFor({ state: 'detached' })
  const doc = (await db.doc('pf_clients/test-client').get()).data()
  assert.equal(doc.social[0].url, 'https://www.instagram.com/test.client/')
  assert.deepEqual(doc.services, ['social'])
  assert.equal(doc.testimonials[0].person, 'Test Owner')
  assert.equal(doc.active, true)
  ok('add client with Instagram account + video testimonial')

  // 5. edit a price
  await page.getByRole('tab', { name: 'Ad prices' }).click()
  await page.getByTestId('admin-row').first().getByRole('button', { name: 'Edit' }).click()
  await ed.locator('#f-promotional').fill('599')
  await page.getByTestId('admin-save').click()
  await page.getByTestId('admin-editor').waitFor({ state: 'detached' })
  assert.equal((await db.doc('pf_adPackages/15-sec').get()).data().promotional, 599)
  ok('edit ad price 15 sec -> 599 (int)')

  // 6. public pages read Firestore
  const pub = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await pub.addInitScript(() => sessionStorage.setItem('dts.intro', '1'))
  const pp = await pub.newPage()
  await pp.goto(BASE + '/clients/test-client')
  await pp.getByText('Test Owner').first().waitFor({ timeout: 15000 })
  assert.ok((await pp.locator('a[href="https://www.instagram.com/test.client/"]').count()) >= 1)
  ok('public /clients/test-client shows the new client, Instagram link and review')
  await pp.goto(BASE + '/ads/15-sec')
  await pp.getByTestId('price-promotional').filter({ hasText: '₹599' }).waitFor({ timeout: 15000 })
  ok('public /ads shows the edited price')
  await pp.goto(BASE + '/websites')
  await pp.waitForFunction(() => document.querySelector('#sector-grid .sl-row[href="/websites"] .sl-count')?.textContent === '26', null, { timeout: 15000 })
  ok('hidden website is not shown publicly (26 of 27)')
  await pub.close()
} catch (e) {
  await page.screenshot({ path: 'test-results-admin-fail.png' }).catch(() => {})
  console.log(log.join('\n'))
  console.error('FAIL', e)
  await browser.close()
  process.exit(1)
}
await browser.close()
console.log(log.join('\n'))
console.log(`${log.length} admin checks passed`)
