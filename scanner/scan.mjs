// Orchestrator: sources + derive -> one state object. CLI writes public/state.json.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import {
  readSessions, readWorktrees, readMemories, readUsageSnapshot,
  readStatuses, readReplies, readModeration, readTasks, repoNameFor, readSkills,
} from './sources.mjs'

let SKILLS_CACHE = null // skills change rarely; read once per process
import { branchShirt, sessionStatus, isWaiting, estimateCost } from './derive.mjs'

function sameDay(iso, now) {
  if (!iso) return false
  const d = new Date(iso), n = new Date(now)
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()
}

// Short, friendly label for a session: the worktree, else a trimmed id.
function agentName(worktree, id) {
  if (worktree && worktree !== '(main)' && worktree !== '(root)') return worktree
  return id.slice(0, 8)
}

export function buildState({ projectsDir, orcaDir, snapshotPath, statusDir, repliesPath, moderationPath, tasksDir, homeDir, now = Date.now(), worktreeCache, repoCache = new Map() }) {
  if (SKILLS_CACHE === null && homeDir) { try { SKILLS_CACHE = readSkills(homeDir, orcaDir) } catch { SKILLS_CACHE = [] } }
  const mod = moderationPath ? readModeration(moderationPath) : { dismissed: {}, hidden: {}, supervisors: {} }
  const rawSessions = readSessions(projectsDir).filter(s => !mod.hidden[s.id])
  const worktrees = readWorktrees(orcaDir, worktreeCache)
  const memories = readMemories(projectsDir)
  const snap = readUsageSnapshot(snapshotPath)
  const statuses = statusDir ? readStatuses(statusDir) : []
  const replies = repliesPath ? readReplies(repliesPath) : {}
  const taskMap = tasksDir ? readTasks(tasksDir) : new Map()

  // Index worktrees by project+worktree for diff/version lookup.
  const wtIndex = new Map()
  for (const w of worktrees) wtIndex.set(`${w.project}/${w.worktree}`, w)

  // Best statusline snapshot for a session: exact cwd, else one under its cwd.
  const statusFor = (cwd) => {
    if (!cwd) return null
    const exact = statuses.filter(st => st.cwd === cwd).sort((a, b) => b.mtime - a.mtime)[0]
    if (exact) return exact
    const under = statuses.filter(st => st.cwd && (st.cwd.startsWith(cwd) || cwd.startsWith(st.cwd)))
      .sort((a, b) => b.mtime - a.mtime)[0]
    return under || null
  }

  // Decorate sessions.
  const sessions = rawSessions.map(s => {
    const shirt = branchShirt(s.branch)
    const status = sessionStatus(s.lastActiveAt, now)
    // A dismissal mutes "needs you" until the agent is active again after it.
    // Live background agents also mute it: the crew is still out working.
    const dis = mod.dismissed[s.id]
    const waiting = isWaiting(s, now) && !(dis && (!s.lastActiveAt || s.lastActiveAt <= dis)) &&
      !(s.bgAgents > 0 && status === 'working')
    const costUsd = estimateCost(s)
    const live = statusFor(s.cwd)
    return {
      id: s.id, project: s.project, repo: repoNameFor(s.cwd, repoCache), worktree: s.worktree, branch: s.branch, cwd: s.cwd,
      name: agentName(s.worktree, s.id), shirt, model: s.model, status, waiting,
      supervisor: !!mod.supervisors[agentName(s.worktree, s.id)],
      bgAgents: (status === 'working' && s.bgAgents) || 0,
      startedAt: s.startedAt, lastActiveAt: s.lastActiveAt,
      tokens: { in: s.tokensIn, out: s.tokensOut }, costUsd,
      artifactUrl: s.artifactUrl, summary: s.summary, preview: s.preview,
      messages: s.messages || [],
      live: live ? {
        model: live.model, modelId: live.modelId, effort: live.effort, fastMode: live.fastMode ?? null,
        contextPct: live.contextPct, fiveHourPct: live.fiveHourPct,
        sevenDayPct: live.sevenDayPct, resetsAt: live.resetsAt, at: live.mtime,
      } : null,
      replies: replies[s.id] || [],
      tasks: taskMap.get(s.id) || [],
    }
  })

  // Group into rooms -> desks -> sessions.
  const roomMap = new Map()
  for (const s of sessions) {
    if (!roomMap.has(s.project)) roomMap.set(s.project, new Map())
    const desks = roomMap.get(s.project)
    if (!desks.has(s.worktree)) desks.set(s.worktree, [])
    desks.get(s.worktree).push(s)
  }
  const rooms = [...roomMap.entries()].map(([project, desks]) => ({
    project,
    desks: [...desks.entries()].map(([worktree, sess]) => {
      const w = wtIndex.get(`${project}/${worktree}`)
      // versions = distinct branches seen among this desk's sessions (min 1).
      const versions = Math.max(1, new Set(sess.map(x => x.branch).filter(Boolean)).size)
      return {
        worktree, path: w?.path || null, branch: w?.branch || sess[0]?.branch || null,
        diff: w?.diff || null, versions,
        sessions: sess.sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || '')),
      }
    }).sort((a, b) => a.worktree.localeCompare(b.worktree)),
  })).sort((a, b) => {
    // Busiest rooms first: by count of working/waiting sessions.
    const score = r => r.desks.flatMap(d => d.sessions).filter(s => s.status !== 'gone home').length
    return score(b) - score(a)
  })

  // Library: memories. Spine color encodes the kind of knowledge (owner data is
  // too low-cardinality here to be useful), which also powers a legend.
  const TYPE_COLORS = {
    feedback: '#6b4f8a', user: '#2f5d7a', project: '#b5542f',
    reference: '#6f7a4f', memory: '#2f5d4f',
  }
  const library = memories.map(m => ({
    id: m.id, title: m.title, description: m.description, type: m.type, rawType: m.rawType,
    keptBy: m.project, writtenAt: m.writtenAt, usedIn: null,
    shirt: { hex: TYPE_COLORS[m.rawType] || TYPE_COLORS.memory, style: 'plain' },
  }))

  // Insights aggregates.
  const hourHistogram = Array.from({ length: 7 }, () => new Array(24).fill(0))
  const spendByAgent = new Map()
  for (const s of sessions) {
    if (s.lastActiveAt) {
      const d = new Date(s.lastActiveAt)
      hourHistogram[d.getDay()][d.getHours()] += 1
    }
    spendByAgent.set(s.name, (spendByAgent.get(s.name) || 0) + s.costUsd)
  }
  const spend = [...spendByAgent.entries()].map(([name, usd]) => ({ name, usd }))
    .sort((a, b) => b.usd - a.usd)

  // Totals.
  const allSessions = sessions
  const totals = {
    workingNow: allSessions.filter(s => s.status === 'working').length,
    needsYou: allSessions.filter(s => s.waiting).length,
    doneToday: allSessions.filter(s => sameDay(s.lastActiveAt, now) && !s.waiting).length,
    spendUsd: allSessions.filter(s => sameDay(s.lastActiveAt, now)).reduce((a, s) => a + s.costUsd, 0),
  }

  // Usage meter: prefer the most-recent live statusline, fall back to snapshot.
  const latestLive = statuses.slice().sort((a, b) => b.mtime - a.mtime)[0]
  const usage = latestLive
    ? { fiveHourPct: latestLive.fiveHourPct ?? null, sevenDayPct: latestLive.sevenDayPct ?? null,
        resetsAt: latestLive.resetsAt ?? null, source: 'snapshot' }
    : (snap ? { ...snap, source: 'snapshot' } : null)

  return {
    generatedAt: new Date(now).toISOString(),
    usage,
    rooms, library, skills: SKILLS_CACHE || [],
    insights: { hourHistogram, spend },
    totals,
  }
}

// --- CLI ---
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
if (isMain) {
  const home = os.homedir()
  const state = buildState({
    projectsDir: path.join(home, '.claude', 'projects'),
    orcaDir: path.join(home, 'orca'),
    snapshotPath: path.join(home, '.claude', 'usage-snapshot.json'),
    statusDir: path.join(home, '.claude', 'loft-status'),
    repliesPath: path.join(home, '.claude', 'loft-replies.json'),
    moderationPath: path.join(home, '.claude', 'loft-moderation.json'),
    tasksDir: path.join(home, '.claude', 'tasks'),
    homeDir: home,
    now: Date.now(),
  })
  const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'state.json'), JSON.stringify(state, null, 2))
  const deskCount = state.rooms.reduce((a, r) => a + r.desks.length, 0)
  console.log(`state.json: ${state.rooms.length} rooms, ${deskCount} desks, ` +
    `${state.totals.workingNow} working, ${state.totals.needsYou} waiting, ` +
    `${state.library.length} library items, usage=${state.usage ? 'live' : 'none'}`)
}

export { buildState as default }
