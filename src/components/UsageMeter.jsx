import { money } from '../lib/format.js'

function Bar({ label, pct }) {
  const p = Math.max(0, Math.min(100, pct ?? 0))
  const color = p > 85 ? 'var(--terracotta)' : p > 60 ? '#b88a2f' : 'var(--accent)'
  return (
    <div className="usage-row">
      <div className="usage-label">{label}</div>
      <div className="usage-track"><div className="usage-fill" style={{ width: `${p}%`, background: color }} /></div>
      <div className="usage-pct">{pct == null ? '[—]' : `${Math.round(p)}%`}</div>
    </div>
  )
}

// Real quota bars when a statusline snapshot exists; otherwise a spend fallback.
export default function UsageMeter({ usage, spendUsd }) {
  if (usage && usage.source === 'snapshot') {
    return (
      <div className="card usage-card">
        <div className="eyebrow">Usage left</div>
        <Bar label="5-hour" pct={100 - (usage.fiveHourPct ?? 0)} />
        <Bar label="7-day" pct={100 - (usage.sevenDayPct ?? 0)} />
        <div className="usage-note">Live from your statusline.</div>
      </div>
    )
  }
  return (
    <div className="card usage-card">
      <div className="eyebrow">Spend today</div>
      <div className="serif" style={{ fontSize: 30, marginTop: 6 }}>[{money(spendUsd)}]</div>
      <div className="usage-note">
        Estimated from tokens. Turn on the statusline snapshot for a real quota meter.
      </div>
    </div>
  )
}
