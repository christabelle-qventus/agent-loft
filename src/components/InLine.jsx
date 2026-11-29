import { relativeTime, clean } from '../lib/format.js'

// The queue of agents waiting on you, newest wait first.
export default function InLine({ waiting, onOpenReview }) {
  if (!waiting.length) {
    return (
      <div className="card inline-card">
        <div className="eyebrow">In line</div>
        <div className="inline-empty">No one is waiting. The loft is quiet.</div>
      </div>
    )
  }
  return (
    <div className="card inline-card">
      <div className="eyebrow">In line</div>
      {waiting.map(s => (
        <button key={s.id} className="inline-row" onClick={() => onOpenReview?.(s.id)}>
          <span className="dot waiting" style={{ background: s.shirt?.hex }} />
          <span className="inline-name">{s.name}</span>
          <span className="inline-sep">|</span>
          <span className="inline-what">{s.summary ? clean(s.summary).slice(0, 44) : s.branch || 'waiting'}</span>
          <span className="inline-time">{relativeTime(s.lastActiveAt)}</span>
        </button>
      ))}
    </div>
  )
}
