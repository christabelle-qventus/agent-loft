import Critter from '../components/Critter.jsx'
import { CREW } from '../config/roster.js'
import { titleCase } from '../lib/format.js'

const STATUSES = ['idle', 'working', 'thinking', 'running', 'needs_input', 'done', 'error', 'offline']

// A showcase of the whole cast and every status. Not in the main nav.
export default function Critters() {
  return (
    <div className="shell">
      <div className="screen-head">
        <h1 className="serif">The squishy crew</h1>
        <p>Glossy hand-outlined blob animals, each with its own shape and pose. Spine of the whole cast, plus every status on one agent.</p>
      </div>

      <div className="crew-grid">
        {CREW.map(c => (
          <div key={c.id} className="crew-card card">
            <Critter animal={c.animal} status="idle" prop={c.prop} size={128} />
            <div className="crew-name serif">{titleCase(c.id)}</div>
            <div className="crew-animal">the {c.animal}</div>
            <div className="crew-role">{c.role}</div>
          </div>
        ))}
      </div>

      <div className="screen-head" style={{ paddingTop: 32 }}>
        <h2 className="serif" style={{ fontSize: 28 }}>Eight statuses</h2>
        <p>Wick the fox through every state. The face and badge change with the work.</p>
      </div>
      <div className="status-grid">
        {STATUSES.map(st => (
          <div key={st} className="crew-card card">
            <Critter animal="fox" status={st} prop="pencil" size={120} />
            <div className="crew-name serif" style={{ fontSize: 16 }}>{st.replace('_', ' ')}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
