/**
 * The house and its spirit as a folk paper-cut (papercraft skill, paper-ui and web-2d recipes).
 * Layered cut card: a scalloped medallion like a Polish wycinanki rosette, a folded house, tree-of-life sprigs,
 * the spirit by the door with the same two warm eyes as the kitchen machine, and the station's own offering.
 *
 * The art carries state (haunted-ui: the haunt must mean something):
 *   calm  : every window lit, the spirit sits by the door, smoke curls from the chimney
 *   watch : one window lit, the spirit stands and looks at the door
 *   alert : windows dark, the spirit stands in the doorway holding up a lantern
 * The same state is always given in text next to the art; the SVG itself is decorative (aria-hidden).
 */
import type { Lang } from "@/lib/types";
import "./paper.css";

export type HouseMood = "calm" | "watch" | "alert";

interface Palette {
  back: string; // medallion sheet
  backLit: string;
  sky: string;
  wall: string;
  wallLit: string;
  roof: string;
  roofLit: string;
  leaf: string;
  leafLit: string;
  accent: string;
  ground: string;
  groundLit: string;
  cloak: string;
  cloakLit: string;
}

/* One palette per station, each from that tradition's paper-cut colours (credited in README). */
const PALETTES: Record<Lang, Palette> = {
  // English hob: moss, ochre and rust of a northern farmhouse kitchen
  en: {
    back: "#6d7f4f",
    backLit: "#9aa87a",
    sky: "#262a3d",
    wall: "#e9d9b8",
    wallLit: "#f6ecd6",
    roof: "#a4512f",
    roofLit: "#cf8a66",
    leaf: "#4f6b3a",
    leafLit: "#8aa070",
    accent: "#d9a441",
    ground: "#7d8f55",
    groundLit: "#a8b582",
    cloak: "#6b4a2f",
    cloakLit: "#a07c58",
  },
  // Hindi Rakhwala: marigold, indigo and vermilion, sanjhi-style stencil lace
  hi: {
    back: "#2c3a78",
    backLit: "#5b6aa8",
    sky: "#1a1f3d",
    wall: "#f0d9b0",
    wallLit: "#fbecd0",
    roof: "#c8402c",
    roofLit: "#e57a62",
    leaf: "#4f8a3a",
    leafLit: "#86b56c",
    accent: "#e8912b",
    ground: "#c77d2a",
    groundLit: "#e6a95a",
    cloak: "#7a3b2a",
    cloakLit: "#b06a52",
  },
  // Spanish duende: terracotta, saffron and azulejo blue
  es: {
    back: "#b9603f",
    backLit: "#d98f70",
    sky: "#20283f",
    wall: "#f1e2c4",
    wallLit: "#fbf1dc",
    roof: "#8d3f26",
    roofLit: "#bf6e52",
    leaf: "#7a8a3c",
    leafLit: "#a8b56c",
    accent: "#2f5f9a",
    ground: "#c9973f",
    groundLit: "#e3bd72",
    cloak: "#3f5a7a",
    cloakLit: "#7090b4",
  },
  // Polish Domowik: wycinanki crimson, emerald and cobalt on a dark sheet
  pl: {
    back: "#b8322a",
    backLit: "#de6a5c",
    sky: "#1c1d2b",
    wall: "#eedcb6",
    wallLit: "#f9eed6",
    roof: "#2f7d4f",
    roofLit: "#64ad7f",
    leaf: "#2b5aa0",
    leafLit: "#6b90cc",
    accent: "#e8b830",
    ground: "#2f7d4f",
    groundLit: "#5fa77a",
    cloak: "#4a3a2a",
    cloakLit: "#7e6850",
  },
};

const INK = "#3a2412";
const CREAM = "#fbf3df";
const LAMP = "#ffc45a";

