/**
 * Domowik (Polish station), cut as a Łowicz wycinanka: the layered (nalepianka) style of the Łowicz region,
 * where a first cut, often black, is glued on white card and smaller and smaller pieces of bright glossy paper
 * are glued on top of it, symmetrical about one axis, full of roosters, flowers and leaves.
 * See docs/PAPERCUT_TRADITIONS.md.
 *
 * The composition: a tree of life with a crowning rosette, tulips and two small birds; two roosters; and the
 * domowik in a striped Łowicz pasiak, sitting on the tiled stove (where he lives) with bread and salt on his lap.
 *
 * Built in layers. Layer 1 is drawn once into <defs>; a dilate filter turns its silhouette into the black base
 * template (so a thin black rim shows round every piece, as in the real cuts). Layers 2 and 3 are glued on top,
 * each with a tiny contact shadow and a lit edge.
 */
import { Card, EYE, Mirror, PaperFilters, UMBER, f2, leafPath, ring, useCutIds, url, type CutProps } from "./shared";

const C = {
  black: "#1d1512",
  fuchsia: "#d4357c",
  red: "#d6322b",
  orange: "#ef8a22",
  yellow: "#f4c62b",
  green: "#2f8a3a",
  lime: "#8cc443",
  blue: "#2c5fae",
  violet: "#6a3c96",
  cream: "#f6ead0",
  skin: "#f0bf98",
  bread: "#c4843a",
  card: "#f3e9d3",
};

