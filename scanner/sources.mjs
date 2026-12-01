// Raw readers: turn the filesystem into plain records. No derivations here.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ARTIFACT_RE = /https?:\/\/claude\.ai\/(?:public\/)?artifact\/[\w./-]+/i

// Harness-injected user-role events (notifications, reminders, resume
// preambles). They are not the human typing and must not touch the thread.
const SYNTHETIC_RE = /^\s*(<task-notification|<system-reminder|\[SYSTEM NOTIFICATION|\[Request interrupted|Caveat: The messages below)/i

// Parse project + worktree out of a cwd. Orca layout is the common case:
// .../orca/workspaces/<project>/<worktree>/...  Anything else falls back to
// the directory's own basename as the "project" and "(main)" as the worktree.
export function parseCwd(cwd) {
  if (!cwd) return { project: '(unknown)', worktree: '(main)' }
  const marker = '/orca/workspaces/'
  const i = cwd.indexOf(marker)
  if (i >= 0) {
    const rest = cwd.slice(i + marker.length).split('/').filter(Boolean)
    return { project: rest[0] || '(unknown)', worktree: rest[1] || '(root)' }
  }
  return { project: path.basename(cwd.replace(/\/+$/, '')) || '(unknown)', worktree: '(main)' }
}

function textOf(message) {
  if (!message) return null
  const c = message.content
  if (typeof c === 'string') return c
  if (Array.isArray(c)) {
    return c.filter(p => p && p.type === 'text' && p.text).map(p => p.text).join(' ').trim() || null
  }
  return null
}

function newSessionAcc(id) {
  return { id, cwd: null, branch: null, model: null, tokensIn: 0, tokensOut: 0,
           startedAt: null, lastActiveAt: null, lastEventRole: null,
           artifactUrl: null, summary: null, preview: null, messages: [],
           bgLaunched: new Set(), bgDone: new Set() }
}

// Track background agents: launch receipts open them, task notifications
// close them. The difference is how many scouts are still out.
function trackBackgroundAgents(acc, m) {
  if (!Array.isArray(m.content)) return
  for (const p of m.content) {
    if (!p || p.type !== 'tool_result') continue
    const chunks = typeof p.content === 'string' ? [p.content]
      : Array.isArray(p.content) ? p.content.filter(c => c && c.type === 'text').map(c => c.text) : []
    for (const c of chunks) {
      if (/Async agent launched successfully/.test(c)) {
        const id = c.match(/agentId:\s*([\w-]+)/)?.[1]
        if (id) acc.bgLaunched.add(id)
      }
    }
  }
}

// Fold a chunk of complete .jsonl lines into the accumulator.
function foldSessionLines(acc, text) {
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    let j
    try { j = JSON.parse(line) } catch { continue }
    if (j.cwd) acc.cwd = j.cwd
    if (j.gitBranch) acc.branch = j.gitBranch
    // Task notifications queued mid-turn land as queue-operations, not messages.
    if (j.type === 'queue-operation' && typeof j.content === 'string') {
      const done = j.content.match(/<task-id>\s*([\w-]+)\s*<\/task-id>/)?.[1]
      if (done) acc.bgDone.add(done)
      continue
    }
    const ts = j.timestamp
    if (ts) { acc.startedAt = acc.startedAt || ts; acc.lastActiveAt = ts }
    const m = j.message
    if (m && typeof m === 'object') {
      if (m.model && m.model !== '<synthetic>') acc.model = m.model
      const u = m.usage || {}
      acc.tokensIn += u.input_tokens || 0
      acc.tokensOut += u.output_tokens || 0
      const role = m.role || j.type
      if (role === 'user' || role === 'assistant') {
        // An assistant event with tool_use is mid-turn (its result is still
        // pending), not the assistant speaking last and waiting on the user.
        const eventRole = role === 'assistant' && Array.isArray(m.content) &&
          m.content.some(p => p && p.type === 'tool_use') ? 'tool' : role
        if (role === 'user') trackBackgroundAgents(acc, m)
        const t = textOf(m)
        if (t && SYNTHETIC_RE.test(t)) {
          const done = t.match(/<task-id>\s*([\w-]+)\s*<\/task-id>/)?.[1]
          if (done) acc.bgDone.add(done)
          continue
        }
        // Skip tool-only turns, slash-command noise, and local-command echoes.
        if (t && !/^<(command|local-command|bash)/i.test(t) && t.trim().length > 1) {
          acc.lastEventRole = eventRole
          acc.messages.push({ role, at: ts || null, text: t.length > 12000 ? t.slice(0, 11997) + '…' : t })
          if (acc.messages.length > 200) acc.messages = acc.messages.slice(-100)
          if (role === 'assistant') {
            acc.summary = t.length > 1200 ? t.slice(0, 1197) + '...' : t
            acc.preview = t.length > 30000 ? t.slice(0, 30000) + '…' : t // full message for the preview
            const hit = t.match(ARTIFACT_RE)
            if (hit) acc.artifactUrl = hit[0]
          }
        } else {
          acc.lastEventRole = eventRole
        }
      }
    }
  }
}

function sessionRecord(acc) {
  const { project, worktree } = parseCwd(acc.cwd)
  const { messages, bgLaunched, bgDone, ...rest } = acc
  const bgAgents = [...bgLaunched].filter(id => !bgDone.has(id)).length
  return { ...rest, project, worktree, bgAgents, messages: messages.slice(-100) }
}

// Read one session .jsonl into a flat record (full parse, uncached).
export function readSessionFile(file) {
  const acc = newSessionAcc(path.basename(file, '.jsonl'))
  foldSessionLines(acc, fs.readFileSync(file, 'utf8'))
  return sessionRecord(acc)
}

// Incremental cache: on rescan, unchanged files are skipped and grown files
// are parsed from their previous offset only. Session logs are append-only,
// which is what makes resuming mid-file sound. A trailing partial line is
// left for the next pass (the old full-parse dropped it too).
const SESSION_CACHE = new Map() // file -> {size, mtimeMs, offset, acc}

function readSessionCached(file) {
  const st = fs.statSync(file)
  let c = SESSION_CACHE.get(file)
  if (c && c.size === st.size && c.mtimeMs === st.mtimeMs) return sessionRecord(c.acc)
  if (!c || st.size < c.offset) {
    c = { offset: 0, acc: newSessionAcc(path.basename(file, '.jsonl')) }
  }
  const fd = fs.openSync(file, 'r')
  try {
    const buf = Buffer.allocUnsafe(st.size - c.offset)
    fs.readSync(fd, buf, 0, buf.length, c.offset)
    const nl = buf.lastIndexOf(0x0a)
    if (nl >= 0) {
      foldSessionLines(c.acc, buf.subarray(0, nl + 1).toString('utf8'))
      c.offset += nl + 1
    }
  } finally { fs.closeSync(fd) }
  c.size = st.size
  c.mtimeMs = st.mtimeMs
  SESSION_CACHE.set(file, c)
  return sessionRecord(c.acc)
}

// Read every session under a projects dir (~/.claude/projects).
export function readSessions(projectsDir) {
  const out = []
  let dirs = []
  try { dirs = fs.readdirSync(projectsDir, { withFileTypes: true }) } catch { return out }
  for (const d of dirs) {
    if (!d.isDirectory()) continue
    const sub = path.join(projectsDir, d.name)
    let files = []
    try { files = fs.readdirSync(sub) } catch { continue }
    for (const f of files) {
      if (!f.endsWith('.jsonl')) continue
      try { out.push(readSessionCached(path.join(sub, f))) } catch { /* skip unreadable */ }
    }
  }
  return out
}

// --- git worktrees ------------------------------------------------------

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
}