/** A scalloped rosette edge: N outward bumps around a circle (wycinanki border). */
function rosette(cx: number, cy: number, r: number, n: number, bump = 1.08): string {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const chord = 2 * r * Math.sin(Math.PI / n);
  const rr = (chord / 2) * bump;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += ` A${rr.toFixed(1)} ${rr.toFixed(1)} 0 0 1 ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  return d + "Z";
}

/** One leaf, pointed at both ends, from (0,0) along +x, length l. */
function leaf(l: number, w: number) {
  return `M0 0 Q${l * 0.45} ${-w} ${l} 0 Q${l * 0.45} ${w} 0 0Z`;
}

/** A tree-of-life sprig: a curved stem with alternating leaves, mirrored for the other side. */
function Sprig({ x, y, flip, p }: { x: number; y: number; flip?: boolean; p: Palette }) {
  const leaves = [
    { t: 0.25, a: -40, l: 20 },
    { t: 0.4, a: 40, l: 18 },
    { t: 0.55, a: -35, l: 17 },
    { t: 0.7, a: 38, l: 15 },
    { t: 0.85, a: -30, l: 13 },
  ];
  // stem: a quadratic from base (0,0) curving up to (10,-80)
  const at = (t: number) => {
    const x0 = 0, y0 = 0, cx = -14, cy = -45, x1 = 10, y1 = -84;
    const u = 1 - t;
    return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  };
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`} className="pc-card pc-sprig">
      <path d="M0 0 Q-14 -45 10 -84" fill="none" stroke={p.leaf} strokeWidth="4" strokeLinecap="round" />
      {leaves.map((lf, i) => {
        const [lx, ly] = at(lf.t);
        return (
          <g key={i} transform={`translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${lf.a - 90 + (lf.a > 0 ? 70 : -70)})`}>
            <path d={leaf(lf.l, lf.l * 0.38)} fill={p.leaf} filter="url(#pc-lit)" style={{ ["--lit" as string]: p.leafLit }} />
            <path d={leaf(lf.l, lf.l * 0.38)} fill="none" stroke={INK} strokeWidth="1" opacity="0.7" />
          </g>
        );
      })}
      {/* the bloom at the tip */}
      <g transform="translate(10 -86)">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="0" cy="-6" rx="3.6" ry="6.2" transform={`rotate(${a})`} fill={p.accent} stroke={INK} strokeWidth="0.8" />
        ))}
        <circle r="3" fill={p.roof} stroke={INK} strokeWidth="0.8" />
      </g>
    </g>
  );
}

function Offering({ lang, p }: { lang: Lang; p: Palette }) {
  // Each station's offering from its folklore: cream for the hob, bread and salt for the domowik,
  // a sweet for the duende, a lit clay lamp and jaggery for the rakhwala.
  if (lang === "pl")
    return (
      <g className="pc-card" transform="translate(262 241)">
        <ellipse cx="0" cy="0" rx="13" ry="8" fill="#c98a44" stroke={INK} strokeWidth="1.2" />
        <path d="M-9 -2 Q0 -7 9 -2" fill="none" stroke="#8a5a2a" strokeWidth="1.4" />
        <rect x="11" y="-6" width="7" height="8" rx="1.5" fill={CREAM} stroke={INK} strokeWidth="1" />
      </g>
    );
  if (lang === "hi")
    return (
      <g className="pc-card" transform="translate(262 241)">
        <path d="M-11 -2 Q0 9 11 -2 Q0 1 -11 -2Z" fill="#b5652f" stroke={INK} strokeWidth="1.1" />
        <path className="pc-flame" d="M0 -3 Q-3 -9 0 -15 Q3 -9 0 -3Z" fill={LAMP} />
        <circle cx="16" cy="0" r="3.5" fill="#9a5a24" stroke={INK} strokeWidth="0.9" />
      </g>
    );
  if (lang === "es")
    return (
      <g className="pc-card" transform="translate(262 241)">
        <ellipse cx="0" cy="0" rx="12" ry="4" fill={CREAM} stroke={INK} strokeWidth="1" />
        <circle cx="-3" cy="-4" r="3.5" fill={p.accent} stroke={INK} strokeWidth="0.9" />
        <circle cx="4" cy="-4" r="3.5" fill={p.roof} stroke={INK} strokeWidth="0.9" />
      </g>
    );
  return (
    <g className="pc-card" transform="translate(262 241)">
      <ellipse cx="0" cy="0" rx="12" ry="4.5" fill={CREAM} stroke={INK} strokeWidth="1" />
      <ellipse cx="0" cy="-1" rx="7.5" ry="2.3" fill="#f7ecd2" stroke={INK} strokeWidth="0.6" />
    </g>
  );
}