/** A scalloped disc: n round bumps around a circle (the rosette edge of the cuts). */
function scallopDisc(cx: number, cy: number, r: number, n: number, bump = 1.1) {
  const pts = ring(cx, cy, r, r, n);
  pts.push(pts[0]);
  const chord = 2 * r * Math.sin(Math.PI / n);
  const rr = (chord / 2) * bump;
  let d = `M${f2(pts[0][0])} ${f2(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) d += ` A${f2(rr)} ${f2(rr)} 0 0 1 ${f2(pts[i][0])} ${f2(pts[i][1])}`;
  return d + "Z";
}

/** A pointed-petal star rosette (petals as leaves around a centre). */
function Petals({ cx, cy, r, n, w, fill, phase = 0 }: { cx: number; cy: number; r: number; n: number; w: number; fill: string; phase?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={leafPath(r, w)} transform={`translate(${cx} ${cy}) rotate(${f2(((i + phase) * 360) / n - 90)})`} fill={fill} />
      ))}
    </>
  );
}

/** A three-pointed tulip, base at the origin, pointing up. */
function tulip(s: number) {
  return `M0 0 C${-9 * s} ${-1 * s} ${-11 * s} ${-12 * s} ${-9 * s} ${-21 * s} L${-4.4 * s} ${-13 * s} L0 ${-23 * s} L${4.4 * s} ${-13 * s} L${9 * s} ${-21 * s} C${11 * s} ${-12 * s} ${9 * s} ${-1 * s} 0 0Z`;
}

/** A sickle tail feather from base to tip, bending, of a given width. */
function sickle(bx: number, by: number, tx: number, ty: number, bend: number, w: number) {
  const mx = (bx + tx) / 2;
  const my = (by + ty) / 2;
  const nx = -(ty - by);
  const ny = tx - bx;
  const L = Math.hypot(nx, ny);
  const ox = (nx / L) * bend;
  const oy = (ny / L) * bend;
  const wx = (nx / L) * w;
  const wy = (ny / L) * w;
  return `M${f2(bx)} ${f2(by)} Q${f2(mx + ox + wx)} ${f2(my + oy + wy)} ${f2(tx)} ${f2(ty)} Q${f2(mx + ox - wx)} ${f2(my + oy - wy)} ${f2(bx + 0.01)} ${f2(by + 0.01)}Z`;
}

/* ---------- the left half (mirrored) ---------- */

const ROOSTER = "translate(66 350) scale(0.9)";
const TAIL: [number, number, number, number, string][] = [
  // tip x, tip y, bend, width, colour
  [-30, -76, 9, 5.2, C.green],
  [-42, -64, 9, 5.2, C.blue],
  [-48, -48, 8, 5, C.fuchsia],
  [-46, -32, 7, 4.6, C.green],
  [-38, -20, 6, 4.2, C.orange],
];
const ROOSTER_BODY =
  "M-16 -30 C-18 -40 -6 -47 6 -45 C12 -44 15 -49 15 -57 C15 -65 21 -69 27 -67 C32 -65 33 -59 31 -54 C29 -47 30 -39 26 -31 C21 -22 8 -18 -2 -19 C-10 -20 -15 -25 -16 -30Z";

function Branches1() {
  return (
    <>
      {/* boughs */}
      <path d="M160 202 Q124 210 100 186" fill="none" stroke={C.green} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M160 164 Q110 172 88 136" fill="none" stroke={C.green} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M160 118 Q130 120 118 92" fill="none" stroke={C.green} strokeWidth="3.6" strokeLinecap="round" />
      {/* leaves along them */}
      {[
        [130, 205, -160, 18],
        [118, 202, 150, 16],
        [126, 168, -165, 18],
        [108, 164, 140, 16],
        [138, 121, -170, 15],
        [128, 114, 150, 13],
      ].map(([x, y, a, l], i) => (
        <path key={i} d={leafPath(l, l * 0.34)} transform={`translate(${x} ${y}) rotate(${a})`} fill={C.green} />
      ))}
      {/* flowers at the ends */}
      <path d={tulip(1)} transform="translate(100 186) rotate(-38)" fill={C.red} />
      <path d={scallopDisc(86, 130, 15, 12)} fill={C.blue} />
      <path d={tulip(0.8)} transform="translate(118 92) rotate(-22)" fill={C.fuchsia} />
      {/* a small bird on the middle bough, looking out */}
      <path d="M134 152 C132 146 125 143 119 145 C116 141 110 141 108 145 L101.6 146.4 L107.6 148.6 C107.6 154 113 158.6 120 159 L129 159 L139 165 L137.4 156Z" fill={C.violet} />
      <path d="M118 159 L117 163 M123 159 L123 163" stroke={C.black} strokeWidth="1.4" />
      {/* leaves up the trunk, a drooping spray and a bud under the lowest bough, a star rosette by the crown */}
      {[
        [158, 100, -128, 15],
        [158, 142, -132, 16],
        [158, 186, -136, 16],
        [110, 194, 112, 15],
        [116, 197, 98, 13],
      ].map(([x, y, a, l], i) => (
        <path key={`t${i}`} d={leafPath(l, l * 0.34)} transform={`translate(${x} ${y}) rotate(${a})`} fill={C.green} />
      ))}
      <path d="M104 190 Q96 204 98 220" fill="none" stroke={C.green} strokeWidth="2" />
      <circle cx="98" cy="224" r="5.6" fill={C.orange} />
      <path d={scallopDisc(108, 58, 10, 10)} fill={C.blue} />
      <path d="M118 60 Q130 66 138 64" fill="none" stroke={C.green} strokeWidth="2.2" />
      {/* the rooster: tail feathers, body */}
      <g transform={ROOSTER}>
        {TAIL.map(([tx, ty, bend, w, col], i) => (
          <path key={i} d={sickle(-12, -28, tx, ty, bend, w)} fill={col} />
        ))}
        <path d={ROOSTER_BODY} fill={C.red} />
        <path d="M31 -59 L39 -56 L31 -53Z" fill={C.yellow} />
        <path d="M17 -66 C16 -73 21 -75 23 -69 C23 -76 29 -77 29 -70 C31 -75 36 -73 33 -66Z" fill={C.fuchsia} />
        <path d="M29 -52 C28 -47 31 -45 33 -48 C33 -50 32 -52 30 -53Z" fill={C.fuchsia} />
        <path d="M-1 -20 L-2.6 0 L1 0 L2 -20Z M6 -20 L7 0 L10.4 0 L9.4 -20Z" fill={C.yellow} />
        <path d="M-8 0 L4 -1.6 L4 1.6Z M3 0 L15 -1.6 L15 1.6Z" fill={C.yellow} />
      </g>
    </>
  );
}

function Layer1() {
  return (
    <g>
      {/* the ground: a scalloped strip */}
      <path d="M36 356 C40 350 46 350 50 352 C56 348 64 348 70 352 L250 352 C256 348 264 348 270 352 C274 350 280 350 284 356 L284 362 L36 362Z" fill={C.green} />
      {/* the trunk of the tree of life */}
      <path d="M157 214 L157.6 76 L162.4 76 L163 214Z" fill={C.green} />
      <Mirror cx={160}>
        <Branches1 />
      </Mirror>
      {/* the crowning rosette */}
      <path d={scallopDisc(160, 60, 25, 16)} fill={C.fuchsia} />
      {/* the stove: cornice, tiled body */}
      <rect x="98" y="295" width="124" height="10" rx="4" fill={C.red} />
      <rect x="104" y="304" width="112" height="48" rx="2" fill={C.blue} />
      {/* the domowik: hat, face, beard, striped coat, boots, the bread on its cloth */}
      <path d="M140 222 C140 216 146 214 150 214 L151 205 C151 200 169 200 169 205 L170 214 C174 214 180 216 180 222Z" fill={C.black} />
      <circle cx="160" cy="236" r="13" fill={C.skin} />
      <path d="M137 256 C134 270 133 286 134 300 L186 300 C187 286 186 270 183 256 C178 250 170 248 160 248 C150 248 142 250 137 256Z" fill={C.orange} />
      <path d="M143.6 239 C143.6 250 145.6 262 149.6 272 Q152.6 277 155 271.4 Q157.6 278 160 272.4 Q162.4 278 165 271.4 Q167.4 277 170.4 272 C174.4 262 176.4 250 176.4 239 C170 246 165 247 160 247 C155 247 150 246 143.6 239Z" fill={C.cream} />
      <path d="M144 298 L156 298 L156 314 L142 314 C139 314 138 310 140 308 L144 306Z M164 298 L176 298 L176 306 L180 308 C182 310 181 314 178 314 L164 314Z" fill={C.black} />
      <path d="M134 278 L186 278 L188 300 L132 300Z" fill={C.cream} />
      <ellipse cx="160" cy="279" rx="20" ry="10.5" fill={C.bread} />
    </g>
  );
}

function Layer2() {
  return (
    <>
      <Mirror cx={160}>
        {/* lighter leaves on the leaves */}
        {[
          [131, 204.6, -160, 11],
          [119, 201.6, 150, 10],
          [127, 167.6, -165, 11],
          [109, 163.6, 140, 10],
        ].map(([x, y, a, l], i) => (
          <path key={i} d={leafPath(l, l * 0.3)} transform={`translate(${x} ${y}) rotate(${a})`} fill={C.lime} />
        ))}
        <path d={tulip(0.62)} transform="translate(100 186) rotate(-38) translate(0 -3)" fill={C.yellow} />
        <path d={scallopDisc(86, 130, 10, 10)} fill={C.yellow} />
        <path d={tulip(0.5)} transform="translate(118 92) rotate(-22) translate(0 -3)" fill={C.orange} />
        <path d="M130 151.6 C126 148 119 148.6 116.6 152 C120 156 127 156.4 130 151.6Z" fill={C.orange} />
        <path d={scallopDisc(108, 58, 6, 8)} fill={C.yellow} />
        <circle cx="98" cy="224" r="3.2" fill={C.yellow} />
        {[
          [158.6, 100.6, -128, 9],
          [158.6, 142.6, -132, 10],
          [158.6, 186.6, -136, 10],
        ].map(([x, y, a, l], i) => (
          <path key={`tl${i}`} d={leafPath(l, l * 0.3)} transform={`translate(${x} ${y}) rotate(${a})`} fill={C.lime} />
        ))}
        {/* the rooster's wing, hackles and eye ring */}
        <g transform={ROOSTER}>
          <path d="M-7 -37 C1 -42 14 -40 19 -33 C13 -25 0 -23 -9 -29Z" fill={C.violet} />
          <path d="M12 -47 C18 -50 25 -48 29 -43 C27 -37 21 -35 14 -37Z" fill={C.orange} />
          <circle cx="24.6" cy="-59.4" r="2.6" fill={C.yellow} />
          <path d={sickle(-12, -28, -34, -62, 7, 2.2)} fill={C.lime} />
          <path d={sickle(-12, -28, -40, -44, 6, 2)} fill={C.yellow} />
        </g>
        {/* little flowers in the grass */}
        {[52, 92].map((x) => (
          <Petals key={x} cx={x} cy={356} r={4.4} n={5} w={1.8} fill={C.yellow} />
        ))}
      </Mirror>
      {/* the rosette's second ring */}
      <path d={scallopDisc(160, 60, 17, 12)} fill={C.orange} />
      {/* stove tiles, cream with a blue flower, round the fire door */}
      {[0, 1, 2].flatMap((r) =>
        [0, 1, 2, 3, 4, 5].map((c) => {
          const x = 108 + c * 17.6;
          const y = 308 + r * 14.6;
          if (x > 136 && x < 176 && r > 0) return null;
          return <rect key={`${r}-${c}`} x={f2(x)} y={f2(y)} width="15" height="12" rx="1.4" fill={C.cream} />;
        }),
      )}
      <path d="M146 352 L146 334 C146 326 174 326 174 334 L174 352Z" fill={C.black} />
      {/* the cornice's scallops */}
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={f2(104 + i * 10.2)} cy="300" r="2.2" fill={C.yellow} />
      ))}
      {/* the pasiak: Łowicz stripes on the coat */}
      {[-18, -11, -4, 4, 11, 18].map((dx, i) => (
        <rect key={dx} x={f2(160 + dx - 1.3)} y="256" width="2.6" height="22" fill={[C.green, C.red, C.blue, C.blue, C.red, C.green][i]} />
      ))}
      {/* the hat band, the beard's second layer, the cloth's embroidery, the loaf's crust */}
      <rect x="150" y="210" width="20" height="4.6" fill={C.red} />
      <path d="M149 246 C150 255 152.6 263 155.6 268.6 Q157.8 272 160 267.6 Q162.2 272 164.4 268.6 C167.4 263 170 255 171 246 C167 249 163 250 160 250 C157 250 153 249 149 246Z" fill="#fbf2de" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${f2(136 + i * 6)} 296 l2.6 -4 l2.6 4Z`} fill={C.red} />
      ))}
      <ellipse cx="160" cy="276.4" rx="14" ry="5.8" fill="#d99a50" />
      <circle cx="140.6" cy="281" r="4.4" fill={C.skin} />
      <circle cx="179.4" cy="281" r="4.4" fill={C.skin} />
    </>
  );
}

