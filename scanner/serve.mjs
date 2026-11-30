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
  homeDir: home,
  attachmentsDir: path.join(home, '.claude', 'loft-attachments'),
}
fs.mkdirSync(paths.attachmentsDir, { recursive: true })

const EXT_BY_MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }
const MIME_BY_EXT = Object.fromEntries(Object.entries(EXT_BY_MIME).map(([m, e]) => [e, m]))

// Decode one pasted image (data URL) to a file; return its served URL + path.
function saveImage(sessionId, dataUrl, i) {
  const m = /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(dataUrl || '')
  if (!m) return null
  const ext = EXT_BY_MIME[m[1]] || 'png'
  const safeSession = String(sessionId).replace(/[^a-z0-9-]/gi, '')
  const name = `${safeSession}-${Date.now()}-${i}.${ext}`
  const file = path.join(paths.attachmentsDir, name)
  fs.writeFileSync(file, Buffer.from(m[2], 'base64'))
  return { name, url: `/api/attachment/${name}`, file }
}

const worktreeCache = new Map() // persists across rescans; keyed by worktree path
const repoCache = new Map() // cwd -> repo name
let state = buildState({ ...paths, now: Date.now(), worktreeCache, repoCache })
const clients = new Set()

let scanning = false
function rescan() {
  if (scanning) { schedule(); return } // coalesce: don't stack slow scans
  scanning = true
  try {
    state = buildState({ ...paths, now: Date.now(), worktreeCache, repoCache })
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
  // ~/.claude holds the usage snapshot and the replies store (delivered flags).
  fs.watch(snapDir, (_e, f) => { if (f === 'usage-snapshot.json' || f === 'loft-replies.json') schedule() })
} catch { /* may not exist yet */ }

// Find a session's worktree path in the current state (for the inbox drop).
function deskPathFor(sessionId) {
  for (const room of state.rooms) {
    for (const desk of room.desks) {
      if (desk.sessions.some(s => s.id === sessionId)) return { path: desk.path, name: desk.worktree }
    }
  }
  return null
}

// Persist a reply (with any pasted images) and drop it into the worktree.
function saveReply({ sessionId, text, kind, images = [] }) {
  const at = new Date().toISOString()
  const saved = images.map((img, i) => saveImage(sessionId, img.dataUrl, i)).filter(Boolean)

  let store = {}
  try { store = JSON.parse(fs.readFileSync(paths.repliesPath, 'utf8')) } catch { /* new */ }
  if (!Array.isArray(store[sessionId])) store[sessionId] = []
  store[sessionId].push({ text, kind: kind || 'reply', at, images: saved.map(s => ({ name: s.name, url: s.url })) })
  fs.writeFileSync(paths.repliesPath, JSON.stringify(store, null, 2))

  const desk = deskPathFor(sessionId)
  if (desk?.path) {
    try {
      const inbox = path.join(desk.path, '.loft-inbox')
      let refs = ''
      if (saved.length) {
        fs.mkdirSync(inbox, { recursive: true })
        for (const s of saved) {
          fs.copyFileSync(s.file, path.join(inbox, s.name))
          refs += `\n![pasted image](.loft-inbox/${s.name})`
        }
      }
      const line = `\n## From you · ${at}${kind && kind !== 'reply' ? ` (${kind})` : ''}\n\n${text}${refs}\n`
      fs.appendFileSync(path.join(desk.path, 'LOFT-INBOX.md'), line)
    } catch { /* worktree may be gone */ }
  }
  return { at }
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/reply') {
    let body = ''
    req.on('data', c => { body += c; if (body.length > 20e6) req.destroy() })
    req.on('end', () => {
      try {
        const { sessionId, text, kind, images } = JSON.parse(body || '{}')
        const imgs = Array.isArray(images) ? images : []
        if (!sessionId || (!String(text || '').trim() && imgs.length === 0)) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'sessionId and text or an image required' }))
          return
        }
        const { at } = saveReply({ sessionId, text: String(text || '').trim(), kind, images: imgs })
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
        res.end(JSON.stringify({ ok: true, at }))
        setImmediate(rescan) // refresh state + push SSE so every tab syncs, after responding
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: e.message }))
      }
    })
    return
  }
  if (req.url.startsWith('/api/attachment/')) {
    const name = path.basename(decodeURIComponent(req.url.slice('/api/attachment/'.length)))
    const file = path.join(paths.attachmentsDir, name)
    const ext = name.split('.').pop()
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return }
      res.writeHead(200, { 'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream', 'Cache-Control': 'max-age=86400' })
      res.end(data)
    })
    return
  }
  if (req.url === '/api/state') {
    res.writeHead(200, {
      'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    })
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
