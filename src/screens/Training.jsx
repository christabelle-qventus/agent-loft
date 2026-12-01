import { useState } from 'react'
import Prose from '../components/Prose.jsx'

// Belt rank by provenance: your repo skills are the house style (black),
// your personal skills brown, installed plugins white.
const BELTS = {
  repo: { label: 'Black belt', cls: 'belt-black' },
  user: { label: 'Brown belt', cls: 'belt-brown' },
  plugin: { label: 'White belt', cls: 'belt-white' },
}
const FILTERS = [{ id: 'all', label: 'All' }, { id: 'repo', label: 'Your repo' }, { id: 'user', label: 'Yours' }, { id: 'plugin', label: 'Plugins' }]

// The Dojo: a wall of skill scrolls. Read-only; no agents train here.
export default function Training({ state }) {
  const skills = state.skills || []
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [view, setView] = useState('wall')
  const [selId, setSelId] = useState(null)
  const q = query.trim().toLowerCase()
  const shown = skills.filter(s => (filter === 'all' || s.source === filter) &&
    (!q || `${s.name} ${s.description} ${s.body || ''}`.toLowerCase().includes(q)))
  const sel = skills.find(s => s.id === selId) || shown[0] || null
  const repoCount = skills.filter(s => s.source === 'repo').length
  const openScroll = (id) => { setSelId(id); setView('map') }

  return (
    <div className="shell training-room">
      <div className="dojo-hero">
        <div className="dojo-shoji" />
        <div className="dojo-moon" />
        <span className="dojo-lantern l1" /><span className="dojo-lantern l2" /><span className="dojo-lantern l3" />
        <span className="dojo-blind b1" /><span className="dojo-blind b2" />
        <div className="dojo-rail" />
        <div className="dojo-plaque">
          <div className="dojo-eyebrow">Training room</div>
          <h1 className="serif">The Dojo</h1>
          <p>{skills.length} skills on the wall{repoCount ? `, ${repoCount} from your repos` : ''}. Pick a scroll to study it.</p>
        </div>
      </div>

      <div className="sensei card">
        <span className="sensei-face" aria-hidden="true" />
        <div className="sensei-main">
          <div className="eyebrow">Ask the sensei</div>
          <input value={query} onChange={e => setQuery(e.target.value)}
                 placeholder="Describe what you are trying to do, like add a compliance check" />
        </div>
      </div>

      <div className="dojo-bar">
        <div className="room-filters">
          {FILTERS.map(f => {
            const n = f.id === 'all' ? skills.length : skills.filter(s => s.source === f.id).length
            return (
              <button key={f.id} className={`chip ${filter === f.id ? 'chip-on' : ''}`} onClick={() => setFilter(f.id)}>
                <i className={`belt-dot ${f.id === 'all' ? 'belt-black' : BELTS[f.id]?.cls || ''}`} />
                {f.label} <span className="room-count">{n}</span>
              </button>
            )
          })}
        </div>
        <div className="seg">
          <button className={view === 'wall' ? 'on' : ''} onClick={() => setView('wall')}>Scroll wall</button>
          <button className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}>Technique map</button>
        </div>
      </div>

      {view === 'wall' ? (
        <div className="scroll-wall">
          {shown.length === 0 && <div className="board-empty" style={{ color: '#d8cdb9' }}>The sensei knows no such technique.</div>}
          {shown.map(s => {
            const belt = BELTS[s.source] || BELTS.plugin
            return (
              <button key={s.id} className="dscroll" onClick={() => openScroll(s.id)} title={`Study ${s.name}`}>
                <span className="dscroll-rod" />
                <span className="dscroll-paper">
                  <span className={`dscroll-belt ${belt.cls}`}>{belt.label}</span>
                  <span className="dscroll-name serif">{s.name}</span>
                  <span className="dscroll-desc">{s.description || 'An unwritten technique.'}</span>
                  <span className="dscroll-seal">{(s.name[0] || '?').toUpperCase()}</span>
                </span>
                <span className="dscroll-rod bot" />
                <span className={`dscroll-tassel ${belt.cls}`} />
              </button>
            )
          })}
        </div>
      ) : (
        <div className="training-grid">
          <div className="skill-list">
            {shown.length === 0 && <div className="board-empty">No skills here.</div>}
            {shown.map(s => {
              const belt = BELTS[s.source] || BELTS.plugin
              return (
                <button key={s.id} className={`skill-row ${sel?.id === s.id ? 'on' : ''}`} onClick={() => setSelId(s.id)}>
                  <div className="skill-row-top">
                    <span className="skill-name serif">{s.name}</span>
                    <span className={`dscroll-belt ${belt.cls}`}>{belt.label}</span>
                  </div>
                  <div className="skill-desc">{s.description}</div>
                </button>
              )
            })}
          </div>
          <aside className="skill-reader card">
            {sel ? (
              <>
                <div className="skill-reader-head">
                  <div className="eyebrow" style={{ color: 'var(--accent)' }}>Skill scroll</div>
                  <span className={`dscroll-belt ${(BELTS[sel.source] || BELTS.plugin).cls}`}>{(BELTS[sel.source] || BELTS.plugin).label}</span>
                </div>
                <h2 className="serif skill-title">{sel.name}</h2>
                <p className="skill-reader-desc">{sel.description}</p>
                <div className="skill-body"><Prose text={sel.body} /></div>
              </>
            ) : <div className="board-empty">Pick a skill to read.</div>}
          </aside>
        </div>
      )}
    </div>
  )
}
