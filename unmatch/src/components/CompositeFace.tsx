import type { CSSProperties } from 'react'
import type { Eyes } from '../lib/types'

/** A face assembled from five horizontal strips, the way an identikit is. */
export const BANDS = [
  { id: 'hair', label: 'Hair', t: 0, b: 0.3 },
  { id: 'eyes', label: 'Eyes', t: 0.3, b: 0.47 },
  { id: 'nose', label: 'Nose', t: 0.47, b: 0.6 },
  { id: 'mouth', label: 'Mouth', t: 0.6, b: 0.74 },
  { id: 'chin', label: 'Chin', t: 0.74, b: 1 },
] as const

export type Face = { src: string; eyes: Eyes }

/** Where the eyes land in every strip, so strips from different photos line up. */
const TARGET = { lx: 0.39, rx: 0.61, y: 0.4 }

/** Scale and move a 3:4 photo so its eyes sit on the shared eye line. */
export function place(f: Face, mirror = false): CSSProperties {
  const lx = mirror ? 1 - f.eyes.r[0] : f.eyes.l[0]
  const rx = mirror ? 1 - f.eyes.l[0] : f.eyes.r[0]
  const ly = (f.eyes.l[1] + f.eyes.r[1]) / 2
  const sep = Math.max(0.08, rx - lx)
  const w = ((TARGET.rx - TARGET.lx) / sep) * 100
  return {
    width: `${w}%`,
    height: `${w}%`,
    left: `${TARGET.lx * 100 - lx * w}%`,
    top: `${TARGET.y * 100 - ly * w}%`,
    transform: mirror ? 'scaleX(-1)' : undefined,
  }
}

type Props = {
  /** the face each strip starts as (one per band, or one for all) */
  from: Face[]
  /** the face every strip turns into */
  to: Face
  /** how many strips, top down, have turned into `to` */
  done: number
  /** horizontal misalignment (px) of strips that have not turned yet */
  shifts?: number[]
  tone?: 'color' | 'print'
  /** labels beside each strip */
  tabs?: (i: number, turned: boolean) => { title: string; sub: string } | null
  className?: string
  alt: string
}

export function CompositeFace({ from, to, done, shifts = [-10, 12, -6, 14, -8], tone = 'color', tabs, className, alt }: Props) {
  return (
    <div className={`cf ${tone}${tabs ? ' has-tabs' : ''}${className ? ' ' + className : ''}`} role="img" aria-label={alt}>
      <div className="cf-face">
        {BANDS.map((band, i) => {
          const turned = i < done
          const src = from[i] ?? from[0]
          const gap = 0.45
          return (
            <div
              key={band.id}
              className={`cf-band${turned ? ' on' : ''}`}
              style={{
                clipPath: `inset(calc(${band.t * 100}% + ${i === 0 ? 0 : gap}%) 0 calc(${(1 - band.b) * 100}% + ${i === BANDS.length - 1 ? 0 : gap}%) 0)`,
                transform: `translateX(${turned ? 0 : shifts[i] ?? 0}px)`,
              }}
            >
              <img className="cf-a" src={src.src} alt="" draggable={false} style={place(src)} />
              <img className="cf-b" src={to.src} alt="" draggable={false} style={place(to)} />
            </div>
          )
        })}
      </div>
      {tabs && (
        <div className="cf-tabs" aria-hidden="true">
          {BANDS.map((band, i) => {
            const t = tabs(i, i < done)
            return (
              <div key={band.id} className={`cf-tab${i < done ? ' on' : ''}`} style={{ top: `${((band.t + band.b) / 2) * 100}%` }}>
                {t && (
                  <>
                    <b>{t.title}</b>
                    <span>{t.sub}</span>
                  </>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
