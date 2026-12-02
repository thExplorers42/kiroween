import { useEffect, useState } from 'react'
import type { Balance, Mood } from '../lib/types'

interface Props {
  mood: Mood
  balance: Balance
  chewing?: boolean
  mouthOpen?: boolean
  size?: number
  /** -1..1, where the eyes look horizontally (toward the larder when hungry) */
  look?: number
  label?: string
}

const GROUP_COLORS: Record<string, string> = {
  veg: '#7fae6a',
  fruit: '#d9764f',
  protein: '#c9a36b',
  grain: '#d8c08c',
  dairy: '#ece3d0',
  fat: '#b88a3e',
}

/**
 * Morsel. Shape never changes with calories. Detail grows with balance:
 * sprouts (plants), sheen (fibre), horns (protein), belly spots (variety).
 */
export function Morsel({ mood, balance, chewing, mouthOpen, size = 220, look = 0, label }: Props) {
  const [blink, setBlink] = useState(false)
  useEffect(() => {
    let t: number
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true)
        window.setTimeout(() => setBlink(false), 140)
        loop()
      }, 2400 + Math.random() * 3200)
    }
    loop()
    return () => clearTimeout(t)
  }, [])

  const hungry = mood === 'hungry' || mood === 'ravenous'
  const sleepy = mood === 'sleepy'
  const happy = mood === 'full' || mood === 'content'
  const sprouts = balance.veg >= 0.75 ? 3 : balance.veg >= 0.3 ? 2 : balance.veg > 0 ? 1 : 0
  const horn = 0.55 + balance.protein * 0.45
  const sheen = 0.08 + balance.fibre * 0.5
  const open = mouthOpen || chewing
  const px = look * 4
  const eyeClosed = blink || sleepy
  const pupilR = hungry ? 4.2 : 6.5

  return (
    <svg
      className={`morsel mood-${mood}${chewing ? ' chewing' : ''}`}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `Morsel, ${mood}`}
    >
      <defs>
        <radialGradient id="mb-body" cx="45%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#4a2a4f" />
          <stop offset="65%" stopColor="#2a1630" />
          <stop offset="100%" stopColor="#170b1b" />
        </radialGradient>
        <radialGradient id="mb-belly" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#5d3a55" />
          <stop offset="100%" stopColor="#3a2140" />
        </radialGradient>
        <radialGradient id="mb-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff9a4d" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ff9a4d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mb-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity={sheen} />
          <stop offset="60%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="mb-mouth">
          <path d={open ? 'M70 128 Q100 168 130 128 Q100 140 70 128Z' : 'M72 132 Q100 146 128 132 Q100 138 72 132Z'} />
        </clipPath>
      </defs>

      <ellipse className="m-shadow" cx="100" cy="186" rx="58" ry="7" fill="#000" opacity="0.45" />

      <g className="m-body">
        {/* horns */}
        <g className="m-horns" fill="#e8dcc4" opacity={0.75 + balance.protein * 0.25}>
          <path d={`M62 62 Q${50 - horn * 10} ${40 - horn * 22} ${46 - horn * 6} ${30 - horn * 18} Q66 44 74 58Z`} />
          <path d={`M138 62 Q${150 + horn * 10} ${40 - horn * 22} ${154 + horn * 6} ${30 - horn * 18} Q134 44 126 58Z`} />
        </g>

        {/* sprouts */}
        <g className="m-sprouts">
          {sprouts >= 1 && <Sprout x={100} y={44} r={0} />}
          {sprouts >= 2 && <Sprout x={86} y={47} r={-22} />}
          {sprouts >= 3 && <Sprout x={114} y={47} r={22} />}
        </g>

        {/* body */}
        <path
          d="M100 42 C146 42 172 78 170 122 C168 160 140 184 100 184 C60 184 32 160 30 122 C28 78 54 42 100 42Z"
          fill="url(#mb-body)"
        />
        <path d="M100 42 C146 42 172 78 170 122 C168 160 140 184 100 184 C60 184 32 160 30 122 C28 78 54 42 100 42Z" fill="url(#mb-sheen)" />

        {/* little arms */}
        <path className="m-arm-l" d="M36 128 Q20 140 28 152 Q36 150 42 140Z" fill="#2a1630" />
        <path className="m-arm-r" d="M164 128 Q180 140 172 152 Q164 150 158 140Z" fill="#2a1630" />

        {/* belly */}
        <ellipse cx="100" cy="150" rx="44" ry="30" fill="url(#mb-belly)" />
        <ellipse className="m-glow" cx="100" cy="150" rx="40" ry="26" fill="url(#mb-glow)" opacity={happy ? 1 : 0.25} />
        {balance.groups.slice(0, 6).map((g, i) => {
          const pos = [
            [84, 146],
            [104, 140],
            [118, 154],
            [92, 162],
            [112, 168],
            [76, 160],
          ][i]
          return <circle key={g} className="m-spot" cx={pos[0]} cy={pos[1]} r={4.2} fill={GROUP_COLORS[g] ?? '#aaa'} opacity={0.8} />
        })}

        {/* eyes */}
        <g className="m-eyes" transform={`translate(${px} 0)`}>
          {/* side eyes */}
          {[
            [64, 92, 7],
            [136, 92, 7],
          ].map(([x, y, r], i) =>
            eyeClosed || happy ? (
              <path
                key={i}
                d={happy && !sleepy ? `M${x - r} ${y + 1} Q${x} ${y - r} ${x + r} ${y + 1}` : `M${x - r} ${y} Q${x} ${y + r * 0.6} ${x + r} ${y}`}
                stroke="#e8dcc4"
                strokeWidth="2.4"
                fill="none"
                strokeLinecap="round"
              />
            ) : (
              <g key={i}>
                <circle cx={x} cy={y} r={r} fill="#efe4cf" />
                <circle cx={x + px * 0.4} cy={y + 1} r={hungry ? 2 : 3.2} fill="#1a0d12" />
              </g>
            ),
          )}
          {/* the big eye */}
          {eyeClosed ? (
            <path d="M80 98 Q100 110 120 98" stroke="#e8dcc4" strokeWidth="3" fill="none" strokeLinecap="round" />
          ) : (
            <g className="m-bigeye">
              <ellipse cx="100" cy="96" rx="20" ry={hungry ? 21 : 18} fill="#f3ead8" />
              <circle cx={100 + px} cy="98" r="11" fill={hungry ? '#e2582b' : '#d98a3a'} />
              <circle cx={100 + px} cy="98" r={pupilR} fill="#140a0e" />
              <circle cx={96 + px} cy="93" r="2.6" fill="#fff" opacity="0.9" />
              {happy && <path d="M79 102 Q100 122 121 102 Q121 118 100 118 Q79 118 79 102Z" fill="#3a2140" />}
            </g>
          )}
        </g>

        {/* mouth */}
        <g className="m-mouth">
          <path
            d={open ? 'M70 128 Q100 168 130 128 Q100 140 70 128Z' : 'M72 132 Q100 146 128 132 Q100 138 72 132Z'}
            fill="#12070d"
          />
          <g clipPath="url(#mb-mouth)">
            {open && <ellipse cx="100" cy="152" rx="14" ry="8" fill="#b8455a" />}
            {[78, 88, 98, 108, 118].map((x) => (
              <path key={x} d={`M${x} ${open ? 128 : 131} l4 ${open ? 7 : 5} l4 -${open ? 7 : 5}Z`} fill="#f3ead8" transform={`translate(-2 ${open ? 3 : 1})`} />
            ))}
          </g>
          {hungry && <path className="m-drool" d="M122 138 q2 10 0 14 q-3 4 -4 0 q-1 -6 4 -14Z" fill="#9fd3e6" opacity="0.8" />}
          {mood === 'peckish' && !open && <path className="m-tongue" d="M108 136 q6 8 12 0" fill="#b8455a" />}
        </g>
      </g>

      {sleepy && (
        <g className="m-zzz" fill="#e8dcc4" fontFamily="Fraunces, serif" fontStyle="italic">
          <text x="150" y="58" fontSize="16">z</text>
          <text x="162" y="42" fontSize="12">z</text>
        </g>
      )}
    </svg>
  )
}

function Sprout({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g className="m-sprout" transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M0 0 Q-1 -10 0 -16" stroke="#6b8f4e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M0 -14 Q-12 -22 -14 -12 Q-6 -8 0 -14Z" fill="#7fae6a" />
      <path d="M0 -16 Q10 -26 14 -16 Q6 -11 0 -16Z" fill="#94c07c" />
    </g>
  )
}
