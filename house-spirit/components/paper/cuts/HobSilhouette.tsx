/**
 * Hob (English station), cut as an English silhouette: a "shade" or "profile" of the Georgian and Regency
 * profile-cutters (from the 1770s; Isabella Beetham's Fleet Street studio, August Edouart's full-lengths).
 * One piece of black paper, cut freehand in profile and pasted on a cream card inside an oval, with a fine inked
 * double border, in a small turned pearwood frame with a brass hanger. See docs/PAPERCUT_TRADITIONS.md.
 *
 * The hob stands full-length in profile, facing right: a long stocking hood with a tassel, a small beard, a ragged
 * coat, a besom broom held upright, and his saucer of cream on the floor behind him. The black paper is #1a1412 (warm black),
 * the only black in the four portraits. His one eye is a single pinprick of warm light.
 */
import { EYE, INK, PaperFilters, useCutIds, url, type CutProps } from "./shared";

const BLACK = "#1a1412";
const MOUNT = "#efe2c4";

/** Tips of the besom's birch twigs: thin tapered strokes splaying from the bundle to the floor. */
function besomTwigs() {
  const out: string[] = [];
  const n = 13;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const xb = 186 + t * 42 + Math.sin(i * 2.7) * 1.1; // foot of the twig on the floor
    const xt = 196 + t * 20; // where it leaves the bundle
    const w = 0.75 + 0.2 * Math.sin(i * 1.3);
    out.push(`M${xt - w} 300 Q${(xt + xb) / 2 - w} 310 ${xb - 0.45} 318 L${xb + 0.45} 318 Q${(xt + xb) / 2 + w} 310 ${xt + w} 300Z`);
  }
  return out;
}