function Layer3() {
  return (
    <>
      <Mirror cx={160}>
        <path d={scallopDisc(86, 130, 5.4, 8)} fill={C.red} />
        <circle cx="111.6" cy="146.4" r="1.2" fill={C.black} />
        <circle cx="108" cy="58" r="2.4" fill={C.red} />
        <circle cx="98" cy="224" r="1.4" fill={C.red} />
        {/* the rooster's eye and wing scallops */}
        <g transform={ROOSTER}>
          <circle cx="24.6" cy="-59.4" r="1.2" fill={C.black} />
          {[-4, 3, 10].map((x) => (
            <path key={x} d={`M${x} -30 a3.6 3.6 0 0 1 7.2 0Z`} fill={C.yellow} />
          ))}
        </g>
        {/* tile flowers */}
        {[115.5, 133.1].flatMap((x) => [314, 328.6, 343.2].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill={C.blue} />))}
      </Mirror>
      {/* the rosette's heart */}
      <path d={scallopDisc(160, 60, 10, 10)} fill={C.yellow} />
      <circle cx="160" cy="60" r="4.6" fill={C.blue} />
      {[150.7, 168.3].map((x) => (
        <circle key={x} cx={x} cy="314" r="2" fill={C.blue} />
      ))}
      {/* the fire in the stove */}
      <path d="M150 352 C148 344 153 340 152 334 C156 338 157 332 160 328 C163 332 164 338 168 334 C167 340 172 344 170 352Z" fill={C.red} />
      <path d="M153.6 352 C152.6 346 156 343 156 339 C158 341 159 337 160 334 C161 337 162 341 164 339 C164 343 167.4 346 166.4 352Z" fill={C.orange} />
      <path d="M156.6 352 C156 348 158.4 345 160 341 C161.6 345 164 348 163.4 352Z" fill={C.yellow} />
      {/* rosy cheeks, a nose, the two warm eyes, the salt on the loaf */}
      <circle cx="152.4" cy="240" r="2.6" fill="#e77d78" />
      <circle cx="167.6" cy="240" r="2.6" fill="#e77d78" />
      <circle cx="160" cy="238.6" r="1.8" fill="#d9705a" />
      <circle cx="155" cy="233.2" r="2.4" fill={C.black} />
      <circle cx="165" cy="233.2" r="2.4" fill={C.black} />
      <path d="M151.6 243.6 C154.6 240.4 157.8 241 160 243 C162.2 241 165.4 240.4 168.4 243.6 C165.4 246.6 162.2 245.8 160 244.4 C157.8 245.8 154.6 246.6 151.6 243.6Z" fill="#fbf2de" />
      <path d="M155 269 C155 266 165 266 165 269 L164 273 L156 273Z" fill={C.cream} />
      <ellipse cx="160" cy="268.6" rx="5" ry="1.6" fill="#fbf4e4" />
    </>
  );
}

