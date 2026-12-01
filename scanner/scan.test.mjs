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

test('moderation dismisses a waiting session and hides a deleted one', () => {
  const moderationPath = path.join(fixtures, 'moderation.json')
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now, moderationPath })
  const all = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions)
  const one = all.find(s => s.id === 'sess1')
  // Dismissed after its last activity: no longer "needs you" until it acts again.
  assert.equal(one.waiting, false)
  // Hidden sessions are gone from the state entirely.
  assert.equal(all.find(s => s.id === 'sess2'), undefined)
  // Supervisors are flagged by agent name (sess1 lives in feat-x).
  assert.equal(one.supervisor, true)
  assert.equal(all.find(s => s.id === 'sess3').supervisor, false)
})

test('a dismissed session that acts again waits once more', () => {
  const moderationPath = path.join(fixtures, 'moderation-stale.json')
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now, moderationPath })
  const one = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions).find(s => s.id === 'sess1')
  assert.equal(one.waiting, true)
})

test('buildState attaches a session task checklist in numeric order', () => {
  const tasksDir = path.join(fixtures, 'tasks')
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now, tasksDir })
  const one = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions).find(s => s.id === 'sess1')
  assert.deepEqual(one.tasks.map(t => t.subject), ['Survey the data', 'Write the plan', 'Ship it'])
  assert.deepEqual(one.tasks.map(t => t.status), ['completed', 'in_progress', 'pending'])
})

test('buildState surfaces fast mode from the statusline snapshot', () => {
  const statusDir = path.join(fixtures, 'status')
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now, statusDir })
  const one = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions).find(s => s.id === 'sess1')
  assert.equal(one.live.fastMode, true)
})

test('a session with scouts out is not waiting on the user', () => {
  const state = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  const three = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions).find(s => s.id === 'sess3')
  assert.equal(three.bgAgents, 1)
  assert.equal(three.waiting, false)
})

test('buildState is stable for a fixed now', () => {
  const a = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  const b = buildState({ projectsDir: fixtures, orcaDir: '/nope', snapshotPath: '/nope', now })
  assert.equal(JSON.stringify(a), JSON.stringify(b))
})
