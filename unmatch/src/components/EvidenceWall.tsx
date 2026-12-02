import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { Profile } from '../lib/types'
import type { Source } from '../lib/beats'
import { sourceLabel } from '../lib/beats'
import type { StageTimelineEntry } from '../lib/backstage'
import { FLAGS } from '../lib/redflags'
import { STAGE_FLAG_IDS } from '../data/backstage'
import { STRANGER, UncannyFace } from './UncannyFace'
import { Icon } from './Icon'

/**
 * The con artist's evidence wall: your details pinned on the left, the con script in playbook
 * columns on the right, red string from each detail to every line it fed.
 * Board coordinates are fixed; the viewport pans (1:1 drag) and zooms.
 */

const W = 1510
const H = 1120
const COL_X = 450
const COL_W = 190
const COL_GAP = 12
const CARD_W = 178
const STEP = 212

type DetailKey = 'name' | 'town' | 'job' | 'prompt0' | 'prompt1' | 'prompt2' | 'interests'
const DETAIL_ORDER: DetailKey[] = ['name', 'town', 'job', 'interests', 'prompt0', 'prompt1', 'prompt2']
const STAGE_LABEL: Record<string, string> = {
  mirroring: 'Mirror',
  love_bombing: 'Love-bomb',
  isolation: 'Isolate',
  emergency: 'Emergency',
  money: 'The ask',
}

type Pinned =
  | { kind: 'detail'; id: DetailKey; x: number; y: number; rot: number; label: string; text: string }
  | { kind: 'line'; id: string; x: number; y: number; rot: number; stage: string; stageName: string; text: string; uses: Source[]; sent: boolean }

type Props = {
  profile: Profile
  cloneName: string
  timeline: StageTimelineEntry[]
  stats: { built: string; details: number; early: number; finished: number }
  haunt: string
}

const rot = (seed: number) => (((seed * 9301 + 49297) % 233280) / 233280 - 0.5) * 4.2
const toDetail = (s: Source): DetailKey => (s === 'age' ? 'name' : (s as DetailKey))