export function DomowikWycinanki({ className }: CutProps) {
  const id = useCutIds("wycinanki");
  return (
    <svg viewBox="0 0 320 400" className={className} aria-hidden="true" focusable="false">
      <defs>
        <PaperFilters id={id} litOpacity={0.42} litWidth={0.8} />
        {/* the black base template: layer 1 grown by a hair, in black, lying on the card */}
        <filter id={id("base")} x="-5%" y="-5%" width="110%" height="110%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="2.3" result="grown" />
          <feFlood floodColor={C.black} />
          <feComposite in2="grown" operator="in" result="black" />
          <feGaussianBlur in="grown" stdDeviation="1" result="b1" />
          <feOffset in="b1" dx="1.2" dy="1.6" result="o1" />
          <feFlood floodColor={UMBER} floodOpacity="0.45" />
          <feComposite in2="o1" operator="in" result="contact" />
          <feGaussianBlur in="grown" stdDeviation="5" result="b2" />
          <feOffset in="b2" dx="5" dy="7" result="o2" />
          <feFlood floodColor={UMBER} floodOpacity="0.22" />
          <feComposite in2="o2" operator="in" result="cast" />
          <feMerge>
            <feMergeNode in="cast" />
            <feMergeNode in="contact" />
            <feMergeNode in="black" />
          </feMerge>
        </filter>
        <g id={id("l1")}>
          <Layer1 />
        </g>
      </defs>

      <Card id={id} x={14} y={12} w={292} h={376} fill={C.card} />

      <g className="sc-card sc-l0">
        <use className="sc-keep" href={`#${id("l1")}`} filter={url(id("base"))} />
      </g>
      <g className="sc-card sc-l1" filter={url(id("lit"))}>
        <use href={`#${id("l1")}`} />
      </g>
      <g className="sc-card sc-l2" filter={url(id("contact"))}>
        <g filter={url(id("lit"))}>
          <Layer2 />
        </g>
      </g>
      <g className="sc-card sc-l3" filter={url(id("contact"))}>
        <Layer3 />
      </g>
      {/* the two warm eyes: pale amber glued on the black */}
      <g className="sc-eyes">
        <circle cx="155" cy="233.2" r="1.3" fill={EYE} />
        <circle cx="165" cy="233.2" r="1.3" fill={EYE} />
      </g>
    </svg>
  );
}

