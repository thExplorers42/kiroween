/**
 * Duende (Spanish station), cut as papel picado: the Mexican cut tissue-paper banner, with San Salvador Huixcolotla
 * (Puebla) as its best-known centre. Stacks of tissue are punched with a mallet and fierritos (chisels), then the
 * flags are strung along a cord. Each flag has a solid fold over the string, a border band of small cuts, a central
 * picture on a fine cut net, and a scalloped or zigzag lower edge. See docs/PAPERCUT_TRADITIONS.md.
 *
 * Credit, stated plainly: papel picado is a Mexican art; the duende de casa is household folklore of Spain and of
 * Latin America, Mexico included. The duende is in the centre flag (pointed hat, a grin, and your spectacles,
 * hidden behind his back), with a flower flag and a bird flag either side and a smaller string beneath.
 *
 * Tissue is translucent: the flags let a little light through (fill opacity under 1) and throw a soft coloured
 * shadow on the wall. They sway very gently about the string (CSS, see spirit-cut.css).
 */
import type { ReactNode } from "react";
import { Card, EYE, INK, PaperFilters, f2, leafPath, dropPath, ring, useCutIds, url, type Ids, type CutProps } from "./shared";

const WALL = "#f2e7cf";

/** A cord sagging between two nails: a quadratic with its control point midway, so x is linear in t. */
function cord(x0: number, x1: number, y: number, sag: number) {
  const cy = y + sag * 2;
  const at = (x: number) => {
    const t = (x - x0) / (x1 - x0);
    return { y: (1 - t) * (1 - t) * y + 2 * t * (1 - t) * cy + t * t * y, slope: ((2 * (1 - t) * (cy - y) + 2 * t * (y - cy)) / (x1 - x0)) };
  };
  return { d: `M${x0} ${y} Q${(x0 + x1) / 2} ${cy} ${x1} ${y}`, at };
}

/** The flag's outline: a rectangle with a scalloped or zigzag ("picos") lower edge. */
function flagOutline(w: number, h: number, edge: "scallop" | "zigzag") {
  const n = Math.max(5, Math.round(w / (edge === "scallop" ? 11 : 8)));
  const step = w / n;
  let d = `M0 0 L${w} 0 L${w} ${h}`;
  for (let i = n - 1; i >= 0; i--) {
    const a = (i + 1) * step;
    const b = i * step;
    d += edge === "scallop" ? ` Q${f2((a + b) / 2)} ${f2(h + step * 0.95)} ${f2(b)} ${h}` : ` L${f2((a + b) / 2)} ${f2(h + step * 0.75)} L${f2(b)} ${h}`;
  }
  return d + "Z";
}

/** The cut net that fills the field behind the picture: a fine diagonal lattice of paper threads. */
function Net({ x, y, w, h, step = 6.5 }: { x: number; y: number; w: number; h: number; step?: number }) {
  const lines: string[] = [];
  for (let k = -h; k < w; k += step) {
    lines.push(`M${f2(x + k)} ${y} L${f2(x + k + h)} ${y + h}`);
    lines.push(`M${f2(x + k + h)} ${y} L${f2(x + k)} ${y + h}`);
  }
  return <path d={lines.join(" ")} stroke="white" strokeWidth="0.85" fill="none" />;
}

