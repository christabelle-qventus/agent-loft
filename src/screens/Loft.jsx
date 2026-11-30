import { useState } from 'react'
import LoftScene from '../components/LoftScene.jsx'
import StatTile from '../components/StatTile.jsx'
import UsageMeter from '../components/UsageMeter.jsx'
import InLine from '../components/InLine.jsx'
import LiveStrip from '../components/LiveStrip.jsx'
import Prose from '../components/Prose.jsx'
import { money, relativeTime, titleCase } from '../lib/format.js'

export default function Loft({ state }) {
  const rooms = state.rooms
  const [roomIdx, setRoomIdx] = useState(0)
  const room = rooms[roomIdx] || rooms[0]
  const sessions = room ? room.desks.flatMap(d => d.sessions) : []
  const waiting = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions).filter(s => s.waiting)
  const roomWaiting = sessions.filter(s => s.waiting)
  const openReview = (id) => { window.location.hash = `#/review/${id}` }

  const hour = new Date(state.generatedAt).getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <div className="shell">
      <div className="screen-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="serif">{greet}, Christabelle.</h1>
          <p>
            {roomWaiting.length
              ? `${roomWaiting.length} ${roomWaiting.length === 1 ? 'agent has' : 'agents have'} walked over with questions. Tap a thought bubble to answer.`
              : 'Everyone in this room is heads-down. Tap a room to look around.'}
          </p>
        </div>
        <div className="room-switch">
          {rooms.map((r, i) => {
            const active = r.desks.flatMap(d => d.sessions).filter(s => s.status !== 'gone home').length
            return (
              <button key={r.project} className={`chip ${i === roomIdx ? 'chip-on' : ''}`}
                      onClick={() => setRoomIdx(i)}>
                {titleCase(r.project)}
                <span className="room-count">{active}</span>
              </button>
            )
          })}
        </div>
      </div>

      </div>

      {/* Full-bleed room */}
      <div className="loft-fullbleed">
        <LoftScene sessions={sessions} onOpenReview={openReview} />
      </div>

      <div className="shell loft-below">
        <LiveStrip sessions={state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions)} />
        <div className="stat-row">
          <StatTile label="Working now" value={state.totals.workingNow}
                    sub={`of ${sessions.length} in ${titleCase(room?.project || '')}`} />
          <StatTile label="Needs you" value={state.totals.needsYou} accent />
          <StatTile label="Done today" value={`[${state.totals.doneToday}]`} />
          <StatTile label="Today’s spend" value={`[${money(state.totals.spendUsd)}]`}
                    title="Estimated from tokens used x model price" />
        </div>
        <div className="loft-rail-row">
          <FocusCard session={roomWaiting[0] || waiting[0]} onOpenReview={openReview} />
          <InLine waiting={waiting} onOpenReview={openReview} />
          <UsageMeter usage={state.usage} spendUsd={state.totals.spendUsd} />
        </div>
      </div>
    </>
  )
}

function FocusCard({ session, onOpenReview }) {
  if (!session) {
    return (
      <div className="card focus-card">
        <div className="eyebrow">All clear</div>
        <div className="serif" style={{ fontSize: 24, marginTop: 8 }}>No questions right now</div>
        <p style={{ color: 'var(--ink-soft)', marginTop: 8 }}>
          When an agent pauses with something for you, it shows up here.
        </p>
      </div>
    )
  }
  return (
    <div className="card focus-card">
      <div className="focus-top">
        <span className="avatar" style={{ background: session.shirt?.hex }}>{session.name?.[0]?.toUpperCase()}</span>
        <div>
          <div style={{ fontWeight: 700 }}>{session.name}</div>
          <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
            {session.branch || session.project} · waiting {relativeTime(session.lastActiveAt)}
          </div>
        </div>
      </div>
      <div className="focus-q">
        {session.summary ? <Prose text={session.summary} /> : 'Has something ready for your review.'}
      </div>
      <button className="btn-dark" onClick={() => onOpenReview?.(session.id)}>Go to their desk</button>
      <div className="focus-hint">Answering is display-only for now; this opens the review desk.</div>
    </div>
  )
}
