import Critter from './Critter.jsx'
import { viewFor } from '../lib/agentView.js'
import { clean } from '../lib/format.js'

// The illustrated studio, full width. Bubbles and characters sit in two aligned
// rows so bubbles never overlap or clip. Pose shows each agent's real state.
export default function LoftScene({ sessions, onOpenReview }) {
  const visible = [...sessions]
    .filter(s => s.status !== 'gone home')
    .sort((a, b) => (b.waiting - a.waiting) || (a.status === 'working' ? -1 : 0))
    .slice(0, 10)
  const bubbleIds = new Set(visible.filter(s => s.waiting).slice(0, 5).map(s => s.id))

  return (
    <div className="loft-scene">
      <div className="loft-windows">
        {Array.from({ length: 14 }).map((_, i) => <span key={i} className="pane" />)}
        <div className="plant left">🪴</div>
        <div className="plant right">🪴</div>
      </div>

      <div className="loft-stage">
        <div className="bubble-row">
          {visible.map(s => (
            <div key={s.id} className="cell">
              {bubbleIds.has(s.id) ? (
                <button className="bubble" onClick={() => onOpenReview?.(s.id)} title="Open the review desk">
                  <div className="bubble-who">{s.name} asks</div>
                  <div className="bubble-text">{clean(s.summary) || 'Has something for you to look at.'}</div>
                  <span className="bubble-tail" />
                </button>
              ) : s.waiting ? <span className="mini-bubble" title="Waiting">•••</span> : null}
            </div>
          ))}
          <div className="cell" />
        </div>

        <div className="char-row">
          {visible.map(s => {
            const v = viewFor(s)
            return (
              <div key={s.id} className="cell">
                <Critter animal={v.animal} status={v.status} prop={v.prop}
                         name={s.name} size={128} label={`${s.name}, ${v.status.replace('_', ' ')}`} />
              </div>
            )
          })}
          <div className="cell you">
            <div className="you-desk" />
            <Critter animal="capybara" status="idle" prop="orange" name="You" size={128} />
          </div>
        </div>
      </div>
    </div>
  )
}
