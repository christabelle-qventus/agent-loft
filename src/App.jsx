import Sidebar from './components/Sidebar.jsx'
import Toasts from './components/Toasts.jsx'
import { useLoftState } from './lib/useLoftState.js'
import { useHashRoute } from './lib/useHashRoute.js'
import Building from './screens/Building.jsx'
import Room from './screens/Room.jsx'
import Team from './screens/Team.jsx'
import WorkBoard from './screens/WorkBoard.jsx'
import Insights from './screens/Insights.jsx'
import Review from './screens/Review.jsx'
import Library from './screens/Library.jsx'
import Orbs from './screens/Orbs.jsx'
import Trophies from './screens/Trophies.jsx'
import Training from './screens/Training.jsx'

export default function App() {
  const { state, connected, error } = useLoftState()
  const route = useHashRoute()
  const base = route.split('/')[0]

  if (error && !state) {
    return (
      <div className="shell" style={{ paddingTop: 80 }}>
        <h1 className="serif">Agent HQ is waking up…</h1>
        <p style={{ color: 'var(--ink-soft)', marginTop: 10 }}>
          Can’t reach the watch server. Run <code>npm run serve</code> in another terminal,
          then this page will connect automatically. ({error})
        </p>
      </div>
    )
  }
  if (!state) return <div className="shell" style={{ paddingTop: 80 }}>Loading Agent HQ…</div>

  const screens = {
    building: <Building state={state} />,
    room: <Room state={state} route={route} />,
    team: <Team state={state} />,
    board: <WorkBoard state={state} />,
    insights: <Insights state={state} />,
    review: <Review state={state} route={route} />,
    library: <Library state={state} />,
    orbs: <Orbs />,
    trophies: <Trophies state={state} />,
    training: <Training state={state} />,
  }

  // Room view and the library are full-bleed with their own chrome.
  const fullBleed = base === 'library' || base === 'room'
  if (fullBleed) return <>{screens[base] || screens.building}<Toasts state={state} /></>
  return (
    <div className="app-shell">
      <Sidebar route={route} needsYou={state.totals.needsYou} connected={connected} />
      <div className="app-main">{screens[base] || screens.building}</div>
      <Toasts state={state} />
    </div>
  )
}
