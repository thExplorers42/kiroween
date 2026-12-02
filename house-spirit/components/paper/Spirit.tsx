/**
 * The house spirit: a clay figure (FLUX, pre-rendered, faceless) with its face drawn in code, carried over from the
 * painted-kitchen build. The face blinks, talks while the spirit speaks, worries when a dose is missed and sleeps
 * before the screen is woken. Purely decorative: every state it shows is also written in words next to it.
 */

export type SpiritPose = "idle" | "wave";
export type SpiritMood = "happy" | "worried" | "asleep";

const SPRITES: Record<SpiritPose, { src: string; w: number; h: number; cx: number; eyeY: number; gap: number; mouthY: number }> = {
  wave: { src: "/paper/spirit-wave.webp", w: 340, h: 400, cx: 162, eyeY: 100, gap: 33, mouthY: 132 },
  idle: { src: "/paper/spirit-idle.webp", w: 300, h: 396, cx: 150, eyeY: 112, gap: 34, mouthY: 146 },
};

export function Spirit({
  pose = "idle",
  mood = "happy",
  speaking = false,
  className = "",
}: {
  pose?: SpiritPose;
  mood?: SpiritMood;
  speaking?: boolean;
  className?: string;
}) {
  const s = SPRITES[pose];
  const l = s.cx - s.gap;
  const r = s.cx + s.gap;
  const ink = "#24170f";
  return (
    <div className={`spirit spirit-${pose} spirit-${mood}${speaking ? " is-speaking" : ""} ${className}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.src} width={s.w} height={s.h} alt="" draggable={false} />
      <svg className="spirit-face" viewBox={`0 0 ${s.w} ${s.h}`} preserveAspectRatio="xMidYMid meet">
        {mood === "asleep" ? (
          <g fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round">
            <path d={`M${l - 11} ${s.eyeY} q11 9 22 0`} />
            <path d={`M${r - 11} ${s.eyeY} q11 9 22 0`} />
          </g>
        ) : (
          <g className="spirit-eyes">
            <ellipse cx={l} cy={s.eyeY} rx="12" ry="15.5" fill={ink} />
            <ellipse cx={r} cy={s.eyeY} rx="12" ry="15.5" fill={ink} />
            <circle cx={l + 4} cy={s.eyeY - 6} r="4" fill="#fff8eb" />
            <circle cx={r + 4} cy={s.eyeY - 6} r="4" fill="#fff8eb" />
          </g>
        )}
        {mood === "worried" && (
          <g fill="none" stroke={ink} strokeWidth="3.6" strokeLinecap="round">
            <path d={`M${l - 14} ${s.eyeY - 25} L${l + 9} ${s.eyeY - 31}`} />
            <path d={`M${r - 9} ${s.eyeY - 31} L${r + 14} ${s.eyeY - 25}`} />
          </g>
        )}
        <ellipse cx={l - 14} cy={s.mouthY - 6} rx="10" ry="6" fill="#f2a7a0" opacity={mood === "asleep" ? 0.35 : 0.6} />
        <ellipse cx={r + 14} cy={s.mouthY - 6} rx="10" ry="6" fill="#f2a7a0" opacity={mood === "asleep" ? 0.35 : 0.6} />
        {speaking ? (
          <ellipse className="spirit-mouth-talk" cx={s.cx} cy={s.mouthY} rx="9" ry="7" fill="#6a2a1c" />
        ) : mood === "worried" ? (
          <path d={`M${s.cx - 9} ${s.mouthY + 4} q9 -9 18 0`} fill="none" stroke={ink} strokeWidth="3.6" strokeLinecap="round" />
        ) : mood === "asleep" ? (
          <ellipse cx={s.cx} cy={s.mouthY} rx="4" ry="3" fill={ink} />
        ) : (
          <path d={`M${s.cx - 9} ${s.mouthY - 2} q4.5 6 9 0 q4.5 6 9 0`} fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}
