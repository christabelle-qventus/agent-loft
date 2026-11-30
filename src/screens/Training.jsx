import { useState } from 'react'
import Prose from '../components/Prose.jsx'

// The Training Ninja Room: read-only skills. Pick one to read its full card.
export default function Training({ state }) {
  const skills = state.skills || []
  const [sel, setSel] = useState(skills[0] || null)

  return (
    <div className="shell">
      <div className="screen-head">
        <h1 className="serif">🥷 Training Ninja Room</h1>
        <p>Every skill your agents can use. Read them here. No agents in this room.</p>
      </div>
      <div className="training-grid">
        <div className="skill-list">
          {skills.length === 0 && <div className="board-empty">No skills found.</div>}
          {skills.map(s => (
            <button key={s.id} className={`skill-row ${sel?.id === s.id ? 'on' : ''}`} onClick={() => setSel(s)}>
              <div className="skill-name serif">{s.name}</div>
              <div className="skill-desc">{s.description}</div>
            </button>
          ))}
        </div>
        <aside className="skill-reader card">
          {sel ? (
            <>
              <div className="eyebrow" style={{ color: 'var(--accent)' }}>Skill</div>
              <h2 className="serif skill-title">{sel.name}</h2>
              <p className="skill-reader-desc">{sel.description}</p>
              <div className="skill-body"><Prose text={sel.body} /></div>
            </>
          ) : <div className="board-empty">Pick a skill to read.</div>}
        </aside>
      </div>
    </div>
  )
}
