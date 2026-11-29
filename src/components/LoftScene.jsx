import Character from './Character.jsx'
import { clean } from '../lib/format.js'

// The illustrated studio: a window band, a wood floor, two plants, a "You"
// desk, and a row of agent characters. A thought bubble floats over any
// `waiting` session; clicking it opens that session's Review desk.
export default function LoftScene({ sessions, onOpenReview }) {
  // Visible characters: working + waiting first, then at-desk; cap to keep tidy.
  const visible = [...sessions]
    .filter(s => s.status !== 'gone home')
    .sort((a, b) => (b.waiting - a.waiting) || (a.status === 'working' ? -1 : 0))
    .slice(0, 7)
  // Only the first few waiting agents float a bubble, so the scene stays legible;
  // the rest are visible in the In line queue.
  const bubbleIds = new Set(visible.filter(s => s.waiting).slice(0, 3).map(s => s.id))

  return (
    <div className="loft-scene card" style={{ overflow: 'hidden' }}>
      {/* windows */}
      <div className="loft-windows">
        {Array.from({ length: 11 }).map((_, i) => <span key={i} className="pane" />)}
        <div className="plant left">🪴</div>
        <div className="plant right">🪴</div>
      </div>
      {/* floor + characters */}
      <div className="loft-floor">
        <div className="loft-row">
          {visible.map((s, i) => {
            const text = clean(s.summary)
            return (
              <div key={s.id} className={`loft-slot ${bubbleIds.has(s.id) ? 'has-bubble' : ''}`}
                   style={{ '--lift': `${(i % 3) * 26}px` }}>
                {bubbleIds.has(s.id) && (
                  <button className="bubble" onClick={() => onOpenReview?.(s.id)} title="Open the review desk">
                    <div className="bubble-who">{s.name} asks</div>
                    <div className="bubble-text">{text
                      ? text.slice(0, 80) + (text.length > 80 ? '…' : '')
                      : 'Has something for you to look at.'}</div>
                    <span className="bubble-tail" />
                  </button>
                )}
                {s.waiting && !bubbleIds.has(s.id) && <span className="mini-bubble" title="Waiting">•••</span>}
                <Character shirt={s.shirt?.hex} style={s.shirt?.style} name={s.name}
                           dim={s.status === 'at desk'} />
              </div>
            )
          })}
          {/* You, at your desk */}
          <div className="loft-slot you">
            <div className="you-desk" />
            <Character shirt="#4f5a63" name="You" style="collar" />
          </div>
        </div>
      </div>
    </div>
  )
}