function Spirit({ mood, lang, p }: { mood: HouseMood; lang: Lang; p: Palette }) {
  // Calm: sits beside the door. Watch: stands, turned to the door. Alert: in the doorway, lantern raised.
  const pos = mood === "alert" ? "translate(200 238) scale(1.25)" : mood === "watch" ? "translate(128 240) scale(1.3)" : "translate(126 241) scale(1.3 1.14)";
  const bearded = lang === "en" || lang === "pl";
  return (
    <g className={`pc-spirit pc-spirit-${mood}`} transform={pos}>
      <g className="pc-card">
        {/* cloak and hood: one cut piece */}
        <path
          d="M-15 0 Q-17 -22 -8 -34 Q-2 -46 0 -50 Q2 -46 8 -34 Q17 -22 15 0 Q0 4 -15 0Z"
          fill={p.cloak}
          filter="url(#pc-lit)"
          style={{ ["--lit" as string]: p.cloakLit }}
        />
        <path d="M-15 0 Q-17 -22 -8 -34 Q-2 -46 0 -50 Q2 -46 8 -34 Q17 -22 15 0" fill="none" stroke={INK} strokeWidth="1.6" />
        {/* the face in the hood's shadow */}
        <ellipse cx="0" cy="-27" rx="8" ry="7.5" fill="#1d1418" />
        {bearded && <path d="M-6 -22 Q0 -8 6 -22 Q0 -18 -6 -22Z" fill="#e8dcc6" stroke={INK} strokeWidth="0.8" />}
        {/* the same warm eyes as the machine */}
        <g className="pc-eyes">
          <ellipse cx="-3.2" cy="-28" rx="1.9" ry="2.5" fill="#ffe7a6" />
          <ellipse cx="3.2" cy="-28" rx="1.9" ry="2.5" fill="#ffe7a6" />
        </g>
        {/* a patch on the cloak: folk-tale clothes, never new */}
        <rect x="4" y="-14" width="6" height="6" rx="1" fill={p.accent} stroke={INK} strokeWidth="0.7" transform="rotate(8 7 -11)" />
      </g>
      {mood === "alert" && (
        <g className="pc-card pc-lantern" transform="translate(16 -34)">
          <path d="M0 -10 L0 -4" stroke={INK} strokeWidth="1.2" />
          <rect x="-5" y="-4" width="10" height="13" rx="2" fill={LAMP} stroke={INK} strokeWidth="1.2" />
          <circle className="pc-lantern-glow" cx="0" cy="2" r="16" fill={LAMP} opacity="0.22" />
        </g>
      )}
    </g>
  );
}