/** Everything a flag has in common: fold band, border cuts, a field cut on a net, the edge's little cuts. */
function FlagMask({
  w,
  h,
  edge,
  field,
  netClip,
  children,
}: {
  w: number;
  h: number;
  edge: "scallop" | "zigzag";
  field: { x: number; y: number; w: number; h: number; r: number };
  netClip: string;
  children: ReactNode;
}) {
  const cuts: ReactNode[] = [];
  // the border band: teardrops round the field, pointing outward
  const bx0 = field.x - 5.5;
  const bx1 = field.x + field.w + 5.5;
  const by0 = field.y - 5.5;
  const by1 = field.y + field.h + 5.5;
  const nx = Math.round((bx1 - bx0) / 7.5);
  const ny = Math.round((by1 - by0) / 7.5);
  for (let i = 0; i <= nx; i++) {
    const x = bx0 + ((bx1 - bx0) / nx) * i;
    cuts.push(<path key={`bb${i}`} d={dropPath(4.2, 1.35)} transform={`translate(${f2(x)} ${f2(by1 - 1.6)}) rotate(90)`} fill="black" />);
    cuts.push(<path key={`bt${i}`} d={dropPath(4.2, 1.35)} transform={`translate(${f2(x)} ${f2(by0 + 1.6)}) rotate(-90)`} fill="black" />);
  }
  for (let i = 1; i < ny; i++) {
    const y = by0 + ((by1 - by0) / ny) * i;
    cuts.push(<path key={`bl${i}`} d={dropPath(4.2, 1.35)} transform={`translate(${f2(bx0 + 1.6)} ${f2(y)}) rotate(180)`} fill="black" />);
    cuts.push(<path key={`br${i}`} d={dropPath(4.2, 1.35)} transform={`translate(${f2(bx1 - 1.6)} ${f2(y)})`} fill="black" />);
  }
  // small cuts above the edge, one per scallop or tooth
  const n = Math.max(5, Math.round(w / (edge === "scallop" ? 11 : 8)));
  for (let i = 0; i < n; i++) {
    const x = (w / n) * (i + 0.5);
    cuts.push(
      edge === "scallop" ? (
        <circle key={`e${i}`} cx={f2(x)} cy={f2(h + 1.6)} r="1.5" fill="black" />
      ) : (
        <path key={`e${i}`} d={`M${f2(x - 1.6)} ${f2(h - 1)} L${f2(x + 1.6)} ${f2(h - 1)} L${f2(x)} ${f2(h + 2.4)}Z`} fill="black" />
      ),
    );
  }
  return (
    <>
      <path d={flagOutline(w, h, edge)} fill="white" />
      {cuts}
      <rect x={field.x} y={field.y} width={field.w} height={field.h} rx={field.r} fill="black" />
      <g clipPath={`url(#${netClip})`}>
        <Net x={field.x} y={field.y} w={field.w} h={field.h} />
      </g>
      {/* a frame of paper round the field, so the net has something to hold */}
      <rect x={field.x} y={field.y} width={field.w} height={field.h} rx={field.r} fill="none" stroke="white" strokeWidth="1.6" />
      {children}
    </>
  );
}

/* ---------- the pictures: white is paper, black is a cut ---------- */

function DuendeMotif() {
  return (
    <>
      <g fill="white">
        {/* the tall knitted cap, no brim, its long tip flopped over to one side, with a pompom */}
        <path d="M44.6 77 C45 64 48 52 53 43 C57 36 62 31 68 30 C74 29.4 79 32 81 37.6 C77 35.6 73 36 70.6 39.6 C68.6 43 68.4 48 69 54 C69.6 62 71 70 71.4 77Z" />
        <circle cx="82" cy="40.6" r="3.6" />
        <rect x="43.4" y="72" width="29.2" height="7.6" rx="2.6" />
        {/* face and pointed ears */}
        <ellipse cx="58" cy="86" rx="12.6" ry="12" />
        <path d="M46.6 82 L37.6 76.6 L46 89Z M69.4 82 L78.4 76.6 L70 89Z" />
        {/* a round cloak */}
        <path d="M45.6 96 C38.6 104 36.6 118 38.6 131 L77.4 131 C79.4 118 77.4 104 70.4 96Z" />
        {/* boots, toes curled out, standing on the field's frame */}
        <path d="M47 129 L54 129 L54 140 L44 140 C40 140 38 137 39 134.6 C42 136 45 135 47 133Z" />
        <path d="M62 129 L69 129 L69 133 C71 135 74 136 77 134.6 C78 137 76 140 72 140 L62 140Z" />
        <rect x="36" y="139.4" width="44" height="4" />
        {/* the hand behind his back, holding out somebody's spectacles */}
        <circle cx="79.6" cy="118.6" r="3.4" />
        <path d="M76 115.6 L80 113 L82.6 117 L78.6 120Z" />
        <circle cx="85.6" cy="112.6" r="4.9" />
        <circle cx="95.6" cy="112.6" r="4.9" />
        <path d="M89.8 111.6 Q90.6 109.8 91.4 111.6 L91.4 113 Q90.6 111.8 89.8 113Z" />
      </g>
      <g fill="black">
        {/* the knit of the cap: rows of small diamonds, and a ribbed band */}
        {[
          [56.6, 46, 2],
          [55, 54, 3],
          [53.6, 62, 4],
        ].map(([x0, y, n]) =>
          Array.from({ length: n }, (_, i) => <path key={`k${y}-${i}`} d={`M${f2(x0 + i * 4.6)} ${y} l2 -2.6 l2 2.6 l-2 2.6Z`} />),
        )}
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={f2(46.2 + i * 3.4)} y="73.6" width="1.3" height="4.4" rx="0.6" />
        ))}
        {/* his two eyes, a button nose ring, and a grin */}
        <circle cx="53" cy="84.4" r="2.2" />
        <circle cx="63" cy="84.4" r="2.2" />
        <path d="M58 87.2 a2.4 2.4 0 1 0 0.01 0Z M58 88.6 a1 1 0 1 1 -0.01 0Z" fillRule="evenodd" />
        <path d="M51 92.6 Q58 99 65 92.6 Q58 96.4 51 92.6Z" />
        {/* the cloak's pattern: a row of picos and diamonds */}
        {Array.from({ length: 6 }, (_, i) => (
          <path key={`z${i}`} d={`M${f2(42.6 + i * 5.4)} 109 l2.7 -4.2 l2.7 4.2Z`} />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <path key={`d${i}`} d={`M${f2(45.4 + i * 6.3)} 118 l2.4 -3.4 l2.4 3.4 l-2.4 3.4Z`} />
        ))}
        <path d="M57.4 98 L58.6 98 L58.6 104 L57.4 104Z" />
        {/* the lenses */}
        <circle cx="85.6" cy="112.6" r="3.2" />
        <circle cx="95.6" cy="112.6" r="3.2" />
      </g>
    </>
  );
}

