import { useState } from 'react'
import Prose from '../components/Prose.jsx'

const SOURCES = {
  repo: { label: 'Your repo', cls: 'src-repo' },
  user: { label: 'Your skills', cls: 'src-user' },
  plugin: { label: 'Plugin', cls: 'src-plugin' },
}
const FILTERS = [{ id: 'all', label: 'All' }, { id: 'repo', label: 'Your repo' }, { id: 'user', label: 'Yours' }, { id: 'plugin', label: 'Plugins' }]

// The Training Ninja Room: a dojo of read-only skills. No agents here.
export default function Training({ state }) {
  const skills = state.skills || []
  const [filter, setFilter] = useState('all')
  const [selId, setSelId] = useState(skills[0]?.id)
  const shown = skills.filter(s => filter === 'all' || s.source === filter)
  const sel = skills.find(s => s.id === selId) || shown[0] || null
  const repoCount = skills.filter(s => s.source === 'repo').length

  return (
    <div className="shell training-room">
      <div className="dojo-banner">
        <div className="dojo-emoji">🥷</div>
        <div>
          <h1 className="serif">Training Ninja Room</h1>
          <p>{skills.length} skills in the dojo{repoCount ? `, ${repoCount} from your repos` : ''}. Read any scroll. No agents train here.</p>
        </div>
      </div>

      <div className="room-filters" style={{ marginTop: 18 }}>
        {FILTERS.map(f => {
          const n = f.id === 'all' ? skills.length : skills.filter(s => s.source === f.id).length
          return <button key={f.id} className={`chip ${filter === f.id ? 'chip-on' : ''}`} onClick={() => setFilter(f.id)}>{f.label} <span className="room-count">{n}</span></button>
        })}
      </div>

      <div className="training-grid">
        <div className="skill-list">
          {shown.length === 0 && <div className="board-empty">No skills here.</div>}
          {shown.map(s => (
            <button key={s.id} className={`skill-row ${sel?.id === s.id ? 'on' : ''}`} onClick={() => setSelId(s.id)}>
              <div className="skill-row-top">
                <span className="skill-name serif">{s.name}</span>
                {SOURCES[s.source] && <span className={`src-badge ${SOURCES[s.source].cls}`}>{SOURCES[s.source].label}</span>}
              </div>
              <div className="skill-desc">{s.description}</div>
            </button>
          ))}
        </div>
        <aside className="skill-reader card">
          {sel ? (
            <>
              <div className="skill-reader-head">
                <div className="eyebrow" style={{ color: 'var(--accent)' }}>Skill scroll</div>
                {SOURCES[sel.source] && <span className={`src-badge ${SOURCES[sel.source].cls}`}>{SOURCES[sel.source].label}</span>}
              </div>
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