export function PaperHouse({
  lang,
  mood = "calm",
  className,
  rise = true,
}: {
  lang: Lang;
  mood?: HouseMood;
  className?: string;
  /** Cards fold up from the page on mount. */
  rise?: boolean;
}) {
  const p = PALETTES[lang] ?? PALETTES.en;
  const lit = (i: number) => (mood === "calm" ? true : mood === "watch" ? i === 1 : false);
  return (
    <svg
      viewBox="0 0 400 300"
      className={`paper-house mood-${mood} ${rise ? "pc-rise" : ""} ${className ?? ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* lit-side highlight: a pale strip just inside the upper-left edges only (the piece mixed toward cream) */}
        <filter id="pc-lit" x="-10%" y="-10%" width="120%" height="120%">
          <feMorphology in="SourceAlpha" operator="erode" radius="0.6" result="in" />
          <feOffset in="in" dx="1.4" dy="1.8" result="away" />
          <feComposite in="in" in2="away" operator="out" result="strip" />
          <feFlood floodColor={CREAM} floodOpacity="0.55" />
          <feComposite in2="strip" operator="in" result="litstrip" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="litstrip" />
          </feMerge>
        </filter>
        {/* contact + cast shadow for a layer lying on the one below (warm umber, never grey) */}
        <filter id="pc-shadow" x="-10%" y="-10%" width="125%" height="130%">
          <feDropShadow dx="1.5" dy="2" stdDeviation="1" floodColor="#2a1408" floodOpacity="0.5" />
          <feDropShadow dx="6" dy="7" stdDeviation="5" floodColor="#2a1408" floodOpacity="0.28" />
        </filter>
        {/* paper fibre, multiplied in at a few percent */}
        <filter id="pc-fibre" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9 0.6" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.94  0 0 0 0 0.9  0 0 0 0 0.84  0 0 0 0.14 0" result="tint" />
          <feComposite in="tint" in2="SourceGraphic" operator="in" result="t" />
          <feBlend in="SourceGraphic" in2="t" mode="multiply" />
        </filter>
        <clipPath id="pc-inner">
          <circle cx="200" cy="150" r="114" />
        </clipPath>
        <radialGradient id="pc-window" cx="50%" cy="60%" r="70%">
          <stop offset="0" stopColor="#fff2c4" />
          <stop offset="1" stopColor={LAMP} />
        </radialGradient>
      </defs>

      {/* 1. the medallion: a scalloped rosette sheet with a punched ring of dots */}
      <g filter="url(#pc-shadow)" className="pc-card pc-medallion">
        <path d={rosette(200, 150, 138, 28)} fill={p.back} filter="url(#pc-fibre)" />
        <path d={rosette(200, 150, 138, 28)} fill="none" stroke={INK} strokeWidth="1.6" />
        {Array.from({ length: 28 }).map((_, i) => {
          const a = (i / 28) * Math.PI * 2 + Math.PI / 28;
          return <circle key={i} cx={200 + 133 * Math.cos(a)} cy={150 + 133 * Math.sin(a)} r="2.4" fill={p.sky} />;
        })}
      </g>

      {/* 1b. a second, smaller rosette in the accent colour: layered like a wycinanki cut */}
      <g filter="url(#pc-shadow)" className="pc-card pc-medallion">
        <path d={rosette(200, 150, 124, 36, 1.15)} fill={p.accent} />
        <path d={rosette(200, 150, 124, 36, 1.15)} fill="none" stroke={INK} strokeWidth="1.2" />
      </g>

      {/* 2. the night sky disc, with moon and cut stars */}
      <g filter="url(#pc-shadow)" className="pc-card">
        <circle cx="200" cy="150" r="114" fill={p.sky} filter="url(#pc-fibre)" />
        <circle cx="200" cy="150" r="114" fill="none" stroke={INK} strokeWidth="1.4" />
      </g>
      <g clipPath="url(#pc-inner)">
        <g className="pc-card" filter="url(#pc-shadow)">
          <circle cx="282" cy="84" r="15" fill="#f3e4bd" filter="url(#pc-lit)" style={{ ["--lit" as string]: CREAM }} />
          <circle cx="288" cy="80" r="13" fill={p.sky} />
        </g>
        {[
          [132, 70, 1],
          [168, 52, 0.7],
          [240, 60, 0.8],
          [312, 128, 0.6],
          [100, 120, 0.7],
        ].map(([x, y, s], i) => (
          <path
            key={i}
            className="pc-star"
            d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6Z"
            transform={`translate(${x} ${y}) scale(${s})`}
            fill="#f3e4bd"
          />
        ))}

        {/* 3. the sprigs of the tree of life, mirrored as if cut from folded paper */}
        <Sprig x={108} y={238} p={p} />
        <Sprig x={298} y={238} flip p={p} />

        {/* 4. smoke from the chimney: only while the house is calm */}
        {mood === "calm" && (
          <path
            className="pc-smoke"
            d="M238 104 Q228 92 240 82 Q252 72 242 60 Q236 52 246 44"
            fill="none"
            stroke="#d8cdb8"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.55"
          />
        )}

        {/* 5. the house: roof, wall, windows lit from inside, the door */}
        <g filter="url(#pc-shadow)" className="pc-card pc-house">
          <rect x="230" y="104" width="13" height="26" fill={p.roof} stroke={INK} strokeWidth="1.2" />
          <path d="M146 162 L200 112 L254 162Z" fill={p.roof} filter="url(#pc-lit)" style={{ ["--lit" as string]: p.roofLit }} />
          <path d="M146 162 L200 112 L254 162Z" fill="none" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* roof scallops: a repeating folk mark */}
          {[160, 174, 188, 202, 216, 230].map((x) => (
            <path key={x} d={`M${x} 160 q7 -9 14 0`} fill="none" stroke={p.roofLit} strokeWidth="1.4" opacity="0.8" />
          ))}
          <path d="M156 160 L244 160 L244 238 L156 238Z" fill={p.wall} filter="url(#pc-lit)" style={{ ["--lit" as string]: p.wallLit }} />
          <path d="M156 160 L244 160 L244 238 L156 238Z" fill="none" stroke={INK} strokeWidth="1.5" />
          {/* attic window */}
          <circle cx="200" cy="140" r="8" fill={lit(1) ? "url(#pc-window)" : p.sky} stroke={INK} strokeWidth="1.3" className="pc-window" />
          {/* side windows with cut cross bars */}
          {[
            [166, 176],
            [214, 176],
          ].map(([x, y], i) => (
            <g key={i} className="pc-window">
              <rect x={x} y={y} width="20" height="20" rx="2" fill={lit(i === 0 ? 0 : 2) ? "url(#pc-window)" : p.sky} stroke={INK} strokeWidth="1.3" />
              <path d={`M${x + 10} ${y} V${y + 20} M${x} ${y + 10} H${x + 20}`} stroke={INK} strokeWidth="1.2" />
            </g>
          ))}
          {/* the door: open and glowing when the spirit stands in it */}
          <path d="M190 238 V214 Q200 202 210 214 V238Z" fill={mood === "alert" ? "url(#pc-window)" : p.roof} stroke={INK} strokeWidth="1.3" />
          {/* window boxes: little flowers, the repeating symbol */}
          {[170, 182, 218, 230].map((x) => (
            <circle key={x} cx={x} cy="198" r="2.4" fill={p.accent} stroke={INK} strokeWidth="0.6" />
          ))}
        </g>

        {/* 6. the ground: a scalloped strip with a row of cut flowers */}
        <g filter="url(#pc-shadow)" className="pc-card pc-ground">
          <path
            d="M70 240 Q90 230 110 240 T150 240 T190 240 T230 240 T270 240 T310 240 T340 240 L340 290 L70 290Z"
            fill={p.ground}
            filter="url(#pc-lit)"
            style={{ ["--lit" as string]: p.groundLit }}
          />
          <path d="M70 240 Q90 230 110 240 T150 240 T190 240 T230 240 T270 240 T310 240 T340 240" fill="none" stroke={INK} strokeWidth="1.4" />
          {[118, 148, 252, 282, 312].map((x, i) => (
            <g key={x} transform={`translate(${x} ${254 + (i % 2) * 6})`}>
              {[0, 90, 180, 270].map((a) => (
                <ellipse key={a} cx="0" cy="-3.6" rx="2.2" ry="3.6" transform={`rotate(${a})`} fill={CREAM} opacity="0.9" />
              ))}
              <circle r="1.6" fill={p.roof} />
            </g>
          ))}
        </g>

        {/* 7. the offering and the spirit */}
        <Offering lang={lang} p={p} />
        <Spirit mood={mood} lang={lang} p={p} />
      </g>
    </svg>
  );
}
