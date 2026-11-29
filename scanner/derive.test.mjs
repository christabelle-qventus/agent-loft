import { test } from 'node:test'
import assert from 'node:assert'
import { branchShirt, sessionStatus, isWaiting, estimateCost, PALETTE } from './derive.mjs'

test('branchShirt is deterministic and palette-bound', () => {
  const a1 = branchShirt('me/feat-x')
  const a2 = branchShirt('me/feat-x')
  assert.deepEqual(a1, a2)
  assert.ok(PALETTE.includes(a1.hex))
  assert.ok(['plain', 'stripe', 'collar'].includes(a1.style))
})

test('different branches usually differ', () => {
  const seen = new Set()
  for (const b of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) seen.add(branchShirt(b).hex)
  assert.ok(seen.size >= 4) // not all collapse to one color
})

test('sessionStatus boundaries', () => {
  const now = new Date('2026-11-29T15:00:00Z').getTime()
  const ago = (ms) => new Date(now - ms).toISOString()
  assert.equal(sessionStatus(ago(5 * 60 * 1000), now), 'working')
  assert.equal(sessionStatus(ago(60 * 60 * 1000), now), 'at desk')
  assert.equal(sessionStatus(ago(10 * 60 * 60 * 1000), now), 'gone home')
  assert.equal(sessionStatus(null, now), 'gone home')
})

test('isWaiting needs a recent assistant last-turn', () => {
  const now = new Date('2026-11-29T15:00:00Z').getTime()
  const recent = new Date(now - 60 * 1000).toISOString()
  const old = new Date(now - 10 * 60 * 60 * 1000).toISOString()
  assert.equal(isWaiting({ lastEventRole: 'assistant', lastActiveAt: recent }, now), true)
  assert.equal(isWaiting({ lastEventRole: 'user', lastActiveAt: recent }, now), false)
  assert.equal(isWaiting({ lastEventRole: 'assistant', lastActiveAt: old }, now), false)
})

test('estimateCost: known model positive, unknown zero', () => {
  assert.ok(estimateCost({ model: 'claude-opus-4-8', tokensIn: 1e6, tokensOut: 1e6 }) > 0)
  assert.equal(estimateCost({ model: 'mystery', tokensIn: 1e6, tokensOut: 1e6 }), 0)
})
