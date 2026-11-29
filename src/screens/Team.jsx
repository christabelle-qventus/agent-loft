import { useState } from 'react'
import AgentCard from '../components/AgentCard.jsx'
import { titleCase } from '../lib/format.js'

export default function Team({ state }) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
  const projects = state.rooms.map(r => r.project)
  const [filter, setFilter] = useState(null)

  // Most recently active first; apply the project filter.
  const shown = sessions
    .filter(s => !filter || s.project === filter)
    .sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''))

  return (
    <div className="shell">
      <div className="screen-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h1 className="serif">Your team</h1>
          <p>Each agent has a desk, a branch and a track record. {sessions.length} agents across {projects.length} rooms.</p>
        </div>
        <div className="room-switch">
          <button className={`chip ${!filter ? 'chip-on' : ''}`} onClick={() => setFilter(null)}>All</button>
          {projects.map(p => (
            <button key={p} className={`chip ${filter === p ? 'chip-on' : ''}`} onClick={() => setFilter(p)}>
              {titleCase(p)}
            </button>
          ))}
        </div>
      </div>
      <div className="team-grid">
        {shown.map(s => <AgentCard key={s.id} session={s} />)}
      </div>
    </div>
  )
}