// Canonical repo name for a cwd, so every worktree and subdir of one repo lands
// in the same room. Orca paths use their project segment (no git call); others
// resolve the shared git dir (worktrees of a repo share it). Cached per cwd.
export function repoNameFor(cwd, cache = new Map()) {
  if (!cwd) return '(unknown)'
  const marker = '/orca/workspaces/'
  const i = cwd.indexOf(marker)
  if (i >= 0) return cwd.slice(i + marker.length).split('/').filter(Boolean)[0] || '(unknown)'
  if (cache.has(cwd)) return cache.get(cwd)
  let repo
  try {
    const common = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim()
    const root = common.endsWith('/.git') ? common.slice(0, -5) : path.dirname(common)
    repo = path.basename(root) || path.basename(cwd)
  } catch { repo = path.basename(cwd.replace(/\/+$/, '')) || '(unknown)' }
  cache.set(cwd, repo)
  return repo
}

function baseBranch(repoDir) {
  for (const b of ['main', 'master']) {
    try { git(repoDir, ['rev-parse', '--verify', b]); return b } catch { /* try next */ }
  }
  return null
}

function diffVsBase(dir, base, cache) {
  if (!base) return null
  let sha = null
  try { sha = git(dir, ['rev-parse', 'HEAD']).trim() } catch { return null }
  const cached = cache.get(dir)
  if (cached && cached.sha === sha) return cached.diff
  let diff = null
  try {
    const numstat = git(dir, ['diff', '--numstat', `${base}...HEAD`])
    const files = numstat.split('\n').filter(Boolean)
    diff = { added: 0, changed: files.length, removed: 0 }
    for (const row of files) {
      const [a, d] = row.split('\t')
      diff.added += parseInt(a, 10) || 0
      diff.removed += parseInt(d, 10) || 0
    }
  } catch { diff = null }
  cache.set(dir, { sha, diff })
  return diff
}

