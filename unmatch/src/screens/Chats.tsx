import { useStore } from '../app/App'
import { UncannyFace } from '../components/UncannyFace'
import { Icon } from '../components/Icon'
import { clock } from '../lib/time'

export function Chats() {
  const { matched, clone, profile, chat, go, revealed } = useStore()
  const last = chat[chat.length - 1]
  return (
    <section className="screen" aria-label="Matches">
      <div className="scroll">
        <div className="pad" style={{ paddingTop: 'max(14px, env(safe-area-inset-top))' }}>
          <h1 className="h1">Matches</h1>
        </div>
        {!matched ? (
          <div className="empty">
            <Icon name="heart" size={36} stroke={1.6} />
            <p style={{ margin: 0 }}>No matches yet. Your top pick is in Discover.</p>
            <button className="btn accent" onClick={() => go('discover')}>
              Keep swiping
            </button>
          </div>
        ) : (
          <button className="row" onClick={() => go(revealed ? 'report' : 'chat')}>
            <div className="avatar">
              <UncannyFace src={clone.photo} eyes={profile.eyes} self={revealed ? 1 : 0.45} intensity={revealed ? 0 : 0.5} mirror={!revealed} alt={clone.name} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span className="name">{revealed ? `${clone.name} (you)` : clone.name}</span>
                {last && <span className="tiny muted">{clock(last.ts)}</span>}
              </div>
              <div className="preview">
                {revealed ? 'Built from your profile. Tap to see what a scammer could copy.' : last ? last.text : 'Say hi. They already know what you like.'}
              </div>
            </div>
          </button>
        )}
      </div>
    </section>
  )
}
