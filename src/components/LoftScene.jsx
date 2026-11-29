import Character from './Character.jsx'
import { clean } from '../lib/format.js'

// The illustrated studio. Bubbles and characters live in two separate rows with
// identical flex columns, so each bubble sits directly above its character and
// bubbles never overlap or get clipped.
export default function LoftScene({ sessions, onOpenReview }) {
  const visible = [...sessions]
    .filter(s => s.status !== 'gone home')
    .sort((a, b) => (b.waiting - a.waiting) || (a.status === 'working' ? -1 : 0))
    .slice(0, 6)
  // The first few waiting agents float a full bubble; the rest get a small dot.
  const bubbleIds = new Set(visible.filter(s => s.waiting).slice(0, 4).map(s => s.id))

  return (
    <div className="loft-scene card">
      <div className="loft-windows">
        {Array.from({ length: 11 }).map((_, i) => <span key={i} className="pane" />)}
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
          <div className="cell" />{/* aligns with You */}
        </div>

        <div className="char-row">
          {visible.map(s => (
            <div key={s.id} className="cell">
              <Character shirt={s.shirt?.hex} style={s.shirt?.style} name={s.name}
                         dim={s.status === 'at desk'} />
            </div>
          ))}
          <div className="cell you">
            <div className="you-desk" />
            <Character shirt="#4f5a63" name="You" style="collar" />
          </div>
        </div>
      </div>
    </div>
  )
}