// List every orca worktree with a diff summary vs its base branch. Each dir
// under orca/workspaces/<project>/<worktree> is itself a git worktree, so git
// runs directly in it (orca/projects doesn't always hold the repo). `cache`
// (path -> {sha, diff}) skips re-diffing worktrees whose HEAD hasn't moved.
export function readWorktrees(orcaDir, cache = new Map()) {
  const out = []
  const wsRoot = path.join(orcaDir, 'workspaces')
  let projects = []
  try { projects = fs.readdirSync(wsRoot, { withFileTypes: true }) } catch { return out }
  for (const proj of projects) {
    if (!proj.isDirectory() || proj.name.startsWith('.')) continue
    const projDir = path.join(wsRoot, proj.name)
    let trees = []
    try { trees = fs.readdirSync(projDir, { withFileTypes: true }) } catch { continue }
    for (const t of trees) {
      if (!t.isDirectory() || t.name.startsWith('.')) continue
      const dir = path.join(projDir, t.name)
      let branch = null
      try { branch = git(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).trim() } catch { continue }
      const base = baseBranch(dir)
      const diff = (branch && base && branch !== base) ? diffVsBase(dir, base, cache) : null
      out.push({ project: proj.name, worktree: t.name, path: dir, branch, base, diff, versions: 1 })
    }
  }
  return out
}

// --- memories -----------------------------------------------------------

// Minimal frontmatter reader for the memory file format (name, description,
// metadata.type between --- fences). Handles YAML folded/literal scalars.
export function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/)
  if (!m) return null
  const fm = {}
  const lines = m[1].split('\n')
  let inMeta = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+$/, '')
    if (/^metadata:\s*$/.test(line)) { inMeta = true; continue }
    const kv = line.match(/^(\s*)([\w.-]+):\s*(.*)$/)
    if (!kv) continue
    const indent = kv[1].length
    let val = kv[3].replace(/^["']|["']$/g, '')
    if (/^[>|][+-]?$/.test(kv[3].trim())) {
      const parts = []
      while (i + 1 < lines.length &&
             (!lines[i + 1].trim() || lines[i + 1].search(/\S/) > indent)) {
        i++
        if (lines[i].trim()) parts.push(lines[i].trim())
      }
      val = parts.join(' ')
    }
    if (inMeta && indent > 0) fm['metadata.' + kv[2]] = val
    else { inMeta = false; fm[kv[2]] = val }
  }
  return fm
}

// Read memory markdown files from every */memory/ dir under projectsDir.
export function readMemories(projectsDir) {
  const out = []
  let dirs = []
  try { dirs = fs.readdirSync(projectsDir, { withFileTypes: true }) } catch { return out }
  for (const d of dirs) {
    if (!d.isDirectory()) continue
    const memDir = path.join(projectsDir, d.name, 'memory')
    let files = []
    try { files = fs.readdirSync(memDir) } catch { continue }
    for (const f of files) {
      if (!f.endsWith('.md')) continue
      if (/^(MEMORY|README|INDEX)\.md$/i.test(f)) continue // index files, not memories
      const file = path.join(memDir, f)
      let text, stat
      try { text = fs.readFileSync(file, 'utf8'); stat = fs.statSync(file) } catch { continue }
      const fm = parseFrontmatter(text) || {}
      const type = (fm['metadata.type'] || 'reference').toLowerCase()
      out.push({
        id: `${d.name}/${f}`,
        title: fm.name || f.replace(/\.md$/, ''),
        description: fm.description || '',
        type: type === 'feedback' || type === 'user' || type === 'project' ? 'Memory'
             : type === 'reference' ? 'Reference' : 'Memory',
        rawType: type,
        project: d.name,
        writtenAt: stat.mtime.toISOString(),
      })
    }
  }
  return out
}

// --- usage snapshot -----------------------------------------------------

// Read per-cwd statusline snapshots (model, effort, context, limits).
export function readStatuses(statusDir) {
  const out = []
  let files = []
  try { files = fs.readdirSync(statusDir) } catch { return out }
  for (const f of files) {
    if (!f.endsWith('.json')) continue
    try {
      const j = JSON.parse(fs.readFileSync(path.join(statusDir, f), 'utf8'))
      if (j && j.cwd) out.push({ ...j, mtime: fs.statSync(path.join(statusDir, f)).mtimeMs })
    } catch { /* skip */ }
  }
  return out
}

