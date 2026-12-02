import { useEffect, useState } from 'react'
import { animate, motion } from 'motion/react'
import { useStore } from '../app/App'
import { UncannyFace } from '../components/UncannyFace'
import { nextHaunt, useHaunt } from '../lib/haunt'

/** The mirror moment: the match's face slides the rest of the way into yours. */
export function Reveal() {
  const { profile, clone, go, setRevealed } = useStore()
  const [haunt, setHaunt] = useHaunt()
  const [self, setSelf] = useState(0.62)
  const [k, setK] = useState(1)
  const [phase, setPhase] = useState<'look' | 'you'>('look')

  useEffect(() => {
    setRevealed(true)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setSelf(1)
      setK(0)
      setPhase('you')
      return
    }
    const a = animate(0, 1, {
      duration: 2.6,
      delay: 0.9,
      ease: [0.65, 0, 0.35, 1],
      onUpdate: (t) => {
        setSelf(0.62 + 0.38 * t)
        setK(1 - t)
      },
      onComplete: () => setPhase('you'),
    })
    return () => a.stop()
  }, [setRevealed])

  return (
    <section className="reveal" aria-label="Reveal">
      <button
        type="button"
        className="haunt-pill"
        aria-label={`Effects: ${haunt}. Tap to change to ${nextHaunt(haunt)}.`}
        onClick={() => setHaunt(nextHaunt(haunt))}
      >
        Effects: {haunt[0].toUpperCase() + haunt.slice(1)}
      </button>
      <div className="reveal-face">
        <UncannyFace src={profile.photo} eyes={profile.eyes} self={self} intensity={k} mirror glitch={phase === 'look'} alt={`${clone.name}'s photo becoming yours`} />
        <motion.img
          src={profile.photo}
          alt={`Your photo, ${profile.name}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'you' ? 1 : 0 }}
          transition={{ duration: 0.9 }}
        />
        <div className="scan" />
      </div>
      <div className="reveal-copy">
        {phase === 'look' ? (
          <motion.p key="look" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ fontSize: 15, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#9fb0a8' }}>
            Look closer
          </motion.p>
        ) : (
          <>
            <motion.h2 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', duration: 0.8, bounce: 0.1 }}>
              It's you.
            </motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
              Partly. {clone.name} is a stranger's face blended with yours, because people trust faces that look like their own. Every line {clone.name} sent came from your profile.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} style={{ display: 'grid', gap: 8 }}>
              <button className="btn light block" onClick={() => go('backstage')} autoFocus>
                See how the con was built
              </button>
              <button className="linkbtn" style={{ color: '#c9d1cd', justifySelf: 'center' }} onClick={() => go('report')}>
                Skip to my Clone Report
              </button>
              <p className="tiny" style={{ color: '#7f8d86', textAlign: 'center' }}>
                Your photo never left this device.
              </p>
            </motion.div>
          </>
        )}
      </div>
    </section>
  )
}
