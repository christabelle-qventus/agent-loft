// Builds one connected little figure as an SVG string: head, neck, torso, arms,
// legs, feet. The pose drives arms/legs/face so the agent's state reads at a
// glance. Ported from the Character Studio artifact.

export const SKINS = ['#f0c29a', '#d59a68', '#a9744a', '#7a5230']
export const HAIRS = ['#2a211a', '#140f0b', '#6b4a2a', '#8a6a46', '#7a3b22', '#b7b2aa']

function fnv(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}
// Deterministic skin/hair so each agent looks consistent run to run.
export function featuresFor(seed) {
  const h = fnv(seed || 'x')
  return { skin: SKINS[h % SKINS.length], hair: HAIRS[(h >> 5) % HAIRS.length] }
}

// Map an agent status + waiting flag to a pose.
export function poseFor({ status, waiting, you }) {
  if (you) return 'idle'
  if (waiting) return 'wait'
  if (status === 'working') return 'working'
  if (status === 'at desk') return 'coffee'
  return 'away'
}

function legs(pose) {
  const pants = '#2f2820', shoe = '#1b1712'
  if (pose === 'walk') return `
    <rect x="46" y="118" width="10" height="38" rx="5" fill="${pants}" transform="rotate(-12 51 120)"/>
    <rect x="64" y="118" width="10" height="38" rx="5" fill="${pants}" transform="rotate(12 69 120)"/>
    <ellipse cx="42" cy="156" rx="9" ry="4.5" fill="${shoe}"/><ellipse cx="80" cy="156" rx="9" ry="4.5" fill="${shoe}"/>`
  if (pose === 'idle' || pose === 'away') return `
    <rect x="49" y="118" width="10" height="40" rx="5" fill="${pants}"/>
    <rect x="61" y="118" width="10" height="40" rx="5" fill="${pants}"/>
    <ellipse cx="52" cy="159" rx="9" ry="4.5" fill="${shoe}"/><ellipse cx="68" cy="159" rx="9" ry="4.5" fill="${shoe}"/>`
  return `
    <rect x="48" y="118" width="10" height="40" rx="5" fill="${pants}"/>
    <rect x="62" y="118" width="10" height="40" rx="5" fill="${pants}"/>
    <ellipse cx="51" cy="159" rx="9" ry="4.5" fill="${shoe}"/><ellipse cx="69" cy="159" rx="9" ry="4.5" fill="${shoe}"/>`
}

const hand = (x, y, skin) => `<circle cx="${x}" cy="${y}" r="6" fill="${skin}"/>`

function arms(pose, shirt, skin) {
  const S = (d) => `<path d="${d}" stroke="${shirt}" stroke-width="12" fill="none" stroke-linecap="round"/>`
  switch (pose) {
    case 'wait':
      return S('M44 80 Q34 98 40 112') + hand(40, 112, skin) + S('M76 80 Q90 64 86 44') + hand(86, 42, skin)
    case 'cheer':
      return S('M44 80 Q30 60 38 44') + hand(38, 42, skin) + S('M76 80 Q90 60 82 44') + hand(82, 42, skin)
    case 'think':
      return S('M44 80 Q34 100 42 114') + hand(42, 114, skin) + S('M76 80 Q84 70 66 58') + hand(63, 57, skin)
    case 'coffee':
      return S('M44 80 Q34 100 42 114') + hand(42, 114, skin) + S('M76 82 Q82 96 70 100') + hand(66, 101, skin) +
        `<rect x="56" y="96" width="14" height="12" rx="2" fill="#efe9dd" stroke="#8a7d68" stroke-width="2"/>` +
        `<path d="M70 99 q7 0 7 5 t-7 4" stroke="#8a7d68" stroke-width="2" fill="none"/>` +
        `<path d="M60 94 q1 -4 3 -6 M65 94 q1 -4 3 -6" stroke="#b7a98f" stroke-width="1.5" fill="none" opacity=".7"/>`
    case 'wave':
      return S('M44 80 Q34 100 42 114') + hand(42, 114, skin) + S('M76 80 Q92 66 88 48') + hand(88, 46, skin)
    case 'working':
      return S('M44 82 Q40 98 54 104') + hand(56, 105, skin) + S('M76 82 Q80 98 66 104') + hand(64, 105, skin)
    case 'walk':
      return S('M44 80 Q36 94 46 108') + hand(47, 109, skin) + S('M76 80 Q84 94 74 108') + hand(73, 109, skin)
    default:
      return S('M44 80 Q38 100 42 116') + hand(42, 116, skin) + S('M76 80 Q82 100 78 116') + hand(78, 116, skin)
  }
}

