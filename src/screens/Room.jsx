import { useRef, useState } from 'react'
import Orb from '../components/Orb.jsx'
import Composer from '../components/Composer.jsx'
import { buildingView } from '../lib/agentView.js'
import { ROOMS } from '../config/roster.js'
import { clean } from '../lib/format.js'

const DEV = import.meta.env.DEV

export default function Room({ state, route }) {
  const id = route.split('/')[1] || ROOMS[0].id
  const rooms = buildingView(state)
  const room = rooms.find(r => r.id === id) || rooms[0]
  const waiting = room.agents.filter(a => a.status === 'needs_you')

  const awake = room.agents.filter(a => !a.small)
  const asleep = room.agents.filter(a => a.small)
  const MAX_SLEEP = 14
  const visibleAgents = [...awake, ...asleep.slice(0, MAX_SLEEP)]
  const overflow = asleep.slice(MAX_SLEEP)
  const [showMore, setShowMore] = useState(false)

  const stageRef = useRef(null)
  const movedRef = useRef(false)
  const pendingRef = useRef(null) // {a, startX, startY} between pointer down and move
  const [drag, setDrag] = useState(null) // {id, x, y} while dev-dragging a spot

  const openChat = (a) => { window.location.hash = `#/review/${a.session.id}` }
  // In dev, a drag edits the spot; a tap still opens the chat (drag starts only
  // after real movement, so preventDefault never swallows the click).
  const onDown = (e, a) => { if (DEV) { movedRef.current = false; pendingRef.current = { a, x: e.clientX, y: e.clientY } } }
  const onMove = (e) => {
    const p = pendingRef.current
    if (!p || !stageRef.current) return
    if (!drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return
    movedRef.current = true
    const r = stageRef.current.getBoundingClientRect()
    setDrag({ id: p.a.session.id, x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) })
  }
  const onUp = () => {
    if (drag) console.log(`[spot] room="${room.id}" x=${drag.x} y=${drag.y}`)
    pendingRef.current = null; setDrag(null)
  }
  const onOrbClick = (a) => { if (movedRef.current) { movedRef.current = false; return } openChat(a) }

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

      <div className="room-stage" ref={stageRef} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
        <img className="room-stage-img" src={`/${room.image}`} alt={room.name} />
        <div className="room-frost">
          <div className="serif room-frost-name">{room.name}</div>
          <div className="room-frost-repo">{room.repo}</div>
        </div>
        {DEV && drag && <div className="spot-readout">x {drag.x} · y {drag.y}</div>}
        {overflow.length > 0 && (
          <div className="room-overflow">
            <button className="overflow-chip" onClick={() => setShowMore(v => !v)}>+{overflow.length} asleep</button>
            {showMore && (
              <div className="overflow-list">
                {overflow.map(a => (
                  <div key={a.session.id} className="overflow-item">
                    <Orb color={a.color} status={a.status} size={26} name={a.name} />
                    <span>{a.name} <span className="q-session">{a.session.worktree}</span></span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {visibleAgents.map(a => {
          const pos = drag && drag.id === a.session.id ? drag : a
          return (
            <div key={a.session.id} className={`room-orb clickable ${a.small ? 'asleep' : ''} ${DEV ? 'draggable' : ''} ${drag?.id === a.session.id ? 'dragging' : ''}`}
                 style={{ left: `${pos.x}%`, top: `${pos.y}%` }} onPointerDown={(e) => onDown(e, a)}
                 onClick={() => onOrbClick(a)} title={`${a.name} · ${a.session.worktree}`}>
              {a.status === 'needs_you' && !drag && (
                <a className="orb-bubble" href={`#/review/${a.session.id}`} style={{ '--c': a.color }}>
                  <strong>{a.name}</strong>
                  <span>{clean(a.session.summary)?.slice(0, 70) || 'Has a question for you.'}</span>
                </a>
              )}
              {(a.status === 'running' || a.status === 'working') && !drag && (
                <span className="orb-pill">{a.name} is working</span>
              )}
              {a.status !== 'needs_you' && !drag && (
                <div className="orb-tip">
                  <strong>{a.session.worktree}</strong>
                  <span>{clean(a.session.summary)?.slice(0, 110) || 'No recent message.'}</span>
                </div>
              )}
              <Orb color={a.color} status={a.small ? 'offline' : a.status} size={a.small ? 42 : 74} name={a.name} />
            </div>
          )
        })}
      </div>

      <div className="shell room-questions">
        {waiting.length === 0 && <div className="board-empty">No open questions in {room.name} right now.</div>}
        {waiting.map((a) => (
          <div key={a.session.id} className="card question-card">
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
