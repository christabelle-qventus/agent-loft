import { useEffect, useRef, useState } from 'react'
import { clean } from '../lib/format.js'

// Chat-style notifications, bottom-left: when an agent flips to "needs you",
// a toast slides in; clicking it opens that agent's review desk.
export default function Toasts({ state }) {
  const prev = useRef(null)
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    if (!state) return
    const waiting = new Map()
    for (const r of state.rooms) for (const d of r.desks) for (const s of d.sessions) {
      if (s.waiting) waiting.set(s.id, s)
    }
    // First snapshot seeds the baseline silently, so a page load is quiet.
    if (prev.current === null) { prev.current = new Set(waiting.keys()); return }
    const fresh = [...waiting.values()].filter(s => !prev.current.has(s.id))
    prev.current = new Set(waiting.keys())
    if (fresh.length) {
      setToasts(t => [...t, ...fresh.map(s => ({
        key: `${s.id}:${s.lastActiveAt || ''}`, sid: s.id, name: s.name,
        color: s.shirt?.hex, summary: clean(s.summary),
      }))].slice(-4))
    }
  }, [state])

  useEffect(() => {
    if (!toasts.length) return
    const timer = setTimeout(() => setToasts(t => t.slice(1)), 15000)
    return () => clearTimeout(timer)
  }, [toasts])

  if (!toasts.length) return null
  const close = (key) => setToasts(t => t.filter(x => x.key !== key))
  return (
    <div className="toast-stack">
      {toasts.map(t => (
        <div key={t.key} className="toast" style={{ '--c': t.color }}
             onClick={() => { close(t.key); window.location.hash = `#/review/${t.sid}` }}>
          <span className="toast-dot" />
          <div className="toast-body">
            <strong>{t.name} finished running</strong>
            <span>{t.summary?.slice(0, 90) || 'Has something for you.'}</span>
          </div>
          <button className="toast-x" onClick={(e) => { e.stopPropagation(); close(t.key) }}>×</button>
        </div>
      ))}
    </div>
  )
}