const hairTop = (c) => `<path d="M38 36 Q38 16 60 16 Q82 16 82 36 Q74 28 60 28 Q46 28 38 36 Z" fill="${c}"/>`

function face(pose) {
  const eye = '#2a241d'
  let eyes = `<circle cx="52" cy="40" r="2.4" fill="${eye}"/><circle cx="68" cy="40" r="2.4" fill="${eye}"/>`
  let mouth = `<path d="M54 48 Q60 52 66 48" stroke="${eye}" stroke-width="2" fill="none" stroke-linecap="round"/>`
  if (pose === 'away') {
    eyes = `<path d="M49 40 q3 2 6 0 M65 40 q3 2 6 0" stroke="${eye}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    mouth = `<path d="M56 49 q4 1 8 0" stroke="${eye}" stroke-width="2" fill="none" stroke-linecap="round"/>`
  }
  if (pose === 'cheer' || pose === 'wave') mouth = `<path d="M53 47 Q60 55 67 47" stroke="${eye}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
  const cheeks = `<circle cx="47" cy="46" r="4" fill="#e78a6a" opacity=".35"/><circle cx="73" cy="46" r="4" fill="#e78a6a" opacity=".35"/>`
  return cheeks + eyes + mouth
}

function accessory(acc, shirt) {
  switch (acc) {
    case 'glasses':
      return `<g stroke="#2a241d" stroke-width="2" fill="none"><circle cx="52" cy="40" r="7"/><circle cx="68" cy="40" r="7"/><path d="M59 40 h2"/><path d="M45 39 l-6 -2"/><path d="M75 39 l6 -2"/></g>`
    case 'headphones':
      return `<path d="M38 40 Q38 12 60 12 Q82 12 82 40" stroke="#2a241d" stroke-width="4" fill="none"/><rect x="33" y="36" width="10" height="16" rx="4" fill="#2a241d"/><rect x="77" y="36" width="10" height="16" rx="4" fill="#2a241d"/>`
    case 'laptop':
      return `<g transform="translate(60 108)"><rect x="-18" y="-4" width="36" height="22" rx="2" fill="#4a4036"/><rect x="-15" y="-1" width="30" height="16" rx="1" fill="#9fd3c2"/></g>`
    default: return ''
  }
}

// Returns the inner SVG markup (no <svg> wrapper) for composition flexibility.
export function figureInner({ shirt = '#6f7a4f', skin = SKINS[0], hair = HAIRS[0], pose = 'idle', acc = 'none' }) {
  const torso = `M38 76 Q38 64 50 62 L70 62 Q82 64 82 76 L80 118 Q80 124 73 124 L47 124 Q40 124 40 118 Z`
  const qmark = pose === 'wait'
    ? `<text x="90" y="30" font-size="22" font-weight="700" fill="${shirt}" font-family="Georgia, serif">?</text>` : ''
  return `
    <ellipse cx="60" cy="176" rx="30" ry="5" fill="rgba(0,0,0,.12)"/>
    ${legs(pose)}
    ${arms(pose, shirt, skin)}
    <path d="${torso}" fill="${shirt}"/>
    <path d="M53 118 h14" stroke="rgba(255,255,255,.18)" stroke-width="2"/>
    <rect x="54" y="56" width="12" height="14" rx="5" fill="${skin}"/>
    <circle cx="60" cy="40" r="22" fill="${skin}"/>
    ${hairTop(hair)}
    ${face(pose)}
    ${accessory(acc, shirt)}
    ${qmark}`
}