function FlowerMotif() {
  const petals = ring(42, 54, 0, 0, 8).map((_, i) => i * 45);
  return (
    <>
      <g fill="white">
        {petals.map((a) => (
          <path key={a} d={dropPath(19, 6.2)} transform={`translate(42 54) rotate(${a - 90}) translate(4 0)`} />
        ))}
        <circle cx="42" cy="54" r="7" />
        {/* stem and two leaves, joined to the frame below */}
        <path d="M40.8 66 L43.2 66 L43.4 104 L40.6 104Z" />
        <path d={leafPath(20, 6)} transform="translate(42 88) rotate(-140)" />
        <path d={leafPath(20, 6)} transform="translate(42 82) rotate(-38)" />
        {/* a bud each side */}
        <circle cx="19" cy="94" r="4" />
        <circle cx="65" cy="94" r="4" />
        <path d="M19 98 Q24 103 30 104 M65 98 Q60 103 54 104" stroke="white" strokeWidth="1.8" fill="none" />
      </g>
      <g fill="black">
        {petals.map((a) => (
          <path key={a} d={leafPath(9, 1.6)} transform={`translate(42 54) rotate(${a - 90}) translate(9.6 0)`} />
        ))}
        {ring(42, 54, 4.2, 4.2, 8).map(([x, y], i) => (
          <circle key={i} cx={f2(x)} cy={f2(y)} r="0.95" />
        ))}
        <circle cx="42" cy="54" r="1.3" />
        <path d={leafPath(12, 1.4)} transform="translate(39 87) rotate(-140)" />
        <path d={leafPath(12, 1.4)} transform="translate(45 81) rotate(-38)" />
        <circle cx="19" cy="94" r="1.4" />
        <circle cx="65" cy="94" r="1.4" />
      </g>
    </>
  );
}

function BirdMotif() {
  return (
    <>
      <g fill="white">
        {/* a branch across the field, frame to frame */}
        <path d="M12 82 C28 78 50 80 72 74 L72 77.4 C50 84 28 82 12 85.6Z" />
        <path d={leafPath(13, 4.2)} transform="translate(24 81) rotate(120)" />
        <path d={leafPath(13, 4.2)} transform="translate(58 78) rotate(70)" />
        <path d={leafPath(11, 3.6)} transform="translate(66 76) rotate(-60)" />
        {/* the bird, facing the duende */}
        <path d="M24 56 C27 48 34 44 40 45 C44 40 51 40 54 45 C58 50 56 56 60 62 C64 68 70 70 74 72 C66 74 58 72 52 70 C46 74 36 74 30 68 C26 64 24 60 24 56Z" />
        <path d="M24.6 51 L17 52.6 L24.4 55Z" />
        {/* feet on the branch */}
        <path d="M38 72 L37 79 L38.8 79 L40 72Z M45 72 L45 78.6 L46.8 78.6 L47 72Z" />
        {/* a flower in the beak's reach */}
        <circle cx="20" cy="34" r="5" />
        <path d="M20 39 Q22 46 24 50" stroke="white" strokeWidth="1.6" fill="none" />
      </g>
      <g fill="black">
        <circle cx="31" cy="51.6" r="1.6" />
        {/* wing feathers */}
        <path d={leafPath(15, 2.2)} transform="translate(38 58) rotate(14)" />
        <path d={leafPath(15, 2.2)} transform="translate(37 62.6) rotate(18)" />
        <path d={leafPath(13, 2)} transform="translate(39 66.6) rotate(20)" />
        {/* tail */}
        <path d={leafPath(10, 1.6)} transform="translate(59 66) rotate(28)" />
        <path d={leafPath(10, 1.6)} transform="translate(58 69.4) rotate(14)" />
        {ring(20, 34, 2.8, 2.8, 6).map(([x, y], i) => (
          <circle key={i} cx={f2(x)} cy={f2(y)} r="0.9" />
        ))}
        <path d={leafPath(8, 1.2)} transform="translate(26 82.6) rotate(120)" />
        <path d={leafPath(8, 1.2)} transform="translate(59.6 79.4) rotate(70)" />
      </g>
    </>
  );
}

