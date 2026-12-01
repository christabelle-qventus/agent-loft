import { test } from 'node:test'
import assert from 'node:assert'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { readSessions, readMemories, parseCwd, readWorktrees, parseFrontmatter } from './sources.mjs'

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')

test('readSessions parses project/worktree/branch/tokens and last role', () => {
  const sessions = readSessions(fixtures)
  const one = sessions.find(s => s.id === 'sess1')
  assert.ok(one, 'sess1 found')
  assert.equal(one.project, 'proj-a')
  assert.equal(one.worktree, 'feat-x')
  assert.equal(one.branch, 'me/feat-x')
  assert.equal(one.tokensOut, 35) // 20 + 15
  assert.equal(one.model, 'claude-opus-4-8')
  assert.equal(one.lastEventRole, 'assistant')
})

test('readSessions captures artifact url and a summary', () => {
  const one = readSessions(fixtures).find(s => s.id === 'sess1')
  assert.match(one.artifactUrl, /claude\.ai\/artifact\/abc-123/)
  assert.ok(one.summary && one.summary.length > 0)
})

test('an in-flight tool call does not read as waiting on the user', () => {
  const two = readSessions(fixtures).find(s => s.id === 'sess2')
  assert.ok(two, 'sess2 found')
  // The tool_use is followed only by synthetic notification events, which must
  // not disturb the "mid-turn" read either.
  assert.equal(two.lastEventRole, 'tool')
})

test('synthetic notifications are not shown as messages from the user', () => {
  const two = readSessions(fixtures).find(s => s.id === 'sess2')
  // Task notifications, system notifications, and reminders are harness noise,
  // not the human typing; they must not appear in the thread at all.
  assert.deepEqual(two.messages.map(m => m.role), ['user', 'assistant'])
  assert.ok(two.messages.every(m => !/notification|reminder/i.test(m.text)))
})

test('live background agents are counted and finished ones are not', () => {
  const three = readSessions(fixtures).find(s => s.id === 'sess3')
  assert.ok(three, 'sess3 found')
  // Three launched; one reported back as a user message, one as a queued
  // notification. One scout is still out.
  assert.equal(three.bgAgents, 1)
})

test('parseCwd handles orca layout and the fallback', () => {
  assert.deepEqual(parseCwd('/x/orca/workspaces/catchqa/ui-updates/frontend'),
    { project: 'catchqa', worktree: 'ui-updates' })
  assert.deepEqual(parseCwd('/x/some/repo'), { project: 'repo', worktree: '(main)' })
})

test('parseFrontmatter unfolds YAML folded descriptions', () => {
  const fm = parseFrontmatter('---\nname: x\ndescription: >\n  Builds complete campaigns:\n  concept and copy.\n---\nbody')
  assert.equal(fm.description, 'Builds complete campaigns: concept and copy.')
  const fm2 = parseFrontmatter('---\ndescription: plain one-liner\n---\n')
  assert.equal(fm2.description, 'plain one-liner')
})

test('readMemories reads frontmatter', () => {
  const mem = readMemories(fixtures)
  const m = mem.find(x => x.title === 'never-rewrite')
  assert.ok(m, 'memory found')
  assert.equal(m.rawType, 'feedback')
  assert.equal(m.type, 'Memory')
  assert.match(m.description, /exact wording/)
})

test('readWorktrees on the real orca dir returns well-formed entries', () => {
  const orca = path.join(process.env.HOME, 'orca')
  const wts = readWorktrees(orca)
  assert.ok(Array.isArray(wts))
  for (const w of wts) {
    assert.equal(typeof w.project, 'string')
    assert.equal(typeof w.worktree, 'string')
  }
})
