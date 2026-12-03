/**
 * The house spirit: a carved lantern drawn in SVG. Its face is its state, so nothing about it is decoration:
 * idle (a slow flicker), listening (round eyes, the glow follows her voice), thinking (eyes look aside), speaking (the
 * mouth moves), happy (a dose taken), worried (a dose missed), fierce (a trick: under a second, then calm), asleep
 * (night). Motion lives in app/spirit.css and stops in the "off" haunt tier and with reduced motion.
 */
export type LanternMood = "idle" | "listening" | "thinking" | "speaking" | "happy" | "worried" | "fierce" | "asleep";

const EYES: Record<LanternMood, { left: string; right: string; closed?: boolean }> = {
  idle: { left: "M76 120 L106 120 L91 94 Z", right: "M134 120 L164 120 L149 94 Z" },
  speaking: { left: "M76 120 L106 120 L91 94 Z", right: "M134 120 L164 120 L149 94 Z" },
  thinking: { left: "M70 118 L100 118 L85 93 Z", right: "M128 118 L158 118 L143 93 Z" },
  listening: {
    left: "M91 96 a14 15 0 1 0 0.1 0 Z",
    right: "M149 96 a14 15 0 1 0 0.1 0 Z",
  },
  happy: { left: "M74 118 Q91 92 108 118 Q91 108 74 118 Z", right: "M132 118 Q149 92 166 118 Q149 108 132 118 Z" },
  worried: { left: "M78 122 L106 112 L84 98 Z", right: "M162 122 L134 112 L156 98 Z" },
  fierce: { left: "M70 100 L110 118 L78 124 Z", right: "M170 100 L130 118 L162 124 Z" },
  asleep: { left: "M78 112 Q91 122 104 112", right: "M136 112 Q149 122 162 112", closed: true },
};

const MOUTH: Record<LanternMood, string> = {
  idle: "M64 146 Q120 192 176 146 Q166 158 154 156 L148 166 L138 160 Q120 168 102 160 L92 166 L86 156 Q74 158 64 146 Z",
  speaking: "M70 146 Q120 196 170 146 Q160 160 148 158 L142 168 L132 162 Q120 168 108 162 L98 168 L92 158 Q80 160 70 146 Z",
  thinking: "M88 160 Q120 172 152 158 Q120 166 88 160 Z",
  listening: "M98 152 Q120 172 142 152 Q120 162 98 152 Z",
  happy: "M62 142 Q120 200 178 142 Q150 160 120 160 Q90 160 62 142 Z",
  worried: "M90 168 Q120 150 150 168 Q120 160 90 168 Z",
  fierce:
    "M56 138 L72 150 L80 140 L92 156 L102 142 L112 160 L120 146 L128 160 L138 142 L148 156 L160 140 L168 150 L184 138 Q170 196 120 198 Q70 196 56 138 Z",
  asleep: "M108 160 a12 8 0 1 0 24 0 a12 8 0 1 0 -24 0 Z",
};

export function Lantern({ mood = "idle", level = 0, className = "" }: { mood?: LanternMood; level?: number; className?: string }) {
  const eyes = EYES[mood];
  const glow = Math.max(0, Math.min(1, level));
  return (
    <svg
      className={`lantern ${className}`}
      data-mood={mood}
      viewBox="0 0 240 240"
      aria-hidden="true"
      style={{ ["--level" as string]: glow.toFixed(2) }}
    >
      <defs>
        <radialGradient id="ln-halo" cx="50%" cy="56%" r="50%">
          <stop offset="0" stopColor="var(--halo, #ffb347)" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="var(--halo, #ffb347)" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--halo, #ffb347)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ln-rind" cx="42%" cy="34%" r="75%">
          <stop offset="0" stopColor="#ffb25c" />
          <stop offset="0.5" stopColor="#ec8a2c" />
          <stop offset="1" stopColor="#a8500f" />
        </radialGradient>
        <radialGradient id="ln-rib" cx="50%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ffbe6e" />
          <stop offset="0.6" stopColor="#f0912f" />
          <stop offset="1" stopColor="#b75b14" />
        </radialGradient>
        <radialGradient id="ln-flame" cx="50%" cy="55%" r="60%">
          <stop offset="0" stopColor="#fff6d2" />
          <stop offset="0.45" stopColor="#ffd77a" />
          <stop offset="1" stopColor="var(--flame-edge, #ff9a2e)" />
        </radialGradient>
      </defs>

      <circle className="lantern-halo" cx="120" cy="136" r="118" fill="url(#ln-halo)" />

      <g className="lantern-body">
        <path className="lantern-stem" d="M113 78 C112 64 116 52 128 44 C131 42 135 45 133 48 C126 56 124 66 126 78 Z" fill="#5d4424" />
        <path d="M128 50 C140 40 156 44 160 52 C150 50 140 52 131 58 Z" fill="#6f7a33" opacity="0.9" />
        <ellipse cx="120" cy="140" rx="98" ry="74" fill="url(#ln-rind)" />
        <ellipse cx="72" cy="140" rx="50" ry="70" fill="url(#ln-rib)" opacity="0.9" />
        <ellipse cx="168" cy="140" rx="50" ry="70" fill="url(#ln-rib)" opacity="0.9" />
        <ellipse cx="120" cy="138" rx="44" ry="76" fill="url(#ln-rib)" />
        <g fill="none" stroke="#7d3a09" strokeOpacity="0.35" strokeWidth="2">
          <path d="M98 66 C84 100 84 180 98 212" />
          <path d="M142 66 C156 100 156 180 142 212" />
        </g>
      </g>

      <g className="lantern-flame">
        <g transform="matrix(1.2 0 0 1.2 -24 -29)" stroke="#5e2304" strokeWidth="2.5" strokeLinejoin="round" paintOrder="stroke">
        {eyes.closed ? (
          <>
            <path className="lantern-eye" d={eyes.left} fill="none" stroke="#ffd77a" strokeWidth="6" strokeLinecap="round" />
            <path className="lantern-eye" d={eyes.right} fill="none" stroke="#ffd77a" strokeWidth="6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path className="lantern-eye" d={eyes.left} fill="url(#ln-flame)" />
            <path className="lantern-eye" d={eyes.right} fill="url(#ln-flame)" />
          </>
        )}
        {mood !== "asleep" && mood !== "fierce" ? <path d="M114 138 L126 138 L120 128 Z" fill="url(#ln-flame)" /> : null}
        <path className="lantern-mouth" d={MOUTH[mood]} fill="url(#ln-flame)" />
        </g>
      </g>
    </svg>
  );
}
