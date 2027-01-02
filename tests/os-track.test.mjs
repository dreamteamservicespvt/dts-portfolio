// The counting rules of /admin > DTS OS Sales Tracking. Run: node --experimental-strip-types --test tests/os-track.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildTrack, countJobs, daysSince, istDay, matchSite, monthOf, onDays, stepMonth } from '../src/components/admin/osTrack.ts'

const now = Date.parse('2027-01-02T12:00:00+05:30'), D = 86_400_000
const at = (d) => ({ seconds: (now - d * D) / 1000 })
const day = (d) => istDay(now - d * D)
const me = { uid: 'boss', role: 'tech_admin' }
const P = (name, o = {}) => ({ name, phone: '98480 12345', role: 'tech_member', createdBy: 'boss', active: true, ...o })
const people = { m1: P('Ravi'), left: P('Left', { active: false }), other: P('Other', { createdBy: 'x' }), out: P('Out', { outside: true }), lead: P('Lead', { role: 'tech_team_leader' }) }
const order = (id, o = {}) => ({ id, businessName: `Biz ${id}`, category: 'promotional', status: 'assigned', soldByName: 'Siri', createdAt: at(1), saleSubmittedAtMs: now - D, ...o })
const job = (id, o = {}) => ({ id, uniqueId: 'P101', businessName: `Biz ${id}`, category: 'promotional', status: 'assigned', assignedTo: 'm1', date: day(1), clipCount: 4, ...o })
const build = (orders, jobs, who = me, month = '2027-01') => buildTrack(orders, jobs, people, who, monthOf(month))

