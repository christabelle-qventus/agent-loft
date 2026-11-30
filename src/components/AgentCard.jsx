import Orb from './Orb.jsx'
import { viewFor } from '../lib/agentView.js'
import { kTokens, money, relativeTime, titleCase, STATUS_LABEL } from '../lib/format.js'

// Derive a few readable tags from the project + branch words.
function tagsFor(session) {
  const words = `${session.project} ${session.branch || ''}`
    .split(/[\s/_-]+/).filter(w => w.length > 2 && !/^\d+$/.test(w))
  return [...new Set(words)].slice(0, 3).map(titleCase)
}

export default function AgentCard({ session }) {
  const v = viewFor(session)
  const chipClass = session.waiting ? 'waiting' : session.status === 'working' ? 'working' : 'home'
  return (
    <div className="card agent-card">
      <div className="agent-portrait">
        <Orb color={v.color} status={v.status} size={104} name={v.name} />
      </div>
      <div className="agent-body">
        <div className="agent-head">
          <div>
            <div className="serif agent-name">{v.name} <span className="agent-session">{session.worktree}</span></div>
            <div className="agent-role">{v.role} · {titleCase(session.project)}</div>
          </div>
          <span className={`chip status-${chipClass}`}>
            <span className={`dot ${chipClass}`} /> {session.waiting ? 'Has a question' : STATUS_LABEL[session.status]}
          </span>
        </div>
        <div className="agent-branch">{session.branch || 'no branch'} · {session.model || 'unknown model'}</div>
        <div className="agent-stats">
          <div><div className="eyebrow">This week</div><div className="serif">[{kTokens(session.tokens?.out)}]</div></div>
          <div><div className="eyebrow">First pass</div><div className="serif">[·]</div></div>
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
