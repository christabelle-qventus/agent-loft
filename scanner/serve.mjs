// Watch server: serves current state and pushes an SSE "updated" event when the
// underlying files change. The UI subscribes and refetches.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFile, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildState } from './scan.mjs'

// Only start the server/watchers when run directly; importing (e.g. tests)
// pulls in the pure helpers without binding a port.
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

const PORT = process.env.LOFT_PORT ? Number(process.env.LOFT_PORT) : 8891
const home = os.homedir()
const paths = {
  projectsDir: path.join(home, '.claude', 'projects'),
  orcaDir: path.join(home, 'orca'),
  snapshotPath: path.join(home, '.claude', 'usage-snapshot.json'),
  statusDir: path.join(home, '.claude', 'loft-status'),
  repliesPath: path.join(home, '.claude', 'loft-replies.json'),
  moderationPath: path.join(home, '.claude', 'loft-moderation.json'),
  tasksDir: path.join(home, '.claude', 'tasks'),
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
let state = isMain ? buildState({ ...paths, now: Date.now(), worktreeCache, repoCache }) : null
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
if (isMain) {
  try {
    fs.watch(paths.projectsDir, { recursive: true }, schedule)
  } catch (e) {
    console.warn('recursive watch unavailable, falling back to interval:', e.message)
    setInterval(rescan, 5000)
  }
  try {
    const snapDir = path.dirname(paths.snapshotPath)
    // ~/.claude holds the usage snapshot and the replies store (delivered flags).
    fs.watch(snapDir, (_e, f) => { if (f === 'usage-snapshot.json' || f === 'loft-replies.json' || f === 'loft-moderation.json') schedule() })
  } catch { /* may not exist yet */ }

  try {
    fs.watch(paths.tasksDir, { recursive: true }, schedule)
  } catch { /* tasks dir may not exist yet; the interval rescan covers it */ }

  // Safety-net rescan: status is time-derived, so a session going idle produces
  // no file event. Without this, "Running" would stay frozen until the next write.
  setInterval(rescan, 15000)
}

// Find a session's worktree path in the current state (for the inbox drop).
function deskPathFor(sessionId) {
  for (const room of state.rooms) {
    for (const desk of room.desks) {
      if (desk.sessions.some(s => s.id === sessionId)) return { path: desk.path, name: desk.worktree }
    }
  }
  return null
}

// Pick the claude pane for a (realpath-resolved) dir from a list of
// {id, path, cmd}. Claude's process title is its version string (e.g. 2.1.212)
// or "claude"; prefer those. A bare "node" pane is only a fallback, because the
// scanner itself runs as node and may share the dir with the session it serves.
export function pickAgentPane(panes, realDir) {
  const inDir = panes.filter(p => p.path === realDir)
  const strong = inDir.find(p => /^(claude|\d+\.\d+\.\d+)$/.test(p.cmd || ''))
  if (strong) return strong.id
  const weak = inDir.find(p => p.cmd === 'node')
  return weak ? weak.id : null
}

// Find the tmux pane running claude in `dir`. Null when tmux is absent or idle.
function tmuxPaneFor(dir) {
  try {
    const real = fs.realpathSync(dir)
    const out = execFileSync('tmux',
      ['list-panes', '-a', '-F', '#{pane_id}\t#{pane_current_path}\t#{pane_current_command}'],
      { encoding: 'utf8' })
    const panes = []
    for (const line of out.split('\n')) {
      const [id, p, cmd] = line.split('\t')
      if (!id || !p) continue
      let rp; try { rp = fs.realpathSync(p) } catch { continue }
      panes.push({ id, path: rp, cmd })
    }
    return pickAgentPane(panes, real)
  } catch { return null /* no tmux / no server running */ }
}

// Type the message into the agent's terminal: bracketed paste (so newlines
// don't submit early), then Enter to send.
function tmuxPaste(pane, text) {
  execFileSync('tmux', ['load-buffer', '-b', 'loft', '-'], { input: text })
  execFileSync('tmux', ['paste-buffer', '-p', '-d', '-b', 'loft', '-t', pane])
  execFileSync('tmux', ['send-keys', '-t', pane, 'Enter'])
}

// Persist a reply (with any pasted images) and drop it into the worktree.
// If the agent lives in a tmux pane, the message is typed straight in.
function saveReply({ sessionId, text, kind, images = [] }) {
  const at = new Date().toISOString()
  const saved = images.map((img, i) => saveImage(sessionId, img.dataUrl, i)).filter(Boolean)
  const desk = deskPathFor(sessionId)

  // Receipt + image files land in the worktree first so the pasted text can
  // reference them.
  let refs = ''
  if (desk?.path) {
    try {
      const inbox = path.join(desk.path, '.loft-inbox')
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

  const msg = { text, kind: kind || 'reply', at, images: saved.map(s => ({ name: s.name, url: s.url })), delivered: false }
  const pane = desk?.path ? tmuxPaneFor(desk.path) : null
  if (pane) {
    try {
      const tag = kind && kind !== 'reply' ? ` (${kind})` : ''
      tmuxPaste(pane, `[From the Agent HQ dashboard${tag}] ${text}${refs}`)
      msg.delivered = true // typed into the terminal; the hook must not repeat it
    } catch { /* fall back to hook delivery */ }
  }

  let store = {}
  try { store = JSON.parse(fs.readFileSync(paths.repliesPath, 'utf8')) } catch { /* new */ }
  if (!Array.isArray(store[sessionId])) store[sessionId] = []
  store[sessionId].push(msg)
  fs.writeFileSync(paths.repliesPath, JSON.stringify(store, null, 2))
  return { at, instant: msg.delivered }
}

// Create a named sibling worktree of `dir` (orca layout: same project folder).
// Reuses an existing branch of that name, else branches off the current HEAD.
function createWorktree(dir, name) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) throw new Error('name must be letters, digits, . _ -')
  const real = fs.realpathSync(dir)
  const newDir = path.join(path.dirname(real), name)
  if (fs.existsSync(newDir)) throw new Error(`${name} already exists in this project`)
  try {
    execFileSync('git', ['-C', real, 'worktree', 'add', newDir, '-b', name], { stdio: ['ignore', 'pipe', 'pipe'] })
  } catch {
    execFileSync('git', ['-C', real, 'worktree', 'add', newDir, name], { stdio: ['ignore', 'pipe', 'pipe'] })
  }
  return newDir
}

// Open a Terminal in `dir` and start a fresh `claude` session there. macOS only.
// Inside tmux when available, so dashboard messages can be typed straight in.
// Two layers of escaping: shell double-quotes, then AppleScript string.
function spawnAgent(dir) {
  const real = fs.realpathSync(dir)
  if (!fs.statSync(real).isDirectory()) throw new Error('not a directory')
  let launch = 'claude'
  try {
    execFileSync('tmux', ['-V'])
    const name = `loft-${path.basename(real).replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now() % 100000}`
    launch = `tmux new-session -A -s ${name} claude`
  } catch { /* tmux not installed; plain claude still works via hook delivery */ }
  const shq = real.replace(/(["\\$`])/g, '\\$1')
  const asq = `cd "${shq}" && ${launch}`.replace(/(["\\])/g, '\\$1')
  const script = `tell application "Terminal"\nactivate\ndo script "${asq}"\nend tell`
  return new Promise((resolve, reject) => {
    execFile('osascript', ['-e', script], (err) => (err ? reject(err) : resolve()))
  })
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/spawn') {
    let body = ''
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy() })
    req.on('end', async () => {
      try {
        const { dir, name } = JSON.parse(body || '{}')
        if (!dir || typeof dir !== 'string') throw new Error('dir required')
        const target = name ? createWorktree(dir, String(name).trim()) : dir
        await spawnAgent(target)
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
        res.end(JSON.stringify({ ok: true, dir: target }))
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: e.message }))
      }
    })
    return
  }
  if (req.method === 'POST' && req.url === '/api/moderate') {
    let body = ''
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy() })
    req.on('end', () => {
      try {
        const { sessionId, name, action } = JSON.parse(body || '{}')
        let store = {}
        try { store = JSON.parse(fs.readFileSync(paths.moderationPath, 'utf8')) } catch { /* new */ }
        for (const k of ['dismissed', 'hidden', 'supervisors']) if (!store[k]) store[k] = {}
        if (['dismiss', 'hide'].includes(action)) {
          if (!sessionId) throw new Error('sessionId required')
          store[action === 'hide' ? 'hidden' : 'dismissed'][sessionId] = new Date().toISOString()
        } else if (['supervise', 'unsupervise'].includes(action)) {
          if (!name) throw new Error('name required')
          if (action === 'supervise') store.supervisors[name] = new Date().toISOString()
          else delete store.supervisors[name]
        } else throw new Error('action must be dismiss|hide|supervise|unsupervise')
        fs.writeFileSync(paths.moderationPath, JSON.stringify(store, null, 2))
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
        res.end(JSON.stringify({ ok: true }))
        setImmediate(rescan)
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: e.message }))
      }
    })
    return
  }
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

if (isMain) {
  server.listen(PORT, () => {
    const d = state.rooms.reduce((a, r) => a + r.desks.length, 0)
    console.log(`The Loft watch server on :${PORT} — ${state.rooms.length} rooms, ${d} desks. ` +
      `GET /api/state, GET /events`)
  })
}
