import TaskCard from '../components/TaskCard.jsx'

// Bucket each session into a column by its status + whether it's waiting.
function bucketOf(s) {
  if (s.waiting) return 'needs'
  if (s.status === 'working') return 'progress'
  if (s.status === 'at desk') return 'progress'
  return 'done' // gone home, not waiting
}

const COLUMNS = [
  { id: 'queued', title: 'Queued' },
  { id: 'progress', title: 'In progress' },
  { id: 'needs', title: 'Needs you' },
  { id: 'done', title: 'Done' },
]

export default function WorkBoard({ state }) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
  // "Queued" = desks that exist but whose session is gone-home with pending diff.
  const byCol = { queued: [], progress: [], needs: [], done: [] }
  for (const s of sessions) byCol[bucketOf(s)].push(s)
  for (const k of Object.keys(byCol)) {
    byCol[k].sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''))
  }

  return (
    <div className="shell">
      <div className="screen-head">
        <h1 className="serif">Work board</h1>
        <p>Progress across every room, without opening a single conversation.</p>
      </div>
      <div className="board-grid">
        {COLUMNS.map(col => (
          <div key={col.id} className={`board-col col-${col.id}`}>
            <div className="board-col-head">
              <span>{col.title}</span><span className="board-count">{byCol[col.id].length}</span>
            </div>
            <div className="board-col-body">
              {byCol[col.id].slice(0, 12).map(s => <TaskCard key={s.id} session={s} />)}
              {byCol[col.id].length === 0 && <div className="board-empty">Nothing here.</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
