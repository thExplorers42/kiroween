import { useStore } from '../app/App'
import { UncannyFace } from './UncannyFace'
import { Icon } from './Icon'

/** Desktop only: a slim panel beside the phone. Your answers sit here, so the match quoting them is plain to see. */
export function SidePanel() {
  const { profile, clone, matched, revealed, chat, go, started } = useStore()
  const last = [...chat].reverse().find((m) => m.from === 'them' && m.kind !== 'photo')
  return (
    <aside className="side">
      <button className="brand" onClick={() => go(started ? 'discover' : 'welcome')}>
        unmatch
      </button>
      {started && (
        <section className="side-sec">
          <h2>Your profile</h2>
          <div className="side-me">
            <img src={profile.photo} alt="" />
            <div>
              <b>
                {profile.name}, {profile.age}
              </b>
              <span>{profile.interests.slice(0, 3).join(' · ')}</span>
            </div>
          </div>
          {profile.prompts.slice(0, 2).map((p) => (
            <div key={p.q} className="side-prompt">
              <span>{p.q}</span>
              <p>{p.a}</p>
            </div>
          ))}
        </section>
      )}
      {matched && (
        <section className="side-sec">
          <h2>Messages</h2>
          <button className="side-item" onClick={() => go(revealed ? 'report' : 'chat')}>
            <div className="side-av">
              <UncannyFace src={clone.photo} eyes={profile.eyes} self={revealed ? 1 : 0.45} intensity={revealed ? 0 : 0.5} alt="" />
            </div>
            <div>
              <b>{clone.name}</b>
              <span>{last ? last.text : 'Say hi'}</span>
            </div>
          </button>
        </section>
      )}
      <button className="side-check" onClick={() => go('safety')}>
        <Icon name="shield" size={20} /> Scam check
      </button>
    </aside>
  )
}
