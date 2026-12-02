import { useId, useMemo } from 'react'
import type { Photo } from '../lib/types'
import { usePhotoURL } from '../lib/store'
import { copy } from '../copy'

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

interface Bite {
  cx: number
  cy: number
  r: number
}

/** A bite = an arc of overlapping circles along one edge, like a set of teeth. */
function bitesFor(id: string, stage: number): Bite[] {
  const rnd = hash(id)
  const out: Bite[] = []
  const n = stage === 1 ? 1 : stage === 2 ? 2 : 4
  for (let b = 0; b < n; b++) {
    const edge = Math.floor(rnd() * 4)
    const along = 18 + rnd() * 64
    const depth = stage === 3 ? 26 + rnd() * 10 : 14 + rnd() * 8
    const [ex, ey] = edge === 0 ? [along, 0] : edge === 1 ? [100, along] : edge === 2 ? [along, 100] : [0, along]
    out.push({ cx: ex, cy: ey, r: depth })
    // scallops = tooth marks around the main bite
    for (let k = -2; k <= 2; k++) {
      const a = (edge * Math.PI) / 2 + Math.PI / 2 + k * 0.42
      out.push({ cx: ex + Math.cos(a) * depth * 0.92, cy: ey + Math.sin(a) * depth * 0.92, r: depth * 0.28 })
    }
  }
  return out
}

interface Props {
  photo: Photo
  stage?: 0 | 1 | 2 | 3
  size?: number | string
  onClick?: () => void
  label?: string
  eyed?: boolean
}

export function BittenThumb({ photo, stage = 0, onClick, label, eyed }: Props) {
  const url = usePhotoURL(photo)
  const mid = useId().replace(/:/g, '')
  const bites = useMemo(() => (stage ? bitesFor(photo.id, stage) : []), [photo.id, stage])
  const crumbs = useMemo(() => {
    const rnd = hash(photo.id + 'c')
    return Array.from({ length: stage * 5 }, () => ({ x: rnd() * 100, y: 70 + rnd() * 28, r: 0.8 + rnd() * 1.8 }))
  }, [photo.id, stage])
  const Tag = onClick ? 'button' : 'div'

  return (
    <Tag
      className={`thumb stage-${stage}${eyed ? ' eyed' : ''}`}
      onClick={onClick}
      aria-label={label ?? (stage === 3 ? `${copy.eatenThumb}. ${copy.eatenHint}` : stage ? 'Photo with bite marks' : 'Meal photo')}
      type={onClick ? 'button' : undefined}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <mask id={`m${mid}`}>
            <rect width="100" height="100" fill="#fff" />
            {bites.map((b, i) => (
              <circle key={i} cx={b.cx} cy={b.cy} r={b.r} fill="#000" className="bite" style={{ animationDelay: `${i * 30}ms` }} />
            ))}
          </mask>
        </defs>
        <g mask={stage ? `url(#m${mid})` : undefined}>
          {url ? (
            <image href={url} width="100" height="100" preserveAspectRatio="xMidYMid slice" opacity={stage === 3 ? 0.18 : 1} />
          ) : (
            <rect width="100" height="100" fill="var(--surface-2)" />
          )}
        </g>
        {stage > 0 &&
          bites
            .filter((_, i) => i % 6 === 0)
            .map((b, i) => <circle key={i} cx={b.cx} cy={b.cy} r={b.r + 1.2} fill="none" stroke="rgba(120,40,30,.55)" strokeWidth="1.4" mask={`url(#m${mid})`} />)}
        {crumbs.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r={c.r} fill="#c9a36b" opacity="0.8" />
        ))}
      </svg>
      {stage === 3 && (
        <span className="thumb-eaten">
          <strong>{copy.eatenThumb}</strong>
        </span>
      )}
    </Tag>
  )
}
