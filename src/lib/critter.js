// Squishy blob-animal art: one glossy body (thick plum outline, top-light to
// cooler-bottom gradient), per-animal ears/features/props, and a face that
// changes with the 8 statuses. Self-contained SVG in the squishy-crew style.

const PLUM = '#3B2633'
let UID = 0

// --- per-animal palette + features ------------------------------------------
// top/bot: body gradient. belly: lighter front. parts return SVG fragments.
const ANIMALS = {
  fox:      { top: '#f6a95f', bot: '#d9733c', belly: '#fbe4cd', ears: 'point', ear: '#e07b3e', earIn: '#fbe4cd' },
  cat:      { top: '#aba4b2', bot: '#7c7684', belly: '#e9e5ee', ears: 'point', ear: '#7c7684', earIn: '#d7b7c4' },
  dog:      { top: '#d8b188', bot: '#a8825a', belly: '#f1e3cd', ears: 'floppy', ear: '#a8825a' },
  aussie:   { top: '#9aa6ad', bot: '#6a7076', belly: '#e9eceb', ears: 'point', ear: '#575d63', earIn: '#d7b7c4', hetero: true, patch: true },
  beaver:   { top: '#c79b6b', bot: '#99704a', belly: '#ead9c0', ears: 'round', ear: '#99704a', teeth: true },
  capybara: { top: '#caa379', bot: '#9c7850', belly: '#e9d7be', ears: 'roundS', ear: '#9c7850', snout: 'flat' },
  tiger:    { top: '#f1a85c', bot: '#d9803a', belly: '#fbe9cf', ears: 'round', ear: '#d9803a', stripes: true },
  rabbit:   { top: '#c9b2e6', bot: '#9a7fc0', belly: '#efe6f7', ears: 'long', ear: '#b89ddb', earIn: '#efe0f2' },
  owl:      { top: '#9fb6e0', bot: '#5f78b0', belly: '#dfe7f5', ears: 'tuft', ear: '#5f78b0', beak: 'small', brows: true },
  hedgehog: { top: '#e9d0a7', bot: '#c6a271', belly: '#f5ecda', spikes: '#9c7b4f' },
  tortoise: { top: '#8fc07b', bot: '#5f9458', belly: '#dfeccb', shell: true },
  frog:     { top: '#92cf71', bot: '#4f9e55', belly: '#e8f3cf', frogEyes: true, wide: true },
  bird:     { top: '#e07a6a', bot: '#c0564a', belly: '#f6d9cf', beak: 'big', comb: true, ears: 'none' },
  maltese:  { top: '#f4f0e9', bot: '#dcd5c9', belly: '#fcf9f3', ears: 'floppy', ear: '#e7dfd3' },
}
const FALLBACK = { top: '#bdb3a2', bot: '#8d8475', belly: '#e9e3d6', ears: 'round', ear: '#8d8475' }

// --- body + shading ----------------------------------------------------------
const BODY = 'M100 40 C150 38 172 76 172 116 C172 164 142 190 100 190 C58 190 28 164 28 116 C28 76 50 42 100 40 Z'

function earsBehind(a) {
  const o = `stroke="${PLUM}" stroke-width="6" stroke-linejoin="round"`
  switch (a.ears) {
    case 'point':
      return `<path d="M44 78 L30 34 L74 64 Z" fill="${a.ear}" ${o}/><path d="M156 78 L170 34 L126 64 Z" fill="${a.ear}" ${o}/>`
        + (a.earIn ? `<path d="M46 72 L38 46 L64 62 Z" fill="${a.earIn}"/><path d="M154 72 L162 46 L136 62 Z" fill="${a.earIn}"/>` : '')
    case 'round':
      return `<circle cx="48" cy="54" r="20" fill="${a.ear}" ${o}/><circle cx="152" cy="54" r="20" fill="${a.ear}" ${o}/>`
    case 'roundS':
      return `<circle cx="54" cy="56" r="13" fill="${a.ear}" ${o}/><circle cx="146" cy="56" r="13" fill="${a.ear}" ${o}/>`
    case 'long':
      return `<path d="M66 70 C58 24 70 6 80 8 C92 10 88 44 86 74 Z" fill="${a.ear}" ${o}/><path d="M134 70 C142 24 130 6 120 8 C108 10 112 44 114 74 Z" fill="${a.ear}" ${o}/>`
        + `<path d="M73 60 C70 34 76 20 80 22 C86 24 82 44 81 62 Z" fill="${a.earIn}"/><path d="M127 60 C130 34 124 20 120 22 C114 24 118 44 119 62 Z" fill="${a.earIn}"/>`
    case 'tuft':
      return `<path d="M50 60 L44 34 L72 56 Z" fill="${a.ear}" ${o}/><path d="M150 60 L156 34 L128 56 Z" fill="${a.ear}" ${o}/>`
    case 'floppy':
      return `<path d="M50 72 C24 70 18 112 34 140 C50 150 60 120 60 90 Z" fill="${a.ear}" ${o}/><path d="M150 72 C176 70 182 112 166 140 C150 150 140 120 140 90 Z" fill="${a.ear}" ${o}/>`
    default: return ''
  }
}

