import { kTokens, money, relativeTime, titleCase, STATUS_LABEL } from '../lib/format.js'

// Derive a few readable tags from the project + branch words.
function tagsFor(session) {
  const words = `${session.project} ${session.branch || ''}`
    .split(/[\s/_-]+/).filter(w => w.length > 2 && !/^\d+$/.test(w))
  return [...new Set(words)].slice(0, 3).map(titleCase)
}

export default function AgentCard({ session }) {
  const hex = session.shirt?.hex || '#6f7a4f'
  const chipClass = session.waiting ? 'waiting' : session.status === 'working' ? 'working' : 'home'
  return (
    <div className="card agent-card">
      <div className="agent-portrait" style={{ background: `${hex}1a` }}>
        <svg width="56" height="70" viewBox="0 0 72 90" aria-hidden="true">
          <circle cx="36" cy="22" r="14" fill="#c98a5e" />
          <path d="M22 20c0-9 6-15 14-15s14 6 14 15c-4-4-9-5-14-5s-10 1-14 5Z" fill="#3a2d22" />
          <path d="M14 90c0-18 9-30 22-30s22 12 22 30H14Z" fill={hex} />
        </svg>
        <span className="agent-plant">🌱</span>
      </div>
      <div className="agent-body">
        <div className="agent-head">
          <div>
            <div className="serif agent-name">{session.name}</div>
            <div className="agent-role">{titleCase(session.project)}</div>
          </div>
          <span className={`chip status-${chipClass}`}>
            <span className={`dot ${chipClass}`} /> {session.waiting ? 'Has a question' : STATUS_LABEL[session.status]}
          </span>
        </div>
        <div className="agent-branch">{session.branch || 'no branch'} · {session.model || 'unknown model'}</div>
        <div className="agent-stats">
          <div><div className="eyebrow">This week</div><div className="serif">[{kTokens(session.tokens?.out)}]</div></div>
          <div><div className="eyebrow">First pass</div><div className="serif">[—]</div></div>
          <div><div className="eyebrow">Cost</div><div className="serif">[{money(session.costUsd)}]</div></div>
        </div>
        <div className="agent-tags">
          {tagsFor(session).map(t => <span key={t} className="tag">{t}</span>)}
          <span className="agent-seen">seen {relativeTime(session.lastActiveAt)}</span>
        </div>
      </div>
    </div>
  )
}
