import Orb from '../components/Orb.jsx'
import Composer from '../components/Composer.jsx'
import { buildingView } from '../lib/agentView.js'
import { ROOMS } from '../config/roster.js'
import { clean } from '../lib/format.js'

export default function Room({ state, route }) {
  const id = route.split('/')[1] || ROOMS[0].id
  const rooms = buildingView(state)
  const room = rooms.find(r => r.id === id) || rooms[0]
  const waiting = room.agents.filter(a => a.status === 'needs_you')

  return (
    <div className="room-view">
      <div className="room-tabs">
        <a className="btn-back" href="#/building">← Building</a>
        <div className="room-tab-row">
          {rooms.map(r => (
            <a key={r.id} href={`#/room/${r.id}`} className={`room-tab ${r.id === room.id ? 'on' : ''} ${r.roomStatus === 'needs_you' ? 'needs' : ''}`}>{r.name}</a>
          ))}
        </div>
      </div>

      <div className="room-stage">
        <img className="room-stage-img" src={`/${room.image}`} alt={room.name} />
        <div className="room-frost">
          <div className="serif room-frost-name">{room.name}</div>
          <div className="room-frost-repo">{room.repo}</div>
        </div>
        {room.agents.map((a, i) => (
          <div key={i} className="room-orb" style={{ left: `${a.x}%`, top: `${a.y}%` }}>
            {a.status === 'needs_you' && (
              <a className="orb-bubble" href={`#/review/${a.session.id}`} style={{ '--c': a.color }}>
                <strong>{a.name}</strong>
                <span>{clean(a.session.summary)?.slice(0, 70) || 'Has a question for you.'}</span>
              </a>
            )}
            {(a.status === 'running' || a.status === 'working') && (
              <span className="orb-pill">{a.name} is working</span>
            )}
            <Orb color={a.color} status={a.status} size={74} name={a.name} />
          </div>
        ))}
      </div>

      <div className="shell room-questions">
        {waiting.length === 0 && <div className="board-empty">No open questions in {room.name} right now.</div>}
        {waiting.map((a, i) => (
          <div key={i} className="card question-card">
            <div className="q-head">
              <Orb color={a.color} status="needs_you" size={44} name={a.name} />
              <div>
                <div className="q-name">{a.name} <span className="q-session">{a.session.worktree}</span></div>
                <div className="q-text">{clean(a.session.summary)?.slice(0, 160) || 'Has something for you to look at.'}</div>
              </div>
            </div>
            <div className="q-actions">
              <a className="btn-dark" href={`#/review/${a.session.id}`}>Open the review desk</a>
            </div>
            <Composer sessionId={a.session.id} placeholder={`Answer ${a.name}…`} />
          </div>
        ))}
      </div>
    </div>
  )
}
