// node --experimental-strip-types --test tests/reel-pose.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { END, START, SLOTS, reelPose, sceneAt, reelIndex, revealEase, wrap180, project } from '../src/components/reelring/pose.ts'

const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`)

test('reveal curve runs 0 -> 1 and is monotonic', () => {
  near(revealEase(0), 0)
  near(revealEase(1), 1)
  let prev = -1
  for (let i = 0; i <= 100; i++) {
    const v = revealEase(i / 100)
    assert.ok(v >= prev - 1e-9)
    prev = v
  }
})

test('scene interpolates START -> END and scales lengths by k', () => {
  assert.deepEqual(sceneAt(0), START)
  const e = sceneAt(1, 0.5)
  near(e.radius, END.radius * 0.5)
  near(e.persp, END.persp * 0.5)
  near(e.scale, END.scale)
  near(e.tilt, 0)
})

test('before the deal every card sits stacked at the front, invisible', () => {
  const s = sceneAt(0)
  for (let k = 0; k < SLOTS; k++) {
    const p = reelPose(k, 0, 0, s)
    near(p.angle, 180)
    near(p.appear, 0)
    near(p.z, s.radius)
  }
})

test('after the deal cards are spread evenly round the ring', () => {
  const s = sceneAt(0)
  for (let k = 0; k < SLOTS; k++) {
    const p = reelPose(k, 0, 1, s)
    near(p.appear, 1)
    near(wrap180(p.angle - (180 + (k * 360) / SLOTS)), 0)
  }
})

test('cards are dealt one after another', () => {
  const s = sceneAt(0)
  const a = reelPose(0, 0, 0.2, s).appear
  const b = reelPose(8, 0, 0.2, s).appear
  assert.ok(a > b)
})

test('inside the wall: the far card is visible, the near ones are behind the camera', () => {
  const s = sceneAt(1)
  const far = reelPose(8, 0, 1, s) // 180 + 180 = far centre
  near(far.angle, 0)
  assert.equal(far.behindCamera, false)
  assert.equal(reelPose(0, 0, 1, s).behindCamera, true)
  // in the loader ring nothing is hidden
  for (let k = 0; k < SLOTS; k++) assert.equal(reelPose(k, 0, 1, sceneAt(0)).behindCamera, false)
})

test('far centre projects to the stage centre, smaller than 1', () => {
  const s = sceneAt(1)
  const p = project(0, 0, -s.radius, s, 500, 300)
  near(p.x, 500)
  near(p.y, 300)
  assert.ok(p.f < 1)
})

test('slots recycle content once per turn', () => {
  assert.equal(reelIndex(3, 0), 3)
  assert.equal(reelIndex(3, -100), 3 + SLOTS)
  assert.equal(reelIndex(15, 30), 15 - SLOTS)
})
