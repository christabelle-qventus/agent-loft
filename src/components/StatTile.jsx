export default function StatTile({ label, value, sub, accent, title }) {
  return (
    <div className="card stat-tile" title={title}>
      <div className="eyebrow">{label}</div>
      <div className="serif stat-value" style={accent ? { color: 'var(--terracotta)' } : null}>{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}
