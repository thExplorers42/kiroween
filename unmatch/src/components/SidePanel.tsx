import { useStore } from '../app/App'
import { UncannyFace } from './UncannyFace'
import { Icon } from './Icon'
import { hasFreshGhost, isUnread } from '../lib/threads'
import { mirrorPhoto, promptText, shownSelf } from '../lib/outside'
import type { MatchId } from '../lib/types'

/** Desktop only: a slim panel beside the phone with your profile and every conversation. */
export function SidePanel() {
  const { profile, clone, cloneGen, m, go, openChat, started, chatWith, screen } = useStore()
  const edited = m.arc.edited
  const rows: { id: MatchId; name: string; last: string; at: number; unread: boolean }[] = m.matched.flatMap((id) => {
    const t = m.threads[id]
    const p = m.byId[id]
    if (!t || !p) return []
    const last = t.messages[t.messages.length - 1]
    const preview = !last ? 'Say hi' : last.ghost ? `You: ${last.text}` : last.text
    return [{ id, name: p.name, last: m.typing[id] ? 'typing…' : preview, at: last?.ts ?? t.matchedAt, unread: isUnread(t) || hasFreshGhost(t) }]
  })
  if (m.cloneMatched) {
    const last = m.cloneChat[m.cloneChat.length - 1]
    rows.push({ id: 'clone', name: clone.name, last: m.typing.clone ? 'typing…' : last ? last.text : 'Say hi', at: last ? Math.max(last.ts, m.cloneMatchedAt) : m.cloneMatchedAt, unread: m.cloneUnread })
  }
  rows.sort((a, b) => b.at - a.at)
  return (
    <aside className="side">
      <button className="brand" onClick={() => go(started ? 'discover' : 'welcome')}>
        unmatch
      </button>
      {started && (
        <section className="side-sec">
          <h2>Your profile</h2>
          <div className="side-me">
            <img src={profile.photo} alt="" style={mirrorPhoto(m.arc.level, m.arc.sent) ? { transform: 'scaleX(-1)' } : undefined} />
            <div>
              <b>
                {profile.name}, {profile.age}
              </b>
              <span>{profile.interests.slice(0, 3).join(' · ')}</span>
            </div>
          </div>
          {profile.prompts.slice(0, 2).map((p, i) => (
            <div key={p.q} className="side-prompt">
              <span>{p.q}</span>
              <p>{promptText(profile, m.arc.sent, edited, i)}</p>
            </div>
          ))}
        </section>
      )}
      {rows.length > 0 && (
        <section className="side-sec">
          <h2>Messages</h2>
          {rows.map((r) => (
            <button key={r.id} className="side-item" aria-current={screen === 'chat' && chatWith === r.id ? 'true' : undefined} onClick={() => openChat(r.id)}>
              <div className="side-av">
                {r.id === 'clone' ? <UncannyFace src={clone.photo} eyes={profile.eyes} self={shownSelf(m.arc.level, cloneGen, m.arc.sent)} intensity={0.4} alt="" /> : <img src={m.byId[r.id]?.photo} alt="" />}
              </div>
              <div>
                <b>{r.name}</b>
                <span>{r.last}</span>
              </div>
              {r.unread && <i className="row-dot" aria-label="Unread" />}
            </button>
          ))}
        </section>
      )}
      <button className="side-check" onClick={() => go('safety')}>
        <Icon name="shield" size={20} /> Safety
      </button>
    </aside>
  )
}