function SmallMotif({ kind, w }: { kind: number; w: number }) {
  const cx = w / 2;
  const cy = 46;
  if (kind === 0)
    return (
      <g fill="white">
        {ring(cx, cy, 0, 0, 8).map((_, i) => (
          <path key={i} d={dropPath(14, 3.4)} transform={`translate(${cx} ${cy}) rotate(${i * 45})`} />
        ))}
        <circle cx={cx} cy={cy} r="4" fill="black" />
      </g>
    );
  if (kind === 1)
    return (
      <>
        <g fill="white">
          {ring(cx, cy, 0, 0, 6).map((_, i) => (
            <circle key={i} cx={f2(cx + 7 * Math.cos((i * Math.PI) / 3))} cy={f2(cy + 7 * Math.sin((i * Math.PI) / 3))} r="5.6" />
          ))}
          <path d={`M${cx - 1} ${cy} L${cx + 1} ${cy} L${cx + 1} ${cy + 30} L${cx - 1} ${cy + 30}Z`} />
        </g>
        <circle cx={cx} cy={cy} r="3.2" fill="black" />
      </>
    );
  if (kind === 2)
    return (
      <g>
        <circle cx={cx} cy={cy} r="10" fill="white" />
        {ring(cx, cy, 0, 0, 12).map((_, i) => (
          <path key={i} d={leafPath(9, 1.8)} transform={`translate(${cx} ${cy}) rotate(${i * 30}) translate(11 0)`} fill="white" />
        ))}
        <circle cx={cx} cy={cy} r="6" fill="black" />
        <circle cx={cx} cy={cy} r="2.4" fill="white" />
      </g>
    );
  return (
    <g fill="white">
      <path d={`M${cx} ${cy + 12} C${cx - 18} ${cy} ${cx - 12} ${cy - 14} ${cx} ${cy - 5} C${cx + 12} ${cy - 14} ${cx + 18} ${cy} ${cx} ${cy + 12}Z`} />
      <path d={`M${cx} ${cy + 7} C${cx - 10} ${cy} ${cx - 7} ${cy - 8} ${cx} ${cy - 1.6} C${cx + 7} ${cy - 8} ${cx + 10} ${cy} ${cx} ${cy + 7}Z`} fill="black" />
    </g>
  );
}

/* ---------- one flag ---------- */
/* The fold wraps the cord, but tissue hangs nearly plumb: each flag tilts by half the cord's slope. */

