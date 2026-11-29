// A little loft worker. Shirt color + style come from the session's branch.
// `bubble` (optional) renders a thought bubble above the head.
export default function Character({ shirt, name, style = 'plain', standing = false, scale = 1.15, dim = false }) {
  const hex = shirt || '#6f7a4f'
  const w = 72 * scale
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: dim ? 0.55 : 1 }}>
      <svg width={w} height={w * 1.5} viewBox="0 0 72 108" fill="none" aria-hidden="true">
        {/* head */}
        <circle cx="36" cy="22" r="14" fill="#c98a5e" />
        <path d="M22 20c0-9 6-15 14-15s14 6 14 15c-4-4-9-5-14-5s-10 1-14 5Z" fill="#3a2d22" />
        {/* body / shirt */}
        <path d="M14 108c0-18 9-30 22-30s22 12 22 30H14Z" fill={hex} />
        {style === 'stripe' && (
          <path d="M14 96c6-2 42-2 44 0l-1 8c-8-2-34-2-42 0l-1-8Z" fill="rgba(255,255,255,0.28)" />
        )}
        {style === 'collar' && (
          <path d="M30 80l6 8 6-8-2-4h-8l-2 4Z" fill="rgba(255,255,255,0.35)" />
        )}
        {/* legs */}
        <rect x="28" y="98" width="7" height="10" rx="2" fill="#2d2620" />
        <rect x="38" y="98" width="7" height="10" rx="2" fill="#2d2620" />
      </svg>
      {name && (
        <div style={{
          marginTop: -6, background: '#26211c', color: '#fff', fontSize: 12,
          padding: '3px 10px', borderRadius: 999, maxWidth: 120,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>{name}</div>
      )}
    </div>
  )
}
