// The counting rules of /admin > DTS OS Sales Tracking. Run: node --experimental-strip-types --test tests/os-track.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildTrack, daysSince, istDay, kindOf, matchSite, periodStart, remindLink } from '../src/components/admin/osTrack.ts'

const now = Date.parse('2027-01-02T12:00:00+05:30'), D = 86_400_000
const at = (d) => ({ seconds: (now - d * D) / 1000 })
const people = { m1: { name: 'Ravi', phone: '98480 12345' } }
const order = (id, o = {}) => ({ id, businessName: `Biz ${id}`, category: 'promotional', status: 'assigned', soldByName: 'Siri', createdAt: at(1), ...o })
const job = (id, o = {}) => ({ id, uniqueId: 'P101', businessName: `Biz ${id}`, category: 'promotional', status: 'assigned', assignedTo: 'm1', assignedAt: at(1), ...o })
const build = (orders, jobs) => buildTrack(orders, jobs, people, periodStart(7, now))

test('the day is the Indian day', () => {
  assert.equal(istDay(Date.parse('2027-01-01T19:00:00Z')), '2027-01-02')
  assert.equal(periodStart(1, now), Date.parse('2027-01-02T00:00:00+05:30'))
  assert.equal(daysSince(Date.parse('2027-01-01T23:50:00+05:30'), now), 1)
})
test('a sale goes wait -> work -> pending -> uploaded', () => {
  const t = build(
    [order('a', { status: 'unassigned' }), order('b'), order('c', { status: 'completed' }), order('d', { status: 'verified' })],
    [job('jb', { orderId: 'b' }), job('jc', { orderId: 'c', status: 'completed', completedAt: at(1) }), job('jd', { orderId: 'd', status: 'verified', completedAt: at(1), driveUploadedAt: at(0) })],
  )
  assert.deepEqual(t.ads.map((a) => a.stage), ['wait', 'work', 'pending', 'uploaded'])
  assert.equal(t.sales, 4)
  assert.equal(t.ads[2].member, 'Ravi')
})
test('sent back for changes = work again, even with an old upload mark', () => {
  assert.equal(build([order('a')], [job('j', { orderId: 'a', status: 'editing', completedAt: at(1), driveUploadedAt: at(1) })]).ads[0].stage, 'work')
})
test('cancelled, posters, websites and sales closed by hand are not counted as missing videos', () => {
  const t = build(
    [order('a', { status: 'cancelled' }), order('b', { deleted: true }), order('c', { category: 'poster' }), order('d', { category: 'website' }), order('e', { status: 'verified', reconciledManually: true }), order('f')],
    [job('p', { category: 'poster', status: 'completed', completedAt: at(1), orderId: 'f' }), job('cx', { orderId: 'a', status: 'completed', completedAt: at(1) })],
  )
  assert.deepEqual([t.sales, t.ads.length, t.extra], [0, 0, 0])
  assert.deepEqual(t.left, { posters: 2, other: 1, cancelled: 2, byHand: 1 })
})
test('a job without a sale is extra; a job tied only by workAssignmentId is not counted twice', () => {
  const t = build([order('a', { workAssignmentId: 'old' })], [job('direct'), job('old', { assignedAt: at(20), status: 'completed', completedAt: at(1) })])
  assert.deepEqual([t.sales, t.extra, t.ads.length], [1, 1, 2])
  assert.equal(t.ads.find((a) => a.key === 'old').stage, 'pending')
})
test('a bulk sale = one sale, one row per job; a month without ad making is not a video', () => {
  const t = build([order('a', { category: 'bulk_ads' })], [job('1', { orderId: 'a' }), job('2', { orderId: 'a' })])
  assert.deepEqual([t.sales, t.ads.length], [1, 2])
  assert.equal(kindOf({ category: 'social_media_management', tracks: ['social_upload'] }), 'other')
  assert.equal(kindOf({ category: 'social_media_management', tracks: ['ad_creation'] }), 'video')
  assert.equal(kindOf({ category: 'custom', customBaseCategory: 'cinematic' }), 'video')
  assert.equal(kindOf({ category: 'custom' }), 'other')
})
test('website match: job id is sure, a telling name is a guess, plain words alone are not enough', () => {
  const done = (key, code, business) => ({ key, code, business, doneAt: now - D, uploadedAt: 0 })
  const f = (id, name, date = '2027-01-01') => ({ id, name, date })
  const go = (ads, files) => Object.fromEntries(matchSite(ads, files).map((a) => [a.key, a.site ? `${a.site.id}${a.site.sure ? '!' : ''}` : '']))
  assert.deepEqual(go([done('a', 'P101', 'Sri Sai Silks'), done('b', 'P102', 'Jemini Tiffins'), done('c', 'P103', 'Lakshmi Hotel')], [f('1', 'P101 - Sri Sai.mp4'), f('2', 'Jemini-Christmas-Santa.mp4'), f('3', 'lakshmi jewellers.mp4')]), { a: '1!', b: '2', c: '' })
  assert.deepEqual(go([done('a', 'P10', 'Xx')], [f('1', 'P101.mp4')]), { a: '' })
  assert.deepEqual(go([done('a', 'P101', 'Jemini')], [f('1', 'P101.mp4', '2026-12-10')]), { a: '' }, 'another month')
  assert.deepEqual(go([done('a', '', 'Jemini Foods'), done('b', '', 'Jemini Tiffins')], [f('1', 'jemini tiffins.mp4')]), { a: '', b: '1' }, 'one file, one ad')
})
test('reminder: right number, right ads', () => {
  const u = new URL(remindLink(people.m1, [{ code: 'P101', business: 'Sri Sai Silks', doneAt: now - D }], () => '1 Jan'))
  assert.equal(u.pathname, '/919848012345')
  assert.match(u.searchParams.get('text'), /Hi Ravi[\s\S]*1\. P101 - Sri Sai Silks \(1 Jan\)/)
  assert.equal(new URL(remindLink({ name: 'X', phone: '' }, [], String)).pathname, '/')
})
