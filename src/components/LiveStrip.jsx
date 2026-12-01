// Shows sessions that are reporting a live statusline, rendered like the CLI
// status bar: model, effort, context fill, 7-day usage. Makes "what's running
// right now, and what's waiting on me" obvious at a glance.

function resetsIn(resetsAt) {
  if (!resetsAt) return null
  const ms = resetsAt * 1000 - Date.now()
  if (ms <= 0) return 'now'
  const h = Math.round(ms / 3.6e6)
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

function Meter({ pct, tone = 'ctx' }) {
  if (pct == null) return <span className="lv-dash">[·]</span>
  const p = Math.max(0, Math.min(100, pct))
  return (
    <span className="lv-meter">
      <span className="lv-track"><span className={`lv-fill ${tone}`} style={{ width: `${p}%` }} /></span>
      <span className="lv-pct">{Math.round(p)}%</span>
    </span>
  )
}

function Row({ s }) {
  const l = s.live
  const state = s.waiting ? 'ready' : s.status === 'working' ? 'running' : 'idle'
  const label = s.waiting ? 'Ready for you' : s.status === 'working' ? 'Running' : 'Idle'
  return (
    <div className="lv-row">
      <span className={`lv-state ${state}`}><span className="lv-pulse" />{label}</span>
      <span className="lv-name" style={{ color: s.shirt?.hex }}>⌥ {s.name}</span>
      <span className="lv-model">◆ {l.model || s.model || 'model'}{l.effort ? ` · ${l.effort}` : ''}</span>
      {l.fastMode && <span className="lv-fast" title="Fast mode: faster output at a higher rate">⚡ fast</span>}
      <span className="lv-group"><span className="lv-k">ctx</span><Meter pct={l.contextPct} tone="ctx" /></span>
      <span className="lv-group"><span className="lv-k">7d</span><Meter pct={l.sevenDayPct} tone="usage" /></span>
      {resetsIn(l.resetsAt) && <span className="lv-reset">resets {resetsIn(l.resetsAt)}</span>}
    </div>
  )
}

export default function LiveStrip({ sessions }) {
  const live = sessions.filter(s => s.live)
    .sort((a, b) => (b.waiting - a.waiting) || (b.live.at - a.live.at))
  if (!live.length) return null
  return (
    <div className="card live-strip">
      <div className="live-head">
        <span className="eyebrow">Live right now</span>
        <span className="live-sub">{live.length} {live.length === 1 ? 'session is' : 'sessions are'} reporting · from your statusline</span>
      </div>
      <div className="lv-rows">{live.map(s => <Row key={s.id} s={s} />)}</div>
    </div>
  )
}
