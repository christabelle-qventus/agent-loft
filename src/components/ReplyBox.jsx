import { useState } from 'react'
import { relativeTime } from '../lib/format.js'

async function postReply(sessionId, text, kind) {
  const res = await fetch('/api/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, text, kind }),
  })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`)
  return res.json()
}

// A reply thread + composer. Replies persist server-side, drop into the
// worktree as LOFT-INBOX.md, and sync to every open tab over SSE.
export default function ReplyBox({ session, compact = false }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState(null)
  const replies = session.replies || []

  const send = async () => {
    if (!text.trim() || sending) return
    setSending(true); setErr(null)
    try { await postReply(session.id, text, 'reply'); setText('') }
    catch (e) { setErr(e.message) }
    finally { setSending(false) }
  }

  return (
    <div className={`replybox ${compact ? 'compact' : ''}`}>
      {replies.length > 0 && (
        <div className="reply-thread">
          {replies.map((r, i) => (
            <div key={i} className={`reply ${r.kind !== 'reply' ? 'reply-action' : ''}`}>
              <div className="reply-text">{r.text}</div>
              <div className="reply-meta">you · {relativeTime(r.at)}{r.kind !== 'reply' ? ` · ${r.kind}` : ''}</div>
            </div>
          ))}
        </div>
      )}
      <textarea className="notes-box" placeholder={`Reply to ${session.name}…`}
                value={text} onChange={e => setText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send() }} />
      <div className="reply-actions-row">
        <span className="reply-hint">Saved + dropped into the worktree · ⌘⏎ to send</span>
        <button className="btn-dark reply-send" onClick={send} disabled={sending || !text.trim()}>
          {sending ? 'Sending…' : 'Send'}
        </button>
      </div>
      {err && <div className="banner back" style={{ marginTop: 8 }}>Couldn’t send: {err}</div>}
    </div>
  )
}

export { postReply }
