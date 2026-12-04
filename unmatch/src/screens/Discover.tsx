import { useEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useStore } from '../app/App'
import { sharedCount } from '../lib/clone'
import { cloneCardPrompt, leakedIds, shownSelf } from '../lib/outside'
import { nightSentence } from '../lib/talk'
import type { Persona, PersonaId } from '../lib/types'
import type { CardId } from '../app/useMatches'
import { Icon } from '../components/Icon'
import { UncannyFace } from '../components/UncannyFace'
import { MatchOverlay } from '../components/MatchOverlay'

type Card = { id: CardId; name: string; age: number; job: string; km: number; photo: string; prompts: Persona['prompts']; interests: string[] }

export function Discover() {
  const { profile, clone, m, openChat, go } = useStore()
  const [matchWith, setMatchWith] = useState<CardId | null>(null)
  const [nightOpen, setNightOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const x = useMotionValue(0)
  const busy = useRef(false)

  const cardFor = (id: CardId | undefined): Card | null => {
    if (!id) return null
    if (id === 'clone') return { ...clone, id: 'clone' }
    if (id === 'you') return { id, name: profile.name, age: profile.age, job: profile.job, km: 0, photo: profile.photo, prompts: profile.prompts, interests: profile.interests }
    const p = m.byId[id as PersonaId]
    return p ? { ...p, id } : null
  }
  const top = cardFor(m.deck[m.deckIndex])
  const next = cardFor(m.deck[m.deckIndex + 1])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const decide = async (dir: 1 | -1, velocity = 0) => {
    if (!top || busy.current) return
    busy.current = true
    await animate(x, dir * 620, { type: 'spring', stiffness: 260, damping: 30, velocity })
    const id = top.id
    const res = m.swipe(dir)
    x.set(0)
    busy.current = false
    if (res === 'night') setNightOpen(true)
    else if (res === 'match') setMatchWith(id)
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 110 || info.velocity.x > 600) decide(1, info.velocity.x)
    else if (info.offset.x < -110 || info.velocity.x < -600) decide(-1, info.velocity.x)
    else animate(x, 0, { type: 'spring', stiffness: 500, damping: 32, velocity: info.velocity.x })
  }

  const remaining = Math.max(0, m.deck.length - m.deckIndex)
  const nearby = m.deck.slice(m.deckIndex).filter((id) => id !== 'you').length
  const matchCount = m.matched.length + (m.cloneMatched ? 1 : 0)

  return (
    <section className="screen" aria-label="Discover">
      <header className="topbar">
        <div className="wordmark">unmatch</div>
        <button className="iconbtn" aria-label="Filters" onClick={() => setToast('Showing people within 25 km, ages 25 to 40.')}>
          <Icon name="sliders" />
        </button>
      </header>

      {top && <p className="deck-sub">{nearby} {nearby === 1 ? 'person' : 'people'} nearby</p>}

      <div className="deck">
        {!top && (
          <div className="deck-empty">
            <p className="deck-empty-h">That's everyone nearby for now.</p>
            {m.passed.length > 0 ? (
              <>
                <p className="muted" style={{ margin: 0 }}>
                  You passed on {m.passed.length} {m.passed.length === 1 ? 'person' : 'people'}. Want a second look?
                </p>
                <button className="btn accent" onClick={m.seePassed}>
                  See people you passed
                </button>
                {matchCount > 0 && (
                  <button className="linkbtn" onClick={() => go('chats')}>
                    Open your matches
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="muted" style={{ margin: 0 }}>
                  {matchCount > 0 ? `You have ${matchCount} ${matchCount === 1 ? 'match' : 'matches'} to talk to.` : 'New people join every day.'}
                </p>
                {matchCount > 0 && (
                  <button className="btn accent" onClick={() => go('chats')}>
                    Open your matches
                  </button>
                )}
              </>
            )}
          </div>
        )}
        {next && <CardView key={`n-${m.deckIndex + 1}-${next.id}`} card={next} index={m.deckIndex + 1} under />}
        {top && <CardView key={`t-${m.deckIndex}-${top.id}`} card={top} index={m.deckIndex} x={x} onDragEnd={onDragEnd} />}
      </div>

      <div className="deck-actions">
        <button className="round" aria-label={top ? `Pass on ${top.name}` : 'Pass'} onClick={() => decide(-1)} disabled={!top}>
          <Icon name="x" size={28} stroke={2.4} />
        </button>
        <button className="round like" aria-label={top ? `Like ${top.name}` : 'Like'} onClick={() => decide(1)} disabled={!top}>
          <Icon name="heart" size={28} fill="currentColor" stroke={0} />
        </button>
      </div>
      <p className="sr" aria-live="polite">
        {top ? `${top.name}, ${top.age}. ${remaining} ${remaining === 1 ? 'profile' : 'profiles'} left.` : 'No more profiles.'}
      </p>

      {toast && (
        <div role="status" style={{ position: 'absolute', left: 16, right: 16, top: 70, zIndex: 20, background: 'var(--ink)', color: '#fff', padding: '12px 16px', borderRadius: 14, fontSize: 14.5, textAlign: 'center' }}>
          {toast}
        </div>
      )}

      {nightOpen && (
        <div className="night" role="dialog" aria-modal="true" aria-labelledby="night-line">
          <img src={profile.photo} alt={`${profile.name}'s photo`} />
          <p id="night-line">{nightSentence(profile)}</p>
          <button
            className="btn accent"
            autoFocus
            onClick={() => {
              setNightOpen(false)
              m.endNight()
            }}
          >
            Done
          </button>
        </div>
      )}

      {matchWith && (
        <MatchOverlay
          who={matchWith}
          onMessage={() => {
            const id = matchWith === 'you' ? 'clone' : matchWith
            setMatchWith(null)
            openChat(id)
          }}
          onLater={() => setMatchWith(null)}
        />
      )}
    </section>
  )
}

function CardView({ card, index, under, x, onDragEnd }: { card: Card; index: number; under?: boolean; x?: ReturnType<typeof useMotionValue<number>>; onDragEnd?: (e: unknown, info: PanInfo) => void }) {
  const { profile, m, cloneGen } = useStore()
  const fallbackX = useMotionValue(0)
  const mx = x ?? fallbackX
  const rotate = useTransform(mx, [-300, 0, 300], [-14, 0, 14])
  const likeO = useTransform(mx, [20, 120], [0, 1])
  const nopeO = useTransform(mx, [-120, -20], [1, 0])
  const isClone = card.id === 'clone'
  const isYou = card.id === 'you'
  const persona = !isClone && !isYou
  const level = m.arc.level

  const sent = m.arc.sent
  const meetup = persona ? m.meetups[card.id as PersonaId] : undefined
  const leaked = leakedIds(m.deck.slice(m.deckIndex), sent).includes(card.id)
  const shifted = isClone ? cloneCardPrompt(profile, sent) : null
  const own = card.prompts[0]
  const prompt = meetup ? { q: card.name, a: meetup } : shifted ?? (leaked && profile.prompts[0] ? profile.prompts[0] : own)
  const borrowed = !!prompt && !!own && (prompt.q !== own.q || prompt.a !== own.a)
  const common = isYou ? [] : card.interests.filter((i) => profile.interests.some((y) => y.toLowerCase() === i.toLowerCase()))
  const shared = sharedCount(profile.interests, card.interests)
  const likedYou = isYou || (isClone && (cloneGen > 0 || m.clonePassed))
  return (
    <motion.article
      className={`card${isClone ? ' is-clone' : ''}`}
      style={under ? { scale: 0.96, y: 10 } : { x: mx, rotate }}
      drag={under ? false : 'x'}
      dragMomentum={false}
      dragElastic={0.9}
      dragSnapToOrigin={false}
      onDragEnd={onDragEnd}
      aria-hidden={under || undefined}
      aria-label={`${card.name}, ${card.age}`}
      initial={under ? false : { scale: 0.98 }}
      animate={under ? undefined : { scale: 1 }}
    >
      <div className="card-photo">
        {isClone ? (
          <UncannyFace src={card.photo} eyes={profile.eyes} self={shownSelf(level, cloneGen, sent)} intensity={0.35 + level * 0.08} alt={`${card.name}'s photo`} />
        ) : (
          <img src={card.photo} alt={`${card.name}'s photo`} draggable={false} />
        )}
        <div className="card-top">
          {isYou ? null : likedYou ? (
            <span className="card-badge top">Liked you</span>
          ) : isClone ? (
            <span className="card-badge top">Top pick</span>
          ) : (
            index >= 1 && shared > 0 && <span className="card-badge">{shared} in common</span>
          )}
        </div>
        {!under && (
          <>
            <motion.div className="stamp like" style={{ opacity: likeO }}>LIKE</motion.div>
            <motion.div className="stamp nope" style={{ opacity: nopeO }}>NOPE</motion.div>
          </>
        )}
        <div className="card-meta">
          {prompt && (
            <div className={borrowed ? 'sticker yours' : 'sticker'}>
              <b>{prompt.q}</b>
              <span>{prompt.a}</span>
            </div>
          )}
          <div className="card-name">
            {card.name} <small>{card.age}</small>
          </div>
          <div className="card-sub">
            {card.job && (
              <span>
                <Icon name="briefcase" size={16} /> {card.job}
              </span>
            )}
            <span>
              <Icon name="pin" size={16} /> {card.km < 1 ? 'Less than 1 km away' : `${card.km} km away`}
            </span>
          </div>
          {common.length > 0 && (
            <div className="card-common">
              {common.slice(0, 3).map((i) => (
                <span key={i}>{i}</span>
              ))}
              {common.length > 3 && <span>+{common.length - 3}</span>}
            </div>
          )}
        </div>
      </div>
    </motion.article>
  )
}
