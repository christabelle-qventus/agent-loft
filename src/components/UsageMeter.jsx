import { money } from '../lib/format.js'

// `remaining` is percent of quota left (null = unknown). Low left = alarm.
function Bar({ label, remaining }) {
  const known = remaining != null
  const p = known ? Math.max(0, Math.min(100, remaining)) : 0
  const color = p < 15 ? 'var(--terracotta)' : p < 40 ? '#b88a2f' : 'var(--accent)'
  return (
    <div className="usage-row">
      <div className="usage-label">{label}</div>
      <div className="usage-track">
        <div className="usage-fill" style={{ width: `${p}%`, background: known ? color : 'transparent' }} />
      </div>
      <div className="usage-pct">{known ? `${Math.round(p)}%` : '[—]'}</div>
    </div>
  )
}

// Real quota bars when a statusline snapshot exists; otherwise a spend fallback.
export default function UsageMeter({ usage, spendUsd }) {
  if (usage && usage.source === 'snapshot') {
    return (
      <div className="card usage-card">
        <div className="eyebrow">Usage left</div>
        <Bar label="5-hour" remaining={usage.fiveHourPct == null ? null : 100 - usage.fiveHourPct} />
        <Bar label="7-day" remaining={usage.sevenDayPct == null ? null : 100 - usage.sevenDayPct} />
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
