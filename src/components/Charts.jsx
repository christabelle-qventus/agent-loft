import { money, titleCase, relativeTime } from '../lib/format.js'
import { personaFor } from '../config/roster.js'
import { viewFor } from '../lib/agentView.js'

const colorFor = (worktree) => personaFor({ worktree }).color

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Activity heatmap: day x hour, green intensity by session-event count.
export function Heatmap({ histogram }) {
  const max = Math.max(1, ...histogram.flat())
  const order = [1, 2, 3, 4, 5, 6, 0] // Mon..Sun
  return (
    <div className="card chart-card">
      <div className="serif chart-title">When the loft is busiest</div>
      <div className="chart-sub">Agent activity by day and hour. Darker green means more work.</div>
      <div className="heatmap">
        {order.map(d => (
          <div key={d} className="heat-row">
            <span className="heat-day">{DAYS[d]}</span>
            {histogram[d].map((v, h) => {
              const t = v / max
              const bg = v === 0 ? 'var(--line-soft)'
                : `color-mix(in srgb, #2f5d4f ${Math.round(18 + t * 82)}%, #e7efe9)`
              return <span key={h} className="heat-cell" style={{ background: bg }} title={`${DAYS[d]} ${h}:00 · ${v}`} />
            })}
          </div>
        ))}
        <div className="heat-axis"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
      </div>
    </div>
  )
}

// Horizontal spend-by-agent bars.
export function SpendBars({ spend }) {
  const top = spend.filter(s => s.usd > 0).slice(0, 8)
  const max = Math.max(1, ...top.map(s => s.usd))
  return (
    <div className="card chart-card">
      <div className="serif chart-title">Spend by agent</div>
      <div className="chart-sub">This week, estimated from tokens.</div>
      <div className="bars">
        {top.map(s => (
          <div key={s.name} className="bar-row">
            <span className="bar-name">{s.name}</span>
            <span className="bar-track"><span className="bar-fill" style={{ width: `${(s.usd / max) * 100}%`, background: colorFor(s.name) }} /></span>
            <span className="bar-val">[{money(s.usd)}]</span>
          </div>
        ))}
        {top.length === 0 && <div className="board-empty">No spend recorded.</div>}
      </div>
    </div>
  )
}

// Today's timeline: a bar per agent from first to last activity, scaled across
// the active window. A dot marks agents that paused with a question.
export function Timeline({ sessions }) {
  const withTimes = sessions.filter(s => s.startedAt && s.lastActiveAt)
  if (!withTimes.length) return null
  const starts = withTimes.map(s => new Date(s.startedAt).getTime())
  const ends = withTimes.map(s => new Date(s.lastActiveAt).getTime())
  const min = Math.min(...starts), max = Math.max(...ends, Date.now())
  const span = Math.max(1, max - min)
  const rows = [...withTimes].sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt)).slice(0, 12)
  return (
    <div className="card chart-card">
      <div className="serif chart-title">Today’s timeline</div>
      <div className="chart-sub">Who worked in parallel, and where they paused to ask you something.</div>
      <div className="timeline">
        {rows.map(s => {
          const l = ((new Date(s.startedAt).getTime() - min) / span) * 100
          const w = Math.max(2, ((new Date(s.lastActiveAt).getTime() - new Date(s.startedAt).getTime()) / span) * 100)
          return (
            <div key={s.id} className="tl-row">
              <span className="tl-name">{s.name}</span>
              <span className="tl-track">
                <span className="tl-bar" style={{ left: `${l}%`, width: `${w}%`, background: viewFor(s).color }} />
                {s.waiting && <span className="tl-pause" style={{ left: `calc(${l + w}% - 6px)` }} />}
              </span>
            </div>
          )
        })}
      </div>
      <div className="tl-legend"><span className="tl-pause static" /> Paused with a question for you</div>
    </div>
  )
}
