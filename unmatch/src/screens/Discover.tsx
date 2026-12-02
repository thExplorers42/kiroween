import { useEffect, useMemo, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useStore } from '../app/App'
import { PERSONAS } from '../data/sample'
import { personasFor, sharedCount, type Clone } from '../lib/clone'
import type { Persona } from '../lib/types'
import { useHaunt } from '../lib/haunt'
import { Icon } from '../components/Icon'
import { UncannyFace } from '../components/UncannyFace'
import { MatchOverlay } from '../components/MatchOverlay'

type Card = Persona | Clone
const isClone = (c: Card): c is Clone => (c as Clone).isClone === true

export function Discover() {
  const { profile, clone, deckIndex, setDeckIndex, setMatched, go, introSeen, setIntroSeen, forgotten } = useStore()
  const personas = useMemo(() => personasFor(profile, PERSONAS), [profile])
  const cards: Card[] = useMemo(() => [...personas, clone], [personas, clone])
  const [passes, setPasses] = useState(0)
  const [matchOpen, setMatchOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const x = useMotionValue(0)
  const busy = useRef(false)

  const top = cards[deckIndex]
  const next = cards[deckIndex + 1]

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const decide = async (dir: 1 | -1, velocity = 0) => {
    if (!top || busy.current) return
    busy.current = true
    await animate(x, dir * 620, { type: 'spring', stiffness: 260, damping: 30, velocity })
    if (isClone(top)) {
      if (dir === 1 || passes >= 2) {
        setMatchOpen(true)
        busy.current = false
        x.set(0)
        return
      }
      setPasses((n) => n + 1)
      setToast(passes === 0 ? `${clone.name} is still here.` : `${clone.name} liked you anyway.`)
      // The same card slides back in, so the deck is never empty.
      await animate(x, 0, { type: 'spring', stiffness: 220, damping: 26 })
      busy.current = false
      return
    }
    x.set(0)
    setDeckIndex(deckIndex + 1)
    busy.current = false
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 110 || info.velocity.x > 600) decide(1, info.velocity.x)
    else if (info.offset.x < -110 || info.velocity.x < -600) decide(-1, info.velocity.x)
    else animate(x, 0, { type: 'spring', stiffness: 500, damping: 32, velocity: info.velocity.x })
  }

  const remaining = Math.max(0, cards.length - deckIndex)

  return (
    <section className="screen" aria-label="Discover">
      <header className="topbar">
        <div className="wordmark" aria-label="Kindred">
          kindred<i>.</i>
        </div>
        <button className="iconbtn" aria-label="Filters" onClick={() => setToast('Showing people within 25 km, ages 25 to 40.')}>
          <Icon name="sliders" />
        </button>
      </header>

      {forgotten && profile.isSample && deckIndex < 2 && (
        <div className="demo-banner" role="status">
          <span>
            Reloading forgot your profile and photo. That's on purpose: nothing was saved. You're on the demo profile now.
          </span>
          <button className="btn sm ghost" onClick={() => go('onboarding')}>
            Make it again
          </button>
        </div>
      )}
      {profile.isSample && deckIndex < 2 && introSeen && !forgotten && (
        <div className="demo-banner">
          <img src={profile.photo} alt="" />
          <span>
            Signed in as <b>{profile.name}</b>, a demo profile.
          </span>
          <button className="btn sm ghost" onClick={() => go('onboarding')}>
            Make your own
          </button>
        </div>
      )}

      {introSeen && top && (
        <p className="deck-sub">
          {isClone(top) ? 'Your top pick is here.' : (() => { const n = Math.max(0, cards.length - 1 - deckIndex); return `${n} ${n === 1 ? 'person' : 'people'} nearby, then your top pick.` })()}
        </p>
      )}

      <div className="deck">
        {!introSeen && (
          <motion.div className="intro-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', duration: 0.5, bounce: 0 }}>
            <div className="intro-top">
              <img src={profile.photo} alt="" />
              <div>
                <span className="intro-kicker">Your profile is live</span>
                <b className="serif" style={{ fontSize: 30, lineHeight: 1 }}>{profile.name}, {profile.age}</b>
                <span className="small muted">{[profile.job, profile.town].filter(Boolean).join(' · ')}</span>
              </div>
            </div>
            <div className="intro-prompts">
              {profile.prompts.map((p) => (
                <div key={p.q}>
                  <div className="prompt-q">{p.q}</div>
                  <div className="intro-a">{p.a}</div>
                </div>
              ))}
            </div>
            <div className="chips">
              {profile.interests.map((i) => (
                <span key={i} className="chip">{i}</span>
              ))}
            </div>
            <p className="intro-views">Viewed 37 times today. Most by the same person.</p>
            <button className="btn accent block" onClick={() => setIntroSeen(true)} autoFocus>
              Start swiping
            </button>
            <p className="intro-frame">Unmatch, an interactive story for Kiroween 2026. Swipe like you would on any app. Your photo stays on this device.</p>
          </motion.div>
        )}
        {introSeen && !top && (
          <div className="deck-empty">
            <p className="serif" style={{ fontSize: 30, lineHeight: 1.1, margin: 0 }}>
              That's everyone nearby.
            </p>
            <p className="muted" style={{ margin: 0 }}>
              {clone.name} is waiting for you.
            </p>
            <button className="btn accent" onClick={() => go('chat')}>
              Open chat with {clone.name}
            </button>
          </div>
        )}
        {introSeen && next && <CardView key={`n-${deckIndex + 1}`} card={next} index={deckIndex + 1} under />}
        {introSeen && top && (
          <CardView
            key={`t-${deckIndex}`}
            card={top}
            index={deckIndex}
            x={x}
            onDragEnd={onDragEnd}
            passes={passes}
          />
        )}
      </div>

      <div className="deck-actions">
        <button className="round" aria-label={top ? `Pass on ${top.name}` : 'Pass'} onClick={() => decide(-1)} disabled={!top || !introSeen}>
          <Icon name="x" size={28} stroke={2.4} />
        </button>
        <button className="round like" aria-label={top ? `Like ${top.name}` : 'Like'} onClick={() => decide(1)} disabled={!top || !introSeen}>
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

      {matchOpen && (
        <MatchOverlay
          onMessage={() => {
            setMatched(true)
            setDeckIndex(cards.length)
            go('chat')
          }}
          onLater={() => {
            setMatched(true)
            setMatchOpen(false)
            setDeckIndex(cards.length)
          }}
        />
      )}
    </section>
  )
}

