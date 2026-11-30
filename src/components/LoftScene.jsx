import Character from './Character.jsx'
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
          {visible.map(s => (
            <div key={s.id} className="cell">
              <Character shirt={s.shirt?.hex} seed={s.id} name={s.name}
                         status={s.status} waiting={s.waiting} scale={0.86}
                         dim={s.status === 'at desk' && !s.waiting} />
            </div>
          ))}
          <div className="cell you">
            <div className="you-desk" />
            <Character shirt="#4f5a63" name="You" seed="you" you scale={0.86} />
          </div>
        </div>
      </div>
    </div>
  )
}
