import { orbInner } from '../lib/orb.js'

// A glowing orb agent. `<Orb color status size name />`. Motion is CSS and
// respects reduced-motion.
export default function Orb({ color = '#8FD16A', status = 'idle', size = 96, name, label, hat = false }) {
  return (
    <svg className="orb" width={size} height={size} viewBox="0 0 120 120" role="img"
         aria-label={label || `${name || 'Agent'} orb, ${status.replace('_', ' ')}`}
         style={{ display: 'block', overflow: 'visible' }}
         dangerouslySetInnerHTML={{ __html: orbInner({ color, status, hat }) }} />
  )
}