function CardView({
  card, index, under, x, onDragEnd, passes = 0,
}: {
  card: Card
  index: number
  under?: boolean
  x?: ReturnType<typeof useMotionValue<number>>
  onDragEnd?: (e: unknown, info: PanInfo) => void
  passes?: number
}) {
  const { profile } = useStore()
  const fallbackX = useMotionValue(0)
  const mx = x ?? fallbackX
  const rotate = useTransform(mx, [-300, 0, 300], [-14, 0, 14])
  const likeO = useTransform(mx, [20, 120], [0, 1])
  const nopeO = useTransform(mx, [-120, -20], [1, 0])
  const [flash, setFlash] = useState(false)
  const [haunt] = useHaunt()
  const clone = isClone(card)
  const shared = clone ? card.interests.length : sharedCount(profile.interests, card.interests)

  // Cards 5 and 6: for a moment, the photo is you.
  useEffect(() => {
    if (haunt !== 'full' || under || clone || index < 4) return
    const t = setTimeout(() => setFlash(true), 1300)
    return () => clearTimeout(t)
  }, [under, clone, index, haunt])

  const prompt = card.prompts[0]
  return (
    <motion.article
      className="card"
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
        {clone ? (
          <UncannyFace src={card.photo} eyes={profile.eyes} self={0.42 + (passes ?? 0) * 0.12} intensity={0.45 + (passes ?? 0) * 0.15} glitch alt={`${card.name}'s photo`} />
        ) : (
          <img src={card.photo} alt={`${card.name}'s photo`} draggable={false} />
        )}
        {flash && haunt === 'full' && <img className="flash-clone on" src={profile.photo} alt="" draggable={false} />}
        {clone && (
          <div className="card-badge top">
            {passes === 0 ? `Top pick · ${card.matchPct}% match` : passes === 1 ? 'Still here' : `${card.name} liked you`}
          </div>
        )}
        {!clone && index >= 2 && <div className="card-badge">{shared} in common</div>}
        {!under && (
          <>
            <motion.div className="stamp like" style={{ opacity: likeO }}>LIKE</motion.div>
            <motion.div className="stamp nope" style={{ opacity: nopeO }}>NOPE</motion.div>
          </>
        )}
        <div className="card-meta">
          <div className="card-name">
            {card.name} <small>{card.age}</small>
          </div>
          <div className="card-sub">
            {card.job && (
              <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                <Icon name="briefcase" size={15} /> {card.job}
              </span>
            )}
            <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              <Icon name="pin" size={15} /> {card.km < 1 ? 'Less than 1 km away' : `${card.km} km away`}
            </span>
          </div>
        </div>
      </div>
      <div className="card-body">
        {prompt && (
          <div>
            <div className="prompt-q">{prompt.q}</div>
            <div className="prompt-a">{prompt.a}</div>
          </div>
        )}
        <div className="chips">
          {card.interests.slice(0, clone ? 6 : 4).map((i) => (
            <span key={i} className={`chip${profile.interests.some((x) => x.toLowerCase() === i.toLowerCase()) ? ' shared' : ''}`}>
              {i}
            </span>
          ))}
        </div>
        {clone && <div className="common">All {shared} of your interests. Same answers as you.</div>}
      </div>
    </motion.article>
  )
}
