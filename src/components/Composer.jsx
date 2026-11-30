import { useComposer } from '../lib/useComposer.js'

// A reply box that accepts typed text and pasted or dropped images.
export default function Composer({ sessionId, placeholder = 'Reply…' }) {
  const c = useComposer(sessionId)
  return (
    <div className="composer" onDrop={c.onDrop} onDragOver={e => e.preventDefault()}>
      {c.images.length > 0 && (
        <div className="composer-thumbs">
          {c.images.map(img => (
            <div key={img.id} className="thumb">
              <img src={img.dataUrl} alt="pasted" />
              <button className="thumb-x" onClick={() => c.removeImage(img.id)} aria-label="Remove image">×</button>
            </div>
          ))}
        </div>
      )}
      <textarea className="notes-box" placeholder={placeholder} value={c.text}
                onChange={e => c.setText(e.target.value)} onPaste={c.onPaste}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); c.send() } }} />
      <div className="reply-actions-row">
        <span className="reply-hint">Enter to send · Shift+Enter for a new line · paste or drop an image</span>
        <button className="btn-dark reply-send" onClick={c.send}
                disabled={c.sending || (!c.text.trim() && c.images.length === 0)}>
          {c.sending ? 'Sending…' : 'Send'}
        </button>
      </div>
      {c.err && <div className="banner back" style={{ marginTop: 8 }}>Couldn’t send: {c.err}</div>}
    </div>
  )
}
