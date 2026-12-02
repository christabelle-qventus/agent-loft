import { personaFor, ROOM_BY_REPO, ROOMS, ROOMS_BY_ID } from '../config/roster.js'

const repoOf = (s) => s.repo || s.project

// Map the scanner's status + waiting flag to one of the brief's eight statuses.
export function status8(session) {
  if (session.waiting) return 'needs_you'
  if (session.status === 'working') return 'running'
  if (session.status === 'at desk') return 'idle'
  return 'offline'
}

// Everything a view needs about an agent as an orb.
export function viewFor(session) {
  const persona = personaFor(session)
  return {
    persona, name: persona.name, color: persona.color, role: persona.role,
    status: status8(session),
  }
}

// Which spot group a status prefers.
const SPOT_GROUP = { needs_you: 'needs_you', running: 'working', working: 'working', idle: 'idle', thinking: 'working', done: 'working', error: 'working' }

// Place agents on room spots. Active agents take their status spots full-size;
// dormant (offline) agents get helper/idle spots, marked small and asleep. Extra
// sleepers line up along the bottom of the room.
function assignSpots(room, agents) {
  const used = new Set()
  const g = room.spots || {}
  const take = (keys) => {
    for (const k of keys) for (const p of (g[k] || [])) { const id = `${p.x},${p.y}`; if (!used.has(id)) { used.add(id); return p } }
    return null
  }
  const out = []
  let sleep = 0
  for (const a of agents) {
    if (a.status === 'offline') {
      const p = take(['helpers', 'idle', 'working'])
      const spot = p || { x: 10 + (sleep % 11) * 7.5, y: 90 }
      if (!p) sleep++
      out.push({ ...a, x: spot.x, y: spot.y, small: true })
    } else {
      const spot = take([SPOT_GROUP[a.status] || 'idle', 'working', 'idle', 'needs_you', 'helpers']) || { x: 50, y: 62 }
      out.push({ ...a, x: spot.x, y: spot.y, small: false })
    }
  }
  return out
}

// One orb per worktree (its latest session) grouped into rooms by repo. Dormant
// worktrees stay visible, small and asleep.
export function buildingView(state) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
  const byWt = new Map()
  for (const s of sessions) {
    const key = `${repoOf(s)}::${s.worktree}`
    const prev = byWt.get(key)
    if (!prev || (s.lastActiveAt || '') > (prev.lastActiveAt || '')) byWt.set(key, s)
  }
  const agents = [...byWt.values()].map(s => ({ ...viewFor(s), session: s }))
  const byRepo = new Map()
  for (const a of agents) {
    const repo = repoOf(a.session)
    if (!byRepo.has(repo)) byRepo.set(repo, [])
    byRepo.get(repo).push(a)
  }
  const rank = (a) => a.status === 'needs_you' ? 0 : a.status === 'offline' ? 2 : 1
  // One room per repo; room images repeat once there are more repos than images.
  return [...byRepo.keys()].sort().map((repo, i) => {
    const t = ROOMS_BY_ID[ROOM_BY_REPO[repo]] || ROOMS[i % ROOMS.length]
    const room = { ...t, id: repo, template: t.id, repo }
    const list = byRepo.get(repo).sort((a, b) => rank(a) - rank(b) || (b.session.lastActiveAt || '').localeCompare(a.session.lastActiveAt || ''))
    const placed = assignSpots(room, list)
    const needsYou = list.some(a => a.status === 'needs_you')
    const awake = list.some(a => a.status !== 'offline')
    const lastActiveAt = list.reduce((m, a) => (a.session.lastActiveAt || '') > m ? a.session.lastActiveAt : m, '')
    return { ...room, agents: placed, roomStatus: needsYou ? 'needs_you' : awake ? 'lights_on' : 'lights_low', lastActiveAt }
  })
}

// The most recently used agents (one per worktree), newest first.
export function recentAgents(state, limit = 5) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
  const byWt = new Map()
  for (const s of sessions) {
    const key = `${s.repo || s.project}::${s.worktree}`
    const prev = byWt.get(key)
    if (!prev || (s.lastActiveAt || '') > (prev.lastActiveAt || '')) byWt.set(key, s)
  }
  return [...byWt.values()]
    .sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''))
    .slice(0, limit)
    .map(s => ({ ...viewFor(s), session: s }))
}