function spikesBehind(a) {
  if (!a.spikes) return ''
  const pts = []
  for (let i = 0; i <= 10; i++) {
    const ang = Math.PI * (0.08 + 0.84 * (i / 10))
    const cx = 100 - Math.cos(ang) * 78, cy = 116 - Math.sin(ang) * 86
    const tx = 100 - Math.cos(ang) * 104, ty = 116 - Math.sin(ang) * 112
    const w = 10
    pts.push(`<path d="M${cx - w} ${cy} L${tx} ${ty} L${cx + w} ${cy} Z" fill="${a.spikes}" stroke="${PLUM}" stroke-width="4" stroke-linejoin="round"/>`)
  }
  return pts.join('')
}

function features(a) {
  let s = ''
  if (a.shell) {
    s += `<path d="M46 150 C40 96 70 72 100 72 C130 72 160 96 154 150 Z" fill="#6ea35c" stroke="${PLUM}" stroke-width="6" stroke-linejoin="round"/>`
    s += `<g stroke="#4f8048" stroke-width="3" fill="none" opacity=".7"><path d="M100 78 V150 M66 120 H134 M74 96 L126 96"/></g>`
    s += `<circle cx="84" cy="110" r="4" fill="#e9b94a"/><circle cx="116" cy="110" r="4" fill="#e9b94a"/>`
  }
  if (a.stripes) s += `<g stroke="${a.bot}" stroke-width="7" stroke-linecap="round" opacity=".8"><path d="M58 78 q6 10 2 22 M142 78 q-6 10 -2 22 M40 110 q10 4 16 0 M160 110 q-10 4 -16 0"/></g>`
  if (a.patch) s += `<path d="M100 60 C74 60 60 86 62 118 C80 132 88 96 100 96 Z" fill="#5a6066" opacity=".55"/>`
  if (a.beak === 'big') s += `<path d="M86 118 L100 150 L114 118 Z" fill="#e8a53c" stroke="${PLUM}" stroke-width="5" stroke-linejoin="round"/>`
  if (a.beak === 'small') s += `<path d="M92 122 L100 136 L108 122 Z" fill="#e8a53c" stroke="${PLUM}" stroke-width="4" stroke-linejoin="round"/>`
  if (a.comb) s += `<path d="M100 40 q-8 -14 2 -18 q2 10 10 8 q-4 12 -12 10 Z" fill="#c0564a" stroke="${PLUM}" stroke-width="4" stroke-linejoin="round"/>`
  if (a.snout === 'flat') s += `<ellipse cx="100" cy="140" rx="30" ry="20" fill="${a.belly}"/><ellipse cx="100" cy="132" rx="11" ry="7" fill="#6b5240"/>`
  if (a.teeth) s += `<rect x="92" y="146" width="7" height="12" rx="2" fill="#fff" stroke="${PLUM}" stroke-width="2"/><rect x="101" y="146" width="7" height="12" rx="2" fill="#fff" stroke="${PLUM}" stroke-width="2"/>`
  return s
}

