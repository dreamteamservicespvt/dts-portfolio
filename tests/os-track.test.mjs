// The counting rules of /admin > DTS OS Sales Tracking. Run: node --experimental-strip-types --test tests/os-track.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildTrack, daysSince, istDay, matchSite, periodOf, remindLink } from '../src/components/admin/osTrack.ts'

const now = Date.parse('2027-01-02T12:00:00+05:30'), D = 86_400_000
const at = (d) => ({ seconds: (now - d * D) / 1000 })
const day = (d) => istDay(now - d * D)
const me = { uid: 'boss', role: 'tech_admin' }
const P = (name, o = {}) => ({ name, phone: '98480 12345', role: 'tech_member', createdBy: 'boss', active: true, ...o })
const people = { m1: P('Ravi'), left: P('Left', { active: false }), other: P('Other', { createdBy: 'x' }), out: P('Out', { outside: true }), lead: P('Lead', { role: 'tech_team_leader' }) }
const order = (id, o = {}) => ({ id, businessName: `Biz ${id}`, category: 'promotional', status: 'assigned', soldByName: 'Siri', createdAt: at(1), ...o })
const job = (id, o = {}) => ({ id, uniqueId: 'P101', businessName: `Biz ${id}`, category: 'promotional', status: 'assigned', assignedTo: 'm1', date: day(1), clipCount: 4, ...o })
const build = (orders, jobs, waiting = [], who = me, k = 'month') => buildTrack(orders, jobs, waiting, people, who, periodOf(k, now))

test('the month is the OS month, 10th to 9th, and the day is the Indian day', () => {
  assert.equal(istDay(Date.parse('2027-01-01T19:00:00Z')), '2027-01-02')
  assert.deepEqual(periodOf('month', now), { from: '2026-12-10', to: '2027-01-09' })
  assert.deepEqual(periodOf('last', now), { from: '2026-11-10', to: '2026-12-09' })
  assert.deepEqual(periodOf('month', Date.parse('2027-01-10T01:00:00+05:30')), { from: '2027-01-10', to: '2027-02-09' })
  assert.deepEqual(periodOf('month', Date.parse('2027-01-09T23:00:00+05:30')), { from: '2026-12-10', to: '2027-01-09' })
  assert.deepEqual(periodOf('week', now), { from: '2026-12-27', to: '2027-01-02' })
  assert.deepEqual(periodOf('today', now), { from: '2027-01-02', to: '2027-01-02' })
  assert.equal(daysSince(Date.parse('2027-01-01T23:50:00+05:30'), now), 1)
})
test('Verified, In Progress and Total Videos are counted as on the OS dashboard', () => {
  const t = build([], [
    job('a', { status: 'verified', clipCount: 4 }), job('b', { status: 'verified', clipCount: 6 }), job('p', { status: 'verified', category: 'poster', clipCount: 0 }),
    job('c', { status: 'completed', clipCount: 9 }), job('d'), job('e', { status: 'in_progress' }), job('f', { status: 'editing' }), job('soon', { date: '2027-01-08' }),
    job('old', { date: '2026-12-09', status: 'verified' }), job('next', { date: '2027-01-10' }),
    ...['left', 'other', 'out', 'lead'].map((w) => job(w, { assignedTo: w, status: 'verified' })),
  ])
  assert.deepEqual([t.verified, t.inProgress, t.clips, t.toVerify, t.changes, t.others, t.jobs.length], [3, 3, 10, 1, 1, 4, 8])
})
test('a main admin sees every team', () => {
  assert.equal(build([], [job('a'), job('b', { assignedTo: 'other' })], [], { uid: 'x', role: 'main_admin' }).jobs.length, 2)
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
test('sales: one row per sale, standing where its slowest job stands; cancelled are out; old unassigned ones are still counted', () => {
  const t = build(
    [order('a', { status: 'unassigned' }), order('b'), order('c', { workAssignmentId: 'tied' }), order('x', { status: 'cancelled' }), order('y', { deleted: true }), order('h', { status: 'verified' })],
    [job('1', { orderId: 'b', status: 'completed', driveUploadedAt: at(0) }), job('2', { orderId: 'b' }), job('tied', { date: '2026-11-30', status: 'completed', completedAt: at(1) })],
    [order('a', { status: 'unassigned' }), order('old', { status: 'unassigned', createdAt: at(44) })],
  )
  assert.deepEqual(t.sales.map((s) => [s.key, s.stage]), [['a', 'wait'], ['b', 'work'], ['c', 'pending'], ['h', 'done']])
  assert.equal(t.unassigned, 2)
  assert.equal(t.jobs.length, 2, 'the tied job belongs to an older month')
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
test('reminder: right number, right jobs, in English', () => {
  const u = new URL(remindLink(people.m1, [{ code: 'P101', business: 'Sri Sai Silks', doneAt: now - D }], () => '1 Jan'))
  assert.equal(u.pathname, '/919848012345')
  assert.match(u.searchParams.get('text'), /Hi Ravi[\s\S]*not in Drive yet[\s\S]*1\. P101 - Sri Sai Silks \(1 Jan\)/)
  assert.equal(new URL(remindLink({ name: 'X', phone: '' }, [], String)).pathname, '/')
})
