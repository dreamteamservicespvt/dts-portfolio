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

async function signIn(email) {
  await page.goto(BASE + '/admin')
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByTestId('admin-google').click()])
  await popup.waitForLoadState()
  await popup.getByText('Add new account').click()
  await popup.locator('#email-input').fill(email)
  await popup.locator('#display-name-input').fill(email.split('@')[0]).catch(() => {})
  await popup.getByText('Sign in with Google.com').click()
  await popup.waitForEvent('close').catch(() => {})
}

try {
  // 1. stranger is refused
  await signIn('stranger@gmail.com')
  await page.getByTestId('admin-denied').waitFor({ timeout: 15000 })
  ok('non-allowlisted Google account sees "Not allowed"')
  await page.getByRole('button', { name: 'Sign out' }).click()

  // 2. owner signs in, imports starter data
  await signIn('owner@dts.test')
  await page.getByRole('tab', { name: 'Websites' }).click({ timeout: 15000 }) // Videos is the first tab since 29 Dec
  await page.getByTestId('admin-import-all').waitFor({ timeout: 15000 })
  ok('allowlisted admin reaches the dashboard')
  await page.getByTestId('admin-import-all').click()
  await page.getByText(/Imported \d+ items/).waitFor({ timeout: 30000 })
  const n = (await db.collection('pf_websites').get()).size
  assert.equal(n, 27)
  assert.ok((await db.doc('pf_settings/company').get()).exists)
  ok(`Import starter data wrote ${n} websites + company settings`)
  await page.waitForTimeout(800)
  assert.equal(await page.getByTestId('admin-row').count(), 27)

  // 3. hide one website, check public site hides it
  await page.getByTestId('admin-row').first().getByRole('button', { name: 'Hide' }).click()
  await page.getByTestId('admin-msg').filter({ hasText: 'Saved' }).waitFor()
  assert.equal((await db.doc('pf_websites/indus-crop-care').get()).data().active, false)
  ok('hide toggle writes active=false')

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
  await pp.goto(BASE + '/social')
  await pp.getByText('Test Client Kakinada').first().waitFor({ timeout: 15000 })
  assert.ok((await pp.locator('a[href="https://www.instagram.com/test.client/"]').count()) >= 1)
  await pp.goto(BASE + '/clients/test-client')
  await pp.getByText('Test Owner').first().waitFor({ timeout: 15000 })
  ok('public /social + /clients/test-client show the new client, Instagram link and review')
  await pp.goto(BASE + '/ads/15-sec')
  await pp.getByTestId('price-promotional').filter({ hasText: '₹599' }).waitFor({ timeout: 15000 })
  ok('public /ads shows the edited price')
  await pp.goto(BASE + '/websites')
  await pp.locator('#sector-grid article').first().waitFor()
  await pp.waitForTimeout(1500)
  assert.equal(await pp.locator('#site-indus-crop-care').count(), 0)
  assert.equal(await pp.locator('#sector-grid article').count(), 26)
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
