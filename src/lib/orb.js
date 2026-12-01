// Glowing orb agents. One SVG generated from an agent colour + status, matching
// the reference orbs/*.svg: a soft outer glow, a glossy sphere, a cute face per
// status, blush, and status extras (dots, ring, sparkles, sweat, zzz, ! flag).

const DARK = '#2A1E28'
let UID = 0

const hexRgb = (h) => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) }
const toHex = (r, g, b) => '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')
const mix = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t) }
const lighten = (c, t) => mix(c, '#ffffff', t)
const accentOf = (c) => mix(c, DARK, 0.22)
const badgeOf = (c) => mix(c, DARK, 0.45)
const offlineOf = (c) => mix(c, '#9ea296', 0.62)

const BLUSH = `<ellipse cx="45" cy="68" rx="5.5" ry="3.2" fill="#FF7E9A" opacity=".55"/><ellipse cx="75" cy="68" rx="5.5" ry="3.2" fill="#FF7E9A" opacity=".55"/>`

// Face (eyes + mouth) per status, copied from the reference paths.
function face(status) {
  switch (status) {
    case 'working':
      return `<path d="M46 62 Q50 64 54 62 M66 62 Q70 64 74 62" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>${BLUSH}<path d="M57 71 h6" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    case 'thinking':
      return `<ellipse cx="52" cy="56" rx="3.4" ry="4.6" fill="${DARK}"/><ellipse cx="72" cy="56" rx="3.4" ry="4.6" fill="${DARK}"/><circle cx="53" cy="54" r="1.2" fill="#fff"/><circle cx="73" cy="54" r="1.2" fill="#fff"/>${BLUSH}<ellipse cx="62" cy="71" rx="2.6" ry="3" fill="${DARK}"/>`
    case 'running':
      return `<path d="M45 53 L54 56 M75 53 L66 56" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="61" rx="3.4" ry="4" fill="${DARK}"/><ellipse cx="70" cy="61" rx="3.4" ry="4" fill="${DARK}"/>${BLUSH}<path d="M56 71 h8" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    case 'done':
      return `<path d="M45 61 Q50 54 55 61 M65 61 Q70 54 75 61" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>${BLUSH}<path d="M52 67 Q60 78 68 67 Z" fill="${DARK}"/><path d="M56 71 Q60 74 64 71" fill="#FF8FA6"/>`
    case 'error':
      return `<path d="M46 55 l8 8 M54 55 l-8 8 M66 55 l8 8 M74 55 l-8 8" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>${BLUSH}<path d="M53 72 q2.5 -3 5 0 t5 0 t5 0" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    case 'offline':
      return `<path d="M46 60 Q50 63 54 60 M66 60 Q70 63 74 60" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M58 70 Q60 71.5 62 70" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    case 'needs_you':
      return `<ellipse cx="50" cy="59" rx="4.6" ry="6" fill="${DARK}"/><ellipse cx="70" cy="59" rx="4.6" ry="6" fill="${DARK}"/><circle cx="51.8" cy="56.5" r="1.9" fill="#fff"/><circle cx="71.8" cy="56.5" r="1.9" fill="#fff"/><circle cx="48.6" cy="61.5" r=".9" fill="#fff"/><circle cx="68.6" cy="61.5" r=".9" fill="#fff"/>${BLUSH}<path d="M54 68 Q60 76 66 68 Z" fill="${DARK}"/><path d="M57 71.5 Q60 73.5 63 71.5" fill="#FF8FA6"/>`
    default: // idle
      return `<g class="orb-blink"><ellipse cx="50" cy="60" rx="3.6" ry="5" fill="${DARK}"/><ellipse cx="70" cy="60" rx="3.6" ry="5" fill="${DARK}"/><circle cx="51.2" cy="58" r="1.3" fill="#fff"/><circle cx="71.2" cy="58" r="1.3" fill="#fff"/></g>${BLUSH}<path d="M55 69 Q60 73 65 69" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  }
}

// Status extras drawn outside the bouncing body group.
function extras(status, color) {
  const a = accentOf(color)
  switch (status) {
    case 'thinking':
      return `<g class="orb-dots"><circle cx="90" cy="28" r="3" fill="${a}"/><circle cx="99" cy="20" r="4" fill="${a}"/><circle cx="109" cy="10" r="5" fill="${a}"/></g>`
    case 'running':
      return `<circle cx="60" cy="60" r="40" fill="none" stroke="${a}" stroke-width="3" stroke-dasharray="40 210" stroke-linecap="round" class="orb-spin"/>`
    case 'done':
      return ['22 21', '100 25', '96 87', '18 83'].map((p, i) => {
        const [x, y] = p.split(' ').map(Number)
        return `<path d="M${x} ${y} L${x + 1.5} ${y + 3.5} L${x + 5} ${y + 5} L${x + 1.5} ${y + 6.5} L${x} ${y + 10} L${x - 1.5} ${y + 6.5} L${x - 5} ${y + 5} L${x - 1.5} ${y + 3.5}Z" fill="${i % 2 ? '#FFFFFF' : '#FFE58A'}" class="orb-twinkle"/>`
      }).join('')
    case 'error':
      return `<path d="M96 22 q-4 8 0 12 q4 -4 0 -12z" fill="#9CC6E0"/>`
    case 'offline':
      return `<text x="86" y="34" font-family="Inter,sans-serif" font-size="12" font-weight="700" fill="#8A8178" class="orb-zz">z</text><text x="96" y="22" font-family="Inter,sans-serif" font-size="16" font-weight="700" fill="#8A8178" class="orb-zz">z</text>`
    case 'needs_you': {
      const b = badgeOf(color)
      return `<g class="orb-bounce"><circle cx="96" cy="24" r="11" fill="#FFFFFF"/><rect x="94.5" y="16" width="3" height="10" rx="1.5" fill="${b}"/><circle cx="96" cy="30" r="1.8" fill="${b}"/></g>`
    }
    default: return ''
  }
}

const bodyClass = (s) => s === 'done' ? 'orb-hop' : s === 'error' ? 'orb-flicker' : s === 'offline' ? 'orb-doze' : s === 'needs_you' ? 'orb-pulse' : 'orb-bob'

// Coach kit for supervisor orbs: a sweatband and a whistle on a lanyard
// (the whistle swings; see .orb-coach-whistle in orb.css).
const COACH = `
  <path d="M33 50 Q60 33 87 50" fill="none" stroke="#E85D4A" stroke-width="7" stroke-linecap="round"/>
  <path d="M35 49 Q60 33.5 85 49" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
  <g class="orb-coach-whistle">
    <path d="M39 70 Q50 84 58 89 M81 70 Q70 84 62 89" fill="none" stroke="#B3402E" stroke-width="2.4" stroke-linecap="round"/>
    <g transform="rotate(-10 60 93)">
      <rect x="49" y="90" width="13" height="5.6" rx="2.4" fill="#D7DCE3" stroke="#5a616e" stroke-width="1.4"/>
      <circle cx="65.5" cy="95" r="5.6" fill="#D7DCE3" stroke="#5a616e" stroke-width="1.4"/>
      <circle cx="65.5" cy="95" r="1.7" fill="#5a616e"/>
      <path d="M51 91.4 L59 91.4" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
    </g>
  </g>`

// Full inner SVG (no <svg> wrapper) for an orb.
export function orbInner({ color = '#8FD16A', status = 'idle', hat = false } = {}) {
  const off = status === 'offline'
  const base = off ? offlineOf(color) : color
  const mid = off ? lighten(base, 0.45) : lighten(color, 0.5)
  const g = `g${UID++}`
  const glowClass = status === 'needs_you' ? 'orb-glowp' : 'orb-glow'
  return `
  <defs>
    <radialGradient id="glow${g}" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${base}" stop-opacity=".75"/>
      <stop offset=".55" stop-color="${base}" stop-opacity=".28"/>
      <stop offset="1" stop-color="${base}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ball${g}" cx="38%" cy="32%" r="70%">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset=".35" stop-color="${mid}"/>
      <stop offset="1" stop-color="${base}"/>
    </radialGradient>
  </defs>
  <g class="${bodyClass(status)}"${off ? ' opacity=".7"' : ''}>
    <circle cx="60" cy="60" r="56" fill="url(#glow${g})" class="${glowClass}"/>
    <circle cx="60" cy="62" r="32" fill="url(#ball${g})"/>
    <ellipse cx="49" cy="46" rx="10" ry="6" fill="#FFFFFF" opacity=".75" transform="rotate(-25 49 46)"/>
    ${face(status)}
    ${hat ? COACH : ''}
  </g>
  ${extras(status, color)}`
}
