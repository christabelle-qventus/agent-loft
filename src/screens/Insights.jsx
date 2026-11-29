import StatTile from '../components/StatTile.jsx'
import { Heatmap, SpendBars, Timeline } from '../components/Charts.jsx'
import { money } from '../lib/format.js'

export default function Insights({ state }) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
  const totalOut = sessions.reduce((a, s) => a + (s.tokens?.out || 0), 0)
  const totalSpend = sessions.reduce((a, s) => a + s.costUsd, 0)
  const costPer = sessions.length ? totalSpend / sessions.length : 0

  return (
    <div className="shell">
      <div className="screen-head">
        <h1 className="serif">How the week went</h1>
        <p>How much your agents worked, and how well. Numbers in brackets are estimates until real quota data is connected.</p>
      </div>
      <div className="stat-row five">
        <StatTile label="Sessions" value={sessions.length} sub="across all rooms" />
        <StatTile label="First-pass" value="[91%]" sub="estimate" />
        <StatTile label="Questions to you" value={`[${state.totals.needsYou}]`} sub="waiting now" accent />
        <StatTile label="Cost / session" value={`[${money(costPer)}]`} sub="estimate" />
        <StatTile label="Output tokens" value={`[${(totalOut / 1e6).toFixed(1)}M]`} sub="this week" />
      </div>
      <div className="insights-grid">
        <Heatmap histogram={state.insights.hourHistogram} />
        <SpendBars spend={state.insights.spend} />
      </div>
      <Timeline sessions={sessions} />
    </div>
  )
}
