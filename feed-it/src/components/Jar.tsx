import { useId } from 'react'
import type { Jar as JarData } from '../lib/feast'
import type { Photo } from '../lib/types'
import { usePhotoURL } from '../lib/store'

/**
 * A day, preserved. Up to three of the day's photos float in the brine, the brine is tinted by
 * the day's balance (never by how much was eaten: every non-empty jar is filled to the same line),
 * a wax seal when every plate was fed, the lid ajar when one is still waiting.
 * An empty day is a clean, empty jar. Nothing more.
 */
export function Jar({ jar, size = 72, label, eyes }: { jar: JarData; size?: number; label?: string; eyes?: boolean }) {
  const id = useId().replace(/:/g, '')
  const shown = jar.photos.slice(-3)
  const tint = brine(jar)
  const state = jar.empty ? 'empty' : jar.sealed ? 'sealed' : 'open'
  const slots = [
    { x: 30, y: 62, r: 15 },
    { x: 52, y: 74, r: 13 },
    { x: 44, y: 50, r: 11 },
  ]
  return (
    <svg className={`jar jar-${state}${jar.cravingMet ? ' jar-craving' : ''}`} viewBox="0 0 80 100" width={size} height={size * 1.25} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <clipPath id={`b${id}`}>
          <path d="M14 34 Q14 28 20 28 H60 Q66 28 66 34 V86 Q66 94 58 94 H22 Q14 94 14 86 Z" />
        </clipPath>
        <linearGradient id={`g${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      {/* the brine and what floats in it */}
      <g clipPath={`url(#b${id})`}>
        <rect x="0" y="0" width="80" height="100" fill="rgb(0 0 0 / 0.35)" />
        {!jar.empty && <rect x="0" y="40" width="80" height="60" fill={tint} opacity="0.55" />}
        {shown.map((p, i) => (
          <Floater key={p.id} photo={p} {...slots[i]} clip={`${id}c${i}`} />
        ))}
        {!jar.empty && <Charm kind={strongest(jar)} />}
        {!jar.empty && <path d="M0 40 Q20 37 40 40 T80 40" fill="none" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1" />}
        {state === 'open' && eyes && (
          <g className="jar-eyes">
            <ellipse cx="33" cy="36" rx="2.6" ry="1.8" fill="var(--candle-2)" />
            <ellipse cx="45" cy="36" rx="3.4" ry="2.2" fill="var(--candle-2)" />
          </g>
        )}
      </g>
      {/* glass */}
      <path d="M14 34 Q14 28 20 28 H60 Q66 28 66 34 V86 Q66 94 58 94 H22 Q14 94 14 86 Z" fill={`url(#g${id})`} stroke="rgb(244 234 217 / 0.55)" strokeWidth="1.6" />
      <path d="M19 38 V82" stroke="rgb(255 255 255 / 0.28)" strokeWidth="2.4" strokeLinecap="round" />
      {/* neck */}
      <rect x="18" y="22" width="44" height="7" rx="2" fill="none" stroke="rgb(244 234 217 / 0.55)" strokeWidth="1.6" />
      {/* lid */}
      {state === 'sealed' && (
        <g>
          <rect x="15" y="14" width="50" height="10" rx="3" fill="#6b5236" stroke="#3a2a1a" strokeWidth="1" />
          <path d="M15 19 H65" stroke="#8a6b47" strokeWidth="1" />
          <path d="M34 22 Q33 30 35 33 Q37 30 36 24 Z M44 22 Q46 27 45 29 Q43 27 43 22 Z" fill="var(--wax)" />
          <circle cx="40" cy="20" r="6.5" fill="var(--wax)" />
          <circle cx="40" cy="20" r="3.8" fill="none" stroke="rgb(0 0 0 / 0.3)" strokeWidth="1" />
        </g>
      )}
      {state === 'empty' && <rect x="15" y="14" width="50" height="10" rx="3" fill="#4a3a28" stroke="#3a2a1a" strokeWidth="1" />}
      {state === 'open' && (
        <g transform="rotate(-24 20 18)">
          <rect x="12" y="6" width="50" height="10" rx="3" fill="#6b5236" stroke="#3a2a1a" strokeWidth="1" />
        </g>
      )}
      {jar.cravingMet && !jar.empty && (
        <g className="jar-star">
          <path d="M66 50 l2.4 5 5.4 .6 -4 3.7 1.1 5.3 -4.9-2.7 -4.9 2.7 1.1-5.3 -4-3.7 5.4-.6z" fill="var(--candle)" stroke="#5a3a10" strokeWidth=".8" />
        </g>
      )}
    </svg>
  )
}

function Charm({ kind }: { kind: ReturnType<typeof strongest> }) {
  if (kind === 'veg') return <path d="M36 78c1-9 7-12 7-12s0 6 3 11c-4 2-8 3-10 1z" fill="#8cc56a" />
  if (kind === 'protein') return <ellipse cx="40" cy="76" rx="4.2" ry="2.6" fill="#e7c39a" />
  if (kind === 'fibre') return <path d="M40 66v14M36 71h8M37 76h6" stroke="#e0ac4c" strokeWidth="1.5" fill="none" strokeLinecap="round" />
  if (kind === 'variety')
    return (
      <g fill="#f3b45a">
        <circle cx="33" cy="76" r="1.7" />
        <circle cx="40" cy="73" r="1.7" />
        <circle cx="47" cy="76" r="1.7" />
      </g>
    )
  return null
}

function Floater({ photo, x, y, r, clip }: { photo: Photo; x: number; y: number; r: number; clip: string }) {
  const url = usePhotoURL(photo)
  if (!url) return null
  return (
    <g className="floater">
      <clipPath id={clip}>
        <circle cx={x} cy={y} r={r} />
      </clipPath>
      <image href={url} x={x - r} y={y - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} opacity={photo.mealId ? 0.92 : 0.5} />
      <circle cx={x} cy={y} r={r} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.8" />
    </g>
  )
}

/** The brine colour: whichever balance axis is strongest that day. Never reads energy or amount. */
function brine(j: JarData): string {
  const b = j.balance
  const axes: [number, string][] = [
    [b.veg, '#6f9e4a'],
    [b.protein, '#a2622f'],
    [b.fibre, '#c99a3c'],
    [b.variety, '#7a6aa8'],
  ]
  const top = axes.reduce((a, c) => (c[0] > a[0] ? c : a))
  return top[0] > 0 ? top[1] : '#8a7a62'
}

/** The strongest axis of a jar, for the reveal's one line. */
export function strongest(j: JarData): 'veg' | 'protein' | 'fibre' | 'variety' | 'none' {
  const b = j.balance
  const order = ['veg', 'protein', 'fibre', 'variety'] as const
  let best: (typeof order)[number] | 'none' = 'none'
  let v = 0.25
  for (const k of order) if (b[k] > v) ((best = k), (v = b[k]))
  return best
}
