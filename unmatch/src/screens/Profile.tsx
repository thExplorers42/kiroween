import { useStore } from '../app/App'
import { HAUNT_ORDER, useHaunt, type Haunt } from '../lib/haunt'
import { mirrorPhoto, promptText } from '../lib/outside'

const HAUNT_LABEL: Record<Haunt, string> = { full: 'Full', calm: 'Calm', off: 'Off' }
const HAUNT_TEXT: Record<Haunt, string> = {
  full: 'Flicker, glitches and eyes that follow your pointer.',
  calm: 'No flicker or glitches. The eyes stay still.',
  off: 'No motion effects at all. Best for motion sensitivity or low power.',
}

export function ProfileScreen() {
  const { profile, go, startOver, m } = useStore()
  const [haunt, setHaunt] = useHaunt()
  const level = m.arc.level
  const edited = m.arc.edited
  return (
    <section className="screen" aria-label="Your profile">
      <div className="scroll">
        <div className="pad" style={{ paddingTop: 'max(14px, env(safe-area-inset-top))', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 className="h1">Profile</h1>
          <button className="btn sm ghost" onClick={() => go('onboarding')}>
            {profile.isSample ? 'Make your own' : 'Make a new one'}
          </button>
        </div>
        <div className="pf-photo">
          {/* Late in the arc your own photo is the mirror image, the way it sees you. */}
          <img src={profile.photo} alt={`${profile.name}'s photo`} style={mirrorPhoto(level, m.arc.sent) ? { transform: 'scaleX(-1)' } : undefined} />
          <div style={{ position: 'absolute', inset: '50% 0 0', background: 'linear-gradient(to top, rgb(0 0 0 / 0.6), transparent)' }} />
          <div className="card-meta">
            <div className="card-name">
              {profile.name} <small>{profile.age}</small>
            </div>
            <div className="card-sub">
              {profile.job && <span>{profile.job}</span>}
              {profile.town && <span>{profile.town}</span>}
            </div>
          </div>
        </div>
        {profile.prompts.map((p, i) => {
          const text = promptText(profile, m.arc.sent, edited, i)
          const changed = text !== p.a
          return (
            <div key={p.q} className="pf-card">
              <div className="prompt-q">{p.q}</div>
              <div className="prompt-a">{text}</div>
              {changed && <div className="pf-edited">Edited just now</div>}
            </div>
          )
        })}
        <div className="pf-card">
          <div className="prompt-q" style={{ marginBottom: 8 }}>
            Interests
          </div>
          <div className="chips">
            {profile.interests.map((i) => (
              <span key={i} className="chip">
                {i}
              </span>
            ))}
          </div>
        </div>
        <div className="pf-card" role="group" aria-labelledby="effects-h">
          <div className="prompt-q" id="effects-h" style={{ marginBottom: 8 }}>
            Effects
          </div>
          <div className="haunt-seg">
            {HAUNT_ORDER.map((h) => (
              <button key={h} type="button" aria-pressed={haunt === h} onClick={() => setHaunt(h)}>
                {HAUNT_LABEL[h]}
              </button>
            ))}
          </div>
          <ul className="haunt-list">
            {HAUNT_ORDER.map((h) => (
              <li key={h}>
                <b>{HAUNT_LABEL[h]}.</b> {HAUNT_TEXT[h]}
              </li>
            ))}
          </ul>
        </div>
        <div className="pad" style={{ display: 'grid', gap: 10, padding: '18px 16px 28px' }}>
          <button className="btn ghost" onClick={() => startOver()}>
            Log out and start over
          </button>
          <p className="tiny muted" style={{ margin: 0 }}>
            Your photo never leaves this device, and nothing is saved when you close the tab.
          </p>
        </div>
      </div>
    </section>
  )
}
