import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../app/App'
import { CompositeFace, type Face } from '../components/CompositeFace'
import { SAMPLE_PROFILE, PERSONA_EYES } from '../data/sample'

const STRANGERS: Face[] = ['theo', 'maya', 'sam', 'rosa', 'arjun'].map((n) => ({ src: `/personas/${n}.jpg`, eyes: PERSONA_EYES }))
const YOU: Face = { src: SAMPLE_PROFILE.photo, eyes: SAMPLE_PROFILE.eyes }
const NUMS = ['07', '12', '03', '21', '09']

/** First screen: the product name, the promise, and a match being assembled from you. */
export function Landing() {
  const { go, trySample, forgotten, started } = useStore()
  const [done, setDone] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDone(3)
      return
    }
    let n = 0
    const t = setInterval(() => {
      n = (n + 1) % 9
      setDone(Math.min(5, n))
    }, 750)
    return () => clearInterval(t)
  }, [])

  return (
    <main className="landing">
      <header className="land-top">
        <span className="brand">unmatch</span>
        <button className="land-link" onClick={() => go('safety')}>
          Scam check
        </button>
      </header>

      <div className="land-copy">
        <h1>
          Your perfect match is <em>built from you.</em>
        </h1>
        <p>Make a profile and swipe. Your top pick knows your answers, wears your face and replies before you type.</p>
        {forgotten && <p className="land-note" role="status">Nothing about you was saved, so start fresh.</p>}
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
                Use a sample profile
              </button>
            </>
          )}
        </div>
      </div>

      <div className="land-visual" aria-hidden="false">
        <motion.div className="land-card" initial={{ opacity: 0, y: 16, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: -2 }} transition={{ type: 'spring', duration: 0.7, bounce: 0.15 }}>
          <div className="land-card-head">
            <span>{done >= 5 ? 'Built from your selfie' : 'Your top pick'}</span>
            <b>{done >= 5 ? '98% match' : `${40 + done * 11}% match`}</b>
          </div>
          <CompositeFace
            from={STRANGERS}
            to={YOU}
            done={done}
            alt="A match's face assembled strip by strip from your selfie"
            tabs={(i, on) => ({ title: ['Hair', 'Eyes', 'Nose', 'Mouth', 'Chin'][i], sub: on ? 'from your selfie' : `stranger No. ${NUMS[i]}` })}
          />
        </motion.div>
        <motion.div className="land-bubble" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, type: 'spring', duration: 0.6, bounce: 0.2 }}>
          <span className="early">9:41 · before you said it</span>
          <span>I know. Oat flat white, extra hot?</span>
        </motion.div>
      </div>
    </main>
  )
}
