import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../app/App'
import { CompositeFace, BANDS } from '../components/CompositeFace'
import { STRANGER } from '../components/UncannyFace'
import { clock } from '../lib/time'

/** The reveal: the match's face comes apart into strips, and every strip turns out to be from your selfie. */
export function Reveal() {
  const { profile, clone, go, setRevealed, chat } = useStore()
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [done, setDone] = useState(reduced ? BANDS.length : 0)
  const finished = done >= BANDS.length
  const copyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!finished) return
    const t = setTimeout(() => copyRef.current?.scrollIntoView({ block: 'end', behavior: reduced ? 'auto' : 'smooth' }), 500)
    return () => clearTimeout(t)
  }, [finished, reduced])

  useEffect(() => {
    setRevealed(true)
    if (reduced) return
    let n = 0
    const start = setTimeout(function tick() {
      n += 1
      setDone(n)
      if (n < BANDS.length) timer = setTimeout(tick, 650)
    }, 900)
    let timer = start
    return () => clearTimeout(timer)
  }, [setRevealed, reduced])

  // The lines that arrived before the user's own, for the transcript.
  const lines: { ts: number; who: string; text: string; early: boolean }[] = []
  for (let i = 0; i < chat.length && lines.length < 4; i++) {
    const m = chat[i]
    if (m.kind === 'photo') continue
    const prev = chat[i - 1]
    const early = m.from === 'them' && (m.kind === 'finish' || (prev?.from === 'me' && m.ts < prev.ts))
    if (m.from === 'me' || early || lines.length === 0) lines.push({ ts: m.ts, who: m.from === 'me' ? 'You' : clone.name, text: m.text, early })
  }
  const shown = lines.slice(-3)
  const hm = (ts: number) => clock(ts).replace(/\s?[AP]M$/i, '')

  return (
    <section className="reveal" aria-label="Reveal">
      <div className="reveal-in">
        <motion.div className="dossier" initial={{ opacity: 0, y: 18, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: -1.2 }} transition={{ type: 'spring', duration: 0.7, bounce: 0.1 }}>
          <div className="dossier-top">
            <span>
              Match: {clone.name}, {clone.age}
            </span>
            <span>0.4 km away</span>
          </div>
          <div className="dossier-face">
          <CompositeFace
            from={[{ src: STRANGER.src, eyes: STRANGER.eyes }]}
            to={{ src: profile.photo, eyes: profile.eyes }}
            done={done}
            tone="print"
            alt={`${clone.name}'s face, strip by strip, turning into yours`}
            tabs={(i, on) => ({ title: BANDS[i].label, sub: on ? 'from your selfie' : 'stranger' })}
          />
          {finished && (
            <motion.div className="dossier-stamp" initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 0.92, scale: 1 }} transition={{ type: 'spring', duration: 0.45, bounce: 0.3 }}>
              It's you
            </motion.div>
          )}
          </div>
          {shown.length > 0 && (
            <div className="transcript">
              {shown.map((l, i) => (
                <p key={i}>
                  <span className={l.early ? 'early' : 't'}>{hm(l.ts)}</span>
                  <b>{l.who}</b>
                  <span>{l.text}</span>
                </p>
              ))}
            </div>
          )}
        </motion.div>

        <div className="reveal-copy" ref={copyRef}>
          <motion.h2 initial={{ opacity: 0, y: 12 }} animate={{ opacity: finished ? 1 : 0.0, y: finished ? 0 : 12 }} transition={{ type: 'spring', duration: 0.6, bounce: 0.1 }}>
            Every piece was yours.
          </motion.h2>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: finished ? 1 : 0 }} transition={{ delay: 0.3 }}>
            Your face, your answers, your next message. A romance scammer builds a match the same way.
          </motion.p>
          <motion.div className="reveal-actions" initial={{ opacity: 0, y: 8 }} animate={{ opacity: finished ? 1 : 0, y: finished ? 0 : 8 }} transition={{ delay: 0.6 }}>
            <button className="btn dark block" onClick={() => go('report')} disabled={!finished} autoFocus={finished}>
              See what a scammer could copy
            </button>
            <button className="linkbtn" onClick={() => go('backstage')} disabled={!finished}>
              How the con was built
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
