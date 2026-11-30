import { relativeTime } from '../lib/format.js'
import Composer from './Composer.jsx'

async function postReply(sessionId, text, kind) {
  const res = await fetch('/api/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, text, kind }),
  })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`)
  return res.json()
}

// A reply thread + composer (text and pasted images). Replies persist, drop
// into the worktree, and sync to every open tab over SSE.
export default function ReplyBox({ session, compact = false }) {
  const replies = session.replies || []
  return (
    <div className={`replybox ${compact ? 'compact' : ''}`}>
      {replies.length > 0 && (
        <div className="reply-thread">
          {replies.map((r, i) => (
            <div key={i} className={`reply ${r.kind !== 'reply' ? 'reply-action' : ''}`}>
              {r.text && <div className="reply-text">{r.text}</div>}
              {r.images?.length > 0 && (
                <div className="turn-images">
                  {r.images.map((img, j) => <a key={j} href={img.url} target="_blank" rel="noreferrer"><img src={img.url} alt="pasted" /></a>)}
                </div>
              )}
              <div className="reply-meta">you · {relativeTime(r.at)}{r.kind !== 'reply' ? ` · ${r.kind}` : ''}</div>
            </div>
          ))}
        </div>
      )}
      <Composer sessionId={session.id} placeholder={`Reply to ${session.name}…`} />
    </div>
  )
}

export { postReply }
