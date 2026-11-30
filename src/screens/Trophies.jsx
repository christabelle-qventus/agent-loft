import Orb from '../components/Orb.jsx'
import { viewFor } from '../lib/agentView.js'
import { kTokens, money } from '../lib/format.js'

// A light trophy shelf: who shipped the most this week, by output tokens. Real
// data, bracketed where estimated.
export default function Trophies({ state }) {
  const sessions = state.rooms.flatMap(r => r.desks.flatMap(d => d.sessions))
  const ranked = [...sessions].sort((a, b) => (b.tokens?.out || 0) - (a.tokens?.out || 0)).slice(0, 9)
  const medals = ['🥇', '🥈', '🥉']

  return (
    <div className="shell">
      <div className="screen-head">
        <h1 className="serif">Trophies</h1>
        <p>Who did the most this week. Ranked by output, with an estimated cost beside it.</p>
      </div>
      <div className="trophy-grid">
        {ranked.map((s, i) => {
          const v = viewFor(s)
          return (
            <div key={s.id} className="card trophy-card">
              <div className="trophy-rank">{medals[i] || `#${i + 1}`}</div>
              <Orb color={v.color} status={i === 0 ? 'done' : 'idle'} size={84} name={v.name} />
              <div className="serif trophy-name">{v.name}</div>
              <div className="trophy-session">{s.worktree}</div>
              <div className="trophy-stats">
                <span>[{kTokens(s.tokens?.out)}] out</span>
                <span>[{money(s.costUsd)}]</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
