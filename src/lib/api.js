// Moderate an agent: 'dismiss' mutes its "needs you" until it acts again,
// 'hide' removes it from the dashboard (the session file itself is untouched).
export async function moderate(sessionId, action) {
  const res = await fetch('/api/moderate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, action }),
  })
  if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`)
}

// Crown or uncrown an agent (by display name) as the supervisor.
export async function supervise(name, on) {
  const res = await fetch('/api/moderate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, action: on ? 'supervise' : 'unsupervise' }),
  })
  if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`)
}
