import { useState } from 'react'
import Orb from './Orb.jsx'
import { moderate } from '../lib/api.js'
import { relativeTime } from '../lib/format.js'

const STATUS_LABEL = {
  needs_you: 'needs you', running: 'working', idle: 'idle', offline: 'sleeping',
}

// Modal to remove several agents at once. Sleeping (offline) agents start
// selected, since those are the usual ones to tidy away. Removing hides them
// from the dashboard; the Claude session on disk is untouched.
export default function LeavePicker({ agents, onClose }) {
  const sorted = [...agents].sort((a, b) =>
    (b.session.lastActiveAt || '').localeCompare(a.session.lastActiveAt || ''))
  const [picked, setPicked] = useState(() =>
    new Set(sorted.filter(a => a.status === 'offline').map(a => a.session.id)))
  const [busy, setBusy] = useState(false)

  const toggle = (id) => setPicked(p => {
    const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n
  })
  const selectSleeping = () => setPicked(new Set(sorted.filter(a => a.status === 'offline').map(a => a.session.id)))
  const clear = () => setPicked(new Set())

  const remove = async () => {
    if (!picked.size || busy) return
    setBusy(true)
    try {
      await Promise.all([...picked].map(id => moderate(id, 'hide')))
      onClose()
    } finally { setBusy(false) }
  }

  const sleeping = sorted.filter(a => a.status === 'offline').length
  return (
    <div className="lp-overlay" onClick={onClose}>
      <div className="lp-modal card" onClick={e => e.stopPropagation()}>
        <div className="lp-head">
          <div>
            <h2 className="serif">Choose agents to leave</h2>
            <p>Removing takes them off the dashboard. The Claude session on disk is kept.</p>
          </div>
          <button className="lp-x" onClick={onClose}>×</button>
        </div>

        <div className="lp-tools">
          <button className="btn-plain" onClick={selectSleeping} disabled={!sleeping}>Select sleeping ({sleeping})</button>
          <button className="btn-plain" onClick={clear} disabled={!picked.size}>Clear</button>
        </div>

        <div className="lp-list">
          {sorted.length === 0 && <div className="board-empty">No agents on the dashboard.</div>}
          {sorted.map(a => (
            <label key={a.session.id} className={`lp-row ${picked.has(a.session.id) ? 'on' : ''}`}>
              <input type="checkbox" checked={picked.has(a.session.id)} onChange={() => toggle(a.session.id)} />
              <Orb color={a.color} status={a.status === 'offline' ? 'offline' : a.status} size={30} name={a.name} />
              <span className="lp-name">{a.name} <span className="lp-wt">{a.session.worktree}</span></span>
              <span className={`lp-status s-${a.status}`}>{STATUS_LABEL[a.status] || a.status}</span>
              <span className="lp-time">{relativeTime(a.session.lastActiveAt)}</span>
            </label>
          ))}
        </div>

        <div className="lp-foot">
          <button className="btn-plain" onClick={onClose}>Cancel</button>
          <button className="btn-plain danger" onClick={remove} disabled={!picked.size || busy}>
            {busy ? 'Removing…' : `Remove ${picked.size || ''} ${picked.size === 1 ? 'agent' : 'agents'}`.trim()}
          </button>
        </div>
      </div>
    </div>
  )
}
