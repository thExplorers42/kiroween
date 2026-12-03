import { motion } from 'motion/react'
import { useStore } from '../app/App'
import type { Face } from '../components/CompositeFace'
import { DriftFace } from '../components/DriftFace'
import { Icon } from '../components/Icon'
import { PERSONA_EYES } from '../data/sample'

// Eye-aligned, so the cross-fades read as one face slowly changing rather than a slideshow.
const FACES: Face[] = ['rosa', 'jordan', 'maya', 'lena', 'jordan', 'sam'].map((n, i) => ({ src: `/personas/${n}.jpg?${i}`, eyes: PERSONA_EYES }))

/** First screen: reads like any good dating app. The only odd thing is a face you can't quite pin down. */
export function Landing() {
  const { go, trySample, forgotten, started } = useStore()

  return (
    <main className="landing">
      <header className="land-top">
        <span className="brand">unmatch</span>
      </header>

      <div className="land-copy">
        <h1>
          Someone nearby <em>already gets you.</em>
        </h1>
        <p>Make a profile in two minutes. Swipe people near you, and talk to the ones who like you back.</p>
        {forgotten && <p className="land-note" role="status">Your last session has ended. Start a new profile.</p>}
        <div className="land-cta">
          {started ? (
            <>
              <button className="btn accent big" onClick={() => go('discover')}>
                Back to swiping
              </button>
              <button className="land-link" onClick={() => go('onboarding')}>
                Make a new profile
              </button>
            </>
          ) : (
            <>
              <button className="btn accent big" onClick={() => go('onboarding')}>
                Make your profile
              </button>
              <button className="land-link" onClick={trySample}>
                Try a sample profile
              </button>
            </>
          )}
        </div>
      </div>

      <div className="land-visual">
        <motion.div className="land-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', duration: 0.7, bounce: 0.15 }}>
          <DriftFace faces={FACES} alt="A profile photo of someone nearby" className="land-face" />
          <div className="land-meta">
            <div className="land-name">
              Rowan <small>29</small>
            </div>
            <div className="land-sub">
              <Icon name="pin" size={16} /> 2 km away
            </div>
            <div className="land-prompt">
              <b>The key to my heart is</b>
              <span>Knowing me before I have to explain myself.</span>
            </div>
          </div>
        </motion.div>
        <motion.div className="land-bubble" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, type: 'spring', duration: 0.6, bounce: 0.2 }}>
          <span className="land-from">Rowan</span>
          <span>Have we met? You look so familiar.</span>
        </motion.div>
      </div>
    </main>
  )
}
