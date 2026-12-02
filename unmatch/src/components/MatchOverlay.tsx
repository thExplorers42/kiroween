import { motion } from 'motion/react'
import { useStore } from '../app/App'
import { UncannyFace } from './UncannyFace'

export function MatchOverlay({ onMessage, onLater }: { onMessage: () => void; onLater: () => void }) {
  const { profile, clone } = useStore()
  const both = profile.interests.slice(0, 2)
  return (
    <motion.div className="match" role="dialog" aria-modal="true" aria-labelledby="match-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
      <motion.h2 id="match-title" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', duration: 0.6, bounce: 0.2 }}>
        It's a match
      </motion.h2>
      <motion.div className="match-photos" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.25, type: 'spring', duration: 0.6, bounce: 0.25 }}>
        <div>
          <img src={profile.photo} alt={`You, ${profile.name}`} />
        </div>
        <div>
          <UncannyFace src={clone.photo} eyes={profile.eyes} self={0.45} intensity={0.5} alt={clone.name} />
        </div>
      </motion.div>
      <p>
        You and {clone.name} both like {both.join(' and ').toLowerCase() || 'the same things'}. And everything else.
      </p>
      <div className="actions">
        <button className="btn accent block" onClick={onMessage} autoFocus>
          Send a message
        </button>
        <button className="btn block" style={{ background: 'transparent', boxShadow: 'inset 0 0 0 1.5px rgb(255 255 255 / 0.4)' }} onClick={onLater}>
          Keep swiping
        </button>
      </div>
    </motion.div>
  )
}
