import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Eyes } from '../lib/types'

export type Face = { src: string; eyes: Eyes }

/** Where the eyes land, so photos of different people line up. */
const TARGET = { lx: 0.39, rx: 0.61, y: 0.4 }

/** Scale and move a 3:4 photo so its eyes sit on the shared eye line. */
function place(f: Face): CSSProperties {
  const lx = f.eyes.l[0]
  const rx = f.eyes.r[0]
  const ly = (f.eyes.l[1] + f.eyes.r[1]) / 2
  const sep = Math.max(0.08, rx - lx)
  const w = ((TARGET.rx - TARGET.lx) / sep) * 100
  return { width: `${w}%`, height: `${w}%`, left: `${TARGET.lx * 100 - lx * w}%`, top: `${TARGET.y * 100 - ly * w}%` }
}

/**
 * A profile photo that is never quite one person. Several faces, aligned on the eyes,
 * cross-fade so slowly that at almost any moment you are looking at a blend.
 * Nothing is labelled; you only notice if you keep looking.
 */
export function DriftFace({ faces, hold = 5200, alt, className }: { faces: Face[]; hold?: number; alt: string; className?: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (faces.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((n) => (n + 1) % faces.length), hold)
    return () => clearInterval(t)
  }, [faces.length, hold])
  return (
    <div className={`drift${className ? ' ' + className : ''}`} role="img" aria-label={alt}>
      <div className="drift-in">
        {faces.map((f, n) => (
          <img key={f.src} src={f.src} alt="" draggable={false} style={{ ...place(f), opacity: n === i ? 1 : 0 }} />
        ))}
      </div>
    </div>
  )
}
