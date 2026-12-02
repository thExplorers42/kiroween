/**
 * Shared paper kit for the four spirit portraits (papercraft skill: paper-ui.md sections 4-6, web-2d.md sections 4-6).
 * Matte paper, a thin dark cut line, a pale highlight on the lit (upper-left) edges only, a warm umber contact + cast
 * shadow (never grey), faint fibre, cream not white, ink not black.
 *
 * Every portrait is one inline SVG; filter, mask and gradient ids are prefixed with React's useId so several
 * portraits can share a page.
 */
import { useId, type ReactNode } from "react";

/** Ink: the cut line and printed detail. Never #000. */
export const INK = "#3a2412";
/** Core cream: lit-edge highlights only. Never #fff, never a large fill. */
export const CORE = "#fbf3df";
/** The world's shadow colour: warm umber. */
export const UMBER = "#2a1408";
/** The spirit's eyes: the same pale amber as the machine's tape-window eyes. */
export const EYE = "#ffe7a6";
export const LAMP = "#ffc45a";

/** Props every cut takes: the classes SpiritCut puts on the <svg> (spirit-cut, its station, sc-rise). */
export interface CutProps {
  className?: string;
}

/** Stable, url()-safe ids for one portrait instance. */
export function useCutIds(name: string) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const base = `sc-${name}-${raw}`;
  return (key: string) => `${base}-${key}`;
}
export type Ids = ReturnType<typeof useCutIds>;
export const url = (id: string) => `url(#${id})`;

/**
 * The paper filters every portrait uses.
 *  fibre   : fine turbulence multiplied in at a few percent
 *  lit     : a pale strip just inside the edges that face the light (upper left), on the piece's own alpha
 *  litDark : the same for black paper: a faint warm sheen rather than cream
 *  shadow  : a sheet lying on the card: tight contact + soft cast toward the lower right
 *  contact : a small glued piece on a piece: contact only, a hair of cast
 */
export function PaperFilters({ id, litOpacity = 0.5, litWidth = 1 }: { id: Ids; litOpacity?: number; litWidth?: number }) {
  return (
    <>
      <filter id={id("fibre")} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.6" numOctaves="2" seed="7" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.92  0 0 0 0 0.88  0 0 0 0 0.82  0 0 0 0.16 0" result="tint" />
        <feComposite in="tint" in2="SourceGraphic" operator="in" result="t" />
        <feBlend in="SourceGraphic" in2="t" mode="multiply" />
      </filter>
      <filter id={id("lit")} x="-5%" y="-5%" width="110%" height="110%">
        <feMorphology in="SourceAlpha" operator="erode" radius={0.5 * litWidth} result="in" />
        <feOffset in="in" dx={1.1 * litWidth} dy={1.4 * litWidth} result="away" />
        <feComposite in="in" in2="away" operator="out" result="strip" />
        <feFlood floodColor={CORE} floodOpacity={litOpacity} />
        <feComposite in2="strip" operator="in" result="litstrip" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="litstrip" />
        </feMerge>
      </filter>
      <filter id={id("litDark")} x="-5%" y="-5%" width="110%" height="110%">
        <feMorphology in="SourceAlpha" operator="erode" radius="0.25" result="in" />
        <feOffset in="in" dx="0.55" dy="0.7" result="away" />
        <feComposite in="in" in2="away" operator="out" result="strip" />
        <feFlood floodColor="#8a7563" floodOpacity="0.4" />
        <feComposite in2="strip" operator="in" result="litstrip" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="litstrip" />
        </feMerge>
      </filter>
      <filter id={id("shadow")} x="-10%" y="-10%" width="125%" height="125%">
        <feDropShadow dx="1.4" dy="1.8" stdDeviation="0.9" floodColor={UMBER} floodOpacity="0.45" />
        <feDropShadow dx="6" dy="8" stdDeviation="6" floodColor={UMBER} floodOpacity="0.26" />
      </filter>
      <filter id={id("blur")} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" />
      </filter>
      <filter id={id("contact")} x="-10%" y="-10%" width="125%" height="125%">
        <feDropShadow dx="0.7" dy="0.9" stdDeviation="0.5" floodColor={UMBER} floodOpacity="0.5" />
        <feDropShadow dx="1.8" dy="2.4" stdDeviation="1.4" floodColor={UMBER} floodOpacity="0.18" />
      </filter>
    </>
  );
}

/** Children, then the same children mirrored about the vertical line x = cx (a cut from folded paper). */
export function Mirror({ cx, children }: { cx: number; children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform={`matrix(-1 0 0 1 ${2 * cx} 0)`}>{children}</g>
    </>
  );
}

/**
 * The backing card every portrait is mounted on: a cream sheet with fibre, its cut edge (a thin dark line and a
 * pale strip on the lit edges) and a soft umber shadow on the page.
 */
export function Card({
  id,
  x,
  y,
  w,
  h,
  fill,
  r = 2.5,
  className = "sc-card",
}: {
  id: Ids;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  r?: number;
  className?: string;
}) {
  return (
    <g className={className} filter={url(id("shadow"))}>
      <g filter={url(id("lit"))}>
        <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} filter={url(id("fibre"))} />
      </g>
      <rect x={x + 0.4} y={y + 0.4} width={w - 0.8} height={h - 0.8} rx={r} fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="0.8" />
    </g>
  );
}

/** Points around a circle (or ellipse), starting at the top, clockwise. */
export function ring(cx: number, cy: number, rx: number, ry: number, n: number, phase = 0): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + phase) / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
}

/** A pointed leaf / petal from (0,0) along +x, length l, half-width w. */
export function leafPath(l: number, w: number, belly = 0.45) {
  return `M0 0 Q${(l * belly).toFixed(2)} ${(-w).toFixed(2)} ${l.toFixed(2)} 0 Q${(l * belly).toFixed(2)} ${w.toFixed(2)} 0 0Z`;
}

/** A teardrop from (0,0) (the point) to a round end at distance l, radius r. */
export function dropPath(l: number, r: number) {
  return `M0 0 Q${(l * 0.35).toFixed(2)} ${(-r * 1.25).toFixed(2)} ${(l - r).toFixed(2)} ${(-r).toFixed(2)} A${r} ${r} 0 1 1 ${(l - r).toFixed(2)} ${r.toFixed(2)} Q${(l * 0.35).toFixed(2)} ${(r * 1.25).toFixed(2)} 0 0Z`;
}

/** A row of scallops (semicircles hanging down) along y from x0 to x1, closed back along the top at yTop. */
export function scallopBottom(x0: number, x1: number, y: number, n: number, depth: number, yTop: number) {
  const w = (x1 - x0) / n;
  let d = `M${x0} ${yTop} L${x0} ${y}`;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    d += ` Q${(a + w / 2).toFixed(2)} ${(y + depth * 2).toFixed(2)} ${(a + w).toFixed(2)} ${y}`;
  }
  return d + ` L${x1} ${yTop}Z`;
}

/** Deterministic tiny jitter so hand-cut rows are never machine-perfect. */
export function jitter(seed: number) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s) - 0.5;
}

export const f2 = (n: number) => n.toFixed(2);
