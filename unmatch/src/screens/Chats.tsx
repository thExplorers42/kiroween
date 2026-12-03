import { useStore } from '../app/App'
import { UncannyFace } from '../components/UncannyFace'
import { Icon } from '../components/Icon'
import { clock } from '../lib/time'
import { hasFreshGhost, isUnread } from '../lib/threads'
import { shownSelf } from '../lib/outside'
import type { MatchId } from '../lib/types'

type Row = { id: MatchId; name: string; preview: string; at: number; ts: number | null; unread: boolean; typing: boolean; fresh: boolean }

export function Chats() {
  const { profile, clone, cloneGen, m, openChat, go } = useStore()

  const rows: Row[] = m.matched.flatMap((id) => {
    const t = m.threads[id]
    const p = m.byId[id]
    if (!t || !p) return []
    const last = t.messages[t.messages.length - 1]
    return [{ id, name: p.name, preview: last ? (last.from === 'me' ? `You: ${last.text}` : last.text) : '', at: last?.ts ?? t.matchedAt, ts: last?.ts ?? null, unread: isUnread(t) || hasFreshGhost(t), typing: !!m.typing[id], fresh: t.messages.length === 0 && !m.typing[id] }]
  })
  if (m.cloneMatched) {
    const last = m.cloneChat[m.cloneChat.length - 1]
    rows.push({ id: 'clone', name: clone.name, preview: last ? (last.from === 'me' ? `You: ${last.text}` : last.text) : '', at: last ? Math.max(last.ts, m.cloneMatchedAt) : m.cloneMatchedAt, ts: last?.ts ?? null, unread: m.cloneUnread, typing: !!m.typing.clone, fresh: m.cloneChat.length === 0 && !m.typing.clone })
  }
  const fresh = rows.filter((r) => r.fresh).sort((a, b) => b.at - a.at)
  const talking = rows.filter((r) => !r.fresh).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))

  const avatar = (id: MatchId, name: string) =>
    id === 'clone' ? (
      <UncannyFace src={clone.photo} eyes={profile.eyes} self={shownSelf(m.arc.level, cloneGen, m.arc.sent)} intensity={0.3 + m.arc.level * 0.08} mirror alt={name} />
    ) : (
      <img src={m.byId[id]?.photo} alt="" />
    )

  return (
    <section className="screen" aria-label="Matches">
      <div className="scroll">
        <div className="pad" style={{ paddingTop: 'max(14px, env(safe-area-inset-top))' }}>
          <h1 className="h1">Matches</h1>
        </div>
        {rows.length === 0 ? (
          <div className="empty">
            <Icon name="heart" size={36} stroke={1.6} />
            <p style={{ margin: 0 }}>No matches yet. When someone likes you back, they show up here.</p>
            <button className="btn accent" onClick={() => go('discover')}>
              Keep swiping
            </button>
          </div>
        ) : (
          <>
            {fresh.length > 0 && (
              <div className="new-matches">
                <h2 className="list-h">New matches</h2>
                <div className="new-row">
                  {fresh.map((r) => (
                    <button key={r.id} className="new-match" onClick={() => openChat(r.id)} aria-label={`Message ${r.name}`}>
                      <div className="new-av">{avatar(r.id, r.name)}</div>
                      <span>{r.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {talking.length > 0 && (
              <>
                <h2 className="list-h">Messages</h2>
                {talking.map((r) => (
                  <button key={r.id} className="row" onClick={() => openChat(r.id)}>
                    <div className="avatar">{avatar(r.id, r.name)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span className="name">{r.name}</span>
                        {r.ts && <span className="tiny muted">{clock(r.ts)}</span>}
                      </div>
                      <div className={`preview${r.unread ? ' unread' : ''}`}>{r.typing ? 'typing…' : r.preview}</div>
                    </div>
                    {r.unread && <span className="row-dot" aria-label="Unread" />}
                  </button>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
