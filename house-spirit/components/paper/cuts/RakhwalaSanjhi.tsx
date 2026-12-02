/**
 * Rakhwala (Hindi station), cut as sanjhi: the stencil paper-cutting of the Braj region around Mathura and Vrindavan.
 * One sheet cut freehand with fine scissors into lace-like openwork; laid over a contrasting colour, the cuts show
 * the colour beneath. See docs/PAPERCUT_TRADITIONS.md.
 *
 * Sanjhi is devotional temple art. We borrow only its secular vocabulary, as sanjhi masters themselves do in their
 * non-temple work (trees, birds, cattle, borders): fine perforated borders, jaali lattice, peacocks, a tree.
 * No deity, temple, shrine or religious symbol appears. The Rakhwala is a humble house watchman, not a god:
 * an old chowkidar in a pagri with a staff, holding a clay lamp at the doorway of a house at night.
 *
 * Built as one deep-indigo sheet (a mask: white = paper, black = cut) over a marigold card; the lamp, the open door
 * and his two eyes are cuts that let warm light through.
 */
import type { ReactNode } from "react";
import { Card, EYE, Mirror, PaperFilters, dropPath, f2, jitter, leafPath, ring, useCutIds, url, type CutProps } from "./shared";

const INDIGO = "#27306a";
const MARIGOLD = "#e0862a";
const GLOW = "#ffd889";

// sheet and layout
const SX = 22;
const SY = 20;
const SW = 276;
const SH = 360;
const CX = 160;

// doorway: a cusped arch
const DOOR_HALF = 48;
const DOOR_SPRING = 206;
const DOOR_FOOT = 336;

