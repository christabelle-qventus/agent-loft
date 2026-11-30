// The roster. Edit this file to rename agents, change animals/roles, remap
// ventures, or pin a real worktree to a specific persona. Nothing else needs
// to change.

// The squishy crew. `animal` drives the character art; `prop` its signature item.
export const CREW = [
  { id: 'atlas',    animal: 'frog',     role: 'Lead orchestrator',          venture: 'Qventus',              prop: 'medal' },
  { id: 'forge',    animal: 'beaver',   role: 'Engineer',                   venture: 'CatchQA',              prop: 'wrench' },
  { id: 'wick',     animal: 'fox',      role: 'Marketing',                  venture: 'Coconut Cottagehouse', prop: 'pencil' },
  { id: 'ledger',   animal: 'owl',      role: 'Compliance and numbers',     venture: 'CatchQA',              prop: 'coffee' },
  { id: 'verse',    animal: 'rabbit',   role: 'Substack and poetry',        venture: 'Rescue a Whisper',     prop: 'beret' },
  { id: 'scout',    animal: 'hedgehog', role: 'Research',                   venture: 'Qventus',              prop: 'magnifier' },
  { id: 'scribe',   animal: 'tortoise', role: 'Documentation',              venture: 'CatchQA',              prop: 'glasses' },
  { id: 'sol',      animal: 'capybara', role: 'Wellness companion',         venture: 'All',                  prop: 'orange' },
  { id: 'sentinel', animal: 'tiger',    role: 'QA guardian',                venture: 'Qventus',              prop: 'shield' },
  { id: 'pip',      animal: 'bird',     role: 'Messenger',                  venture: 'All',                  prop: 'envelope' },
  { id: 'ranger',   animal: 'aussie',   role: 'Project manager',            venture: 'CatchQA',              prop: 'flag' },
  { id: 'pearl',    animal: 'maltese',  role: 'Concierge',                  venture: 'All',                  prop: 'bow' },
  { id: 'echo',     animal: 'cat',      role: 'Social media',               venture: 'Coconut Cottagehouse', prop: 'phone' },
  { id: 'fetch',    animal: 'dog',      role: 'Data retriever',             venture: 'Qventus',              prop: 'ball' },
]

export const CREW_BY_ID = Object.fromEntries(CREW.map(c => [c.id, c]))

// Map a real project (orca repo) to a venture name. Unlisted projects keep
// their own name.
export const VENTURE_BY_PROJECT = {
  catchqa: 'CatchQA',
  catchqa_site: 'CatchQA',
  'agent-loft': 'Qventus',
}

// Pin specific real worktrees to a persona. Everything else is assigned a
// stable persona by hashing its worktree name.
export const PERSONA_OVERRIDES = {
  // 'order-changes': 'forge',
}

function hash(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  // Avalanche mix so similar worktree names spread across different animals.
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d)
  h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16
  return h >>> 0
}

// Stable persona for a session: an override if present, else hashed from the
// worktree so the same worktree always gets the same animal.
export function personaFor(session) {
  const key = session.worktree || session.name || session.id
  const pinned = PERSONA_OVERRIDES[key]
  if (pinned && CREW_BY_ID[pinned]) return CREW_BY_ID[pinned]
  return CREW[hash(key) % CREW.length]
}

export function ventureFor(project) {
  return VENTURE_BY_PROJECT[project] || null
}
