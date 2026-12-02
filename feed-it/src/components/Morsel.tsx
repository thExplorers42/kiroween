import { useEffect, useId, useRef, useState } from 'react'
import type { Balance, Mood } from '../lib/types'
import { useHaunt } from '../lib/haunt'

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

/** Felt swatches. Morsel is cut from rust felt; hunger is the one sick colour shift. */
const FELT = {
  body: '#b9472b',
  bodyHungry: '#7d8a3a',
  belly: '#ead9b8',
  bellyHungry: '#c9c79a',
  dark: '#2a1a14',
  thread: '#f3e7cf',
  wire: '#3a2a20',
  horn: '#efe2c4',
  button: '#f2e6cc',
  buttonRim: '#cbb790',
  mouth: '#4a1414',
  tongue: '#c25a5a',
}
const GROUP_FELT: Record<string, string> = {
  veg: '#6f9a4e',
  fruit: '#d8743c',
  protein: '#c79a62',
  grain: '#d9bd72',
  dairy: '#f4efe2',
}
/** Six seeds looped at 12 fps: the felt "boils" like a hand-animated figure. */
const BOIL_SEEDS = [3, 11, 19, 27, 35, 43]

/**
 * Morsel, a felt plush figure. Its shape never changes with calories. Detail grows with
 * balance: felt sprouts (plants), fluffier nap (fibre), stuffed horns (protein), sewn-on
 * patches (variety). Hungry Morsel turns a bilious green, its big button eye comes loose.
 */
