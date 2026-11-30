import { personaFor, roomIdForRepo, ROOMS } from '../config/roster.js'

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
    status: status8(session), roomId: roomIdForRepo(repoOf(session)),
  }
}

// Which spot group a status prefers.
const SPOT_GROUP = { needs_you: 'needs_you', running: 'working', working: 'working', idle: 'idle', offline: 'idle', thinking: 'working', done: 'working', error: 'working' }

// Place agents on room spots: prefer a free spot matching the status, else the
// nearest free spot of any type, else stack on the last one.
function assignSpots(room, agents) {
  const used = new Set()
  const groups = room.spots || {}
  const all = Object.values(groups).flat()
  const take = (list) => {
    for (let i = 0; i < list.length; i++) { const key = `${list[i].x},${list[i].y}`; if (!used.has(key)) { used.add(key); return list[i] } }
    return null
  }
  return agents.map(a => {
    const pref = groups[SPOT_GROUP[a.status] || 'idle'] || []
    const spot = take(pref) || take(all) || all[all.length - 1] || { x: 50, y: 60 }
    return { ...a, x: spot.x, y: spot.y }
  })
}

// Group live sessions into rooms, place them, and compute each room's state.
export function buildingView(state) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
    .filter(s => s.status !== 'gone home' || s.waiting)
  const byRoom = new Map()
  for (const s of sessions) {
    const rid = roomIdForRepo(repoOf(s))
    if (!byRoom.has(rid)) byRoom.set(rid, [])
    byRoom.get(rid).push(s)
  }
  return ROOMS.map(room => {
    const raw = (byRoom.get(room.id) || [])
      .sort((a, b) => (b.waiting - a.waiting) || (b.status === 'working' ? 1 : -1))
      .map(s => ({ ...viewFor(s), session: s }))
    const agents = assignSpots(room, raw)
    const needsYou = agents.some(a => a.status === 'needs_you')
    const active = agents.some(a => a.status === 'running' || a.status === 'needs_you')
    return { ...room, agents, roomStatus: needsYou ? 'needs_you' : active ? 'lights_on' : 'lights_low' }
  })
}
