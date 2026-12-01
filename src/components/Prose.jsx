// A tiny markdown-lite renderer: headings, bullet/numbered lists, bold, inline
// code, and paragraphs. Enough to make an agent's message read like a document
// instead of a wall of text. Not a full markdown parser by design.

// Order matters: links before emphasis so a URL's underscores aren't eaten by _em_.
// A string (not a shared regex): inline() recurses, so each call builds its own
// stateful matcher. Sharing one `g`-flagged regex across recursion loops forever.
const INLINE_SRC = '\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)|(https?:\\/\\/[^\\s)]+)|\\*\\*([^*]+)\\*\\*|`([^`]+)`|\\*([^*]+)\\*|_([^_]+)_'

function link(href, label, key) {
  return <a key={key} href={href} target="_blank" rel="noopener noreferrer">{label}</a>
}

function inline(text, keyBase) {
  const nodes = []
  const re = new RegExp(INLINE_SRC, 'g')
  let last = 0, m, i = 0
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const key = `${keyBase}-${i++}`
    if (m[1]) nodes.push(link(m[2], m[1], key))
    else if (m[3]) nodes.push(link(m[3], m[3].replace(/^https?:\/\//, ''), key))
    else if (m[4]) nodes.push(<strong key={key}>{inline(m[4], key)}</strong>)
    else if (m[5]) nodes.push(<code key={key}>{m[5]}</code>)
    else nodes.push(<em key={key}>{inline(m[6] || m[7], key)}</em>)
    last = re.lastIndex
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l)
const isTableSep = (l) => /^\s*\|?[\s:|-]+\|?\s*$/.test(l) && l.includes('-')
const cellsOf = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())

export default function Prose({ text }) {
  if (!text) return null
  const lines = String(text).split('\n')
  const blocks = []
  let list = null
  let para = [] // soft-wrapped lines joined into one paragraph
  const flushList = () => { if (list) { blocks.push({ type: 'ul', items: list }); list = null } }
  const flushPara = () => { if (para.length) { blocks.push({ type: 'p', text: para.join(' ') }); para = [] } }
  const flush = () => { flushPara(); flushList() }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+$/, '')

    // Fenced code block: ```lang ... ```
    const fence = line.match(/^\s*```(\w*)\s*$/)
    if (fence) {
      flush()
      const code = []
      i++
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) { code.push(lines[i]); i++ }
      blocks.push({ type: 'code', lang: fence[1], text: code.join('\n') })
      continue
    }

    if (!line.trim()) { flush(); continue } // blank line ends a paragraph

    // Table: a row, a separator, then body rows.
    if (isTableRow(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      flush()
      const header = cellsOf(line)
      const rows = []
      i += 2
      while (i < lines.length && isTableRow(lines[i])) { rows.push(cellsOf(lines[i])); i++ }
      i--
      blocks.push({ type: 'table', header, rows })
      continue
    }

    const h = line.match(/^(#{1,4})\s+(.*)/)
    if (h) { flush(); blocks.push({ type: 'h', level: h[1].length, text: h[2] }); continue }
    const b = line.match(/^\s*[-*•]\s+(.*)/)
    if (b) { flushPara(); (list ||= []).push(b[1]); continue }
    const n = line.match(/^\s*\d+[.)]\s+(.*)/)
    if (n) { flushPara(); (list ||= []).push(n[1]); continue }
    // plain line: accumulate into the current paragraph (soft wrap)
    flushList(); para.push(line)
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
        if (blk.type === 'code') {
          return <pre key={i} className="prose-code"><code>{blk.text}</code></pre>
        }
        if (blk.type === 'table') {
          return (
            <div key={i} className="table-wrap">
              <table>
                <thead><tr>{blk.header.map((c, j) => <th key={j}>{inline(c, `th${i}-${j}`)}</th>)}</tr></thead>
                <tbody>
                  {blk.rows.map((row, r) => (
                    <tr key={r}>{row.map((c, j) => <td key={j}>{inline(c, `td${i}-${r}-${j}`)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        return <p key={i}>{inline(blk.text, `p${i}`)}</p>
      })}
    </div>
  )
}
