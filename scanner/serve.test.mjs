import { test } from 'node:test'
import assert from 'node:assert'
import { pickAgentPane } from './serve.mjs'

const DIR = '/ws/agent-loft/start-loft'

test('prefers the real claude pane over the scanner node pane in the same dir', () => {
  // The scanner (node serve.mjs) and the live claude session share a dir.
  // Claude shows its version string; the scanner shows bare "node".
  const panes = [
    { id: '%3', path: DIR, cmd: 'zsh' },
    { id: '%8', path: DIR, cmd: 'node' },   // the scanner itself
    { id: '%1', path: DIR, cmd: '2.1.212' }, // the real claude
  ]
  assert.equal(pickAgentPane(panes, DIR), '%1')
})

test('matches a claude pane by name', () => {
  assert.equal(pickAgentPane([{ id: '%5', path: DIR, cmd: 'claude' }], DIR), '%5')
})

test('falls back to a node pane when nothing stronger is in the dir', () => {
  assert.equal(pickAgentPane([{ id: '%9', path: DIR, cmd: 'node' }], DIR), '%9')
})

test('never pastes into a bare shell', () => {
  assert.equal(pickAgentPane([{ id: '%2', path: DIR, cmd: 'zsh' }], DIR), null)
})

test('ignores panes in other directories', () => {
  const panes = [{ id: '%7', path: '/ws/other', cmd: '2.1.212' }]
  assert.equal(pickAgentPane(panes, DIR), null)
})
