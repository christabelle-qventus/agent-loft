import { useState } from 'react'
import Orb from '../components/Orb.jsx'
import { buildingView, recentAgents } from '../lib/agentView.js'
import { money, clean, relativeTime } from '../lib/format.js'

const FILTERS = [
  { id: 'all', label: 'All rooms' },
  { id: 'needs_you', label: 'Needs you' },
  { id: 'lights_on', label: 'Lights on' },
  { id: 'lights_low', label: 'Quiet' },
]
const BADGE = {
  needs_you: { label: 'Needs you', cls: 'badge-needs' },
  lights_on: { label: 'Lights on', cls: 'badge-on' },
  lights_low: { label: 'Lights low', cls: 'badge-low' },
}

export default function Building({ state }) {
  const rooms = buildingView(state)
  const [filter, setFilter] = useState('all')
  const [selId, setSelId] = useState(rooms.find(r => r.roomStatus === 'needs_you')?.id || rooms[0]?.id)

  const recents = recentAgents(state, 5)
  // Most-recently-active rooms get highlighted; the newest two are "recent".
  const recentRoomIds = new Set(
    [...rooms].filter(r => r.lastActiveAt).sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt)).slice(0, 2).map(r => r.id)
  )
  const byRecency = (a, b) => (b.roomStatus === 'needs_you') - (a.roomStatus === 'needs_you') || (b.lastActiveAt || '').localeCompare(a.lastActiveAt || '')
  const shown = rooms.filter(r => filter === 'all' || r.roomStatus === filter).sort(byRecency)
  const sel = rooms.find(r => r.id === selId) || rooms[0]
  const waiting = rooms.flatMap(r => r.agents.filter(a => a.status === 'needs_you').map(a => ({ ...a, room: r })))
  const hour = new Date(state.generatedAt).getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="shell building">
      <div className="screen-head building-head">
        <div>
          <h1 className="serif">{greet}, Christabelle.</h1>
          <p>{waiting.length ? `${waiting.length} ${waiting.length === 1 ? 'room needs' : 'rooms need'} you.` : 'Every room is calm right now.'}</p>
        </div>
        <div className="building-meta">
          <span className="spend-chip">Today {`[${money(state.totals.spendUsd)}]`}</span>
          <button className="btn-dark newtask" disabled title="Coming soon">New task</button>
        </div>
      </div>

      <div className="room-filters">
        {FILTERS.map(f => (
          <button key={f.id} className={`chip ${filter === f.id ? 'chip-on' : ''}`} onClick={() => setFilter(f.id)}>{f.label}</button>
        ))}
      </div>

      <div className="building-grid">
        <div className="room-cards">
          {shown.map(room => (
            <button key={room.id} className={`room-card ${selId === room.id ? 'sel' : ''} ${recentRoomIds.has(room.id) ? 'recent' : ''}`} onClick={() => setSelId(room.id)}>
              <div className={`room-thumb ${room.roomStatus === 'lights_low' ? 'dim' : ''}`}>
                <img src={`/${room.image}`} alt={room.name} loading="lazy" />
                <span className={`room-badge ${BADGE[room.roomStatus].cls}`}>{BADGE[room.roomStatus].label}</span>
                {recentRoomIds.has(room.id) && <span className="recent-chip">Active {relativeTime(room.lastActiveAt)}</span>}
                <div className="room-orbs">
                  {room.agents.slice(0, 5).map((a, i) => <Orb key={i} color={a.color} status={a.status} size={34} name={a.name} />)}
                </div>
              </div>
              <div className="room-meta">
                <div className="room-name serif">{room.name}</div>
                <div className="room-repo">{room.repo}</div>
                <div className="room-chips">
                  {room.agents.slice(0, 4).map((a, i) => (
                    <span key={i} className="agent-chip" style={{ '--c': a.color }}>{a.name}</span>
                  ))}
                  {room.agents.length > 4 && <span className="agent-chip more">+{room.agents.length - 4}</span>}
                </div>
              </div>
            </button>
          ))}
        </div>

        <aside className="building-rail">
          {recents.length > 0 && (
            <div className="card recent-agents">
              <div className="eyebrow">Recently active</div>
              {recents.map((a, i) => (
                <a key={i} className="recent-row" href={`#/review/${a.session.id}`}>
                  <Orb color={a.color} status={a.status === 'offline' ? 'idle' : a.status} size={30} name={a.name} />
                  <span className="recent-name">{a.name} <span className="recent-wt">{a.session.worktree}</span></span>
                  <span className="recent-time">{relativeTime(a.session.lastActiveAt)}</span>
                </a>
              ))}
            </div>
          )}
          {sel && (
            <div className="card room-detail">
              <div className={`room-detail-img ${sel.roomStatus === 'lights_low' ? 'dim' : ''}`}>
                <img src={`/${sel.image}`} alt={sel.name} />
                <span className={`room-badge ${BADGE[sel.roomStatus].cls}`}>{BADGE[sel.roomStatus].label}</span>
              </div>
              <div className="room-detail-body">
                <div className="serif room-detail-name">{sel.name}</div>
                <div className="room-repo">{sel.repo}</div>
                <div className="room-agent-list">
                  {sel.agents.length === 0 && <div className="board-empty">Quiet. No agents here right now.</div>}
                  {sel.agents.map((a, i) => (
                    <div key={i} className="room-agent">
                      <Orb color={a.color} status={a.status} size={40} name={a.name} />
                      <div>
                        <div className="ra-name">{a.name} <span className="ra-session">{a.session.worktree}</span></div>
                        <div className="ra-task">{a.status === 'needs_you' ? clean(a.session.summary)?.slice(0, 80) : a.status.replace('_', ' ')}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <a className="btn-dark walk-in" href={`#/room/${sel.id}`}>Walk into this room</a>
              </div>
            </div>
          )}

          {waiting.length > 0 && (
            <div className="card needs-list">
              <div className="eyebrow">Needs you</div>
              {waiting.slice(0, 6).map((a, i) => (
                <button key={i} className="needs-row" onClick={() => setSelId(a.room.id)}>
                  <Orb color={a.color} status="needs_you" size={28} name={a.name} />
                  <span className="needs-name">{a.name}</span>
                  <span className="needs-what">{clean(a.session.summary)?.slice(0, 36) || a.room.name}</span>
                  <span className="needs-time">{relativeTime(a.session.lastActiveAt)}</span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
