import { useState } from 'react'
import Sprout from '../components/Sprout.jsx'
import { titleCase } from '../lib/format.js'

export default function Library({ state }) {
  const books = state.library
  const [sel, setSel] = useState(books[0] || null)

  // Lay books across three shelves.
  const shelves = [[], [], []]
  books.forEach((b, i) => shelves[i % 3].push(b))

  return (
    <div className="shell">
      <div className="nav"><div className="nav-inner">
        <a className="brand" href="#/loft"><Sprout /><div>
          <div className="serif name">Agent HQ</div><div className="sub">Memory and skills</div></div></a>
        <a className="chip" href="#/loft">Back to the Loft</a>
      </div></div>

      <div className="screen-head">
        <h1 className="serif">The Library Wall</h1>
        <p>Every book is something an agent has learned. Spine color shows what kind of knowledge it is.</p>
        <div className="lib-legend">
          {[['Feedback', '#6b4f8a'], ['Memory', '#2f5d4f'], ['Reference', '#6f7a4f'], ['Project', '#b5542f'], ['User', '#2f5d7a']].map(([l, c]) => (
            <span key={l} className="lib-legend-item"><span className="swatch" style={{ background: c }} />{l}</span>
          ))}
        </div>
      </div>

      <div className="library-grid">
        <div className="shelf-wall card">
          {shelves.map((shelf, si) => (
            <div key={si} className="shelf">
              <div className="shelf-books">
                {shelf.map(b => {
                  const h = 120 + (b.title.length % 5) * 16
                  return (
                    <button key={b.id} className={`book ${sel?.id === b.id ? 'on' : ''}`}
                            style={{ background: b.shirt?.hex, height: h }}
                            onClick={() => setSel(b)} title={b.title}>
                      <span className="book-title">{b.title}</span>
                    </button>
                  )
                })}
                {si === 1 && <span className="shelf-plant">🪴</span>}
                {si === 2 && <span className="shelf-plant">🌿</span>}
              </div>
              <div className="shelf-board" />
            </div>
          ))}
        </div>

        <aside className="library-detail">
          {sel && (
            <div className="card detail-card">
              <div className="eyebrow" style={{ color: 'var(--accent)' }}>Pulled from the shelf</div>
              <h2 className="serif" style={{ fontSize: 26, margin: '8px 0 10px' }}>{titleCase(sel.title)}</h2>
              <p style={{ color: 'var(--ink-soft)' }}>{sel.description || 'No description recorded.'}</p>
              <dl className="detail-rows">
                <div><dt>Kept by</dt><dd>{titleCase(sel.keptBy)}</dd></div>
                <div><dt>Written</dt><dd>[{new Date(sel.writtenAt).toLocaleDateString()}]</dd></div>
                <div><dt>Used in</dt><dd>[— tasks]</dd></div>
                <div><dt>Type</dt><dd>{sel.type}</dd></div>
              </dl>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
