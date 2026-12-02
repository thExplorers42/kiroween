import { motion } from 'motion/react'
import { useEffect } from 'react'
import type { FoodItem } from '../lib/types'
import { FoodCrop } from './FoodCrop'

export interface FeedingEvent {
  key: string
  src?: string
  aspect: number
  items: FoodItem[]
}

interface Props {
  event: FeedingEvent
  /** hero box size */
  width: number
  height: number
  /** mouth position within the hero box */
  mouth: { x: number; y: number }
  /** top-left of the plate; defaults to top centre */
  plateAt?: { x: number; y: number }
  reduced: boolean
  onBite: (i: number) => void
  onDone: () => void
}

/** On twos: hold each drawing for 1/12 s, like a hand-animated figure. */
const onTwos = (seconds: number) => {
  const n = Math.max(2, Math.round(seconds * 12))
  return (t: number) => Math.round(t * n) / n
}

const PLATE = 150
const CROP = 78

/**
 * The plate drops in above Morsel, each item pops out of the photo at its real position
 * and arcs into the mouth, one bite per item.
 */
export function EatAnimation({ event, width, mouth, plateAt, reduced, onBite, onDone }: Props) {
  const items = event.items.slice(0, 8)
  const plateX = plateAt?.x ?? width / 2 - PLATE / 2
  const plateY = plateAt?.y ?? 8
  const step = reduced ? 0.15 : 0.55
  const start = reduced ? 0.1 : 0.45

  useEffect(() => {
    const timers = items.map((_, i) => window.setTimeout(() => onBite(i), (start + i * step + (reduced ? 0.2 : 0.75)) * 1000))
    const end = window.setTimeout(onDone, (start + items.length * step + (reduced ? 0.6 : 1.4)) * 1000)
    return () => {
      timers.forEach(clearTimeout)
      clearTimeout(end)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.key])

  return (
    <div className="eat-layer" aria-hidden="true">
      <motion.div
        className="eat-plate"
        style={{ left: plateX, top: plateY, width: PLATE, height: PLATE / event.aspect }}
        initial={{ opacity: 0, scale: 0.6, rotate: -6 }}
        // The plate is shown just long enough to recognise, then dims so the cut-out items carry the eye.
        animate={{ opacity: [0, 1, 0.35, 0.35, 0], scale: [0.6, 1, 0.94, 0.94, 0.85], rotate: [-6, 0, 0, 0, 4] }}
        transition={{ duration: start + items.length * step + 0.6, times: [0, 0.1, 0.24, 0.85, 1] }}
      >
        {event.src && <img src={event.src} alt="" />}
      </motion.div>
      {items.map((it, i) => {
        const [bx, by, bw, bh] = it.bbox ?? [0.25 + (i % 3) * 0.2, 0.3 + Math.floor(i / 3) * 0.2, 0.2, 0.2]
        const sx = plateX + (bx + bw / 2) * PLATE - CROP / 2
        const sy = plateY + ((by + bh / 2) * PLATE) / event.aspect - CROP / 2
        const ex = mouth.x - CROP / 2
        const ey = mouth.y - CROP / 2
        const midX = (sx + ex) / 2 + (i % 2 ? 40 : -40)
        const midY = Math.min(sy, ey) - 30
        const delay = start + i * step
        return (
          <motion.div
            key={it.id}
            className="eat-morsel"
            initial={{ x: sx, y: sy, scale: 0.2, opacity: 0 }}
            animate={
              reduced
                ? { x: [sx, ex], y: [sy, ey], scale: [1, 0.3], opacity: [1, 0] }
                : { x: [sx, sx, midX, ex], y: [sy, sy - 14, midY, ey], scale: [0.5, 1.2, 1, 0.25], opacity: [0, 1, 1, 0] }
            }
            transition={{ delay, duration: reduced ? 0.3 : 0.85, times: reduced ? undefined : [0, 0.2, 0.55, 1], ease: reduced ? 'easeOut' : onTwos(0.85 / 3) }}
          >
            <FoodCrop src={event.src} bbox={it.bbox} aspect={event.aspect} size={CROP} />
            <span className="eat-label">{it.name.replace(/\s*\(.*?\)\s*/g, ' ').trim()}</span>
          </motion.div>
        )
      })}
    </div>
  )
}