function Flag({
  id,
  k,
  x,
  y,
  angle,
  w,
  h,
  color,
  edge,
  sway,
  overlay,
  children,
}: {
  id: Ids;
  k: string;
  x: number;
  y: number;
  angle: number;
  w: number;
  h: number;
  color: string;
  edge: "scallop" | "zigzag";
  sway: string;
  /** Drawn on top of the tissue, swaying with it (the duende's eyes). */
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const m = id(`m-${k}`);
  const nc = id(`nc-${k}`);
  const fi = w > 70 ? 13 : 8;
  const field = { x: fi, y: 18, w: w - fi * 2, h: h - 18 - fi, r: 3 };
  return (
    <g transform={`translate(${f2(x)} ${f2(y)}) rotate(${f2(angle)})`}>
      <g className={`sc-flag ${sway}`}>
        <defs>
          <clipPath id={nc}>
            <rect x={field.x} y={field.y} width={field.w} height={field.h} rx={field.r} />
          </clipPath>
          <mask id={m} maskUnits="userSpaceOnUse" x={-2} y={-2} width={w + 4} height={h + 16}>
            <FlagMask w={w} h={h} edge={edge} field={field} netClip={nc}>
              {children}
            </FlagMask>
          </mask>
        </defs>
        {/* the coloured shadow the tissue throws on the wall: light passes through the cuts */}
        <rect className="sc-cast" x="-2" y="-2" width={w + 4} height={h + 16} fill={color} opacity="0.3" mask={url(m)} transform="translate(5 9)" filter={url(id("blur"))} />
        {/* the tissue: translucent, with fibre */}
        <g className="sc-tissue" filter={url(id("fibre"))}>
          <rect x="-2" y="-2" width={w + 4} height={h + 16} fill={color} opacity="0.88" mask={url(m)} />
        </g>
        {/* the fold over the cord: two layers of tissue, so a touch deeper */}
        <rect x="0" y="0" width={w} height="6.4" fill={color} opacity="0.55" />
        <path d={`M0 6.4 L${w} 6.4`} stroke={INK} strokeOpacity="0.22" strokeWidth="0.6" />
        {overlay}
      </g>
    </g>
  );
}

export function DuendePicado({ className }: CutProps) {
  const id = useCutIds("picado");
  const top = cord(20, 300, 40, 10);
  const low = cord(20, 300, 238, 8);

  const main = [
    { k: "flower", w: 80, h: 116, cx: 65, color: "#1c97a6", edge: "scallop" as const, sway: "sc-sway-a", motif: <FlowerMotif /> },
    { k: "duende", w: 108, h: 150, cx: 160, color: "#d6336f", edge: "scallop" as const, sway: "sc-sway-b", motif: (
        <g transform="translate(-4 0)">
          <DuendeMotif />
        </g>
      ) },
    { k: "bird", w: 80, h: 116, cx: 255, color: "#ef9a1f", edge: "scallop" as const, sway: "sc-sway-c", motif: <BirdMotif /> },
  ];
  const small = [
    { k: "s0", cx: 52, color: "#4c9a3c", kind: 0 },
    { k: "s1", cx: 123, color: "#7a4fa2", kind: 1 },
    { k: "s2", cx: 197, color: "#e3612b", kind: 2 },
    { k: "s3", cx: 268, color: "#2f6fb6", kind: 3 },
  ];

  return (
    <svg viewBox="0 0 320 400" className={className} aria-hidden="true" focusable="false">
      <defs>
        <PaperFilters id={id} />
      </defs>

      {/* the lime-washed kitchen wall */}
      <Card id={id} x={14} y={12} w={292} h={376} fill={WALL} />

      <g className="sc-card sc-hang sc-l1">
        {/* the lower string first: it hangs a little further back */}
        <path d={low.d} fill="none" stroke="#7a5a3a" strokeWidth="0.9" />
        {small.map((s, i) => {
          const w = 56;
          const { y, slope } = low.at(s.cx);
          return (
            <Flag key={s.k} id={id} k={s.k} x={s.cx - w / 2} y={y - 1.5} angle={(Math.atan(slope) * 90) / Math.PI} w={w} h={84} color={s.color} edge="zigzag" sway={["sc-sway-c", "sc-sway-a", "sc-sway-b", "sc-sway-a"][i]}>
              <SmallMotif kind={s.kind} w={w} />
            </Flag>
          );
        })}
      </g>

      <g className="sc-card sc-hang sc-l2">
        <path d={top.d} fill="none" stroke="#7a5a3a" strokeWidth="1.1" />
        {main.map((f) => {
          const { y, slope } = top.at(f.cx);
          return (
            <Flag
              key={f.k}
              id={id}
              k={f.k}
              x={f.cx - f.w / 2}
              y={y - 1.5}
              angle={(Math.atan(slope) * 90) / Math.PI}
              w={f.w}
              h={f.h}
              color={f.color}
              edge={f.edge}
              sway={f.sway}
              overlay={
                f.k === "duende" ? (
                  <g className="sc-eyes" transform="translate(-4 0)">
                    <circle cx="53" cy="84.4" r="1.9" fill={EYE} />
                    <circle cx="63" cy="84.4" r="1.9" fill={EYE} />
                  </g>
                ) : null
              }
            >
              {f.motif}
            </Flag>
          );
        })}
      </g>

      {/* the nails the cords are tied to */}
      <g className="sc-card sc-l0" filter={url(id("contact"))}>
        {[
          [20, 34],
          [300, 34],
          [20, 238],
          [300, 238],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="2.8" fill="#9c7a44" />
            <circle cx={x - 0.7} cy={y - 0.7} r="1" fill="#e2c88e" />
          </g>
        ))}
      </g>
    </svg>
  );
}
