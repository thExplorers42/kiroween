import { motion } from 'motion/react'
import { useStore } from '../app/App'
import { UncannyFace } from './UncannyFace'
import { shownSelf } from '../lib/outside'
import type { CardId } from '../app/useMatches'
import type { PersonaId } from '../lib/types'

export function MatchOverlay({ who, onMessage, onLater }: { who: CardId; onMessage: () => void; onLater: () => void }) {
  const { profile, clone, cloneGen, m } = useStore()
  const persona = who !== 'clone' && who !== 'you' ? m.byId[who as PersonaId] : null
  const name = persona ? persona.name : who === 'you' ? profile.name : clone.name
  const theirs = persona ? persona.interests : profile.interests
  const both = theirs.filter((i) => profile.interests.some((y) => y.toLowerCase() === i.toLowerCase()))
  const line = persona
    ? both.length
      ? `You and ${name} both like ${both[0].toLowerCase()}.`
      : `${name} liked you too. Say hi.`
    : who === 'you'
      ? 'You liked each other.'
      : `You and ${name} both like ${profile.interests.slice(0, 2).join(' and ').toLowerCase() || 'the same things'}.`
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
          {persona ? (
            <img src={persona.photo} alt={persona.name} />
          ) : who === 'you' ? (
            <img src={profile.photo} alt={profile.name} style={{ transform: 'scaleX(-1)' }} />
          ) : (
            <UncannyFace src={clone.photo} eyes={profile.eyes} self={shownSelf(m.arc.level, cloneGen, m.arc.sent)} intensity={0.45} alt={clone.name} />
          )}
        </div>
      </motion.div>
      <p>{line}</p>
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
