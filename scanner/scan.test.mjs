import { test } from 'node:test'
import assert from 'node:assert'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { buildState } from './scan.mjs'

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')
const now = new Date('2026-11-29T15:05:00.000Z').getTime() // 3 min after sess1's last turn

test('buildState groups fixture into a room with a decorated session', () => {
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  const room = state.rooms.find(r => r.project === 'proj-a')
  assert.ok(room, 'proj-a room exists')
  const session = room.desks.flatMap(d => d.sessions).find(s => s.id === 'sess1')
  assert.ok(session.shirt.hex, 'has shirt')
  assert.equal(session.status, 'working')
  assert.equal(session.waiting, true)
  assert.ok(session.costUsd > 0)
})

test('buildState rolls up totals and library and is JSON-serializable', () => {
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  assert.equal(typeof state.totals.workingNow, 'number')
  assert.equal(state.totals.needsYou, 1)
  assert.ok(state.library.some(b => b.title === 'never-rewrite'))
  assert.equal(state.usage, null)
  assert.doesNotThrow(() => JSON.stringify(state))
  // Insights aggregates present.
  assert.equal(state.insights.hourHistogram.length, 7)
  assert.ok(Array.isArray(state.insights.spend))
})

test('buildState is stable for a fixed now', () => {
  const a = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  const b = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  assert.equal(JSON.stringify(a), JSON.stringify(b))
})