// --- faces -------------------------------------------------------------------
function eyes(status, a) {
  const W = '#fff', E = '#2a2230'
  const lx = a.frogEyes ? 72 : 78, rx = a.frogEyes ? 128 : 122, cy = a.frogEyes ? 70 : 104
  const bump = a.frogEyes ? `<circle cx="${lx}" cy="${cy}" r="22" fill="${a.top}" stroke="${PLUM}" stroke-width="6"/><circle cx="${rx}" cy="${cy}" r="22" fill="${a.top}" stroke="${PLUM}" stroke-width="6"/>` : ''
  const spark = (x, y) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#fff"/>`
  const open = (cx) => `<circle cx="${cx}" cy="${cy}" r="16" fill="${W}" stroke="${PLUM}" stroke-width="4"/><circle cx="${cx + 2}" cy="${cy + 3}" r="8" fill="${E}"/>${spark(cx + 5, cy - 1)}`
  const openHetero = (cx, c) => `<circle cx="${cx}" cy="${cy}" r="16" fill="${W}" stroke="${PLUM}" stroke-width="4"/><circle cx="${cx + 2}" cy="${cy + 3}" r="8" fill="${c}"/><circle cx="${cx + 2}" cy="${cy + 3}" r="3.5" fill="${E}"/>${spark(cx + 5, cy - 1)}`
  const down = (cx) => `<circle cx="${cx}" cy="${cy}" r="15" fill="${W}" stroke="${PLUM}" stroke-width="4"/><circle cx="${cx + 1}" cy="${cy + 6}" r="7.5" fill="${E}"/>`
  const up = (cx) => `<circle cx="${cx}" cy="${cy}" r="15" fill="${W}" stroke="${PLUM}" stroke-width="4"/><circle cx="${cx + 1}" cy="${cy - 5}" r="7.5" fill="${E}"/>`
  const happy = (cx) => `<path d="M${cx - 12} ${cy + 3} q12 -14 24 0" stroke="${PLUM}" stroke-width="5" fill="none" stroke-linecap="round"/>`
  const sleep = (cx) => `<path d="M${cx - 11} ${cy} q11 9 22 0" stroke="${PLUM}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  const spiral = (cx) => `<circle cx="${cx}" cy="${cy}" r="14" fill="${W}" stroke="${PLUM}" stroke-width="4"/><path d="M${cx} ${cy} m-7 0 a7 7 0 1 1 7 7" stroke="${E}" stroke-width="2.5" fill="none"/>`
  const brows = a.brows ? `<path d="M${lx - 14} ${cy - 20} l20 6 M${rx + 14} ${cy - 20} l-20 6" stroke="${PLUM}" stroke-width="4" stroke-linecap="round"/>` : ''
  let L, R
  switch (status) {
    case 'done': L = happy(lx); R = happy(rx); break
    case 'offline': L = sleep(lx); R = sleep(rx); break
    case 'working': case 'running': L = down(lx); R = down(rx); break
    case 'thinking': L = up(lx); R = up(rx); break
    case 'error': L = spiral(lx); R = spiral(rx); break
    default:
      if (a.hetero) { L = openHetero(lx, '#3f7fc0'); R = openHetero(rx, '#9a6a3a') }
      else { L = open(lx); R = open(rx) }
  }
  const focusBrows = (status === 'running' || status === 'working')
    ? `<path d="M${lx - 13} ${cy - 16} l18 5 M${rx + 13} ${cy - 16} l-18 5" stroke="${PLUM}" stroke-width="4" stroke-linecap="round"/>` : ''
  return bump + brows + L + R + focusBrows
}

function mouth(status) {
  const y = 138
  switch (status) {
    case 'done': return `<path d="M82 ${y - 2} Q100 ${y + 22} 118 ${y - 2} Z" fill="#b5463f" stroke="${PLUM}" stroke-width="4" stroke-linejoin="round"/><path d="M90 ${y + 4} q10 7 20 0" fill="#eb9a90"/>`
    case 'error': return `<path d="M86 ${y + 2} q7 -8 14 0 t14 0" stroke="${PLUM}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    case 'offline': return `<path d="M90 ${y + 2} q10 4 20 0" stroke="${PLUM}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    case 'working': case 'running': return `<path d="M90 ${y} q10 7 20 0" stroke="${PLUM}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    case 'thinking': return `<path d="M92 ${y + 2} h16" stroke="${PLUM}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    default: return `<path d="M86 ${y - 4} Q100 ${y + 10} 114 ${y - 4}" stroke="${PLUM}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  }
}

function statusExtras(status) {
  switch (status) {
    case 'needs_input':
      return `<circle cx="152" cy="50" r="14" fill="#c9774f" stroke="#fff" stroke-width="3"/><text x="152" y="56" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" font-family="Inter, sans-serif">!</text>`
    case 'thinking':
      return `<circle cx="150" cy="72" r="4" fill="${PLUM}"/><circle cx="162" cy="58" r="6" fill="${PLUM}"/><circle cx="178" cy="42" r="8" fill="${PLUM}"/>`
    case 'done':
      return `<g><circle cx="40" cy="48" r="4" fill="#c9774f"/><rect x="150" y="40" width="7" height="7" rx="1" fill="#2F5D46" transform="rotate(20 153 43)"/><circle cx="168" cy="70" r="4" fill="#e9b94a"/><rect x="36" y="80" width="6" height="6" rx="1" fill="#6b4f8a"/></g>`
    case 'error':
      return `<text x="150" y="60" font-size="22" font-weight="800" fill="#c9774f" font-family="Inter, sans-serif">?</text><path d="M154 70 q5 9 0 16 q-5 -7 0 -16" fill="#7fb8e0"/>`
    case 'offline':
      return `<text x="150" y="62" font-size="16" fill="${PLUM}" opacity=".55" font-family="Inter, sans-serif">z</text><text x="162" y="48" font-size="22" fill="${PLUM}" opacity=".55" font-family="Inter, sans-serif">z</text>`
    default: return ''
  }
}

