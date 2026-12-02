import Orb from './Orb.jsx'
import { clean, relativeTime } from '../lib/format.js'
import { moderate } from '../lib/api.js'

// Banner strip: the room scene, a frosted name chip, and an agent standing
// bottom-right with their message. With `focus` (the review page) that agent
// is the spotlight; otherwise the first waiting one. "Later" quiets the flag.
export default function RoomBanner({ room, focus }) {
  const waiting = focus
    ? (focus.status === 'needs_you' ? focus : null)
    : room.agents.find(a => a.status === 'needs_you')
  const star = focus || waiting || room.agents.find(a => !a.small) || room.agents[0]
  const speaker = focus || waiting
  return (
    <div className="room-banner">
      <img className="room-banner-art" src={`/banners/${room.template}.svg`} alt="" />
      <div className="room-banner-chip">
        <div className="serif rb-name">{room.name}</div>
        <div className="rb-repo">{room.repo}</div>
      </div>
      {star && (
        <div className="room-banner-right">
          {speaker && (
            <div className="rb-bubble" style={{ '--c': speaker.color }}>
              <div className="rb-head">
                <span className="rb-dot" />
                <strong>{speaker.name} brought you something</strong>
                <span className="rb-when">{relativeTime(speaker.session.lastActiveAt)}</span>
              </div>
              <div className="rb-msg">{clean(speaker.session.summary) || 'Ready for your review.'}</div>
              <div className="rb-actions">
                {!focus && <a className="rb-open" href={`#/review/${speaker.session.id}`}>Open</a>}
                {speaker.status === 'needs_you' &&
                  <button className="rb-later" onClick={() => moderate(speaker.session.id, 'dismiss').catch(() => {})}>Later</button>}
              </div>
              <span className="rb-tail" />
            </div>
          )}
          <div className="rb-orb">
            <span className="rb-shadow" />
            <Orb color={star.color} status={star.status} size={84} name={star.name} hat={!!star.session.supervisor} />
          </div>
        </div>
      )}
    </div>
  )
}
