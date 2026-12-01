import { useState, useEffect, useRef } from 'react'
import Orb from '../components/Orb.jsx'
import Prose from '../components/Prose.jsx'
import Composer from '../components/Composer.jsx'
import { buildingView } from '../lib/agentView.js'
import RoomBanner from '../components/RoomBanner.jsx'
import { clean, relativeTime, titleCase } from '../lib/format.js'
import { moderate, supervise } from '../lib/api.js'

// A clear badge for whether the agent is running, waiting, idle or signed off.
// Computed from the real last-active time so it can never say "Running · 45 min".
function AgentStatus({ session }) {
  const ageMin = session.lastActiveAt ? (Date.now() - new Date(session.lastActiveAt).getTime()) / 60000 : Infinity
  const bg = session.bgAgents || 0
  const info = bg > 0 && ageMin < 60
    ? { label: `${bg} helper${bg > 1 ? 's' : ''} working backstage`, cls: 'as-bg', live: true }
    : session.waiting
      ? { label: 'Waiting on you', cls: 'as-wait', live: true }
      : ageMin < 3
        ? { label: 'Running', cls: 'as-run', live: true }
        : ageMin < 60
          ? { label: 'Idle', cls: 'as-idle', live: false }
          : { label: 'Signed off', cls: 'as-done', live: false }
  if (info.cls === 'as-run' || info.cls === 'as-bg') {
    return (
      <span className="agent-status-duo">
        <span className={`agent-status ${info.cls}`}>
          <span className="as-pulse" />{info.label}
          <span className="as-time">· {relativeTime(session.lastActiveAt)}</span>
        </span>
        <span className={`agent-status ${info.cls} as-track`} aria-hidden="true">
          <span className="as-sprint"><Orb color={session.shirt?.hex || '#2b6b48'} status="running" size={22} label="" /></span>
        </span>
      </span>
    )
  }
  return (
    <span className={`agent-status ${info.cls}`}>
      {info.live && <span className="as-pulse" />}
      {info.label}
      <span className="as-time">· {relativeTime(session.lastActiveAt)}</span>
    </span>
  )
}

// The agent's own task checklist (mirrored from ~/.claude/tasks), with a
// progress bar so you can see how far through the plan it is.
function Checklist({ session }) {
  const tasks = session.tasks || []
  if (!tasks.length) return null
  const done = tasks.filter(t => t.status === 'completed').length
  return (
    <div className="card rail-card">
      <div className="eyebrow">Checklist · {done}/{tasks.length} done</div>
      <div className="cl-bar"><span style={{ width: `${(done / tasks.length) * 100}%` }} /></div>
      {tasks.map(t => (
        <div key={t.id} className={`cl-item ${t.status}`}>
          <span className="cl-mark">{t.status === 'completed' ? '✓' : t.status === 'in_progress' ? '◐' : '○'}</span>
          <span className="cl-text">{t.subject}</span>
        </div>
      ))}
    </div>
  )
}