export function EvidenceWall({ profile, cloneName, timeline, stats, haunt }: Props) {
  const viewRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ w: 390, h: 640 })
  const [cam, setCam] = useState({ x: 0, y: 0, s: 0.7 })
  const [focus, setFocus] = useState<Pinned | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null)
  const pinch = useRef<{ d: number; s: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const animated = haunt === 'full' || haunt === 'calm'

  const pins = useMemo<Pinned[]>(() => {
    const out: Pinned[] = []
    const details: Record<DetailKey, { label: string; text: string } | null> = {
      name: { label: 'Name, age', text: `${profile.name}, ${profile.age}` },
      town: profile.town ? { label: 'Town', text: profile.town } : null,
      job: profile.job ? { label: 'Job', text: profile.job } : null,
      interests: profile.interests.length ? { label: 'Interests', text: profile.interests.slice(0, 4).join(', ') } : null,
      prompt0: profile.prompts[0] ? { label: profile.prompts[0].q, text: profile.prompts[0].a } : null,
      prompt1: profile.prompts[1] ? { label: profile.prompts[1].q, text: profile.prompts[1].a } : null,
      prompt2: profile.prompts[2] ? { label: profile.prompts[2].q, text: profile.prompts[2].a } : null,
    }
    let slot = 0
    for (const id of DETAIL_ORDER) {
      const d = details[id]
      if (!d) continue
      const col = slot % 2
      const row = Math.floor(slot / 2)
      out.push({ kind: 'detail', id, x: 34 + col * 192, y: 400 + row * 170, rot: rot(slot + 3), label: d.label, text: d.text })
      slot++
    }
    timeline.forEach((e, ci) => {
      e.lines.forEach((l, li) => {
        out.push({
          kind: 'line',
          id: `${e.stage}-${li}`,
          x: COL_X + ci * (COL_W + COL_GAP) + (COL_W - CARD_W) / 2,
          y: 118 + li * STEP,
          rot: rot(ci * 7 + li + 11),
          stage: e.stage,
          stageName: e.name,
          text: l.text,
          uses: l.uses,
          sent: e.source === 'actual',
        })
      })
    })
    return out
  }, [profile, timeline])

  const detailPos = useMemo(() => {
    const m = new Map<DetailKey, Pinned>()
    pins.forEach((p) => p.kind === 'detail' && m.set(p.id, p))
    return m
  }, [pins])

  const strings = useMemo(() => {
    const out: { key: string; from: DetailKey; to: string; d: string; order: number }[] = []
    let order = 0
    pins.forEach((p) => {
      if (p.kind !== 'line') return
      const targets = [...new Set(p.uses.map(toDetail))]
      targets.forEach((t) => {
        const a = detailPos.get(t)
        if (!a) return
        const x1 = a.x + CARD_W / 2, y1 = a.y + 8
        const x2 = p.x + CARD_W / 2, y2 = p.y + 8
        const sag = 30 + Math.hypot(x2 - x1, y2 - y1) * 0.07
        const d = `M${x1},${y1} Q${(x1 + x2) / 2},${Math.max(y1, y2) + sag} ${x2},${y2}`
        out.push({ key: `${t}-${p.id}`, from: t, to: p.id, d, order: order++ })
      })
    })
    return out
  }, [pins, detailPos])

  // Fit the board to the viewport.
  useLayoutEffect(() => {
    const el = viewRef.current
    if (!el) return
    const fit = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      setView({ w, h })
      const wide = w >= 900
      const top = 64
      const s = wide ? Math.min(w / W, (h - top) / H) : Math.max(h / H, 0.62)
      setCam({ s, x: wide ? (w - W * s) / 2 : 0, y: wide ? top + (h - top - H * s) / 2 : top })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const clamp = (c: { x: number; y: number; s: number }) => {
    const bw = W * c.s, bh = H * c.s
    const inset = 64 // room for the title bar
    const x = bw <= view.w ? (view.w - bw) / 2 : Math.min(0, Math.max(view.w - bw, c.x))
    const y = bh <= view.h - inset ? inset + (view.h - inset - bh) / 2 : Math.min(inset, Math.max(view.h - bh, c.y))
    return { x, y, s: c.s }
  }

  const zoomTo = (s: number, cx = view.w / 2, cy = view.h / 2) => {
    setCam((c) => {
      const ns = Math.max(0.35, Math.min(1.6, s))
      const bx = (cx - c.x) / c.s, by = (cy - c.y) / c.s
      return clamp({ s: ns, x: cx - bx * ns, y: cy - by * ns })
    })
  }

  const panToPin = (p: Pinned) => {
    setCam((c) => clamp({ s: c.s, x: view.w / 2 - (p.x + CARD_W / 2) * c.s, y: view.h * 0.38 - (p.y + 70) * c.s }))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFocus(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const lit = useMemo(() => {
    if (!focus) return null
    if (focus.kind === 'line') return new Set(strings.filter((s) => s.to === focus.id).map((s) => s.key))
    return new Set(strings.filter((s) => s.from === focus.id).map((s) => s.key))
  }, [focus, strings])

  const usedCount = (id: DetailKey) => strings.filter((s) => s.from === id).length
  const reached = timeline.find((e) => e.reached === 'reached')?.stage

  return (
    <div
      ref={viewRef}
      className="wall-view"
      onPointerDown={(e) => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pointers.current.size === 2) {
          const [a, b] = [...pointers.current.values()]
          pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: cam.s }
          drag.current = null
          return
        }
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }
      }}
      onPointerMove={(e) => {
        if (!pointers.current.has(e.pointerId)) return
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pinch.current && pointers.current.size === 2) {
          const [a, b] = [...pointers.current.values()]
          const rect = viewRef.current!.getBoundingClientRect()
          zoomTo(pinch.current.s * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d), (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top)
          return
        }
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const dx = e.clientX - d.x, dy = e.clientY - d.y
        if (!d.moved && Math.hypot(dx, dy) < 6) return
        if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        d.moved = true
        setCam((c) => clamp({ s: c.s, x: d.cx + dx, y: d.cy + dy }))
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId)
        if (pointers.current.size < 2) pinch.current = null
        setTimeout(() => (drag.current = null), 0)
      }}
      onPointerCancel={(e) => {
        pointers.current.delete(e.pointerId)
        pinch.current = null
        drag.current = null
      }}
      onWheel={(e) => {
        const rect = viewRef.current!.getBoundingClientRect()
        if (e.ctrlKey || e.metaKey) zoomTo(cam.s * (1 - e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top)
        else setCam((c) => clamp({ s: c.s, x: c.x - e.deltaX, y: c.y - e.deltaY }))
      }}
    >
      <div className="wall-lamp" aria-hidden="true" />
      <div
        className={`wall-board${focus ? ' has-focus' : ''}`}
        style={{ width: W, height: H, transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.s})` }}
      >
        <div className="wall-cork" aria-hidden="true" />

        {/* the target */}
        <div className="tape tape-target" style={{ left: 44, top: 34 }} aria-hidden="true">
          Target: {profile.name}, {profile.age}
        </div>
        <figure className="polaroid" style={{ left: 70, top: 96, transform: 'rotate(-4deg)' }}>
          <span className="pin" aria-hidden="true" />
          <img src={profile.photo} alt={`Your photo, pinned to the wall`} draggable={false} />
          <figcaption>{profile.town ? `${profile.name}. ${profile.town.split(',')[0]}.` : profile.name}</figcaption>
        </figure>
        <div className="marker-note" style={{ left: 300, top: 150, transform: 'rotate(6deg)' }} aria-hidden="true">
          everything
          <br />
          from here
          <svg width="70" height="40" viewBox="0 0 70 40" aria-hidden="true">
            <path d="M4 6 C 30 4, 50 14, 62 32 M62 32 l-12 -2 M62 32 l0 -12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>

        {/* stage headers */}
        {timeline.map((e, ci) => (
          <div
            key={e.stage}
            className={`tape tape-stage${e.stage === reached ? ' reached' : ''}`}
            style={{ left: COL_X + ci * (COL_W + COL_GAP) + 18, top: 46, transform: `rotate(${rot(ci + 40) * 0.7}deg)` }}
          >
            <span className="tape-n">{ci + 1}</span> {STAGE_LABEL[e.stage]}
          </div>
        ))}
        {timeline.map((e, ci) =>
          e.stage === reached ? (
            <span key="here" className="you-here" style={{ left: COL_X + ci * (COL_W + COL_GAP) + COL_W / 2, top: 14 }}>
              you got this far
            </span>
          ) : null,
        )}

        {/* string */}
        <svg className="wall-strings" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <defs>
            <filter id="string-shadow" x="-5%" y="-5%" width="110%" height="120%">
              <feDropShadow dx="0" dy="3" stdDeviation="1.6" floodColor="#2b1608" floodOpacity="0.45" />
            </filter>
          </defs>
          {strings.map((s) => (
            <path
              key={s.key}
              d={s.d}
              className={`string${lit ? (lit.has(s.key) ? ' lit' : ' dim') : ''}${animated ? ' draw' : ''}`}
              pathLength={1}
              style={{ animationDelay: `${300 + Math.round(900 * (1 - Math.pow(1 - s.order / Math.max(1, strings.length), 1.6)))}ms` }}
              filter="url(#string-shadow)"
            />
          ))}
        </svg>

        {/* cards */}
        {pins.map((p) =>
          p.kind === 'detail' ? (
            <button
              key={p.id}
              className={`icard icard-detail${focus && focus.kind === 'detail' && focus.id === p.id ? ' focused' : ''}`}
              style={{ left: p.x, top: p.y, width: CARD_W, transform: `rotate(${p.rot}deg)` }}
              onClick={() => {
                if (drag.current?.moved) return
                setFocus(p)
              }}
              onFocus={() => panToPin(p)}
              aria-label={`${p.label}: ${p.text}. Fed ${usedCount(p.id)} ${usedCount(p.id) === 1 ? 'line' : 'lines'}.`}
            >
              <span className="pin" aria-hidden="true" />
              <span className="icard-label">{p.label}</span>
              <span className="icard-hand">{p.text}</span>
            </button>
          ) : (
            <button
              key={p.id}
              className={`icard line${focus && focus.kind === 'line' && focus.id === p.id ? ' focused' : ''}`}
              style={{ left: p.x, top: p.y, width: CARD_W, transform: `rotate(${p.rot}deg)` }}
              onClick={() => {
                if (drag.current?.moved) return
                setFocus(p)
              }}
              onFocus={() => panToPin(p)}
              aria-label={`${p.stageName} line: ${p.text}`}
            >
              <span className="pin" aria-hidden="true" />
              <span className="icard-typed">{p.text}</span>
              <span className={`stamp-mini${p.sent ? '' : ' script'}`}>{p.sent ? 'Sent' : 'Script'}</span>
            </button>
          ),
        )}

        {/* the face */}
        <div className="face-cluster" style={{ left: 836, top: 590 }}>
          <div className="tape tape-small" style={{ left: 40, top: -26 }} aria-hidden="true">
            The face
          </div>
          <figure className="polaroid sm" style={{ left: 0, top: 10, transform: 'rotate(-3deg)' }}>
            <span className="pin" aria-hidden="true" />
            <img src={STRANGER.src} alt="A stranger's photo" draggable={false} />
            <figcaption>stranger</figcaption>
          </figure>
          <span className="marker-op" style={{ left: 128, top: 80 }} aria-hidden="true">
            +
          </span>
          <figure className="polaroid sm" style={{ left: 156, top: 0, transform: 'rotate(2deg)' }}>
            <span className="pin" aria-hidden="true" />
            <img src={profile.photo} alt="Your photo" draggable={false} />
            <figcaption>you</figcaption>
          </figure>
          <span className="marker-op" style={{ left: 284, top: 80 }} aria-hidden="true">
            =
          </span>
          <figure className="polaroid sm" style={{ left: 312, top: 14, transform: 'rotate(-1.5deg)' }}>
            <span className="pin" aria-hidden="true" />
            <div className="polaroid-face">
              <UncannyFace src={profile.photo} eyes={profile.eyes} self={0.45} intensity={0.4} alt={`${cloneName}: the stranger blended with you`} />
            </div>
            <figcaption>{cloneName}</figcaption>
          </figure>
          <div className="clipping" style={{ left: 30, top: 236, transform: 'rotate(1.2deg)' }}>
            <span className="pin" aria-hidden="true" />
            <b>People trust faces that look like their own.</b> In a trust game, players trusted partners whose faces were
            edited to resemble them more often.
            <span className="clip-src">DeBruine 2002, Proc. R. Soc. B</span>
          </div>
        </div>

        {/* sticky notes */}
        <div className="sticky" style={{ left: 1298, top: 560, transform: 'rotate(3deg)' }}>
          <span className="pin" aria-hidden="true" />
          Built on your phone
          <br />
          in {stats.built}.
          <br />
          {stats.details} of your details used.
          <br />0 photos uploaded.
        </div>
        <div className="sticky pink" style={{ left: 1290, top: 800, transform: 'rotate(-2.5deg)' }}>
          <span className="pin" aria-hidden="true" />
          {stats.early > 0 ? (
            <>
              {stats.early} replies stamped
              <br />
              before yours.
              {stats.finished > 0 && (
                <>
                  <br />
                  {stats.finished} finished your sentence.
                </>
              )}
            </>
          ) : (
            <>
              The script was
              <br />
              written before
              <br />
              you said hi.
            </>
          )}
        </div>
      </div>

      <div className="wall-zoom" role="group" aria-label="Zoom">
        <button className="iconbtn" aria-label="Zoom in" onClick={() => zoomTo(cam.s * 1.25)}>
          +
        </button>
        <button className="iconbtn" aria-label="Zoom out" onClick={() => zoomTo(cam.s / 1.25)}>
          −
        </button>
      </div>

      <AnimatePresence>
        {focus && (
          <motion.div
            className="wall-sheet"
            role="dialog"
            aria-label={focus.kind === 'line' ? `${focus.stageName} line` : focus.label}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0 }}
          >
            <button className="iconbtn wall-sheet-x" aria-label="Close" onClick={() => setFocus(null)}>
              <Icon name="x" size={20} />
            </button>
            {focus.kind === 'line' ? (
              <>
                <span className="sheet-kicker">{focus.stageName}</span>
                <p className="sheet-quote">"{focus.text}"</p>
                {focus.uses.length > 0 ? (
                  <p className="sheet-meta">
                    Fed by: {[...new Set(focus.uses.map((u) => sourceLabel(u, profile)))].join(' · ')}
                  </p>
                ) : (
                  <p className="sheet-meta">No profile detail. This line is pure script.</p>
                )}
                {STAGE_FLAG_IDS[focus.stage as keyof typeof STAGE_FLAG_IDS]?.slice(0, 1).map((id) => {
                  const f = FLAGS.find((x) => x.id === id)
                  return f ? (
                    <p key={id} className="sheet-todo">
                      <b>If a match does this:</b> {f.todo}
                    </p>
                  ) : null
                })}
              </>
            ) : (
              <>
                <span className="sheet-kicker">{focus.label}</span>
                <p className="sheet-quote">"{focus.text}"</p>
                <p className="sheet-meta">
                  {usedCount(focus.id) > 0 ? `Fed ${usedCount(focus.id)} ${usedCount(focus.id) === 1 ? 'line' : 'lines'} of the con.` : 'Not used in your chat. A scammer would still keep it on file.'}
                </p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
