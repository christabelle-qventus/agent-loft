// A tiny markdown-lite renderer: headings, bullet/numbered lists, bold, inline
// code, and paragraphs. Enough to make an agent's message read like a document
// instead of a wall of text. Not a full markdown parser by design.

function inline(text, keyBase) {
  const nodes = []
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*|_([^_]+)_/g
  let last = 0, m, i = 0
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const key = `${keyBase}-${i++}`
    if (m[1]) nodes.push(<strong key={key}>{inline(m[1], key)}</strong>)
    else if (m[2]) nodes.push(<code key={key}>{m[2]}</code>)
    else nodes.push(<em key={key}>{inline(m[3] || m[4], key)}</em>)
    last = re.lastIndex
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export default function Prose({ text }) {
  if (!text) return null
  const lines = String(text).split('\n')
  const blocks = []
  let list = null
  const flush = () => { if (list) { blocks.push({ type: 'ul', items: list }); list = null } }

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '')
    if (!line.trim()) { flush(); continue }
    const h = line.match(/^(#{1,4})\s+(.*)/)
    if (h) { flush(); blocks.push({ type: 'h', level: h[1].length, text: h[2] }); continue }
    const b = line.match(/^\s*[-*•]\s+(.*)/)
    if (b) { (list ||= []).push(b[1]); continue }
    const n = line.match(/^\s*\d+[.)]\s+(.*)/)
    if (n) { (list ||= []).push(n[1]); continue }
    flush(); blocks.push({ type: 'p', text: line })
  }
  flush()

  return (
    <div className="prose">
      {blocks.map((blk, i) => {
        if (blk.type === 'h') {
          const H = `h${Math.min(blk.level + 1, 5)}`
          return <H key={i} className="serif">{inline(blk.text, `h${i}`)}</H>
        }
        if (blk.type === 'ul') {
          return <ul key={i}>{blk.items.map((it, j) => <li key={j}>{inline(it, `l${i}-${j}`)}</li>)}</ul>
        }
        return <p key={i}>{inline(blk.text, `p${i}`)}</p>
      })}
    </div>
  )
}
