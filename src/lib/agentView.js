import { personaFor, ventureFor } from '../config/roster.js'

// Map the scanner's status + waiting flag to one of the brief's eight statuses.
export function status8(session) {
  if (session.waiting) return 'needs_input'
  if (session.status === 'working') return 'running'
  if (session.status === 'at desk') return 'idle'
  return 'offline'
}

// Everything a view needs about an agent: its animal persona, status face,
// venture, and signature prop.
export function viewFor(session) {
  const persona = personaFor(session)
  return {
    persona,
    animal: persona.animal,
    prop: persona.prop,
    role: persona.role,
    status: status8(session),
    venture: ventureFor(session.project),
  }
}
