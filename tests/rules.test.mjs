// Firestore rules tests. Run: npm run test:rules (needs Java 11+ for the emulator)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, setDoc, deleteDoc, collection, query, where } from 'firebase/firestore'

let env
const ADMIN = 'owner@dts.test'

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dts',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
after(async () => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'pf_settings/admins'), { emails: [ADMIN] })
    await setDoc(doc(db, 'pf_settings/company'), { name: 'DTS' })
    await setDoc(doc(db, 'pf_websites/live'), { name: 'Live', order: 0, active: true })
    await setDoc(doc(db, 'pf_websites/hidden'), { name: 'Hidden', order: 1, active: false })
    await setDoc(doc(db, 'pf_clients/jemini-tiffins'), { name: 'Jemini Tiffins', order: 0, active: true, social: [], testimonials: [{ id: 't1', videoUrl: 'https://x/v.mp4' }] })
    await setDoc(doc(db, 'reviews/r1'), { text: 'old tool data' })
  })
})

const anon = () => env.unauthenticatedContext().firestore()
const user = (email, verified = true) => env.authenticatedContext(email, { email, email_verified: verified }).firestore()

test('public can read active content and company settings', async () => {
  await assertSucceeds(getDoc(doc(anon(), 'pf_websites/live')))
  await assertSucceeds(getDocs(query(collection(anon(), 'pf_websites'), where('active', '==', true))))
  await assertSucceeds(getDoc(doc(anon(), 'pf_settings/company')))
  await assertSucceeds(getDocs(query(collection(anon(), 'pf_clients'), where('active', '==', true))))
})

test('public cannot read hidden docs, unfiltered lists or the admin list', async () => {
  await assertFails(getDoc(doc(anon(), 'pf_websites/hidden')))
  await assertFails(getDocs(collection(anon(), 'pf_websites')))
  await assertFails(getDoc(doc(anon(), 'pf_settings/admins')))
})

test('public and non-admin users cannot write', async () => {
  await assertFails(setDoc(doc(anon(), 'pf_websites/x'), { name: 'x', order: 0, active: true }))
  await assertFails(setDoc(doc(user('stranger@gmail.com'), 'pf_websites/x'), { name: 'x', order: 0, active: true }))
  await assertFails(deleteDoc(doc(user('stranger@gmail.com'), 'pf_websites/live')))
})

test('admin email must be verified', async () => {
  await assertFails(setDoc(doc(user(ADMIN, false), 'pf_websites/x'), { name: 'x', order: 0, active: true }))
})

test('admin can create, update, read hidden and delete content', async () => {
  const db = user(ADMIN)
  await assertSucceeds(setDoc(doc(db, 'pf_websites/x'), { name: 'x', order: 2, active: true }))
  await assertSucceeds(getDoc(doc(db, 'pf_websites/hidden')))
  await assertSucceeds(getDocs(collection(db, 'pf_websites')))
  await assertSucceeds(setDoc(doc(db, 'pf_settings/company'), { name: 'DTS 2' }))
  await assertSucceeds(deleteDoc(doc(db, 'pf_websites/x')))
})

test('admin email match is case-insensitive', async () => {
  await assertSucceeds(setDoc(doc(user('Owner@DTS.test'), 'pf_combos/c'), { name: 'c', order: 0, active: true }))
})

test('admin writes must be valid (int order, bool active)', async () => {
  const db = user(ADMIN)
  await assertFails(setDoc(doc(db, 'pf_websites/bad'), { name: 'x', order: '1', active: true }))
  await assertFails(setDoc(doc(db, 'pf_websites/bad'), { name: 'x', order: 1 }))
})

test('admin cannot edit the admin list or touch non-pf collections', async () => {
  const db = user(ADMIN)
  await assertFails(setDoc(doc(db, 'pf_settings/admins'), { emails: [ADMIN, 'x@y.z'] }))
  await assertFails(setDoc(doc(db, 'pf_other/x'), { order: 0, active: true }))
  await assertFails(getDoc(doc(db, 'reviews/r1')))
  await assertFails(setDoc(doc(db, 'reviews/r2'), { order: 0, active: true }))
})

test('sanity: test env ok', () => assert.ok(env))
