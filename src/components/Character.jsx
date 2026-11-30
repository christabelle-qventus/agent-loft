import { figureInner, featuresFor, poseFor } from '../lib/figure.js'

// A connected little agent. Pose comes from the session's status/waiting; skin
// and hair are derived deterministically from the seed so an agent looks the
// same each time. `pose` can be overridden directly (e.g. the Review strip).
export default function Character({
  shirt, name, seed, status, waiting, you = false, pose, acc = 'none', scale = 1, dim = false,
}) {
  const hex = shirt || '#6f7a4f'
  const { skin, hair } = featuresFor(seed || name || hex)
  const p = pose || poseFor({ status, waiting, you })
  const inner = figureInner({ shirt: hex, skin, hair, pose: p, acc: you ? 'laptop' : acc })
  return (
    <div className="figure" style={{ opacity: dim ? 0.6 : 1 }}>
      <svg width={120 * scale} height={184 * scale} viewBox="0 0 120 184" aria-hidden="true"
           dangerouslySetInnerHTML={{ __html: inner }} />
      {name && <span className="nametag">{name}</span>}
    </div>
  )
}
