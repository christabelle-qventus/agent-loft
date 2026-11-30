// Raw readers: turn the filesystem into plain records. No derivations here.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ARTIFACT_RE = /https?:\/\/claude\.ai\/(?:public\/)?artifact\/[\w./-]+/i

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

// Read one session .jsonl into a flat record.
export function readSessionFile(file) {
  const id = path.basename(file, '.jsonl')
  let cwd = null, branch = null, model = null
  let tokensIn = 0, tokensOut = 0
  let startedAt = null, lastActiveAt = null
  let lastEventRole = null, artifactUrl = null, summary = null, preview = null
  const messages = [] // recent user/assistant turns for the conversation view

  const lines = fs.readFileSync(file, 'utf8').split('\n')
  for (const line of lines) {
    if (!line.trim()) continue
    let j
    try { j = JSON.parse(line) } catch { continue }
    if (j.cwd) cwd = j.cwd
    if (j.gitBranch) branch = j.gitBranch
    const ts = j.timestamp
    if (ts) { startedAt = startedAt || ts; lastActiveAt = ts }
    const m = j.message
    if (m && typeof m === 'object') {
      if (m.model && m.model !== '<synthetic>') model = m.model
      const u = m.usage || {}
      tokensIn += u.input_tokens || 0
      tokensOut += u.output_tokens || 0
      const role = m.role || j.type
      if (role === 'user' || role === 'assistant') {
        const t = textOf(m)
        // Skip tool-only turns, slash-command noise, and local-command echoes.
        if (t && !/^<(command|local-command|bash)/i.test(t) && t.trim().length > 1) {
          lastEventRole = role
          messages.push({ role, at: ts || null, text: t.length > 12000 ? t.slice(0, 11997) + '…' : t })
          if (role === 'assistant') {
            summary = t.length > 1200 ? t.slice(0, 1197) + '...' : t
            preview = t.length > 30000 ? t.slice(0, 30000) + '…' : t // full message for the preview
            const hit = t.match(ARTIFACT_RE)
            if (hit) artifactUrl = hit[0]
          }
        } else if (role === 'user' || role === 'assistant') {
          lastEventRole = role
        }
      }
    }
  }
  const { project, worktree } = parseCwd(cwd)
  return { id, cwd, project, worktree, branch, model, tokensIn, tokensOut,
           startedAt, lastActiveAt, lastEventRole, artifactUrl, summary, preview,
           messages: messages.slice(-30) }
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
      try { out.push(readSessionFile(path.join(sub, f))) } catch { /* skip unreadable */ }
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
// metadata.type between --- fences).
function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/)
  if (!m) return null
  const fm = {}
  let inMeta = false
  for (const raw of m[1].split('\n')) {
    const line = raw.replace(/\s+$/, '')
    if (/^metadata:\s*$/.test(line)) { inMeta = true; continue }
    const kv = line.match(/^(\s*)([\w.-]+):\s*(.*)$/)
    if (!kv) continue
    const key = kv[2], val = kv[3].replace(/^["']|["']$/g, '')
    if (inMeta && kv[1].length > 0) fm['metadata.' + key] = val
    else { inMeta = false; fm[key] = val }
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
