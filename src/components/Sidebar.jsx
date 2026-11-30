import Sprout from './Sprout.jsx'

const ICONS = {
  building: 'M3 10l7-6 7 6v8a1 1 0 0 1-1 1h-3v-5H7v5H4a1 1 0 0 1-1-1z',
  team: 'M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm9 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 17c0-2.5 2.5-4 5-4s5 1.5 5 4v1H2zm11 1v-1c0-1.4-.5-2.6-1.3-3.5 1-.3 2.1-.5 3.3-.5 2.5 0 5 1.5 5 4v1z',
  board: 'M4 3h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v4h3V5zm5 0v7h3V5zm-5 6v3h3v-3z',
  review: 'M4 3h12a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H8l-4 3v-3H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
  insights: 'M3 16V4h2v11h12v2H3zm4-3V8h2v5zm4 0V5h2v8zm4 0v-3h2v3z',
  trophies: 'M5 3h10v2h2v2a3 3 0 0 1-3 3h-.3A5 5 0 0 1 11 12.9V15h3v2H6v-2h3v-2.1A5 5 0 0 1 6.3 10H6a3 3 0 0 1-3-3V5h2zM5 7a1 1 0 0 0 1 1V5H5zm9 1a1 1 0 0 0 1-1V5h-1z',
}

const NAV = [
  { id: 'building', label: 'Building' },
  { id: 'team', label: 'Team' },
  { id: 'board', label: 'Work board' },
  { id: 'review', label: 'Review' },
  { id: 'insights', label: 'Insights' },
  { id: 'trophies', label: 'Trophies' },
]

export default function Sidebar({ route, needsYou = 0, connected }) {
  const base = route.split('/')[0]
  return (
    <aside className="sidebar">
      <a className="sb-brand" href="#/building">
        <Sprout />
        <div><div className="serif sb-name">Agent HQ</div></div>
      </a>
      <nav className="sb-nav">
        {NAV.map(n => (
          <a key={n.id} href={`#/${n.id}`} className={`sb-item ${base === n.id ? 'on' : ''}`}>
            <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><path d={ICONS[n.id]} fill="currentColor" /></svg>
            <span>{n.label}</span>
            {n.id === 'review' && needsYou > 0 && <span className="sb-badge">{needsYou}</span>}
          </a>
        ))}
      </nav>
      <div className="sb-foot">
        <span className="conn"><span className={`dot ${connected ? 'working' : 'home'}`} />{connected ? 'Live' : 'Offline'}</span>
      </div>
    </aside>
  )
}
