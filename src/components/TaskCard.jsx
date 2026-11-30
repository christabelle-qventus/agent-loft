import Orb from './Orb.jsx'
import { viewFor } from '../lib/agentView.js'
import { relativeTime, clean, titleCase } from '../lib/format.js'

export default function TaskCard({ session }) {
  const v = viewFor(session)
  const title = clean(session.summary) || titleCase(session.worktree)
  return (
    <div className="card task-card">
      <div className="task-venture">{titleCase(session.project)}</div>
      <div className="task-title">{title.slice(0, 90)}{title.length > 90 ? '…' : ''}</div>
      <div className="task-foot">
        <span className="task-agent">
          <span className="task-orb"><Orb color={v.color} status={v.status} size={26} name={v.name} /></span>
          {v.name} <span className="task-session">{session.worktree}</span>
        </span>
        <span className="task-time">{relativeTime(session.lastActiveAt)}</span>
      </div>
    </div>
  )
}