export function HobSilhouette({ className }: CutProps) {
  const id = useCutIds("hob");
  const cx = 160;
  const cy = 206;
  return (
    <svg viewBox="0 0 320 400" className={className} aria-hidden="true" focusable="false">
      <defs>
        <PaperFilters id={id} />
        <linearGradient id={id("wood")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6b4630" />
          <stop offset="0.45" stopColor="#4a2e1f" />
          <stop offset="1" stopColor="#2c1a11" />
        </linearGradient>
        <linearGradient id={id("gilt")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2c27a" />
          <stop offset="0.5" stopColor="#b98d3e" />
          <stop offset="1" stopColor="#8a6428" />
        </linearGradient>
        <radialGradient id={id("eyeGlow")}>
          <stop offset="0" stopColor={EYE} stopOpacity="0.9" />
          <stop offset="1" stopColor={EYE} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id("mount")}>
          <ellipse cx={cx} cy={cy} rx="124" ry="160" />
        </clipPath>
      </defs>

      {/* the brass hanger */}
      <g className="sc-card sc-l0" filter={url(id("contact"))}>
        <circle cx={cx} cy="11" r="6.5" fill="none" stroke="#a7813a" strokeWidth="2.4" />
        <path d={`M${cx - 6} 17 h12 l-2 7 h-8z`} fill="#b38c44" stroke={INK} strokeWidth="0.6" />
      </g>

      {/* the oval frame: turned pearwood with a gilt slip */}
      <g className="sc-card sc-l0" filter={url(id("shadow"))}>
        <g filter={url(id("lit"))}>
          <path
            d={`M${cx - 150} ${cy} a150 186 0 1 0 300 0 a150 186 0 1 0 -300 0Z M${cx - 130} ${cy} a130 166 0 1 1 260 0 a130 166 0 1 1 -260 0Z`}
            fillRule="evenodd"
            fill={url(id("wood"))}
            filter={url(id("fibre"))}
          />
        </g>
        <ellipse cx={cx} cy={cy} rx="149.4" ry="185.4" fill="none" stroke={INK} strokeWidth="0.9" strokeOpacity="0.8" />
        <ellipse cx={cx} cy={cy} rx="140" ry="176" fill="none" stroke="#1d110a" strokeWidth="0.8" strokeOpacity="0.55" />
        <path
          d={`M${cx - 130} ${cy} a130 166 0 1 0 260 0 a130 166 0 1 0 -260 0Z M${cx - 124} ${cy} a124 160 0 1 1 248 0 a124 160 0 1 1 -248 0Z`}
          fillRule="evenodd"
          fill={url(id("gilt"))}
        />
        <ellipse cx={cx} cy={cy} rx="130" ry="166" fill="none" stroke={INK} strokeWidth="0.8" />
      </g>

      {/* the cream mount, with the profile-cutter's fine inked double border */}
      <g className="sc-card sc-l1">
        <ellipse cx={cx} cy={cy} rx="124" ry="160" fill={MOUNT} filter={url(id("fibre"))} />
        {/* the frame's slip throws a soft shade onto the card along the upper-left */}
        <ellipse
          className="sc-cast"
          cx={cx + 3}
          cy={cy + 4}
          rx="124"
          ry="160"
          fill="none"
          stroke="#5a3a24"
          strokeOpacity="0.16"
          strokeWidth="10"
          clipPath={url(id("mount"))}
          filter={url(id("blur"))}
        />
        <ellipse cx={cx} cy={cy} rx="113" ry="149" fill="none" stroke={INK} strokeWidth="0.9" strokeOpacity="0.75" />
        <ellipse cx={cx} cy={cy} rx="109.5" ry="145.5" fill="none" stroke={INK} strokeWidth="0.45" strokeOpacity="0.6" />
      </g>

      {/* the shade: one piece of black paper, cut freehand */}
      <g className="sc-card sc-l2 sc-shade" transform="translate(160 300) scale(1.18) translate(-152.5 -318)">
        <g filter={url(id("contact"))}>
          <g filter={url(id("litDark"))} fill={BLACK}>
            {/* the floor he stands on: a thin tapered strip */}
            <path d="M66 318 Q150 315.6 236 318 Q150 320.4 66 318Z" />
            {/* shoes, the front one with a curled toe */}
            <path d="M117 318 C116 311 121 307 129 307 L140 308 C147 309 151 313 151 318Z" />
            <path d="M155 318 C154 310 160 306 168 306 L180 307 C186 307 190 305 193 300 C196 302 195 308 191 312 C188 316 184 318 178 318Z" />
            {/* stockinged legs */}
            <path d="M128 309 C129 300 130 290 131 282 L141 282 C141 291 140 300 140 309Z" />
            <path d="M158 308 C157 299 156 290 156 282 L167 282 C168 291 169 299 170 307Z" />
            {/* the ragged coat */}
            <path d="M140 212 C122 220 112 238 113 262 C113 272 111 281 108 290 L117 284 L122 294 L131 286 L139 295 L148 287 L156 294 L164 286 L173 292 L178 283 L186 287 C190 272 190 258 183 249 C177 243 172 236 170 226 C169 220 167 216 164 213Z" />
            {/* head and a good nose */}
            <ellipse cx="154" cy="196" rx="17" ry="19" />
            <path d="M166 186 C175 187 183 192 188 198 C191 202 188 206 182 205 C176 205 171 203 167 200Z" />
            {/* the small beard, with a few cut wisps */}
            <path d="M150 204 C158 207 166 206 172 203 C179 205 184 211 186 218 C188 224 192 229 198 232 C192 234.5 187.5 233.5 184.5 231 C185.5 236 184.5 240.5 181.5 244.5 C179.5 240 177.5 237 175.5 235 C174.5 238.5 172 241.5 168 243.5 C169 238 168.5 234 166 231 C160 232 154 226 151 218 C150 212 150 208 150 204Z" />
            {/* the long stocking hood falling down his back, and its tassel */}
            <path d="M173 187 C174 172 166 161 153 159 C139 157 127 166 123 180 C119 194 117 210 111 226 C109 232 105 236 101 238 C109 239 117 233 123 225 C129 217 133 209 137 204 C140 196 146 190 154 188 C162 186 168 186 173 187Z" />
            <circle cx="100" cy="241" r="4.6" />
            <path d="M97.6 244.6 Q95.6 249 94.2 254.4 L95.6 254.6 Q97.6 249.6 99.4 245.6Z M99.4 245.6 Q99.6 250.4 99.4 256 L100.8 256 Q101.2 250.4 100.8 245.6Z M101.4 245.2 Q103.8 249.4 105.6 254 L106.8 253.4 Q105.4 248.6 103 244.4Z" />
            {/* the arm reaching for the broom */}
            <path d="M156 226 C166 226 174 236 180 248 L202 250 C208 250 211 254 210 258 C209 262 205 263 200 262 L178 264 C171 264 166 260 164 254 C160 246 156 238 156 226Z" />
            {/* the besom: a stick handle with a knob, a two-band binding, a bundle of birch twigs */}
            <path d="M204.2 180 C204.6 210 204.4 240 203.9 270 L208.3 270 C208.1 240 207.9 210 207.6 180Z" />
            <circle cx="205.9" cy="179" r="2.7" />
            <path d="M201.4 268.5 L210.6 268.5 L211.4 272 L200.6 272Z" />
            <path d="M200.4 273.6 L211.6 273.6 L211 277.4 L201 277.4Z" />
            <path d="M201 277 L211 277 C214 285 217 293 219 302 L193 302 C195.5 293 198 285 201 277Z" />
            {besomTwigs().map((d, i) => (
              <path key={i} d={d} />
            ))}
            {/* the saucer of cream, left out for him: upturned rim, a foot ring, full to the brim */}
            <g transform="translate(-157 0)">
              <path d="M232 309 C234 306.4 258 306.4 260 309Z" />
              <path d="M227 308 L230.5 308.6 C236 311 256 311 261.5 308.6 L265 308 C263 313 257 315.4 251 315.6 L250 318 L242 318 L241 315.6 C235 315.4 229 313 227 308Z" />
            </g>
          </g>
        </g>
        {/* a darned patch on his coat: a hairline cut through the black, so the cream shows */}
        <g fill="none" stroke="#efe2c4" strokeWidth="0.7" strokeOpacity="0.85">
          <rect x="125" y="252" width="11" height="10" rx="1" transform="rotate(-7 130 257)" />
          <path d="M124.6 255.4 l1.6 0.4 M124.9 258.6 l1.6 0.4 M135.4 254.2 l1.6 -0.2 M135.7 257.4 l1.6 -0.2" />
        </g>
        {/* the one pinprick of warm light: his eye */}
        <g className="sc-eyes">
          <circle cx="163.5" cy="193" r="4.2" fill={url(id("eyeGlow"))} opacity="0.55" />
          <circle cx="163.5" cy="193" r="1.25" fill={EYE} />
        </g>
      </g>

    </svg>
  );
}