// signature props (kept light; the most visible ones)
function propArt(prop) {
  switch (prop) {
    case 'medal': return `<circle cx="100" cy="162" r="11" fill="#e9b94a" stroke="${PLUM}" stroke-width="4"/><path d="M93 152 l-4 -10 m18 10 l4 -10" stroke="#c0564a" stroke-width="4"/>`
    case 'glasses': return `<g stroke="${PLUM}" stroke-width="4" fill="none"><circle cx="78" cy="104" r="19"/><circle cx="122" cy="104" r="19"/><path d="M97 104 h6"/></g>`
    case 'beret': return `<path d="M60 58 Q100 30 140 58 Q120 66 100 66 Q80 66 60 58 Z" fill="#6b4f8a" stroke="${PLUM}" stroke-width="5" stroke-linejoin="round"/><circle cx="100" cy="40" r="4" fill="#6b4f8a"/>`
    case 'coffee': return `<rect x="150" y="150" width="22" height="18" rx="3" fill="#fff" stroke="${PLUM}" stroke-width="4"/><path d="M172 154 q8 0 8 7 t-8 6" stroke="${PLUM}" stroke-width="4" fill="none"/>`
    case 'shield': return `<path d="M156 150 l16 -4 16 4 q0 20 -16 28 q-16 -8 -16 -28 Z" fill="#2F5D46" stroke="${PLUM}" stroke-width="4" stroke-linejoin="round"/><path d="M164 160 l6 6 10 -12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`
    case 'magnifier': return `<circle cx="160" cy="150" r="14" fill="none" stroke="${PLUM}" stroke-width="5"/><path d="M170 160 l14 14" stroke="${PLUM}" stroke-width="6" stroke-linecap="round"/>`
    case 'orange': return `<circle cx="100" cy="44" r="13" fill="#e88a3c" stroke="${PLUM}" stroke-width="4"/><path d="M100 31 q4 -6 10 -4" stroke="#4f8048" stroke-width="4" fill="none"/>`
    case 'envelope': return `<rect x="82" y="150" width="36" height="24" rx="3" fill="#fff" stroke="${PLUM}" stroke-width="4"/><path d="M82 152 l18 12 18 -12" stroke="${PLUM}" stroke-width="3" fill="none"/>`
    case 'bow': return `<path d="M100 44 l-14 -8 v16 Z M100 44 l14 -8 v16 Z" fill="#e58ab0" stroke="${PLUM}" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="44" r="4" fill="#d96a98"/>`
    case 'flag': return `<path d="M168 130 v40" stroke="${PLUM}" stroke-width="4"/><path d="M168 132 h22 l-6 8 6 8 h-22 Z" fill="#c0564a" stroke="${PLUM}" stroke-width="3" stroke-linejoin="round"/>`
    case 'pencil': return `<path d="M150 128 l20 -8 6 14 -20 8 Z" fill="#e9b94a" stroke="${PLUM}" stroke-width="3" stroke-linejoin="round"/>`
    case 'wrench': return `<path d="M156 150 l22 22 m-22 -22 a8 8 0 1 0 -2 2 Z" stroke="${PLUM}" stroke-width="6" fill="none" stroke-linecap="round"/>`
    default: return ''
  }
}

// --- assemble ---------------------------------------------------------------
export function critterInner({ animal = 'fox', status = 'idle', prop } = {}) {
  const a = ANIMALS[animal] || FALLBACK
  const gid = `g${UID++}`
  const faded = status === 'offline'
  return `
  <defs>
    <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${a.top}"/>
      <stop offset="0.62" stop-color="${a.bot}"/>
      <stop offset="1" stop-color="#cdbfd8"/>
    </linearGradient>
  </defs>
  <g opacity="${faded ? 0.55 : 1}">
    <ellipse cx="100" cy="196" rx="52" ry="9" fill="rgba(42,38,30,.16)"/>
    ${earsBehind(a)}
    ${spikesBehind(a)}
    <path d="${BODY}" fill="url(#${gid})" stroke="${PLUM}" stroke-width="6" stroke-linejoin="round"/>
    <ellipse cx="100" cy="150" rx="48" ry="42" fill="${a.belly}" opacity=".85"/>
    ${features(a)}
    <ellipse cx="74" cy="78" rx="15" ry="22" fill="#fff" opacity=".45" transform="rotate(-18 74 78)"/>
    <circle cx="120" cy="66" r="5" fill="#fff" opacity=".5"/>
    <ellipse cx="60" cy="130" rx="12" ry="8" fill="#ef9f9a" opacity=".5"/>
    <ellipse cx="140" cy="130" rx="12" ry="8" fill="#ef9f9a" opacity=".5"/>
    ${eyes(status, a)}
    ${mouth(status)}
    ${prop ? propArt(prop) : ''}
    ${statusExtras(status)}
  </g>`
}
