import Sprout from './Sprout.jsx'

const TABS = [
  { id: 'building', label: 'Building' },
  { id: 'team', label: 'Team' },
  { id: 'board', label: 'Work board' },
  { id: 'insights', label: 'Insights' },
  { id: 'review', label: 'Review' },
]

// Sub-label under "Agent HQ" per screen.
const SUBS = {
  building: 'The Building',
  team: 'Team',
  board: 'Work board | this week',
  insights: 'Insights | last 7 days',
  review: 'Review desk',
  library: 'Memory and skills',
}

export default function Nav({ route, needsYou = 0, connected }) {
  const base = route.split('/')[0]
  return (
    <nav className="nav">
      <div className="nav-inner">
        <a className="brand" href="#/building">
          <Sprout />
          <div>
            <div className="serif name">Agent HQ</div>
            <div className="sub">{SUBS[base] || 'The Loft'}</div>
          </div>
        </a>
        <div className="tabs">
          {TABS.map(t => (
            <a key={t.id} href={`#/${t.id}`}
               className={`tab ${base === t.id ? 'active' : ''}`}>
              {t.label}
              {t.id === 'review' && needsYou > 0 && <span className="badge">{needsYou}</span>}
            </a>
          ))}
          <span className="conn" title={connected ? 'Live' : 'Reconnecting'} style={{ marginLeft: 10 }}>
            <span className={`dot ${connected ? 'working' : 'home'}`} />
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>
      </div>
    </nav>
  )
}