/** A cusped (multifoil) arch opening: lobes bulging outward between cusps that point into the opening. */
function cuspedArch(cx: number, spring: number, half: number, foot: number, lobes = 7, bulge = 5) {
  const pts = Array.from({ length: lobes + 1 }, (_, i) => {
    const a = Math.PI + (i / lobes) * Math.PI; // left spring, over the crown, to the right spring
    return [cx + half * Math.cos(a), spring + half * Math.sin(a)] as const;
  });
  let d = `M${cx - half} ${foot} L${f2(pts[0][0])} ${f2(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const am = Math.PI + ((i - 0.5) / lobes) * Math.PI;
    const r = half + bulge * 2;
    d += ` Q${f2(cx + r * Math.cos(am))} ${f2(spring + r * Math.sin(am))} ${f2(x1)} ${f2(y1)}`;
    void x0;
    void y0;
  }
  return d + ` L${cx + half} ${foot}Z`;
}

/** Small 4-point star cut. */
function star(x: number, y: number, r: number) {
  const q = r * 0.28;
  return `M${x} ${y - r} L${x + q} ${y - q} L${x + r} ${y} L${x + q} ${y + q} L${x} ${y + r} L${x - q} ${y + q} L${x - r} ${y} L${x - q} ${y - q}Z`;
}

/** A small flower cut: n teardrop petals around a paper centre. */
function FlowerCut({ x, y, r, n = 5, rot = 0 }: { x: number; y: number; r: number; n?: number; rot?: number }) {
  return (
    <g transform={`translate(${f2(x)} ${f2(y)}) rotate(${rot})`}>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={dropPath(r, r * 0.34)} transform={`rotate(${(360 / n) * i - 90}) translate(${f2(r * 0.28)} 0)`} fill="black" />
      ))}
    </g>
  );
}

/** The perforated border band: alternating 4-petal flowers and pin dots, a dashed inner line, corner rosettes. */
function Border() {
  const items: ReactNode[] = [];
  const x0 = SX + 12;
  const x1 = SX + SW - 12;
  const y0 = SY + 12;
  const y1 = SY + SH - 12;
  const step = 15;
  const along = (a: number, b: number) => {
    const n = Math.round((b - a) / step);
    return Array.from({ length: n - 1 }, (_, i) => a + ((b - a) / n) * (i + 1));
  };
  along(x0, x1).forEach((x, i) => {
    for (const y of [y0, y1])
      items.push(i % 2 ? <circle key={`h${i}-${y}`} cx={x} cy={y} r="1.5" fill="black" /> : <FlowerCut key={`h${i}-${y}`} x={x} y={y} r={5} n={4} rot={45} />);
  });
  along(y0, y1).forEach((y, i) => {
    for (const x of [x0, x1])
      items.push(i % 2 ? <circle key={`v${i}-${x}`} cx={x} cy={y} r="1.5" fill="black" /> : <FlowerCut key={`v${i}-${x}`} x={x} y={y} r={5} n={4} rot={45} />);
  });
  for (const [x, y] of [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
  ])
    items.push(<FlowerCut key={`c${x}-${y}`} x={x} y={y} r={7.5} n={8} rot={22.5} />);
  // the dashed inner rule: a line of short slits, never one long cut (the sheet must hold together)
  const ix0 = SX + 20;
  const ix1 = SX + SW - 20;
  const iy0 = SY + 20;
  const iy1 = SY + SH - 20;
  const dash = (xa: number, ya: number, xb: number, yb: number, k: string) => {
    const len = Math.hypot(xb - xa, yb - ya);
    const n = Math.floor(len / 6.5);
    return Array.from({ length: n }, (_, i) => {
      const t = (i + 0.25) / n;
      const x = xa + (xb - xa) * t;
      const y = ya + (yb - ya) * t;
      const horiz = ya === yb;
      return <rect key={`${k}${i}`} x={horiz ? x : x - 0.6} y={horiz ? y - 0.6 : y} width={horiz ? 3.6 : 1.2} height={horiz ? 1.2 : 3.6} fill="black" />;
    });
  };
  items.push(...dash(ix0, iy0, ix1, iy0, "t"), ...dash(ix0, iy1, ix1, iy1, "b"), ...dash(ix0, iy0, ix0, iy1, "l"), ...dash(ix1, iy0, ix1, iy1, "r"));
  return <>{items}</>;
}

/** The jaali: a lattice window with an arched top, cut as rows of diamonds with pin dots at the crossings. */
function Jaali({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const r = w / 2;
  const cx = x + r;
  const top = y + r; // where the arch springs
  const inside = (px: number, py: number, m: number) =>
    px > x + m && px < x + w - m && py < y + h - m && (py > top || Math.hypot(px - cx, py - top) < r - m);
  const cell = 7.6;
  const holes: ReactNode[] = [];
  for (let gy = y + cell / 2; gy < y + h; gy += cell)
    for (let gx = cx - Math.floor(r / cell) * cell; gx <= x + w; gx += cell) {
      if (inside(gx, gy, 4)) holes.push(<path key={`d${gx}-${gy}`} d={`M${f2(gx)} ${f2(gy - 3)} L${f2(gx + 3)} ${f2(gy)} L${f2(gx)} ${f2(gy + 3)} L${f2(gx - 3)} ${f2(gy)}Z`} fill="black" />);
      const ox = gx + cell / 2;
      const oy = gy + cell / 2;
      if (inside(ox, oy, 4)) holes.push(<circle key={`o${gx}-${gy}`} cx={f2(ox)} cy={f2(oy)} r="0.95" fill="black" />);
    }
  // a pearl border round the window
  const pearls: ReactNode[] = [];
  const pr = r + 4.5;
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    pearls.push(<circle key={`pa${i}`} cx={f2(cx + pr * Math.cos(a))} cy={f2(top + pr * Math.sin(a))} r="1.25" fill="black" />);
  }
  for (let py = top + 6; py < y + h - 2; py += 6.2)
    for (const px of [x - 4.5, x + w + 4.5]) pearls.push(<circle key={`pv${px}-${py}`} cx={f2(px)} cy={f2(py)} r="1.25" fill="black" />);
  return (
    <>
      {holes}
      {pearls}
    </>
  );
}

/** A peacock facing right, feet at the origin: the body and train are cuts; wing scallops and eye-spots are paper. */
function Peacock() {
  const eyes: [number, number, number][] = [
    [-25, -7.5, -6],
    [-38, -6.5, -4],
    [-51, -4.5, -2],
    [-63, -2, 2],
  ];
  return (
    <>
      {/* the train, lying along the ledge */}
      <path d="M-12 -11 C-30 -17 -54 -14 -73 -5 C-78 -2 -77 4 -72 5 C-52 6 -30 2 -7 -4Z" fill="black" />
      {/* body, neck, head and beak */}
      <path
        d="M-14 -6 C-16 -18 -8 -28 2 -30 C8 -31 11 -36 10 -44 C9 -50 9 -56 13 -59 C17 -62 22 -60 22 -55 L29 -53 L22 -50 C19 -44 18 -38 18 -30 C18 -18 10 -8 -2 -5Z"
        fill="black"
      />
      {/* crest: three dots on fine stalks */}
      {[
        [12.5, -69],
        [16.5, -70.5],
        [20.5, -68.5],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="1.5" fill="black" />
          <path d={`M${16 + (x - 16) * 0.3} -60 L${x} ${y}`} stroke="black" strokeWidth="0.8" />
        </g>
      ))}
      {/* legs */}
      <path d="M1.5 -6 L0.8 0.5 L2.8 0.5 L3.6 -6Z M7 -7 L7 0.5 L9 0.5 L9 -7Z" fill="black" />
      {/* paper left standing inside the cuts: eye, wing scallops, the train's eye-spots */}
      <circle cx="16" cy="-56" r="1.3" fill="white" />
      <path d="M-9 -22 Q-3 -17 3 -21 Q8 -16 13 -21 M-11 -14 Q-4 -9 3 -13 Q9 -8 15 -13" fill="none" stroke="white" strokeWidth="1.2" />
      {eyes.map(([x, y, rot], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
          <ellipse rx="4.6" ry="3" fill="white" />
          <circle r="1.25" fill="black" />
        </g>
      ))}
      <path d="M-20 -8 L-68 -1" stroke="white" strokeWidth="0.8" />
    </>
  );
}

/** The tree between the peacocks: trunk, two boughs and a round crown of mango-leaf cuts. */
function Tree({ x, y, r }: { x: number; y: number; r: number }) {
  const leaves: ReactNode[] = [];
  ring(x, y, r * 0.42, r * 0.42, 7, 0.5).forEach(([lx, ly], i) => {
    const a = (Math.atan2(ly - y, lx - x) * 180) / Math.PI;
    leaves.push(<path key={`a${i}`} d={leafPath(r * 0.42, r * 0.13)} transform={`translate(${f2(x + (lx - x) * 0.25)} ${f2(y + (ly - y) * 0.25)}) rotate(${f2(a)})`} fill="black" />);
  });
  ring(x, y, r, r, 14).forEach(([lx, ly], i) => {
    const a = (Math.atan2(ly - y, lx - x) * 180) / Math.PI;
    const k = 0.5 + jitter(i) * 0.06;
    leaves.push(<path key={`b${i}`} d={leafPath(r * 0.46, r * 0.14)} transform={`translate(${f2(x + (lx - x) * k)} ${f2(y + (ly - y) * k)}) rotate(${f2(a)})`} fill="black" />);
  });
  ring(x, y, r * 0.78, r * 0.78, 14, 0.5).forEach(([lx, ly], i) => leaves.push(<circle key={`f${i}`} cx={f2(lx)} cy={f2(ly)} r="1.5" fill="black" />));
  return (
    <>
      <path d={`M${x - 3.2} ${y + r + 31} C${x - 2} ${y + r + 18} ${x - 3} ${y + r + 8} ${x - 2} ${y + r * 0.5} L${x + 2} ${y + r * 0.5} C${x + 3} ${y + r + 8} ${x + 2} ${y + r + 18} ${x + 3.2} ${y + r + 31}Z`} fill="black" />
      {leaves}
      <circle cx={x} cy={y} r={r * 0.12} fill="black" />
    </>
  );
}

/** The Rakhwala himself: paper standing inside the open doorway, with cuts for his eyes, moustache and lamp flame. */
function Watchman() {
  return (
    <>
      <g fill="white">
        {/* pagri with its knot */}
        <path d="M144.5 221 C142 213 144 205.5 150.5 202.4 C154 200.6 157.4 201.8 160 203.6 C162.6 201.8 166 200.6 169.5 202.4 C176 205.5 178 213 175.5 221 C168 217.6 152 217.6 144.5 221Z" />
        {/* the turra: the turban's starched end, fanned up on one side */}
        <path d="M168 204 C170 197 174 193.4 179 192.6 C178 196 178.6 199 180.6 201 C177 201.6 173.6 203.6 171.6 207Z" />
        {/* face and ears */}
        <ellipse cx="160" cy="228" rx="10.4" ry="12" />
        <circle cx="149.6" cy="229" r="2.6" />
        <circle cx="170.4" cy="229" r="2.6" />
        {/* shoulders, kurta and shawl */}
        <path d="M149 238.5 C141 240.5 136 246 135 256 L134 311 L186 311 L185 256 C184 246 179 240.5 171 238.5Z" />
        {/* the lamp arm and the clay diya on his palm */}
        <path d="M140 244 C133 248 128 256 125 262 L122 267 L128 270.5 L131.6 264.5 C135 258.6 140 254.6 143 250.6Z" />
        <path d="M111 261 C112.6 270.6 134.4 270.6 136 261 C128 263.4 119 263.4 111 261Z" />
        <path d="M111.6 261.4 L105.6 257.6 L112.6 265Z" />
        {/* the paper ring that holds the flame cut */}
        <path d="M126.40 234.12 C127.99 240.72 131.68 248.11 130.36 255.24 C129.04 261.05 117.96 261.05 116.64 255.24 C115.32 248.38 121.39 243.89 126.40 234.12Z" />
        {/* the staff arm and the lathi, standing on the threshold */}
        <path d="M178 243 C186 247 190.5 255 192.6 263 L197.6 265.6 L199.4 259.8 L194.8 253.4 C191 247.4 185.6 243 180 241Z" />
        <rect x="195.4" y="197" width="3.6" height={DOOR_FOOT - 197 + 2} rx="1.4" />
        <circle cx="197.2" cy="197" r="2.6" />
        {/* dhoti legs and feet, joined to the threshold so the sheet holds together */}
        <path d="M146.5 309 L157.5 309 L157 334 L147.5 334Z M162.5 309 L173.5 309 L172.5 334 L163 334Z" />
        <rect x="141" y="331" width="38" height="8" rx="2" />
      </g>
      <g fill="black">
        {/* his two eyes: pinholes that let the warm light through */}
        <circle cx="155.8" cy="226.4" r="1.75" />
        <circle cx="164.2" cy="226.4" r="1.75" />
        {/* a friendly moustache */}
        <path d="M152.5 233.2 C155.6 235.6 158.6 235.2 160 233.4 C161.4 235.2 164.4 235.6 167.5 233.2 C164.8 238 161.4 237 160 235.4 C158.6 237 155.2 238 152.5 233.2Z" />
        {/* the turban's wrap lines */}
        <path d="M146.4 213.4 Q156 205.6 170 211 L169.6 212.4 Q156 207.6 146.8 214.8Z" />
        <path d="M147.2 218 Q158 211.4 173.2 214.6 L173 216 Q158 213 147.6 219.4Z" />
        <path d="M151 205.6 Q156 207.2 159 211.6 L158 212.4 Q155.4 208.6 150.6 207Z" />
        {/* the flame */}
        <path d="M125.66 239.08 C126.83 243.98 129.58 249.47 128.60 254.76 C127.62 259.07 119.38 259.07 118.40 254.76 C117.42 249.66 121.93 246.33 125.66 239.08Z" />
        {/* shawl border: a line of pin dots across the chest; kurta buttons; a cut hem */}
        {Array.from({ length: 7 }, (_, i) => (
          <circle key={`s${i}`} cx={f2(143 + i * 5.6)} cy={f2(246 + i * 4.4)} r="1.05" />
        ))}
        {[264, 272, 280].map((y) => (
          <circle key={`b${y}`} cx="160" cy={y} r="1.05" />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={`h${i}`} d={`M${f2(137.6 + i * 5.6)} 306.6 l2.4 -3.8 l2.4 3.8Z`} />
        ))}
        <path d="M159.4 294 L160.6 294 L160.6 310 L159.4 310Z" />
        {/* the slit that parts the lamp's bowl from his palm */}
        <path d="M115.6 268.6 Q123.5 271.6 131.4 268.6 L131 270 Q123.5 272.8 116 270Z" />
      </g>
    </>
  );
}

/** The threshold band: a wavy vine of leaf cuts with small flowers. */
function Threshold() {
  const y = 348;
  const out: ReactNode[] = [];
  for (let i = 0; i < 26; i++) {
    const x = 46 + i * 9.1;
    if (Math.abs(x - CX) < 8) continue;
    const up = i % 2 === 0;
    const wy = y + Math.sin(i * 0.9) * 1.6;
    out.push(<path key={`l${i}`} d={leafPath(7.5, 2.4)} transform={`translate(${f2(x)} ${f2(wy)}) rotate(${up ? -38 : 38})`} fill="black" />);
  }
  out.push(<FlowerCut key="fc" x={CX} y={y} r={6} n={6} />);
  return <>{out}</>;
}

export function RakhwalaSanjhi({ className }: CutProps) {
  const id = useCutIds("sanjhi");
  const doorD = cuspedArch(CX, DOOR_SPRING, DOOR_HALF, DOOR_FOOT);
  return (
    <svg viewBox="0 0 320 400" className={className} aria-hidden="true" focusable="false">
      <defs>
        <PaperFilters id={id} litOpacity={0.22} litWidth={0.6} />
        <radialGradient id={id("lamp")} cx="123.5" cy="250" r="70" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff0c6" />
          <stop offset="0.18" stopColor={GLOW} />
          <stop offset="1" stopColor={GLOW} stopOpacity="0" />
        </radialGradient>
        <mask id={id("sheet")} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="400">
          <rect x={SX} y={SY} width={SW} height={SH} rx="1.5" fill="white" />
          <Border />
          {/* the ledge under the peacocks: a row of pin dots */}
          {Array.from({ length: 34 }, (_, i) => (
            <circle key={i} cx={f2(52 + i * 6.7)} cy="146" r="1.1" fill="black" />
          ))}
          <Mirror cx={CX}>
            <g transform="translate(101 140) scale(0.8)">
              <Peacock />
            </g>
            <path d={star(62, 62, 4.5)} fill="black" />
            <path d={star(92, 54, 3)} fill="black" />
            <path d={star(50, 96, 3)} fill="black" />
            <path d={star(112, 72, 2.6)} fill="black" />
            <FlowerCut x={108} y={162} r={6} n={5} />
            <Jaali x={52} y={178} w={44} h={DOOR_FOOT - 178} />
          </Mirror>
          <Tree x={CX} y={84} r={26} />
          {/* the doorway: cut right out, with a pearl border round the arch */}
          <path d={doorD} fill="black" />
          {Array.from({ length: 21 }, (_, i) => {
            const a = Math.PI + (i / 20) * Math.PI;
            const r = DOOR_HALF + 13;
            return <circle key={`p${i}`} cx={f2(CX + r * Math.cos(a))} cy={f2(DOOR_SPRING + r * Math.sin(a))} r="1.3" fill="black" />;
          })}
          {Array.from({ length: 19 }, (_, i) => (
            <g key={`pv${i}`}>
              <circle cx={CX - DOOR_HALF - 7} cy={f2(DOOR_SPRING + 6 + i * 6.8)} r="1.3" fill="black" />
              <circle cx={CX + DOOR_HALF + 7} cy={f2(DOOR_SPRING + 6 + i * 6.8)} r="1.3" fill="black" />
            </g>
          ))}
          <Watchman />
          <Threshold />
        </mask>
      </defs>

      {/* the marigold card the stencil lies on, warm where the lamp and the open door are */}
      <Card id={id} x={14} y={12} w={292} h={376} fill={MARIGOLD} />
      <g className="sc-card sc-l0">
        <ellipse cx="140" cy="262" rx="80" ry="96" fill={url(id("lamp"))} />
        <g className="sc-eyes">
          <circle cx="155.8" cy="226.4" r="2.6" fill={EYE} />
          <circle cx="164.2" cy="226.4" r="2.6" fill={EYE} />
        </g>
        <ellipse className="sc-flame" cx="123.5" cy="250" rx="6" ry="11" fill="#fff4d2" />
      </g>

      {/* the indigo stencil sheet */}
      <g className="sc-card sc-l1" filter={url(id("shadow"))}>
        <g filter={url(id("lit"))}>
          <rect x={SX} y={SY} width={SW} height={SH} fill={INDIGO} mask={url(id("sheet"))} />
        </g>
      </g>
    </svg>
  );
}
