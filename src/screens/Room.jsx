import { useEffect, useRef, useState } from 'react'
import Orb from '../components/Orb.jsx'
import Composer from '../components/Composer.jsx'
import { buildingView } from '../lib/agentView.js'
import { ROOMS } from '../config/roster.js'
import { clean } from '../lib/format.js'
import { moderate } from '../lib/api.js'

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

  // A new agent starts in this repo's folder (an existing session's cwd).
  const spawnDir = (awake[0] || room.agents[0])?.session.cwd || null
  const [spawn, setSpawn] = useState(null) // {state:'busy'|'ok'|'err', msg}
  const [naming, setNaming] = useState(false)
  const [newName, setNewName] = useState('')
  const addAgent = async () => {
    const name = newName.trim()
    if (!spawnDir || !name || spawn?.state === 'busy') return
    setNaming(false)
    setSpawn({ state: 'busy', msg: `Creating the ${name} worktree and opening a Terminal…` })
    try {
      const res = await fetch('/api/spawn', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir: spawnDir, name }),
      })
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`)
      setSpawn({ state: 'ok', msg: `${name} launched. It will walk in here within a few seconds.` })
      setNewName('')
    } catch (e) {
      setSpawn({ state: 'err', msg: `Could not launch: ${e.message}` })
    }
  }

  // Every so often the crew gathers around the supervisor for a quick huddle.
  // Clock-driven: 7 seconds of huddle out of every 47, same phase for everyone.
  const sup = awake.find(a => a.session.supervisor)
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!sup) return
    const i = setInterval(() => setTick(t => t + 1), 1000)
    return () => clearInterval(i)
  }, [!!sup])
  const huddle = !!sup && Math.floor(Date.now() / 1000) % 47 < 7
  const huddleSpot = (a) => {
    if (!huddle || !sup || a.small || a.session.id === sup.session.id) return null
    const peers = awake.filter(x => x.session.id !== sup.session.id)
    const i = peers.findIndex(x => x.session.id === a.session.id)
    if (i < 0) return null
    const angle = (i / peers.length) * 2 * Math.PI - Math.PI / 2
    return {
      x: Math.min(92, Math.max(8, sup.x + 13 * Math.cos(angle))),
      y: Math.min(90, Math.max(10, sup.y + 11 * Math.sin(angle))),
    }
  }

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
    if (drag) console.log(`[spot] room="${room.template}" x=${drag.x} y=${drag.y}`)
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
        <button className="add-agent" onClick={() => setNaming(v => !v)} disabled={!spawnDir || spawn?.state === 'busy'}
                title={spawnDir ? `Start a new agent in ${room.repo}` : 'No repo folder known for this room yet'}>
          + Add agent
        </button>
      </div>
      {naming && (
        <form className="spawn-form" onSubmit={(e) => { e.preventDefault(); addAgent() }}>
          <input autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                 placeholder="agent + worktree name, e.g. fix-login" pattern="[a-zA-Z0-9][a-zA-Z0-9._-]*" />
          <button type="submit" className="btn-dark" disabled={!newName.trim()}>Create</button>
          <button type="button" className="btn-plain" onClick={() => setNaming(false)}>Cancel</button>
        </form>
      )}
      {spawn && <div className={`spawn-toast ${spawn.state}`}>{spawn.msg}</div>}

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
          const pos = drag && drag.id === a.session.id ? drag : (huddleSpot(a) || a)
          return (
            <div key={a.session.id} className={`room-orb clickable ${a.small ? 'asleep' : ''} ${DEV ? 'draggable' : ''} ${drag?.id === a.session.id ? 'dragging' : ''} ${pos.x > 62 ? 'bub-left' : ''} ${pos.y < 28 ? 'bub-below' : ''}`}
                 style={{ left: `${pos.x}%`, top: `${pos.y}%` }} onPointerDown={(e) => onDown(e, a)}
                 onClick={() => onOrbClick(a)} title={`${a.name} · ${a.session.worktree}`}>
              {a.status === 'needs_you' && !drag && (
                <a className="orb-bubble" href={`#/review/${a.session.id}`} style={{ '--c': a.color }}>
                  <button className="bub-x" title="Disregard (quiet until it acts again)"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); moderate(a.session.id, 'dismiss').catch(() => {}) }}>×</button>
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
              {a.session.live?.fastMode && !a.small && (
                <span className="orb-fast" title="Fast mode: this agent renders faster">⚡</span>
              )}
              <Orb color={a.color} status={a.small ? 'offline' : a.status} size={a.small ? 42 : 74} name={a.name}
                   hat={!!a.session.supervisor} />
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
              <button className="btn-plain" onClick={() => moderate(a.session.id, 'dismiss').catch(() => {})}>Disregard</button>
            </div>
            <Composer sessionId={a.session.id} placeholder={`Answer ${a.name}…`} />
          </div>
        ))}
      </div>
    </div>
  )
}