// Read installed skills (name, description, body, source) from the user, plugin,
// and your own repo skill dirs. Bounded walk, deduped by name. Read once.
export function readSkills(home, orcaDir) {
  const out = []
  const seen = new Set()
  let visited = 0
  const add = (file, source) => {
    if (out.length >= 160) return
    let text; try { text = fs.readFileSync(file, 'utf8') } catch { return }
    const fm = parseFrontmatter(text) || {}
    const name = fm.name || path.basename(path.dirname(file))
    if (seen.has(name)) return
    seen.add(name)
    const body = text.replace(/^---[\s\S]*?---\s*/, '').trim()
    out.push({ id: name, name, description: fm.description || '', source, body: body.length > 14000 ? body.slice(0, 14000) + '…' : body })
  }
  const walk = (dir, depth, source) => {
    if (depth > 8 || out.length >= 160 || visited > 30000) return
    let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      visited++
      const p = path.join(dir, e.name)
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, depth + 1, source) }
      else if (e.name === 'SKILL.md') add(p, source)
    }
  }
  // Your repo skills first (so they are not shadowed by a plugin with the same name).
  if (orcaDir) {
    for (const base of ['projects', 'workspaces']) {
      const root = path.join(orcaDir, base)
      let projs; try { projs = fs.readdirSync(root, { withFileTypes: true }) } catch { continue }
      for (const pr of projs) {
        if (!pr.isDirectory()) continue
        walk(path.join(root, pr.name, '.claude', 'skills'), 0, 'repo')
        if (base === 'workspaces') {
          let wts; try { wts = fs.readdirSync(path.join(root, pr.name), { withFileTypes: true }) } catch { continue }
          for (const w of wts) if (w.isDirectory()) walk(path.join(root, pr.name, w.name, '.claude', 'skills'), 0, 'repo')
        }
      }
    }
  }
  walk(path.join(home, '.claude', 'skills'), 0, 'user')
  walk(path.join(home, '.claude', 'plugins', 'marketplaces'), 0, 'plugin')
  return out.sort((a, b) => (a.source === 'repo' ? 0 : 1) - (b.source === 'repo' ? 0 : 1) || a.name.localeCompare(b.name))
}

// Read the replies store: { [sessionId]: [{ text, kind, at }] }.
export function readReplies(repliesPath) {
  try {
    const j = JSON.parse(fs.readFileSync(repliesPath, 'utf8'))
    return (j && typeof j === 'object') ? j : {}
  } catch { return {} }
}

// Read per-session task checklists (~/.claude/tasks/<sessionId>/<n>.json).
// Returns a Map of sessionId -> [{id, subject, status}] in numeric id order.
export function readTasks(tasksDir) {
  const out = new Map()
  let dirs = []
  try { dirs = fs.readdirSync(tasksDir, { withFileTypes: true }) } catch { return out }
  for (const d of dirs) {
    if (!d.isDirectory()) continue
    let files = []
    try { files = fs.readdirSync(path.join(tasksDir, d.name)) } catch { continue }
    const tasks = []
    for (const f of files) {
      if (!f.endsWith('.json') || tasks.length >= 100) continue
      try {
        const j = JSON.parse(fs.readFileSync(path.join(tasksDir, d.name, f), 'utf8'))
        if (j && j.subject) tasks.push({ id: String(j.id ?? f.replace(/\.json$/, '')), subject: j.subject, status: j.status || 'pending' })
      } catch { /* skip unreadable */ }
    }
    tasks.sort((a, b) => (parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
    if (tasks.length) out.set(d.name, tasks)
  }
  return out
}

// Read the moderation store: dismissed/hidden keyed by session id,
// supervisors keyed by agent name (names survive session restarts).
export function readModeration(moderationPath) {
  try {
    const j = JSON.parse(fs.readFileSync(moderationPath, 'utf8'))
    return { dismissed: j?.dismissed || {}, hidden: j?.hidden || {}, supervisors: j?.supervisors || {} }
  } catch { return { dismissed: {}, hidden: {}, supervisors: {} } }
}

export function readUsageSnapshot(snapshotPath) {
  try {
    const j = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'))
    if (j == null || typeof j !== 'object') return null
    return {
      fiveHourPct: j.fiveHourPct ?? null,
      sevenDayPct: j.sevenDayPct ?? null,
      resetsAt: j.resetsAt ?? null,
    }
  } catch { return null }
}
