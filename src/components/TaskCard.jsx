import { relativeTime, clean, titleCase } from '../lib/format.js'

export default function TaskCard({ session }) {
  const title = clean(session.summary) || titleCase(session.worktree)
  return (
    <div className="card task-card">
      <div className="task-venture">{titleCase(session.project)}</div>
      <div className="task-title">{title.slice(0, 90)}{title.length > 90 ? '…' : ''}</div>
      <div className="task-foot">
        <span className="task-agent">
          <span className="avatar-sm" style={{ background: session.shirt?.hex }}>{session.name?.[0]?.toUpperCase()}</span>
          {session.name}
        </span>
        <span className="task-time">{relativeTime(session.lastActiveAt)}</span>
      </div>
    </div>
  )
}
