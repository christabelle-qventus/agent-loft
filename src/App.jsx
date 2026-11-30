import Nav from './components/Nav.jsx'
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
  }

  const hideNav = base === 'library' || base === 'room'
  return (
    <>
      {!hideNav && <Nav route={route} needsYou={state.totals.needsYou} connected={connected} />}
      {screens[base] || screens.building}
    </>
  )
}
