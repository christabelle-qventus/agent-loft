import { useState } from 'react'
import Orb from '../components/Orb.jsx'
import LeavePicker from '../components/LeavePicker.jsx'
import { buildingView, recentAgents } from '../lib/agentView.js'
import { money, relativeTime } from '../lib/format.js'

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
const go = (hash) => { window.location.hash = hash }
const openChat = (e, a) => { e.stopPropagation(); go(`#/review/${a.session.id}`) }

function RoomCard({ room, recent }) {
  return (
    <div className={`room-card ${recent ? 'recent' : ''}`} role="link" tabIndex={0}
         onClick={() => go(`#/room/${room.id}`)}
         onKeyDown={e => { if (e.key === 'Enter') go(`#/room/${room.id}`) }}>
      <div className={`room-thumb ${room.roomStatus === 'lights_low' ? 'dim' : ''}`}>
        <img src={`/${room.image}`} alt={room.name} loading="lazy" />
        <span className={`room-badge ${BADGE[room.roomStatus].cls}`}>{BADGE[room.roomStatus].label}</span>
        {recent && <span className="recent-chip">Active {relativeTime(room.lastActiveAt)}</span>}
        <div className="room-orbs">
          {room.agents.slice(0, 5).map((a, i) => (
            <span key={i} className="orb-link" onClick={e => openChat(e, a)} title={`Open ${a.name}`}>
              <Orb color={a.color} status={a.status} size={34} name={a.name} />
            </span>
          ))}
        </div>
      </div>
      <div className="room-meta">
        <div className="room-name serif">{room.name}</div>
        <div className="room-repo">{room.repo}</div>
        <div className="room-chips">
          {room.agents.slice(0, 4).map((a, i) => (
            <span key={i} className="agent-chip" style={{ '--c': a.color }} onClick={e => openChat(e, a)}>{a.name}</span>
          ))}
          {room.agents.length > 4 && <span className="agent-chip more">+{room.agents.length - 4}</span>}
        </div>
      </div>
    </div>
  )
}

function RecentCard({ recents }) {
  return (
    <div className="card recent-agents grid-card">
      <div className="eyebrow">Recently active</div>
      {recents.length === 0 && <div className="board-empty">Quiet right now.</div>}
      {recents.map((a, i) => (
        <div key={i} className="recent-row" onClick={() => go(`#/review/${a.session.id}`)}>
          <Orb color={a.color} status={a.status === 'offline' ? 'idle' : a.status} size={30} name={a.name} />
          <span className="recent-name">{a.name} <span className="recent-wt">{a.session.worktree}</span></span>
          <span className="recent-time">{relativeTime(a.session.lastActiveAt)}</span>
        </div>
      ))}
    </div>
  )
}

function TrainingCard({ count }) {
  return (
    <div className="card training-card grid-card" role="link" tabIndex={0}
         onClick={() => go('#/training')} onKeyDown={e => { if (e.key === 'Enter') go('#/training') }}>
      <div className="training-art"><span className="training-emoji">🥷</span></div>
      <div className="training-body">
        <div className="room-name serif">Training Ninja Room</div>
        <div className="room-repo">Skills to read · no agents</div>
        <div className="training-count">{count} skills</div>
      </div>
    </div>
  )
}

export default function Building({ state }) {
  const rooms = buildingView(state)
  const [filter, setFilter] = useState('all')
  const [managing, setManaging] = useState(false)
  const recents = recentAgents(state, 5)
  const skillCount = (state.skills || []).length
  const allAgents = rooms.flatMap(r => r.agents)
  const sleepingCount = allAgents.filter(a => a.status === 'offline').length

  const recentRoomIds = new Set(
    [...rooms].filter(r => r.lastActiveAt).sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt)).slice(0, 2).map(r => r.id)
  )
  const byRecency = (a, b) => (b.roomStatus === 'needs_you') - (a.roomStatus === 'needs_you') || (b.lastActiveAt || '').localeCompare(a.lastActiveAt || '')
  const shown = rooms.filter(r => filter === 'all' || r.roomStatus === filter).sort(byRecency)

  // Grid: rooms, with the Recently active card at slot 4 and Training at slot 8.
  const cells = []
  let ri = 0
  while (ri < shown.length || cells.length < shown.length + 2) {
    const pos = cells.length
    if (pos === 3) cells.push({ type: 'recent' })
    else if (pos === 7) cells.push({ type: 'training' })
    else if (ri < shown.length) cells.push({ type: 'room', room: shown[ri++] })
    else break
  }
  if (!cells.some(c => c.type === 'recent')) cells.push({ type: 'recent' })
  if (!cells.some(c => c.type === 'training')) cells.push({ type: 'training' })

  const waiting = rooms.flatMap(r => r.agents.filter(a => a.status === 'needs_you'))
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
          <button className="btn-plain" onClick={() => setManaging(true)}
                  title="Choose agents to remove from the dashboard">
            Choose agents to leave{sleepingCount ? ` (${sleepingCount} sleeping)` : ''}
          </button>
          <button className="btn-dark newtask" disabled title="Coming soon">New task</button>
        </div>
      </div>
      {managing && <LeavePicker agents={allAgents} onClose={() => setManaging(false)} />}

      <div className="room-filters">
        {FILTERS.map(f => (
          <button key={f.id} className={`chip ${filter === f.id ? 'chip-on' : ''}`} onClick={() => setFilter(f.id)}>{f.label}</button>
        ))}
      </div>

      <div className="room-grid-4">
        {cells.map((c, i) => c.type === 'room'
          ? <RoomCard key={c.room.id} room={c.room} recent={recentRoomIds.has(c.room.id)} />
          : c.type === 'recent'
            ? <RecentCard key="recent" recents={recents} />
            : <TrainingCard key="training" count={skillCount} />)}
      </div>
    </div>
  )
}
