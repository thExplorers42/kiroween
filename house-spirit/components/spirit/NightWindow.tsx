/**
 * The window the lantern sits in. On Halloween a lantern in the window keeps tricksters from the door; here the
 * trickster is real: when a message is a trick, a masked figure looms at the glass, the lantern flares, and it flees
 * (about one second, app/spirit.css). The sky follows her clock: dusk blue by day, deep night after sunset.
 */
export function NightWindow({ trick = false, night = true, className = "" }: { trick?: boolean; night?: boolean; className?: string }) {
  return (
    <svg className={`nightwin ${className}`} data-trick={trick ? "1" : "0"} data-night={night ? "1" : "0"} viewBox="0 0 360 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="nw-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-top, #1a1d3a)" />
          <stop offset="1" stopColor="var(--sky-bottom, #43305a)" />
        </linearGradient>
        <clipPath id="nw-glass">
          <path d="M70 250 L70 110 Q70 30 180 30 Q290 30 290 110 L290 250 Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#nw-glass)">
        <rect x="0" y="0" width="360" height="260" fill="url(#nw-sky)" />
        <g className="nw-stars" fill="#f6ecd9">
          <circle cx="104" cy="74" r="1.4" />
          <circle cx="150" cy="54" r="1" />
          <circle cx="232" cy="96" r="1.2" />
          <circle cx="262" cy="64" r="1" />
          <circle cx="122" cy="132" r="0.9" />
          <circle cx="206" cy="48" r="0.8" />
        </g>
        <g className="nw-moon">
          <circle cx="238" cy="84" r="22" fill="#f3e6c6" />
          <circle cx="230" cy="78" r="4" fill="#e2d1aa" />
          <circle cx="245" cy="92" r="3" fill="#e2d1aa" />
        </g>
        <path d="M70 214 Q120 196 160 206 Q210 192 290 210 L290 250 L70 250 Z" fill="#160f1d" opacity="0.9" />
        <g className="nw-trickster">
          <path d="M214 250 L214 176 Q214 140 246 136 Q278 140 278 176 L278 250 Z" fill="#0b0810" />
          <path d="M228 162 Q246 150 264 162 L262 174 Q246 168 230 174 Z" fill="#e9dfcf" />
          <ellipse cx="238" cy="166" rx="4" ry="2.6" fill="#0b0810" />
          <ellipse cx="255" cy="166" rx="4" ry="2.6" fill="#0b0810" />
        </g>
      </g>
      <g className="nw-frame" fill="none" stroke="#2a1d16" strokeLinecap="round">
        <path d="M70 250 L70 110 Q70 30 180 30 Q290 30 290 110 L290 250" strokeWidth="12" />
        <path d="M180 32 L180 250 M72 150 L288 150" strokeWidth="6" />
      </g>
      <rect className="nw-sill" x="40" y="246" width="280" height="14" rx="4" fill="#2a1d16" />
    </svg>
  );
}
