import { useMemo } from 'react'
import { useStore } from '../app/App'
import { Icon } from '../components/Icon'
import { harden } from '../lib/exposure'
import { HAUNT_ORDER, useHaunt, type Haunt } from '../lib/haunt'

const HAUNT_LABEL: Record<Haunt, string> = { full: 'Full', calm: 'Calm', off: 'Off' }
const HAUNT_TEXT: Record<Haunt, string> = {
  full: 'Flicker, glitches and eyes that follow your pointer.',
  calm: 'No flicker or glitches. The eyes stay still and lines appear readable.',
  off: 'No motion effects at all. Best for motion sensitivity or low power.',
}

export function ProfileScreen() {
  const { profile, fixed, go, startOver, revealed } = useStore()
  const shown = useMemo(() => harden(profile, fixed), [profile, fixed])
  const hardened = fixed.size > 0
  const [haunt, setHaunt] = useHaunt()
  return (
    <section className="screen" aria-label="Your profile">
      <div className="scroll">
        <div className="pad" style={{ paddingTop: 'max(14px, env(safe-area-inset-top))', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 className="h1">Profile</h1>
          <button className="btn sm ghost" onClick={() => go('onboarding')}>
            {profile.isSample ? 'Make your own' : 'Edit'}
          </button>
        </div>
        {hardened && (
          <div className="privacy" style={{ margin: '0 16px 12px' }}>
            <Icon name="shield" size={18} />
            <span>Showing your profile with {fixed.size} fix{fixed.size === 1 ? '' : 'es'} from your Clone Report applied.</span>
          </div>
        )}
        <div className="pf-photo">
          <img
            src={profile.photo}
            alt={`${profile.name}'s photo`}
            style={fixed.has('photo_background') ? { transform: 'scale(1.9)', transformOrigin: '52% 34%' } : undefined}
          />
          <div className="card-meta">
            <div className="card-name">
              {shown.name} <small>{shown.age}</small>
            </div>
            <div className="card-sub">
              {shown.job && <span>{shown.job}</span>}
              <span>{shown.town}</span>
            </div>
          </div>
          <div style={{ position: 'absolute', inset: '50% 0 0', background: 'linear-gradient(to top, rgb(0 0 0 / 0.6), transparent)' }} />
        </div>
        {shown.prompts.map((p) => (
          <div key={p.q} className="pf-card">
            <div className="prompt-q">{p.q}</div>
            <div className="prompt-a">{p.a}</div>
          </div>
        ))}
        <div className="pf-card">
          <div className="prompt-q" style={{ marginBottom: 8 }}>
            Interests
          </div>
          <div className="chips">
            {shown.interests.map((i) => (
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
          {revealed && (
            <button className="btn" onClick={() => go('report')}>
              Open my Clone Report
            </button>
          )}
          {!profile.isSample && (
            <button className="btn ghost" onClick={() => startOver()}>
              Switch back to the demo profile
            </button>
          )}
          <p className="tiny muted" style={{ margin: 0 }}>
            Your photo stays on this device and disappears when you close the tab. Nothing about you is saved.
          </p>
        </div>
      </div>
    </section>
  )
}
