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
  let lastEventRole = null, artifactUrl = null, summary = null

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
      if (role === 'user' || role === 'assistant') lastEventRole = role
      if (role === 'assistant') {
        const t = textOf(m)
        if (t) {
          summary = t.length > 280 ? t.slice(0, 277) + '...' : t
          const hit = t.match(ARTIFACT_RE)
          if (hit) artifactUrl = hit[0]
        }
      }
    }
  }
  const { project, worktree } = parseCwd(cwd)
  return { id, cwd, project, worktree, branch, model, tokensIn, tokensOut,
           startedAt, lastActiveAt, lastEventRole, artifactUrl, summary }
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

function baseBranch(repoDir) {
  for (const b of ['main', 'master']) {
    try { git(repoDir, ['rev-parse', '--verify', b]); return b } catch { /* try next */ }
  }
  return null
}

// List worktrees for every repo under orca/projects, with a diff summary vs base.
// `cache` (path -> {sha, diff}) lets repeated scans skip re-diffing worktrees
// whose HEAD hasn't moved — the expensive numstat only runs when the sha changes.
export function readWorktrees(orcaDir, cache = new Map()) {
  const out = []
  const projectsRoot = path.join(orcaDir, 'projects')
  let repos = []
  try { repos = fs.readdirSync(projectsRoot, { withFileTypes: true }) } catch { return out }
  for (const repo of repos) {
    if (!repo.isDirectory()) continue
    const repoDir = path.join(projectsRoot, repo.name)
    let porcelain
    try { porcelain = git(repoDir, ['worktree', 'list', '--porcelain']) } catch { continue }
    const base = baseBranch(repoDir)
    let cur = {}
    const entries = []
    for (const line of porcelain.split('\n')) {
      if (line.startsWith('worktree ')) { cur = { path: line.slice(9) } }
      else if (line.startsWith('branch ')) { cur.branch = line.slice(7).replace('refs/heads/', '') }
      else if (line === '') { if (cur.path) entries.push(cur); cur = {} }
    }
    if (cur.path) entries.push(cur)
    for (const e of entries) {
      const { project, worktree } = parseCwd(e.path)
      let diff = null, versions = 1
      if (base && e.branch && e.branch !== base) {
        let sha = null
        try { sha = git(e.path, ['rev-parse', 'HEAD']).trim() } catch { /* ignore */ }
        const cached = cache.get(e.path)
        if (sha && cached && cached.sha === sha) {
          diff = cached.diff
        } else {
          try {
            const numstat = git(e.path, ['diff', '--numstat', `${base}...HEAD`])
            const files = numstat.split('\n').filter(Boolean)
            diff = { added: 0, changed: files.length, removed: 0 }
            for (const row of files) {
              const [a, d] = row.split('\t')
              diff.added += parseInt(a, 10) || 0
              diff.removed += parseInt(d, 10) || 0
            }
          } catch { diff = null }
          if (sha) cache.set(e.path, { sha, diff })
        }
      }
      out.push({ project: repo.name === project ? repo.name : project, worktree,
                 path: e.path, branch: e.branch || null, base, diff, versions })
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
