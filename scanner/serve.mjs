// Watch server: serves current state and pushes an SSE "updated" event when the
// underlying files change. The UI subscribes and refetches.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { buildState } from './scan.mjs'

const PORT = process.env.LOFT_PORT ? Number(process.env.LOFT_PORT) : 8891
const home = os.homedir()
const paths = {
  projectsDir: path.join(home, '.claude', 'projects'),
  orcaDir: path.join(home, 'orca'),
  snapshotPath: path.join(home, '.claude', 'usage-snapshot.json'),
  statusDir: path.join(home, '.claude', 'loft-status'),
  repliesPath: path.join(home, '.claude', 'loft-replies.json'),
}

const worktreeCache = new Map() // persists across rescans; keyed by worktree path
let state = buildState({ ...paths, now: Date.now(), worktreeCache })
const clients = new Set()

let scanning = false
function rescan() {
  if (scanning) { schedule(); return } // coalesce: don't stack slow scans
  scanning = true
  try {
    state = buildState({ ...paths, now: Date.now(), worktreeCache })
    for (const res of clients) {
      res.write('event: updated\n')
      res.write(`data: ${state.generatedAt}\n\n`)
    }
  } catch (e) {
    console.error('rescan failed:', e.message)
  } finally {
    scanning = false
  }
}

// Debounced watcher over the session logs and the usage snapshot.
let timer = null
function schedule() {
  clearTimeout(timer)
  timer = setTimeout(rescan, 400)
}
try {
  fs.watch(paths.projectsDir, { recursive: true }, schedule)
} catch (e) {
  console.warn('recursive watch unavailable, falling back to interval:', e.message)
  setInterval(rescan, 5000)
}
try {
  const snapDir = path.dirname(paths.snapshotPath)
  fs.watch(snapDir, (_e, f) => { if (f === 'usage-snapshot.json') schedule() })
} catch { /* snapshot may not exist yet */ }

const server = http.createServer((req, res) => {
  if (req.url === '/api/state') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
    res.end(JSON.stringify(state))
    return
  }
  if (req.url === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    })
    res.write(`event: hello\ndata: ${state.generatedAt}\n\n`)
    clients.add(res)
    const ping = setInterval(() => res.write(': ping\n\n'), 20000)
    req.on('close', () => { clearInterval(ping); clients.delete(res) })
    return
  }
  res.writeHead(404); res.end('not found')
})

server.listen(PORT, () => {
  const d = state.rooms.reduce((a, r) => a + r.desks.length, 0)
  console.log(`The Loft watch server on :${PORT} — ${state.rooms.length} rooms, ${d} desks. ` +
    `GET /api/state, GET /events`)
})