test('a month is 1st to last day, and the day is the Indian day', () => {
  assert.equal(istDay(Date.parse('2027-01-01T19:00:00Z')), '2027-01-02')
  assert.deepEqual(monthOf('2026-12'), { from: '2026-12-01', to: '2026-12-31' })
  assert.deepEqual(monthOf('2027-02'), { from: '2027-02-01', to: '2027-02-28' })
  assert.deepEqual([stepMonth('2026-12', 1), stepMonth('2027-01', -1)], ['2027-01', '2026-12'])
  assert.equal(daysSince(Date.parse('2027-01-01T23:50:00+05:30'), now), 1)
})
test('Verified and In Progress are counted as on the OS dashboard', () => {
  const t = build([], [
    job('a', { status: 'verified', clipCount: 4 }), job('b', { status: 'verified', clipCount: 6 }), job('p', { status: 'verified', category: 'poster', clipCount: 0 }),
    job('c', { status: 'completed', clipCount: 9 }), job('d'), job('e', { status: 'in_progress' }), job('f', { status: 'editing' }), job('soon', { date: '2027-01-08' }),
    job('old', { date: '2026-12-31', status: 'verified' }), job('next', { date: '2027-02-01' }),
    ...['left', 'other', 'out', 'lead'].map((w) => job(w, { assignedTo: w, status: 'verified' })),
  ])
  assert.deepEqual(countJobs(t.jobs), { verified: 3, toVerify: 1, changes: 1, inProgress: 3 })
  assert.deepEqual([t.others.length, t.jobs.length], [4, 8])
})
test('a main admin sees every team', () => {
  assert.equal(build([], [job('a'), job('b', { assignedTo: 'other' })], { uid: 'x', role: 'main_admin' }).jobs.length, 2)
})
test('upload: work, pending, uploaded; a service needs none; a job sent back is work again', () => {
  const s = (o) => build([], [job('j', o)]).jobs[0].stage
  assert.equal(s({}), 'work')
  assert.equal(s({ status: 'completed', completedAt: at(1) }), 'pending')
  assert.equal(s({ status: 'verified', driveUploadedAt: at(0) }), 'uploaded')
  assert.equal(s({ status: 'completed', category: 'poster' }), 'pending')
  assert.equal(s({ status: 'completed', category: 'website' }), 'done')
  assert.equal(s({ status: 'editing', driveUploadedAt: at(1) }), 'work')
})
test('sales: one row per sale, standing where its slowest job stands; cancelled are out but told', () => {
  const t = build(
    [order('a', { status: 'unassigned' }), order('b'), order('c', { workAssignmentId: 'tied' }), order('x', { status: 'cancelled' }), order('y', { deleted: true }), order('h', { status: 'verified' })],
    [job('1', { orderId: 'b', status: 'completed', driveUploadedAt: at(0) }), job('2', { orderId: 'b' }), job('tied', { date: '2026-11-30', status: 'completed', completedAt: at(1) })],
  )
  assert.deepEqual(t.sales.map((s) => [s.key, s.stage]), [['a', 'wait'], ['b', 'work'], ['c', 'pending'], ['h', 'done']])
  assert.equal(t.removed.length, 2)
  assert.equal(t.jobs.length, 2, 'the tied job belongs to an older month')
})
test('a sale counts on the day it was submitted, not when its order was written', () => {
  const ist = (s) => Date.parse(`${s}+05:30`)
  const sales = [order('late', { saleSubmittedAtMs: ist('2026-12-31T23:59:00') }), order('new', { saleSubmittedAtMs: ist('2027-01-01T00:01:00') }), order('first', { saleSubmittedAtMs: ist('2026-12-01T00:00:00') })]
  assert.deepEqual(build(sales, [], me, '2026-12').sales.map((s) => s.key), ['late', 'first'])
  assert.deepEqual(build(sales, []).sales.map((s) => s.key), ['new'])
})
test('dates: one day or a range, in every number, also over two months', () => {
  const sold = (s) => Date.parse(`${s}T10:00:00+05:30`)
  const t = buildTrack([order('a', { saleSubmittedAtMs: sold('2026-12-31') }), order('b', { saleSubmittedAtMs: sold('2026-12-30') }), order('c', { saleSubmittedAtMs: sold('2027-01-02') })], [job('1', { date: '2026-12-31' }), job('2', { date: '2026-12-30' }), job('3', { date: '2026-12-31', assignedTo: 'other' }), job('4', { date: '2027-01-02' })], people, me, { from: '2026-12-01', to: '2027-01-31' })
  const keys = (from, to) => ((d) => [d.sales.map((s) => s.key).join(), d.jobs.map((s) => s.key).join(), d.others.length])(onDays(t, { from, to }))
  assert.deepEqual(keys('2026-12-31', '2026-12-31'), ['a', '1', 1])
  assert.deepEqual(keys('2026-12-31', '2027-01-02'), ['a,c', '1,4', 1])
  assert.deepEqual(keys('2026-12-29', '2026-12-29'), ['', '', 0])
})
test('posters and services are never videos, sold or made', () => {
  const t = build([order('a'), order('p', { category: 'poster' }), order('w', { category: 'website', status: 'unassigned' }), order('k', { category: 'custom' })], [job('1', { orderId: 'a' }), job('2', { orderId: 'p', category: 'poster' }), job('3', { category: 'logo' }), job('4', { orderId: 'k', category: 'promotional' })])
  assert.deepEqual(t.jobs.map((j) => j.video), [true, false, false, true])
  assert.deepEqual(t.sales.map((j) => [j.key, j.video]), [['a', true], ['p', false], ['w', false], ['k', true]])
})
test('website match: job id is sure, a telling name is a guess, plain words alone are not enough', () => {
  const done = (key, code, business, o = {}) => ({ key, code, business, video: true, doneAt: now - D, uploadedAt: 0, ...o })
  const f = (id, name, date = '2027-01-01') => ({ id, name, date })
  const go = (ads, files) => Object.fromEntries(matchSite(ads, files).map((a) => [a.key, a.site ? `${a.site.id}${a.site.sure ? '!' : ''}` : '']))
  assert.deepEqual(go([done('a', 'P101', 'Sri Sai Silks'), done('b', 'P102', 'Jemini Tiffins'), done('c', 'P103', 'Lakshmi Hotel')], [f('1', 'P101 - Sri Sai.mp4'), f('2', 'Jemini-Christmas-Santa.mp4'), f('3', 'lakshmi jewellers.mp4')]), { a: '1!', b: '2', c: '' })
  assert.deepEqual(go([done('a', 'P10', 'Xx')], [f('1', 'P101.mp4')]), { a: '' })
  assert.deepEqual(go([done('a', 'P101', 'Jemini')], [f('1', 'P101.mp4', '2026-12-10')]), { a: '' }, 'another month')
  assert.deepEqual(go([done('a', '', 'Jemini Foods'), done('b', '', 'Jemini Tiffins')], [f('1', 'jemini tiffins.mp4')]), { a: '', b: '1' }, 'one file, one ad')
  assert.deepEqual(go([done('a', 'PS10', 'Jemini', { video: false })], [f('1', 'PS10.mp4')]), { a: '' }, 'a poster is never a video')
})
test('Assigned = jobs for sales of this month + of other months + without a sale', () => {
  const t = build([order('a')], [job('1', { orderId: 'a' }), job('2', { orderId: 'a' }), job('3', { orderId: 'from-december' }), job('4')])
  assert.deepEqual([t.sales.length, t.jobs.map((j) => j.sold)], [1, [day(1), day(1), 'other', '']])
})