// The real recent conversation: agent turns + your replies, newest at the
// bottom, scrolling inside its own panel. Mirrors the live session.
function ConversationThread({ session }) {
  const threadRef = useRef(null)
  const turns = [
    ...(session.messages || []).map(m => ({ who: m.role, at: m.at, text: m.text })),
    ...(session.replies || []).map(r => ({ who: 'you', at: r.at, text: r.text, kind: r.kind, images: r.images, delivered: r.delivered })),
  ].sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0))

  // Scroll the thread to the latest, without moving the page.
  useEffect(() => { const el = threadRef.current; if (el) el.scrollTop = el.scrollHeight }, [turns.length])

  return (
    <div className="card convo-card">
      <div className="convo-thread" ref={threadRef}>
        {turns.length === 0 && <div className="board-empty">No recent messages captured for this session yet.</div>}
        {turns.map((t, i) => {
          const mine = t.who === 'user' || t.who === 'you'
          return (
            <div key={i} className={`turn ${mine ? 'mine' : 'theirs'}`}>
              <div className="turn-who">
                {t.who === 'assistant' ? session.name : t.who === 'you' ? 'you (from the loft)' : 'you'}
                {t.kind && t.kind !== 'reply' ? ` · ${t.kind}` : ''} · {relativeTime(t.at)}
                {t.who === 'you' && (t.delivered ? <span className="delivered">· delivered ✓</span> : <span className="pending">· waiting to deliver</span>)}
              </div>
              <div className="turn-body">
                {t.text && <Prose text={t.text} />}
                {t.images?.length > 0 && (
                  <div className="turn-images">
                    {t.images.map((img, j) => (
                      <a key={j} href={img.url} target="_blank" rel="noreferrer">
                        <img src={img.url} alt="pasted" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// The preview shows the full document (every captured turn), scrolled to the
// end so you scroll up to see earlier parts.
function PreviewDoc({ session, notes, active, setActive }) {
  const ref = useRef(null)
  const msgs = session.messages || []
  useEffect(() => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight }, [session.id, msgs.length])
  return (
    <div className="preview-body" ref={ref}>
      <div className="pin-rail">
        {notes.map(nt => (
          <button key={nt.n} className={`pin ${active === nt.n ? 'on' : ''}`} onClick={() => setActive(nt.n)}>{nt.n}</button>
        ))}
      </div>
      {session.artifactUrl ? (
        <a className="preview-link" href={session.artifactUrl} target="_blank" rel="noreferrer">
          Open the artifact ↗<div className="preview-link-sub">{session.artifactUrl}</div></a>
      ) : (
        <div className="preview-diff">
          <div className="serif preview-doc-title">{titleCase(session.worktree)}</div>
          {msgs.length ? msgs.map((m, i) => (
            <div key={i} className={`doc-turn ${m.role}`}>
              <div className="doc-role">{m.role === 'assistant' ? session.name : 'you'}</div>
              <Prose text={m.text} />
            </div>
          )) : session.preview ? <Prose text={session.preview} />
            : <p style={{ color: 'var(--ink-soft)' }}>Work in progress on this branch.</p>}
        </div>
      )}
    </div>
  )
}

// Persistent respond box at the bottom of the review panel, on every tab.
function BottomComposer({ session }) {
  return (
    <div className="review-composer">
      <Composer sessionId={session.id} placeholder={`Respond to ${session.name}…`} />
    </div>
  )
}

// Pull the session + its desk out of state by id.
function findSession(state, id) {
  for (const room of state.rooms) {
    for (const desk of room.desks) {
      const s = desk.sessions.find(x => x.id === id)
      if (s) return { session: s, desk, room }
    }
  }
  return null
}

export default function Review({ state, route }) {
  const id = route.split('/')[1]
  const waiting = state.rooms.flatMap(r => r.desks).flatMap(d => d.sessions).filter(s => s.waiting)
  const found = id ? findSession(state, id) : null
  const pick = found || (waiting[0] && findSession(state, waiting[0].id))

  if (!pick) {
    return (
      <div className="shell">
        <div className="screen-head"><h1 className="serif">Review desk</h1>
          <p>No agent is waiting for review right now. When one pauses with something for you, it lands here.</p></div>
      </div>
    )
  }
  const { session, desk } = pick
  const notes = buildNotes(session)
  const vroom = buildingView(state).find(r => r.agents.some(a => a.session.id === session.id))
  const vagent = vroom?.agents.find(a => a.session.id === session.id)
  return <ReviewBody session={session} desk={desk} notes={notes} vroom={vroom} vagent={vagent}
                     others={waiting.filter(s => s.id !== session.id)} />
}

// Derive "pins" / notes from the session summary sentences (labeled inferred).
function buildNotes(session) {
  const text = clean(session.summary)
  const parts = text.split(/(?<=[.?!])\s+/).filter(p => p.length > 12).slice(0, 3)
  if (!parts.length) return [{ n: 1, text: 'Brought this over for your review.', inferred: true }]
  return parts.map((p, i) => ({ n: i + 1, text: p, inferred: true }))
}

function ReviewBody({ session, desk, notes, vroom, vagent, others }) {
  const [tab, setTab] = useState('conversation')
  const [active, setActive] = useState(null)
  const [banner, setBanner] = useState(null)

  return (
    <div className="shell review">
      {vroom && vagent && <RoomBanner room={vroom} focus={vagent} />}

      <div className="review-grid">
        <div className="review-main">
          <div className="review-head">
            <div>
              <div className="eyebrow" style={{ color: 'var(--accent)' }}>
                {session.artifactUrl ? 'Claude artifact' : 'Worktree diff'} · version {desk.versions} of {desk.versions}
              </div>
              <h1 className="serif" style={{ fontSize: 30, marginTop: 4, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                {titleCase(session.worktree)}
                <AgentStatus session={session} />
              </h1>
            </div>
            <div className="seg">
              <button className={tab === 'conversation' ? 'on' : ''} onClick={() => setTab('conversation')}>Conversation</button>
              <button className={tab === 'preview' ? 'on' : ''} onClick={() => setTab('preview')}>Preview</button>
              <button className={tab === 'changed' ? 'on' : ''} onClick={() => setTab('changed')}>What changed</button>
            </div>
          </div>

          <div className="review-stage">
          {tab === 'conversation' ? (
            <ConversationThread session={session} />
          ) : tab === 'preview' ? (
            <div className="card preview-frame">
              <div className="browser-bar">
                <span className="dot home" /><span className="dot home" /><span className="dot home" />
                <span className="url">{session.artifactUrl || `${session.branch || 'local'} · uncommitted work`}</span>
                <span className="private">{session.artifactUrl ? 'Private' : 'Local'}</span>
              </div>
              <PreviewDoc session={session} notes={notes} active={active} setActive={setActive} />
            </div>
          ) : (
            <div className="card changed-card">
              {desk.diff ? (
                <div className="changed-grid">
                  <div><div className="eyebrow">Lines added</div><div className="serif big">+{desk.diff.added}</div></div>
                  <div><div className="eyebrow">Files changed</div><div className="serif big">{desk.diff.changed}</div></div>
                  <div><div className="eyebrow">Lines removed</div><div className="serif big">−{desk.diff.removed}</div></div>
                </div>
              ) : <div className="board-empty">No diff available (branch may be at base, or git is unavailable).</div>}
              <div className="changed-note">Compared against <strong>{desk.branch ? `${desk.branch}` : 'base'}</strong> via git. These are real line counts.</div>
            </div>
          )}
          </div>
          <BottomComposer session={session} />
        </div>

        {/* right rail */}
        <aside className="review-rail">
          <div className="card rail-card">
            <div className="rail-agent">
              <span className="avatar" style={{ background: session.shirt?.hex }}>{session.name?.[0]?.toUpperCase()}</span>
              <div><strong>{session.name}’s notes</strong>
                <div className="rail-sub">{session.waiting ? 'waiting on you' : 'last active'} {relativeTime(session.lastActiveAt)} · {session.model || 'model n/a'}{session.live?.fastMode ? ' · ⚡ fast' : ''}</div></div>
            </div>
            {notes.map(nt => (
              <div key={nt.n} className={`note ${active === nt.n ? 'on' : ''}`} onMouseEnter={() => setActive(nt.n)}>
                <span className="note-n">{nt.n}</span>
                <span>{nt.text} {nt.inferred && <em className="inferred">inferred</em>}</span>
              </div>
            ))}
          </div>

          <Checklist session={session} />

          <div className="card rail-card">
            <div className="eyebrow">Housekeeping</div>
            <div className="review-actions">
              <button className="btn-plain" disabled={!session.waiting} title="Quiet the attention flag until this agent acts again"
                onClick={async () => {
                  try { await moderate(session.id, 'dismiss'); setBanner({ kind: 'ok', text: 'Disregarded. It will only flag you again after new activity.' }) }
                  catch (e) { setBanner({ kind: 'back', text: 'Could not dismiss: ' + e.message }) }
                }}>Disregard</button>
              <button className="btn-plain danger" title="Remove this agent from the dashboard (the session itself is not deleted)"
                onClick={async () => {
                  if (!window.confirm(`Remove ${session.name} from the dashboard? The underlying Claude session is kept on disk.`)) return
                  try { await moderate(session.id, 'hide'); window.location.hash = '#/building' }
                  catch (e) { setBanner({ kind: 'back', text: 'Could not remove: ' + e.message }) }
                }}>Remove agent</button>
              <button className="btn-plain" title="The supervisor wears the crown and the crew huddles around them"
                onClick={async () => {
                  try {
                    await supervise(session.name, !session.supervisor)
                    setBanner({ kind: 'ok', text: session.supervisor ? 'Crown handed back.' : `${session.name} is now the supervisor.` })
                  } catch (e) { setBanner({ kind: 'back', text: 'Could not update: ' + e.message }) }
                }}>{session.supervisor ? 'Remove supervisor' : 'Make supervisor'}</button>
            </div>
            {banner && <div className={`banner ${banner.kind}`}>{banner.text}</div>}
          </div>

          {others.length > 0 && (
            <div className="card rail-card">
              <div className="eyebrow">Also waiting for review</div>
              {others.slice(0, 5).map(s => (
                <a key={s.id} className="other-row" href={`#/review/${s.id}`}>
                  <span className="dot waiting" style={{ background: s.shirt?.hex }} />
                  <strong>{s.name}</strong>
                  <span className="other-what">{clean(s.summary)?.slice(0, 32) || s.branch}</span>
                </a>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
