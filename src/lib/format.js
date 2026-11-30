// Shared display helpers.

export function relativeTime(iso, now = Date.now()) {
  if (!iso) return '·'
  const ms = now - new Date(iso).getTime()
  const m = Math.round(ms / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hr`
  const d = Math.round(h / 24)
  return `${d}d`
}

export function money(n) {
  if (n == null) return '[·]'
  return `$${n.toFixed(2)}`
}

// Brackets mark estimated / placeholder numbers, per the spec.
export function bracket(v) { return `[${v}]` }

export function kTokens(n) {
  if (n == null) return '0'
  if (n < 1000) return String(n)
  if (n < 1e6) return `${Math.round(n / 1000)}k`
  return `${(n / 1e6).toFixed(1)}M`
}

export const STATUS_LABEL = {
  working: 'Working',
  'at desk': 'At desk',
  'gone home': 'Gone home',
}

// Strip markdown noise so summaries read as plain prose in bubbles/cards.
export function clean(s) {
  if (!s) return ''
  return s
    .replace(/`+/g, '')
    .replace(/[*_#>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// A readable title for a session/agent.
export function titleCase(s) {
  return (s || '').replace(/[-_/]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim()
}
