// The roster. Edit this file to recolor agents, remap a real worktree to a
// persona, or map a real project to a room. Adding an agent to agents.json
// only needs a name, colour and role.
import AGENTS from './agents.json'
import roomsData from './rooms.json'

export { AGENTS }
export const ROOMS = roomsData.rooms || roomsData
export const ROOMS_BY_ID = Object.fromEntries(ROOMS.map(r => [r.id, r]))

// Map a real repo to a room. Everyone in the same repo shares a room. Unlisted
// repos hash into a room.
export const ROOM_BY_REPO = {
  'agent-loft': 'foundry',
  'start-loft': 'foundry',
  catchqa: 'penthouse',
  'catchqa-site': 'creative-studio',
  catchqa_site: 'creative-studio',
}

// Pin a specific real worktree to a persona by agent name (lowercase).
export const PERSONA_OVERRIDES = {
  // 'order-changes': 'forge',
}

function hash(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d)
  h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16
  return h >>> 0
}

// Stable orb persona (name, colour, role) for a session.
export function personaFor(session) {
  const key = session.worktree || session.name || session.id
  const pinned = PERSONA_OVERRIDES[key]
  if (pinned) { const a = AGENTS.find(x => x.name.toLowerCase() === pinned); if (a) return a }
  return AGENTS[hash(key) % AGENTS.length]
}

export function roomIdForRepo(repo) {
  return ROOM_BY_REPO[repo] || ROOMS[hash(repo || 'x') % ROOMS.length].id
}
