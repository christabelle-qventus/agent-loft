import { critterInner } from '../lib/critter.js'

// A squishy blob-animal. Pass animal/status/prop directly, with an optional
// name label. Gentle idle motion is CSS (respects reduced-motion).
export default function Critter({ animal, status = 'idle', prop, size = 120, name, label, showProp = true }) {
  const inner = critterInner({ animal, status, prop: showProp ? prop : undefined })
  return (
    <div className="critter" data-status={status}>
      <svg width={size} height={size * 1.05} viewBox="0 0 200 210" role="img"
           aria-label={label || `${animal}, ${status.replace('_', ' ')}`}
           dangerouslySetInnerHTML={{ __html: inner }} />
      {name && <span className="nametag">{name}</span>}
    </div>
  )
}