export function Morsel({ mood, balance, chewing, mouthOpen, size = 220, look = 0, label }: Props) {
  const uid = useId().replace(/:/g, '')
  const haunt = useHaunt()
  const turb = useRef<SVGFETurbulenceElement>(null)
  const turb2 = useRef<SVGFETurbulenceElement>(null)
  const [blink, setBlink] = useState(false)

  // Material boil: re-seed the felt noise on twos (12 fps). Only on the full haunt tier.
  useEffect(() => {
    if (haunt !== 'full') return
    let i = 0
    const t = window.setInterval(() => {
      if (document.hidden) return
      i = (i + 1) % BOIL_SEEDS.length
      turb.current?.setAttribute('seed', String(BOIL_SEEDS[i]))
      turb2.current?.setAttribute('seed', String(BOIL_SEEDS[i] + 5))
    }, 1000 / 12)
    return () => clearInterval(t)
  }, [haunt])

  useEffect(() => {
    if (haunt === 'off') return
    let t: number
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true)
        window.setTimeout(() => setBlink(false), 167) // two frames on twos
        loop()
      }, 2600 + Math.random() * 3400)
    }
    loop()
    return () => clearTimeout(t)
  }, [haunt])

  const hungry = mood === 'hungry' || mood === 'ravenous'
  const ravenous = mood === 'ravenous'
  const sleepy = mood === 'sleepy'
  const full = mood === 'full'
  const open = mouthOpen || chewing
  const sprouts = balance.veg >= 0.75 ? 3 : balance.veg >= 0.3 ? 2 : balance.veg > 0 ? 1 : 0
  const horn = 0.6 + balance.protein * 0.4
  const nap = 0.05 + balance.fibre * 0.22
  const px = Math.max(-1, Math.min(1, look)) * 5
  const lidDown = blink || sleepy
  const body = hungry ? FELT.bodyHungry : FELT.body
  const belly = hungry ? FELT.bellyHungry : FELT.belly
  const f = haunt === 'off' ? undefined : `url(#felt-${uid})`

  const BODY = 'M101 44 C141 41 168 70 171 110 C174 152 150 182 103 184 C58 186 30 160 29 118 C27 76 58 47 101 44Z'

  return (
    <svg
      className={`morsel mood-${mood}${chewing ? ' chewing' : ''}${hungry ? ' is-hungry' : ''}`}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `Morsel, ${mood}`}
    >
      <defs>
        {/* Felt: fuzzy cut edge (displacement) and fibre speckle (fine noise multiplied in). */}
        <filter id={`felt-${uid}`} x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed={BOIL_SEEDS[0]} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="edge" />
          <feTurbulence ref={turb2} type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed={BOIL_SEEDS[0] + 5} result="fibre" />
          <feColorMatrix in="fibre" type="saturate" values="0" result="grey" />
          <feComponentTransfer in="grey" result="speck">
            <feFuncR type="linear" slope="0.55" intercept="0.62" />
            <feFuncG type="linear" slope="0.55" intercept="0.62" />
            <feFuncB type="linear" slope="0.55" intercept="0.62" />
            <feFuncA type="discrete" tableValues="1" />
          </feComponentTransfer>
          <feBlend in="edge" in2="speck" mode="multiply" result="tex" />
          <feComposite in="tex" in2="edge" operator="in" />
        </filter>
        <radialGradient id={`light-${uid}`} cx="42%" cy="28%" r="75%">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.16 + nap} />
          <stop offset="55%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
      </defs>

      <ellipse cx="100" cy="188" rx="60" ry="7" fill="#000" opacity="0.5" />

      <g className="m-body">
        {/* wire arms with felt mittens */}
        <g className="m-arms">
          <path className="m-arm-l" d="M38 128 C24 132 18 142 20 152" stroke={FELT.wire} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path className="m-arm-r" d="M162 128 C176 132 182 142 180 152" stroke={FELT.wire} strokeWidth="3" fill="none" strokeLinecap="round" />
          <g filter={f}>
            <circle cx="20" cy="154" r="7" fill={body} />
            <circle cx="180" cy="154" r="7" fill={body} />
          </g>
        </g>

        {/* stuffed felt horns */}
        <g className="m-horns" filter={f}>
          <path d={`M66 62 C${58 - horn * 8} ${44 - horn * 14} ${52 - horn * 8} ${34 - horn * 16} ${48 - horn * 6} ${26 - horn * 18} C64 38 74 48 80 56Z`} fill={FELT.horn} />
          <path d={`M134 60 C${142 + horn * 8} ${44 - horn * 14} ${148 + horn * 8} ${34 - horn * 16} ${152 + horn * 6} ${26 - horn * 18} C136 38 126 48 120 55Z`} fill={FELT.horn} />
        </g>

        {/* felt sprouts on a wire stem */}
        <g className="m-sprouts">
          {sprouts >= 1 && <Sprout x={101} y={46} r={0} f={f} />}
          {sprouts >= 2 && <Sprout x={88} y={49} r={-24} f={f} />}
          {sprouts >= 3 && <Sprout x={114} y={49} r={24} f={f} />}
        </g>

        {/* the body, cut from felt */}
        <g filter={f}>
          <path d={BODY} fill={body} style={{ transition: 'fill 0s' }} />
          <path d={BODY} fill={`url(#light-${uid})`} />
          {/* belly patch */}
          <path d="M100 124 C126 124 142 136 141 154 C140 172 122 178 100 178 C78 178 60 172 60 154 C59 136 75 124 100 124Z" fill={belly} />
        </g>
        {/* running stitch around the belly patch and a seam down the back of the head */}
        <path d="M100 129 C122 129 136 139 136 154 C135 168 120 173 100 173 C80 173 65 168 65 154 C65 139 78 129 100 129Z" fill="none" stroke={FELT.dark} strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="3.5 3.5" strokeLinecap="round" />
        <path d="M101 47 C99 58 101 66 100 74" fill="none" stroke={FELT.thread} strokeOpacity="0.6" strokeWidth="1.3" strokeDasharray="3 3.5" strokeLinecap="round" />

        {/* ravenous: the side seam has split and stuffing is poking out */}
        {ravenous && (
          <g className="m-split">
            <path d="M160 92 C166 100 167 110 165 118 C160 112 158 102 160 92Z" fill={FELT.dark} />
            <g filter={f}>
              <circle cx="164" cy="100" r="5" fill="#f3ead7" />
              <circle cx="168" cy="106" r="4.2" fill="#e9dfc8" />
              <circle cx="164" cy="112" r="3.6" fill="#f3ead7" />
            </g>
            <path d="M158 90 l5 3 M160 96 l5 2 M161 104 l5 1 M161 112 l5 0 M160 119 l4 -2" stroke={FELT.thread} strokeWidth="1.1" strokeLinecap="round" />
            <path className="m-loose" d="M160 119 C156 128 162 134 158 142" stroke={FELT.thread} strokeWidth="1.1" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* sewn-on patches, one per food group eaten today */}
        {balance.groups.slice(0, 5).map((g, i) => {
          const [x, y] = [
            [84, 146],
            [106, 140],
            [120, 158],
            [90, 164],
            [110, 168],
          ][i]
          return (
            <g key={g} className="m-patch">
              <circle cx={x} cy={y} r={5.4} fill={GROUP_FELT[g] ?? '#aaa'} filter={f} />
              <circle cx={x} cy={y} r={3.6} fill="none" stroke={FELT.dark} strokeOpacity="0.5" strokeWidth="0.9" strokeDasharray="1.6 1.6" />
            </g>
          )
        })}

        {/* eyes: two small black buttons and one big, slightly wrong cream button */}
        <g className="m-eyes" transform={`translate(${px} 0)`}>
          {[
            [66, 92],
            [136, 90],
          ].map(([x, y], i) =>
            ravenous && i === 0 ? (
              <g key={i} className="m-xeye">
                <path d={`M${x - 6} ${y - 6} L${x + 6} ${y + 6} M${x + 6} ${y - 6} L${x - 6} ${y + 6}`} stroke="#17110e" strokeWidth="3" strokeLinecap="round" />
                <path d={`M${x - 5} ${y - 6} L${x + 5} ${y + 5}`} stroke={FELT.thread} strokeWidth="0.8" strokeDasharray="2 2" />
              </g>
            ) : (
            <g key={i}>
              <circle cx={x} cy={y} r="7.5" fill="#17110e" />
              <circle cx={x - 1.8} cy={y} r="1.1" fill="#5a4a3e" />
              <circle cx={x + 1.8} cy={y} r="1.1" fill="#5a4a3e" />
              <circle cx={x - 2.6} cy={y - 3} r="1.6" fill="#fff" opacity="0.35" />
              {lidDown && <path d={`M${x - 9} ${y - 1} C${x - 4} ${y - 10} ${x + 4} ${y - 10} ${x + 9} ${y - 1} L${x + 9} ${y + 2} L${x - 9} ${y + 2}Z`} fill={body} filter={f} />}
            </g>
            ),
          )}
          {/* ravenous: the big button has come off and hangs by its thread over an empty socket */}
          {ravenous && (
            <>
              <ellipse cx="101" cy="96" rx="13" ry="12" fill="#1a0f0b" />
              <path d="M92 90 l3 2 M108 88 l-2 3 M90 102 l3 -1 M110 104 l-3 -2" stroke={FELT.thread} strokeWidth="1" strokeLinecap="round" />
              <path className="m-hangthread" d="M101 96 C110 100 112 104 118 104" stroke={FELT.thread} strokeWidth="1.3" fill="none" strokeLinecap="round" />
            </>
          )}
          <g transform={ravenous ? 'translate(124 114) rotate(38) scale(0.66) translate(-101 -96)' : `rotate(${hungry ? 28 : -8} 101 96)`}>
          <g className="m-bigeye">
            <circle cx="101" cy="96" r="20" fill={FELT.button} stroke={FELT.buttonRim} strokeWidth="3" />
            <circle cx="101" cy="96" r="14" fill="none" stroke={FELT.buttonRim} strokeWidth="1" opacity="0.7" />
            {[
              [-5, -5],
              [5, -5],
              [-5, 5],
              [5, 5],
            ].map(([dx, dy], i) => (
              <circle key={i} cx={101 + dx} cy={96 + dy} r="2.4" fill="#3b2c22" />
            ))}
            {/* cross-stitched thread holding the button on (looser when hungry) */}
            <path d={hungry ? 'M96 91 L106 101 M106 91 L97 102' : 'M96 91 L106 101 M106 91 L96 101'} stroke={FELT.body} strokeWidth="1.8" strokeLinecap="round" />
            {hungry && <path className="m-loose" d="M106 101 C112 110 108 118 114 124" stroke={FELT.thread} strokeWidth="1.2" fill="none" strokeLinecap="round" />}
          </g>
          </g>
          {lidDown && <path d="M79 95 C84 72 118 72 123 95 L123 98 L79 98Z" fill={body} filter={f} />}
          {full && !lidDown && <path d="M78 101 C86 114 116 114 124 101 A24 24 0 0 1 78 101Z" fill={body} filter={f} />}
        </g>

        {/* mouth: a stitched seam, or open with felt teeth */}
        <g className="m-mouth">
          {open ? (
            <>
              <path d="M70 126 C80 156 120 156 130 126 C118 133 82 133 70 126Z" fill={FELT.mouth} />
              <ellipse cx="100" cy="146" rx="13" ry="5" fill={FELT.tongue} />
              {[78, 89, 100, 111, 122].map((x) => (
                <path key={x} d={`M${x - 4} ${129.5} L${x} ${137} L${x + 4} ${129.5}Z`} fill={FELT.thread} />
              ))}
            </>
          ) : (
            <>
              <path d="M72 130 C86 139 114 139 128 130" stroke={FELT.dark} strokeWidth="2.4" fill="none" strokeLinecap="round" />
              {[78, 89, 100, 111, 122].map((x, i) => (
                <path key={x} d={`M${x} ${131 + (i === 2 ? 4 : i % 4 === 0 ? 0.5 : 3)} l0 -5`} stroke={FELT.dark} strokeWidth="1.6" strokeLinecap="round" />
              ))}
            </>
          )}
          {hungry && !open && (
            <g className="m-fangs">
              {(ravenous ? [76, 85, 94, 106, 115, 124] : [84, 116]).map((x, i) => (
                <path key={x} d={`M${x - 3.2} ${133.5 - Math.abs(x - 100) * 0.12} L${x + (i % 2 ? 1 : -1)} ${141 + (ravenous ? (i % 3) * 1.5 : 0)} L${x + 3.2} ${133.5 - Math.abs(x - 100) * 0.12}Z`} fill={FELT.thread} stroke={FELT.dark} strokeWidth="0.6" />
              ))}
            </g>
          )}
          {ravenous && !open && (
            <g className="m-scraps">
              {/* torn corners of your photos, stuck in its teeth */}
              <g transform="translate(64 128) rotate(-18)">
                <rect width="11" height="9" fill="#f4efe2" />
                <rect x="1.6" y="1.6" width="7.8" height="5.4" fill="#c7863f" />
                <path d="M11 0 L11 9 L8 7 L9.5 4.5 L7.5 2Z" fill="#2a1a14" opacity="0.35" />
              </g>
              <g transform="translate(126 136) rotate(24)">
                <rect width="9" height="8" fill="#f4efe2" />
                <rect x="1.4" y="1.4" width="6.2" height="4.8" fill="#6f9a4e" />
              </g>
            </g>
          )}
          {hungry && !open && <path className="m-drool" d="M121 134 q2 9 0 13 q-3 4 -4 0 q-1 -5 4 -13Z" fill="#b9d6c8" opacity="0.85" />}
          {mood === 'peckish' && !open && <path className="m-tongue" d="M107 136 q6 9 12 0" fill={FELT.tongue} />}
        </g>
      </g>

      {sleepy && (
        <g className="m-zzz" fill={FELT.thread} fontFamily="Fraunces, serif" fontStyle="italic">
          <text x="150" y="58" fontSize="16">
            z
          </text>
          <text x="162" y="42" fontSize="12">
            z
          </text>
        </g>
      )}
    </svg>
  )
}

function Sprout({ x, y, r, f }: { x: number; y: number; r: number; f?: string }) {
  return (
    <g className="m-sprout" transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M0 0 Q-1 -10 0 -16" stroke={FELT.wire} strokeWidth="2" fill="none" strokeLinecap="round" />
      <g filter={f}>
        <path d="M0 -14 Q-13 -23 -15 -12 Q-6 -7 0 -14Z" fill="#6f9a4e" />
        <path d="M0 -16 Q11 -27 15 -16 Q6 -10 0 -16Z" fill="#86b062" />
      </g>
      <path d="M-1 -14 L-10 -14.5 M1 -16 L10 -18" stroke="#2f4a22" strokeWidth="0.8" strokeOpacity="0.6" />
    </g>
  )
}
