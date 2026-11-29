// Pure derivations shared by the scanner. Deterministic: no clocks except the
// `now` passed in explicitly.

// Earthy palette; a branch always hashes to the same entry.
export const PALETTE = [
  '#2f5d4f', // forest
  '#b5542f', // terracotta
  '#2f5d7a', // navy
  '#6b4f8a', // purple
  '#6f7a4f', // olive
  '#4f5a63', // slate
  '#8a4a2f', // rust
  '#a9693f', // clay
]
export const SHIRT_STYLES = ['plain', 'stripe', 'collar']

function fnv1a(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

// Branch -> deterministic shirt. Same branch, same hex + style, always.
export function branchShirt(branch) {
  const key = branch || '(no branch)'
  const h = fnv1a(key)
  const hex = PALETTE[h % PALETTE.length]
  const style = SHIRT_STYLES[(fnv1a(key + '#style')) % SHIRT_STYLES.length]
  return { hex, style }
}

const MIN = 60 * 1000
export function sessionStatus(lastActiveAt, now) {
  if (!lastActiveAt) return 'gone home'
  const age = now - new Date(lastActiveAt).getTime()
  if (age < 10 * MIN) return 'working'
  if (age < 6 * 60 * MIN) return 'at desk'
  return 'gone home'
}

// A session "has a question" when its last event was an assistant turn (it
// spoke and is waiting) and it is not already gone home. Heuristic.
export function isWaiting(session, now) {
  return session.lastEventRole === 'assistant' &&
    sessionStatus(session.lastActiveAt, now) !== 'gone home'
}

// Public per-Mtok prices (USD), input/output. Unknown models cost 0 (and are
// shown bracketed as estimates in the UI).
export const PRICES = {
  'claude-opus-4-8': { in: 15, out: 75 },
  'claude-opus-4-1': { in: 15, out: 75 },
  'claude-sonnet-5': { in: 3, out: 15 },
  'claude-sonnet-4-5': { in: 3, out: 15 },
  'claude-haiku-4-5': { in: 1, out: 5 },
}
function priceFor(model) {
  if (!model) return null
  if (PRICES[model]) return PRICES[model]
  const key = Object.keys(PRICES).find(k => model.startsWith(k))
  return key ? PRICES[key] : null
}
export function estimateCost({ model, tokensIn, tokensOut }) {
  const p = priceFor(model)
  if (!p) return 0
  return (tokensIn / 1e6) * p.in + (tokensOut / 1e6) * p.out
}
