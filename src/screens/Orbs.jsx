import Orb from '../components/Orb.jsx'
import agents from '../config/agents.json'

const STATUSES = ['idle', 'working', 'thinking', 'running', 'needs_you', 'done', 'error', 'offline']

// Showcase of the orb cast and every status. Not in the main nav.
export default function Orbs() {
  return (
    <div className="shell">
      <div className="screen-head">
        <h1 className="serif">The orb crew</h1>
        <p>Glowing spheres with cute faces. Colour comes from the agent, the face and motion from the status.</p>
      </div>

      <div className="orb-grid">
        {agents.map(a => (
          <div key={a.name} className="orb-card card">
            <Orb color={a.color} status="idle" size={104} name={a.name} />
            <div className="orb-name serif">{a.name}</div>
            <div className="orb-role">{a.role}</div>
          </div>
        ))}
      </div>

      <div className="screen-head" style={{ paddingTop: 30 }}>
        <h2 className="serif" style={{ fontSize: 28 }}>Eight statuses</h2>
        <p>Wick through every state.</p>
      </div>
      <div className="orb-status-grid" style={{ background: '#211c24', borderRadius: 24, padding: 24 }}>
        {STATUSES.map(st => (
          <div key={st} className="orb-status-card">
            <Orb color="#F08A4B" status={st} size={96} name="Wick" />
            <div className="orb-status-label">{st.replace('_', ' ')}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
