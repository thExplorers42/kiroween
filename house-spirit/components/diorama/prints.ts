/**
 * The prints of the elder's house: every piece is a small layered collage of cut paper (papercraft procedural-art.md
 * section 3): a two-tone base with one quiet fibre, then cut layers (each with a short warm shadow and a pale lip on
 * the lit edges), then bold motifs in accents that contrast with the base. The cut edge (dark line + lit-side
 * highlight) and the paper stock are added by makeCard; nothing here draws an outline round a piece.
 *
 * Coordinates are shape units with y UP (y = 0 is a card's fold line). The motifs are this house's own: plank floors,
 * plaster walls with a rust picture rail, folk rugs, sage painted cupboards, a cream enamel stove, a bakelite
 * answering machine, a rust wingback, a patchwork quilt, and a small hooded spirit in a plum cloak.
 */
import type { PrintApi, Pt } from "@/lib/papercraft/paperkit-2d.js";
import { mix, shade, rgba } from "@/lib/papercraft/paperkit-2d.js";

type G = CanvasRenderingContext2D;

/** The palette (PALETTE in the paper spec of scene.ts). */
export const C = {
  umber: "#4a3020",
  umberD: "#2c1b11",
  oak: "#d6bd98",
  oak2: "#c8aa82",
  oak3: "#e2ccab",
  plaster: "#e6dac6",
  plasterLt: "#f3ebdc",
  trim: "#8e4a2e",
  base: "#6b4428",
  rust: "#b8582f",
  rustLt: "#d88a5a",
  ochre: "#d9a23e",
  ochreLt: "#ecc874",
  sage: "#7d9468",
  sageD: "#56704a",
  sageLt: "#a8bb8c",
  teal: "#4f7d86",
  tealLt: "#86aaa8",
  red: "#b5372c",
  cream: "#f4e8cf",
  ink: "#3a2416",
  wood: "#8a5a34",
  woodD: "#643c22",
  woodLt: "#b27c4a",
  cloak: "#4d2f37",
  cloakLt: "#704a4f",
  bakelite: "#e8dcc4",
  iron: "#3b302c",
  glow: "#ffc46a",
};

export const R = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

function rr(g: G, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  g.moveTo(x + rad, y);
  g.lineTo(x + w - rad, y);
  g.arcTo(x + w, y, x + w, y + rad, rad);
  g.lineTo(x + w, y + h - rad);
  g.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  g.lineTo(x + rad, y + h);
  g.arcTo(x, y + h, x, y + h - rad, rad);
  g.lineTo(x, y + rad);
  g.arcTo(x, y, x + rad, y, rad);
  g.closePath();
}
function fillRR(g: G, x: number, y: number, w: number, h: number, r: number, color?: string) {
  if (color) g.fillStyle = color;
  g.beginPath();
  rr(g, x, y, w, h, r);
  g.fill();
}
function disc(g: G, x: number, y: number, r: number, color?: string) {
  if (color) g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function ell(g: G, x: number, y: number, rx: number, ry: number, a: number, color?: string) {
  if (color) g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
  g.fill();
}
/** A folk flower: petals round a centre (fills only, so it can sit inside a P.layer). */
function flower(g: G, x: number, y: number, r: number, petal: string, centre: string, n = 6, rot = 0) {
  g.fillStyle = petal;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.28, a, 0, Math.PI * 2);
    g.fill();
  }
  disc(g, x, y, r * 0.3, centre);
}
/** A fat almond leaf from (x, y) along angle a. */
function leaf(g: G, x: number, y: number, L: number, a: number, color?: string, wf = 0.32) {
  if (color) g.fillStyle = color;
  const c = Math.cos(a),
    s = Math.sin(a),
    w = L * wf;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + c * L * 0.5 - s * w, y + s * L * 0.5 + c * w, x + c * L, y + s * L);
  g.quadraticCurveTo(x + c * L * 0.5 + s * w, y + s * L * 0.5 - c * w, x, y);
  g.fill();
}
/** Two-tone base sheet + quiet fibre: the first thing on every card. */
function base(P: PrintApi, lo: string, hi: string, felt = 0.5) {
  P.gradient(lo, hi);
  if (felt > 0) P.felt(felt);
}
function speckle(P: PrintApi, color: string, alpha = 0.22, size = 0.035, density = 0.6) {
  P.marks("dab", { color, alpha, size, density });
}
/** Wood grain as a few broken strokes over a region (flat print). */
function grain(P: PrintApi, x0: number, y0: number, x1: number, y1: number, color: string, vertical = false, n = 6, alpha = 0.35) {
  P.draw((g) => {
    g.strokeStyle = rgba(color, alpha);
    g.lineWidth = Math.max(P.px * 1.1, 0.025);
    g.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 + (P.r() - 0.5) * 0.6) / n;
      g.beginPath();
      if (vertical) {
        const x = x0 + (x1 - x0) * t;
        let y = y0 + P.r() * 0.2;
        g.moveTo(x, y);
        while (y < y1) {
          const seg = 0.3 + P.r() * 0.9;
          const xx = x + Math.sin(y * 3 + i) * 0.02;
          g.lineTo(xx, Math.min(y1, y + seg));
          y += seg + 0.15 + P.r() * 0.3;
          g.moveTo(x, y);
        }
      } else {
        const y = y0 + (y1 - y0) * t;
        let x = x0 + P.r() * 0.3;
        g.moveTo(x, y);
        while (x < x1) {
          const seg = 0.4 + P.r() * 1.4;
          g.lineTo(Math.min(x1, x + seg), y + Math.sin(x * 2.3 + i) * 0.025);
          x += seg + 0.2 + P.r() * 0.5;
          g.moveTo(x, y);
        }
      }
      g.stroke();
    }
  });
}
/** A folk corner swirl printed in one ink (the stencil ornaments in the corners of target-a's walls and floor). */
function swirl(P: PrintApi, x: number, y: number, s: number, sx: number, sy: number, color: string, alpha = 0.55) {
  P.draw((g) => {
    g.save();
    g.translate(x, y);
    g.scale(sx * s, sy * s);
    g.strokeStyle = rgba(color, alpha);
    g.fillStyle = rgba(color, alpha);
    g.lineWidth = 0.07;
    g.lineCap = "round";
    // a quarter-round scroll with a curl at each end and three leaves along it
    g.beginPath();
    g.arc(0, 0, 1, -Math.PI / 2 + 0.15, -0.15);
    g.stroke();
    g.beginPath();
    g.arc(0.82, -0.32, 0.18, 0, Math.PI * 1.6);
    g.stroke();
    g.beginPath();
    g.arc(0.32, -0.82, 0.18, Math.PI * 0.5, Math.PI * 2.1);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 0.62, -Math.PI / 2 + 0.3, -0.3);
    g.stroke();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + 0.45 + i * 0.35;
      leaf(g, Math.cos(a) * 1, Math.sin(a) * 1, 0.32, a + 0.9, undefined, 0.35);
    }
    disc(g, 0.45, -0.45, 0.09);
    g.restore();
  });
}
/** A wallpaper sprig: stem, two leaves, a dot flower. Printed flat in light ink. */
function sprigs(P: PrintApi, x0: number, y0: number, x1: number, y1: number, leafC: string, flowerC: string, step = 1.4, alpha = 0.32) {
  P.draw((g) => {
    let row = 0;
    for (let y = y0 + step * 0.5; y < y1; y += step * 0.85, row++) {
      for (let x = x0 + (row % 2 ? step * 0.5 : 0) + step * 0.3; x < x1; x += step) {
        const jx = x + (P.r() - 0.5) * step * 0.25,
          jy = y + (P.r() - 0.5) * step * 0.2,
          a = Math.PI / 2 + (P.r() - 0.5) * 0.6;
        g.globalAlpha = alpha;
        g.strokeStyle = leafC;
        g.lineWidth = 0.035;
        g.beginPath();
        g.moveTo(jx, jy - 0.18);
        g.lineTo(jx + Math.cos(a) * 0.3, jy + Math.sin(a) * 0.3 - 0.18);
        g.stroke();
        leaf(g, jx, jy - 0.08, 0.2, a - 0.9, leafC, 0.38);
        leaf(g, jx, jy - 0.02, 0.2, a + 0.9, leafC, 0.38);
        disc(g, jx + Math.cos(a) * 0.32, jy + Math.sin(a) * 0.32 - 0.16, 0.075, flowerC);
      }
    }
    g.globalAlpha = 1;
  });
}

// ------------------------------------------------------------------------------------------------------------------
// the page: floors and the umber surround
// ------------------------------------------------------------------------------------------------------------------

export interface RugSpec {
  kind: "folk" | "lattice" | "braid" | "mat";
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
}

/** A floor panel: oak planks along x, then its rugs (shape coords: x across, y = -z in the world). */
export function floorPaint(rugs: RugSpec[], corners: [number, number, number, number][]) {
  return (P: PrintApi) => {
    const { x0, y0, x1, y1 } = P.box;
    P.fill(shade(C.oak2, -0.32)); // the gaps between the boards
    const pw = 1.15;
    P.layer(
      (g) => {
        let row = 0;
        for (let y = y0 - 0.2; y < y1; y += pw, row++) {
          let x = x0 - 8 + ((row * 3.7) % 4);
          while (x < x1) {
            const L = 3.2 + P.r() * 4.5;
            const t = P.r();
            g.fillStyle = t < 0.45 ? C.oak : t < 0.8 ? C.oak3 : C.oak2;
            g.fillRect(x, y + 0.045, L - 0.06, pw - 0.09);
            x += L;
          }
        }
      },
      C.oak,
      { shadow: 0.5, lip: 0.6, shade: 0.4, depth: 0.7 },
    );
    grain(P, x0, y0, x1, y1, C.woodD, false, Math.round((y1 - y0) / pw) * 2, 0.22);
    P.marks("dot", { color: C.woodD, alpha: 0.35, size: 0.012, units: true, density: 0.35 });
    for (const [cx, cy, sx, sy] of corners) swirl(P, cx, cy, 1.3, sx, sy, C.trim, 0.42);
    for (const rug of rugs) paintRug(P, rug);
  };
}

function paintRug(P: PrintApi, r: RugSpec) {
  const { kind, w, h } = r;
  // every rug is drawn about its own centre and turned to sit square to its room
  const at = (fn: (g: G) => void) => (g: G) => {
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.rot || 0);
    fn(g);
    g.restore();
  };
  const x0 = -w / 2,
    y0 = -h / 2;
  if (kind === "braid") {
    // a round braided rag rug by the stove: concentric rings of rust, ochre, sage and cream
    const rings = [C.rust, C.ochre, C.sageD, C.cream, C.rust, C.ochre, C.red];
    P.layer(
      at((g) => {
        for (let i = 0; i < rings.length; i++) {
          const k = 1 - i / rings.length;
          ell(g, 0, 0, (w / 2) * k, (h / 2) * k, 0, rings[i]);
        }
      }),
      C.rust,
      { shadow: 1.2, lip: 0.8, depth: 0.8 },
    );
    P.draw(
      at((g) => {
        g.strokeStyle = rgba(C.ink, 0.25);
        g.lineWidth = 0.03;
        g.setLineDash([0.12, 0.1]);
        for (let i = 1; i < rings.length * 2; i++) {
          const k = 1 - i / (rings.length * 2);
          g.beginPath();
          g.ellipse(0, 0, (w / 2) * k, (h / 2) * k, 0, 0, Math.PI * 2);
          g.stroke();
        }
        g.setLineDash([]);
      }),
    );
    return;
  }
  if (kind === "mat") {
    // a coir doormat with a darker border and a printed folk heart
    P.layer(at((g) => fillRR(g, x0, y0, w, h, 0.12, "#a77a45")), "#a77a45", { shadow: 1.1, lip: 0.7, depth: 0.8 });
    P.layer(
      at((g) => {
        g.lineWidth = 0.22;
        g.strokeStyle = "#6f4a26";
        g.beginPath();
        rr(g, x0 + 0.2, y0 + 0.2, w - 0.4, h - 0.4, 0.08);
        g.stroke();
        g.fillStyle = C.red;
        g.beginPath();
        const s = Math.min(w, h) * 0.22;
        g.moveTo(0, -s * 0.9);
        g.bezierCurveTo(s * 1.4, s * 0.1, s * 0.5, s * 1.1, 0, s * 0.35);
        g.bezierCurveTo(-s * 0.5, s * 1.1, -s * 1.4, s * 0.1, 0, -s * 0.9);
        g.fill();
      }),
      "#6f4a26",
    );
    P.draw(
      at((g) => {
        g.strokeStyle = rgba("#5a3a1a", 0.35);
        g.lineWidth = 0.03;
        for (let k = 0; k < 70; k++) {
          const x = x0 + 0.25 + P.r() * (w - 0.5),
            y = y0 + 0.25 + P.r() * (h - 0.5);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + 0.02, y + 0.09);
          g.stroke();
        }
      }),
    );
    return;
  }
  const field = kind === "folk" ? C.cream : "#e6dcc0";
  const border = kind === "folk" ? C.red : C.sageD;
  // fringe at both short ends
  P.draw(
    at((g) => {
      g.strokeStyle = rgba("#efe1c2", 0.95);
      g.lineWidth = 0.045;
      g.lineCap = "round";
      const n = Math.round(h / 0.16);
      for (let i = 0; i <= n; i++) {
        const yy = y0 + 0.1 + (i * (h - 0.2)) / n;
        for (const [xa, xb] of [
          [x0, x0 - 0.38],
          [x0 + w, x0 + w + 0.38],
        ]) {
          g.beginPath();
          g.moveTo(xa, yy);
          g.lineTo(xb + (P.r() - 0.5) * 0.06, yy + (P.r() - 0.5) * 0.06);
          g.stroke();
        }
      }
    }),
  );
  P.layer(at((g) => fillRR(g, x0, y0, w, h, 0.06, border)), border, { shadow: 1.3, lip: 0.9, depth: 0.9 });
  P.layer(at((g) => fillRR(g, x0 + 0.32, y0 + 0.32, w - 0.64, h - 0.64, 0.04, field)), field, { shadow: 0.7, lip: 0.6 });
  if (kind === "folk") {
    // a running vine with red flowers and sage leaves down the middle, ochre dots in the border
    const n = Math.max(3, Math.round((w - 1.2) / 1.15));
    P.layer(
      at((g) => {
        for (let i = 0; i < n; i++) {
          const fx = x0 + 0.9 + (i * (w - 1.8)) / (n - 1);
          leaf(g, fx, 0, 0.55, Math.PI * 0.2, C.sage);
          leaf(g, fx, 0, 0.55, Math.PI * 1.2, C.sageD);
        }
        for (let i = 0; i < n; i++) {
          const fx = x0 + 0.9 + (i * (w - 1.8)) / (n - 1);
          flower(g, fx, 0, i % 2 ? 0.42 : 0.52, i % 2 ? C.rust : C.red, C.ochre, i % 2 ? 5 : 6);
        }
      }),
      C.red,
      { shadow: 0.8, lip: 0.8, depth: 0.6 },
    );
    P.draw(
      at((g) => {
        g.fillStyle = rgba(C.ochreLt, 0.9);
        for (let xx = x0 + 0.2; xx < x0 + w - 0.1; xx += 0.36) {
          disc(g, xx, y0 + 0.16, 0.055);
          disc(g, xx, y0 + h - 0.16, 0.055);
        }
        g.strokeStyle = rgba(C.red, 0.5);
        g.lineWidth = 0.05;
        g.beginPath();
        rr(g, x0 + 0.5, y0 + 0.5, w - 1, h - 1, 0.04);
        g.stroke();
        for (const sx of [-1, 1])
          for (const sy of [-1, 1]) flower(g, sx * (w / 2 - 0.75), sy * (h / 2 - 0.75), 0.18, C.teal, C.ochre, 4, Math.PI / 4);
      }),
    );
  } else {
    // a diamond lattice in sage with rust centres
    P.layer(
      at((g) => {
        const step = 0.9;
        for (let xx = x0 + 0.8; xx < x0 + w - 0.5; xx += step)
          for (let yy = y0 + 0.75; yy < y0 + h - 0.5; yy += step) {
            g.fillStyle = C.sage;
            g.beginPath();
            g.moveTo(xx, yy - 0.34);
            g.lineTo(xx + 0.34, yy);
            g.lineTo(xx, yy + 0.34);
            g.lineTo(xx - 0.34, yy);
            g.closePath();
            g.fill();
            disc(g, xx, yy, 0.1, C.rust);
          }
      }),
      C.sage,
      { shadow: 0.7, lip: 0.7, depth: 0.6 },
    );
  }
}

/** The umber surround the house stands on: a plain dark card, a little mottled (it carries no detail). */
export function tablePaint(P: PrintApi) {
  base(P, C.umberD, C.umber, 0.7);
  speckle(P, "#6a4630", 0.25, 0.02, 0.5);
}

// ------------------------------------------------------------------------------------------------------------------
// walls
// ------------------------------------------------------------------------------------------------------------------

export type WallId = "A" | "B" | "C" | "D" | "E";

export function wallPaint(id: WallId, w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.plaster, -0.05), C.plasterLt, 0.45);
    P.marks("dab", { color: "#c8ad85", alpha: 0.16, size: 0.05, units: true, density: 0.25 });
    const sprigC = id === "C" ? C.rust : C.sageD;
    sprigs(P, 0.2, 0.9, w - 0.2, h - 0.8, sprigC, id === "C" ? C.ochre : C.rust, id === "C" ? 1.25 : 1.55, id === "C" ? 0.3 : 0.26);
    // the picture rail band along the top and the skirting board, each a cut strip with its own lip and shadow
    P.layer(R(-0.1, h - 0.55, w + 0.1, h + 0.1), C.trim, { rim: 0.6, depth: 1.1 });
    P.layer(R(-0.1, h - 0.82, w + 0.1, h - 0.66), C.ochre, { rim: 0, depth: 0.7 });
    P.layer(R(-0.1, -0.1, w + 0.1, 0.62), C.base, { rim: 0.5, depth: 1.1 });
    // the screen's panel borders: a rust band down each folded edge, as on a painted folding screen
    P.layer(R(-0.1, 0.62, 0.2, h - 0.55), C.trim, { depth: 0.8 });
    P.layer(R(w - 0.2, 0.62, w + 0.1, h - 0.55), C.trim, { depth: 0.8 });
    P.draw((g) => {
      g.fillStyle = rgba(C.cream, 0.6);
      for (let x = 0.3; x < w; x += 0.5) disc(g, x, h - 0.28, 0.05);
    });
    swirl(P, 0.35, h - 0.9, 1.25, 1, 1, C.trim, 0.42);
    swirl(P, w - 0.35, h - 0.9, 1.25, -1, 1, C.trim, 0.42);
    if (id === "A") {
      // coat pegs with a shawl, and a small framed hen
      picture(P, 5.6, 7.3, 1.2, 1.0, "hen");
    }
    if (id === "B") {
      // tiled backsplash behind the stove and counter, and a rail of hanging spoons above the stove
      tiles(P, 0.6, 3.25, w - 0.5, 4.95);
    }
    if (id === "C") picture(P, 1.5, 7.6, 1.7, 1.4, "flowers");
    if (id === "D") picture(P, 5.1, 7.2, 1.7, 1.45, "tree");
    if (id === "E") picture(P, 8.4, 6.6, 1.1, 1.4, "sampler");
    P.innerShade("#6a4026", { dx: 0.0, dy: -0.06, blurPx: 18, alpha: 0.18 });
  };
}

function tiles(P: PrintApi, x0: number, y0: number, x1: number, y1: number) {
  const s = 0.56;
  P.layer(R(x0, y0, x1, y1), "#d9cdb4", { shadow: 0.6, lip: 0.5, depth: 0.6 });
  P.layer(
    (g) => {
      for (let y = y0 + 0.04; y < y1 - 0.1; y += s)
        for (let x = x0 + 0.04; x < x1 - 0.1; x += s) fillRR(g, x, y, s - 0.08, Math.min(s - 0.08, y1 - y - 0.04), 0.05, (Math.round(x / s) + Math.round(y / s)) % 2 ? "#f1e8d3" : "#e7dcc3");
    },
    "#f1e8d3",
    { shadow: 0.4, lip: 0.6, depth: 0.45 },
  );
  P.draw((g) => {
    for (let y = y0 + 0.04; y < y1 - 0.1; y += s)
      for (let x = x0 + 0.04; x < x1 - 0.1; x += s) {
        const cx = x + (s - 0.08) / 2,
          cy = y + (s - 0.08) / 2;
        g.globalAlpha = 0.75;
        flower(g, cx, cy, 0.16, (Math.round(x / s) + Math.round(y / s)) % 2 ? C.teal : "#5a7fa0", "#f2d38a", 4, Math.PI / 4);
      }
    g.globalAlpha = 1;
  });
}

function picture(P: PrintApi, cx: number, cy: number, w: number, h: number, kind: "hen" | "flowers" | "tree" | "sampler") {
  const x0 = cx - w / 2,
    y0 = cy - h / 2;
  P.layer((g) => fillRR(g, x0, y0, w, h, 0.06, C.woodD), C.woodD, { shadow: 1.3, depth: 1.1, rim: 0.4 });
  P.layer((g) => fillRR(g, x0 + 0.16, y0 + 0.16, w - 0.32, h - 0.32, 0.03, C.cream), C.cream, { shadow: 0.6 });
  P.layer(
    (g) => {
      if (kind === "flowers") {
        fillRR(g, cx - 0.22, y0 + 0.3, 0.44, 0.42, 0.1, C.teal);
        leaf(g, cx, y0 + 0.7, 0.4, Math.PI * 0.75, C.sage);
        leaf(g, cx, y0 + 0.7, 0.4, Math.PI * 0.25, C.sageD);
        flower(g, cx - 0.28, cy + 0.18, 0.24, C.red, C.ochre);
        flower(g, cx + 0.3, cy + 0.12, 0.2, C.ochre, C.red);
        flower(g, cx, cy + 0.38, 0.22, C.rust, C.cream);
      } else if (kind === "hen") {
        ell(g, cx, cy - 0.05, 0.34, 0.26, 0, C.rust);
        disc(g, cx + 0.28, cy + 0.18, 0.13, C.rust);
        ell(g, cx - 0.32, cy + 0.08, 0.1, 0.2, 0.6, C.ochre);
        disc(g, cx + 0.31, cy + 0.33, 0.06, C.red);
      } else if (kind === "tree") {
        g.fillStyle = C.woodD;
        g.fillRect(cx - 0.05, y0 + 0.25, 0.1, 0.6);
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * (0.12 + (i / 6) * 0.76);
          leaf(g, cx, cy - 0.05, 0.42, a, i % 2 ? C.sage : C.sageD);
        }
        disc(g, cx, cy + 0.42, 0.11, C.red);
        disc(g, cx - 0.32, cy + 0.16, 0.08, C.ochre);
        disc(g, cx + 0.32, cy + 0.16, 0.08, C.ochre);
      } else {
        for (let i = 0; i < 3; i++) flower(g, cx, y0 + 0.4 + i * 0.27, 0.13, i % 2 ? C.red : C.teal, C.ochre, 5);
      }
    },
    C.red,
    { depth: 0.6, shadow: 0.7 },
  );
}

// ------------------------------------------------------------------------------------------------------------------
// windows and the door
// ------------------------------------------------------------------------------------------------------------------

/** The frame outline (with a sill) and its four pane holes. */
export function windowShape(w: number, h: number): { pts: Pt[]; holes: Pt[][] } {
  const s = 0.28; // sill overhang
  const pts: Pt[] = [
    [-w / 2 - s, 0],
    [w / 2 + s, 0],
    [w / 2 + s, 0.26],
    [w / 2, 0.26],
    [w / 2, h],
    [-w / 2, h],
    [-w / 2, 0.26],
    [-w / 2 - s, 0.26],
  ];
  const b = 0.2,
    m = 0.13; // frame and muntin widths
  const iw = (w - 2 * b - m) / 2,
    ih = (h - 0.26 - 2 * b - m) / 2;
  const holes: Pt[][] = [];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const x = -w / 2 + b + i * (iw + m),
        y = 0.26 + b + j * (ih + m);
      holes.push(R(x, y, x + iw, y + ih));
    }
  return { pts, holes };
}

export function windowFramePaint(P: PrintApi) {
  base(P, C.woodD, C.wood, 0.4);
  grain(P, P.box.x0, P.box.y0, P.box.x1, P.box.y1, C.ink, true, 7, 0.3);
  P.layer(R(P.box.x0, 0, P.box.x1, 0.26), C.woodLt, { depth: 0.6, rim: 0.4 });
}

/** The glass behind a frame: plain cream with two glints; the whole pane is marked to glow. */
export function glassPaint(P: PrintApi) {
  base(P, "#e9dcc0", "#f6eedc", 0.25);
  P.draw((g) => {
    g.strokeStyle = rgba("#ffffff", 0.35);
    g.lineWidth = 0.08;
    const { x0, y0, x1, y1 } = P.box;
    for (const k of [0.3, 0.42]) {
      g.beginPath();
      g.moveTo(x0 + (x1 - x0) * k, y1);
      g.lineTo(x0, y0 + (y1 - y0) * (1 - k * 1.6));
      g.stroke();
    }
  });
  P.glow((g) => {
    g.fillRect(P.box.x0, P.box.y0, P.box.w, P.box.h);
  });
}

/** A gathered curtain: wide at the rod, pinched at a tie-back, flaring to a scalloped hem. side 1 = right of the window. */
export function curtainShape(h: number, w: number, side: number): Pt[] {
  const pts: Pt[] = [];
  const n = 5;
  // hem scallops from inner to outer edge
  for (let i = 0; i <= n * 4; i++) {
    const t = i / (n * 4);
    pts.push([w * 1.05 * t, 0.08 * Math.abs(Math.sin(t * n * Math.PI))]);
  }
  pts.push([w * 1.05, h * 0.18], [w * 0.85, h * 0.45], [w, h * 0.7], [w, h], [0, h], [w * 0.12, h * 0.7], [w * 0.42, h * 0.46], [w * 0.15, h * 0.2]);
  return side > 0 ? pts : pts.map(([x, y]) => [-x, y] as Pt).reverse();
}

export function curtainPaint(color: string, dark: string, accent: string) {
  return (P: PrintApi) => {
    base(P, dark, color, 0.5);
    // folds as cut strips, then a sprinkle of folk dots and the tie-back band
    P.layer(
      (g) => {
        const { x0, x1, y1 } = P.box;
        for (let x = x0 + 0.12; x < x1; x += 0.34) fillRR(g, x, 0, 0.12, y1, 0.05, shade(color, 0.08));
      },
      color,
      { shadow: 0.6, lip: 0.5, depth: 0.5 },
    );
    P.draw((g) => {
      const { x0, x1, y1 } = P.box;
      for (let y = 0.3; y < y1 - 0.2; y += 0.42)
        for (let x = x0 + 0.15 + ((y * 7) % 0.3); x < x1 - 0.1; x += 0.34) {
          g.globalAlpha = 0.8;
          flower(g, x, y, 0.09, accent, C.cream, 5);
        }
      g.globalAlpha = 1;
    });
    P.layer(R(P.box.x0 - 0.1, P.box.h * 0.43, P.box.x1 + 0.1, P.box.h * 0.5), C.ochre, { depth: 0.8 });
  };
}

export function rodPaint(P: PrintApi) {
  base(P, C.woodD, C.wood, 0.3);
  P.layer((g) => {
    disc(g, P.box.x0 + 0.14, P.box.h / 2, 0.14, C.woodLt);
    disc(g, P.box.x1 - 0.14, P.box.h / 2, 0.14, C.woodLt);
  }, C.woodLt);
}

/** The front door: an arched plank door with iron straps, a heart cut window printed, a brass knob. */
export function doorShape(w: number, h: number): Pt[] {
  const pts: Pt[] = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h - w / 2],
  ];
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    pts.push([(Math.cos(a) * w) / 2, h - w / 2 + (Math.sin(a) * w) / 2]);
  }
  pts.push([-w / 2, h - w / 2]);
  return pts;
}

export function doorPaint(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    P.layer(
      (g) => {
        const n = 4;
        for (let i = 0; i < n; i++) {
          g.fillStyle = i % 2 ? C.wood : shade(C.wood, 0.06);
          g.fillRect(-w / 2 + (i * w) / n + 0.04, 0, w / n - 0.08, h);
        }
      },
      C.wood,
      { depth: 0.6, shadow: 0.6 },
    );
    grain(P, -w / 2, 0, w / 2, h, C.ink, true, 8, 0.3);
    P.layer(
      (g) => {
        g.fillStyle = C.iron;
        for (const y of [0.9, h - w / 2 - 0.6]) fillRR(g, -w / 2, y, w * 0.78, 0.22, 0.1);
        // the heart window, as dark printed glass with an iron ring
        g.beginPath();
        const s = 0.32,
          cx = 0,
          cy = h - w / 2 + 0.25;
        g.moveTo(cx, cy - s);
        g.bezierCurveTo(cx + s * 1.5, cy + s * 0.2, cx + s * 0.55, cy + s * 1.2, cx, cy + s * 0.45);
        g.bezierCurveTo(cx - s * 0.55, cy + s * 1.2, cx - s * 1.5, cy + s * 0.2, cx, cy - s);
        g.fill();
      },
      C.iron,
      { depth: 0.8 },
    );
    P.layer((g) => disc(g, w * 0.32, h * 0.44, 0.13, C.ochre), C.ochre, { depth: 1 });
    P.glow((g) => {
      const s = 0.22,
        cx = 0,
        cy = h - w / 2 + 0.27;
      g.globalAlpha = 0.6;
      g.beginPath();
      g.moveTo(cx, cy - s);
      g.bezierCurveTo(cx + s * 1.5, cy + s * 0.2, cx + s * 0.55, cy + s * 1.2, cx, cy + s * 0.45);
      g.bezierCurveTo(cx - s * 0.55, cy + s * 1.2, cx - s * 1.5, cy + s * 0.2, cx, cy - s);
      g.fill();
    });
  };
}

export function architravePaint(P: PrintApi) {
  base(P, shade(C.trim, -0.1), C.trim, 0.4);
  P.draw((g) => {
    g.fillStyle = rgba(C.ochreLt, 0.7);
    for (let y = 0.4; y < P.box.y1 - 0.3; y += 0.45) {
      disc(g, P.box.x0 + 0.17, y, 0.05);
      disc(g, P.box.x1 - 0.17, y, 0.05);
    }
  });
}

/** A small iron wall lantern by the door (its panes glow: the warm pool by the door at dusk). */
export function sconceShape(): Pt[] {
  return [
    [-0.32, 0],
    [0.32, 0],
    [0.4, 0.75],
    [0.22, 0.95],
    [0.08, 1.05],
    [0.08, 1.2],
    [-0.08, 1.2],
    [-0.08, 1.05],
    [-0.22, 0.95],
    [-0.4, 0.75],
  ];
}
export function sconcePaint(P: PrintApi) {
  P.fill(C.iron);
  P.layer((g) => fillRR(g, -0.24, 0.12, 0.48, 0.62, 0.05, "#f2c66e"), "#f2c66e", { depth: 0.6 });
  P.layer((g) => g.fillRect(-0.03, 0.12, 0.06, 0.62), C.iron, { depth: 0.4 });
  P.glow((g) => g.fillRect(-0.24, 0.12, 0.48, 0.62));
}

// ------------------------------------------------------------------------------------------------------------------
// lamps: a fringed paper shade on a curled wall arm
// ------------------------------------------------------------------------------------------------------------------

/** The arm, drawn in its own plane: x = distance out from the wall, y up; the cord drops at the tip. */
export function lampArmShape(out: number, drop: number): Pt[] {
  const pts: Pt[] = [
    [0, -0.35],
    [0.12, -0.35],
    [0.12, -0.1],
  ];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push([0.12 + t * (out - 0.12), 0.05 + Math.sin(t * Math.PI) * 0.45]);
  }
  pts.push([out + 0.04, 0.05], [out + 0.04, -drop], [out - 0.04, -drop], [out - 0.04, 0.0]);
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    pts.push([0.12 + t * (out - 0.16), -0.05 + Math.sin(t * Math.PI) * 0.4]);
  }
  pts.push([0, -0.05]);
  return pts;
}
export function lampArmPaint(P: PrintApi) {
  P.fill(C.iron);
  P.layer((g) => disc(g, 0.06, -0.2, 0.14, C.ochre), C.ochre, { depth: 0.6 });
}

/** A bell shade with a scalloped fringe, hung from its top (y = 0 at the fringe's lowest point). */
export function shadeShape(wTop: number, wBot: number, h: number): Pt[] {
  const pts: Pt[] = [];
  const n = 7;
  for (let i = 0; i <= n * 6; i++) {
    const t = i / (n * 6);
    pts.push([-wBot / 2 + wBot * t, 0.14 * (1 - Math.abs(Math.sin(t * n * Math.PI)))]);
  }
  pts.push([wBot / 2, 0.2]);
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const x = wBot / 2 + (wTop / 2 - wBot / 2) * t + Math.sin(t * Math.PI) * 0.18;
    pts.push([x, 0.2 + (h - 0.2) * t]);
  }
  for (let i = 8; i >= 1; i--) {
    const t = i / 8;
    const x = -(wBot / 2 + (wTop / 2 - wBot / 2) * t + Math.sin(t * Math.PI) * 0.18);
    pts.push([x, 0.2 + (h - 0.2) * t]);
  }
  pts.push([-wBot / 2, 0.2]);
  return pts;
}
export function shadePaint(band: string) {
  return (P: PrintApi) => {
    const { x0, x1, y1 } = P.box;
    base(P, "#efd9ae", C.cream, 0.4);
    P.layer(R(x0, 0, x1, 0.34), band, { depth: 0.6, lip: 0.8 });
    P.layer(R(x0, y1 - 0.24, x1, y1), band, { depth: 0.6 });
    P.draw((g) => {
      for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.36) {
        g.globalAlpha = 0.85;
        flower(g, x, y1 * 0.55, 0.12, x % 0.72 < 0.36 ? C.rust : C.sageD, C.ochre, 5);
      }
      g.globalAlpha = 1;
    });
    P.innerShade("#8a5a2a", { dx: 0.02, dy: -0.04, blurPx: 10, alpha: 0.25 });
    // the lit fabric: strongest at the fringe, fading toward the top
    P.glow((g) => {
      const gr = g.createLinearGradient(0, 0, 0, y1);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(1, "rgba(255,255,255,0.35)");
      g.fillStyle = gr;
      g.fillRect(x0, 0, x1 - x0, y1);
    });
  };
}
export function bulbPaint(P: PrintApi) {
  P.fill("#fff1c8");
  P.glow((g) => g.fillRect(P.box.x0, P.box.y0, P.box.w, P.box.h));
}

// ------------------------------------------------------------------------------------------------------------------
// kitchen: counter, stove, kettle, shelf, jars, pill box and doses, answering machine, stool
// ------------------------------------------------------------------------------------------------------------------

export function counterFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.sage, -0.08), C.sage, 0.45);
    // a drawer row and three cupboard doors, each a raised panel with a knob
    const doors = 3,
      dw = (w - 0.3) / doors;
    P.layer(
      (g) => {
        for (let i = 0; i < doors; i++) {
          fillRR(g, 0.15 + i * dw + 0.06 - w / 2, 0.3, dw - 0.12, h - 1.25, 0.08, C.sageLt);
          fillRR(g, 0.15 + i * dw + 0.06 - w / 2, h - 0.85, dw - 0.12, 0.6, 0.06, C.sageLt);
        }
      },
      C.sageLt,
      { depth: 0.9, shadow: 1 },
    );
    P.layer(
      (g) => {
        for (let i = 0; i < doors; i++) {
          const x = 0.15 + i * dw + 0.06 - w / 2;
          fillRR(g, x + 0.22, 0.52, dw - 0.56, h - 1.7, 0.06, C.sage);
        }
      },
      C.sage,
      { depth: 0.5, shadow: 0.6 },
    );
    P.layer(
      (g) => {
        for (let i = 0; i < doors; i++) {
          const x = 0.15 + i * dw - w / 2 + dw / 2;
          disc(g, x + (i % 2 ? -0.3 : 0.3), h * 0.52, 0.1, C.ochre);
          fillRR(g, x - 0.3, h - 0.6, 0.6, 0.1, 0.05, C.ochre);
        }
      },
      C.ochre,
      { depth: 1 },
    );
    P.draw((g) => {
      // a folk tulip stencilled on each door
      for (let i = 0; i < doors; i++) {
        const x = 0.15 + i * dw - w / 2 + dw / 2;
        g.globalAlpha = 0.75;
        leaf(g, x, 0.95, 0.36, Math.PI * 0.72, C.sageD);
        leaf(g, x, 0.95, 0.36, Math.PI * 0.28, C.sageD);
        ell(g, x, 1.45, 0.14, 0.2, 0, C.red);
      }
      g.globalAlpha = 1;
    });
    P.layer(R(-w / 2 - 0.1, -0.1, w / 2 + 0.1, 0.26), C.woodD, { depth: 0.7 });
  };
}
export function counterTop(w: number, d: number, sink: { x: number } | null) {
  return (P: PrintApi) => {
    base(P, "#cfb48c", "#e0c79e", 0.4);
    grain(P, -w / 2, 0, w / 2, d, C.woodD, false, 4, 0.25);
    P.layer(R(-w / 2 - 0.1, 0, w / 2 + 0.1, 0.2), C.woodLt, { depth: 0.5 });
    if (sink) {
      P.layer((g) => fillRR(g, sink.x - 0.95, 0.45, 1.9, 1.35, 0.25, "#b9b4a8"), "#b9b4a8", { depth: 1, shadow: 0.3, lip: 1.2 });
      P.layer((g) => fillRR(g, sink.x - 0.78, 0.6, 1.56, 1.05, 0.2, "#8f8b82"), "#8f8b82", { depth: 0.6, shadow: 1.2, lip: 0 });
      P.draw((g) => disc(g, sink.x, 1.1, 0.07, "#5a5650"));
    }
  };
}
export function counterSide(P: PrintApi) {
  base(P, shade(C.sage, -0.14), shade(C.sage, -0.06), 0.4);
  P.layer(R(P.box.x0 - 0.1, -0.1, P.box.x1 + 0.1, 0.26), C.woodD, { depth: 0.7 });
}

export function tapShape(): Pt[] {
  return [
    [-0.12, 0],
    [0.12, 0],
    [0.12, 0.9],
    [0.5, 0.9],
    [0.58, 0.75],
    [0.72, 0.75],
    [0.7, 1.05],
    [0.12, 1.1],
    [0.1, 1.2],
    [-0.1, 1.2],
    [-0.12, 1.1],
  ];
}
export function tapPaint(P: PrintApi) {
  base(P, "#8f8a80", "#c9c3b6", 0.2);
  P.layer((g) => disc(g, 0, 1.12, 0.09, C.red), C.red, { depth: 0.6 });
}

export function stoveFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, "#e4d6bb", C.cream, 0.4);
    P.layer(R(-w / 2 - 0.1, h - 0.5, w / 2 + 0.1, h + 0.1), C.red, { depth: 0.8, rim: 0.4 });
    P.layer((g) => fillRR(g, -w / 2 + 0.3, 0.45, w - 0.6, h - 1.35, 0.14, "#d6c6a6"), "#d6c6a6", { depth: 1 });
    P.layer((g) => fillRR(g, -w / 2 + 0.6, 0.85, w - 1.2, h - 2.25, 0.12, "#3b2a24"), "#3b2a24", { depth: 0.7, shadow: 1.2, lip: 0.4 });
    P.layer((g) => fillRR(g, -w / 2 + 0.5, h - 1.12, w - 1.0, 0.14, 0.07, C.iron), C.iron, { depth: 0.9 });
    P.layer(
      (g) => {
        for (let i = 0; i < 4; i++) disc(g, -w / 2 + 0.45 + (i * (w - 0.9)) / 3, h - 0.27, 0.11, C.iron);
      },
      C.iron,
      { depth: 1 },
    );
    P.draw((g) => {
      g.fillStyle = rgba(C.cream, 0.8);
      for (let i = 0; i < 4; i++) disc(g, -w / 2 + 0.45 + (i * (w - 0.9)) / 3 - 0.03, h - 0.24, 0.035);
    });
    // the oven window holds a low warm glow (a slow fire): it reads as a lived-in kitchen
    P.glow((g) => {
      g.globalAlpha = 0.55;
      fillRR(g, -w / 2 + 0.75, 1.0, w - 1.5, h - 2.55, 0.1);
    });
    P.layer(R(-w / 2 - 0.1, -0.1, w / 2 + 0.1, 0.22), C.iron, { depth: 0.6 });
  };
}
export function stoveTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, "#3b302c", "#4a3c36", 0.3);
    P.layer(
      (g) => {
        for (const x of [-w / 4, w / 4]) {
          disc(g, x, d * 0.5, 0.55, "#2a2220");
        }
      },
      "#2a2220",
      { depth: 0.8, shadow: 0.5, lip: 1 },
    );
    P.draw((g) => {
      g.strokeStyle = rgba("#9a8a80", 0.7);
      g.lineWidth = 0.05;
      for (const x of [-w / 4, w / 4])
        for (const r of [0.25, 0.42]) {
          g.beginPath();
          g.arc(x, d * 0.5, r, 0, Math.PI * 2);
          g.stroke();
        }
    });
  };
}
export function stoveSide(P: PrintApi) {
  base(P, "#d5c5a6", "#e4d6bb", 0.4);
  P.layer(R(P.box.x0 - 0.1, P.box.y1 - 0.5, P.box.x1 + 0.1, P.box.y1 + 0.1), C.red, { depth: 0.7 });
}

export function kettleShape(): Pt[] {
  // a squat enamel dome from x -0.55..0.55 with the spout to the right (the handle is its own card)
  const out: Pt[] = [
    [-0.55, 0],
    [0.55, 0],
    [0.55, 0.22],
    [0.95, 0.62],
    [1.02, 0.58],
    [0.62, 0.35],
  ];
  for (let i = 1; i <= 11; i++) {
    const a = Math.PI * (i / 12);
    out.push([Math.cos(a) * 0.55, 0.05 + Math.sin(a) * 0.62]);
  }
  return out;
}
export function kettlePaint(P: PrintApi) {
  base(P, shade(C.red, -0.1), C.red, 0.4);
  P.layer((g) => fillRR(g, -0.14, 0.62, 0.28, 0.12, 0.05, C.iron), C.iron, { depth: 0.8 });
  P.draw((g) => {
    g.fillStyle = rgba(C.cream, 0.9);
    for (const [x, y] of [
      [-0.3, 0.2],
      [0, 0.3],
      [0.28, 0.18],
      [-0.15, 0.45],
      [0.18, 0.46],
    ])
      disc(g, x, y, 0.05);
  });
  P.innerShade("#3a0e08", { dx: 0.04, dy: -0.04, blurPx: 8, alpha: 0.35 });
}
export function kettleHandleShape(): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (i / 10);
    pts.push([Math.cos(a) * 0.34, 0.62 + Math.sin(a) * 0.34]);
  }
  for (let i = 10; i >= 0; i--) {
    const a = Math.PI * (i / 10);
    pts.push([Math.cos(a) * 0.25, 0.62 + Math.sin(a) * 0.25]);
  }
  return pts.map(([x, y]) => [x, y - 0.6] as Pt);
}

export function shelfPaint(P: PrintApi) {
  base(P, C.woodD, C.wood, 0.4);
  grain(P, P.box.x0, P.box.y0, P.box.x1, P.box.y1, C.ink, false, 3, 0.3);
  P.layer(R(P.box.x0 - 0.1, P.box.y1 - 0.14, P.box.x1 + 0.1, P.box.y1 + 0.1), C.woodLt, { depth: 0.5 });
}
export function bracketShape(d: number): Pt[] {
  // a shelf bracket in the plane square to the wall: x out from the wall, y down from the shelf
  const pts: Pt[] = [
    [0, 0],
    [d, 0],
    [d, -0.1],
  ];
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    pts.push([d * (1 - t), -0.1 - (d * 0.8 - 0.1) * Math.sin((t * Math.PI) / 2)]);
  }
  return pts;
}

export function jarShape(w: number, h: number): Pt[] {
  return [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h * 0.72],
    [w * 0.36, h * 0.82],
    [w * 0.4, h * 0.84],
    [w * 0.4, h],
    [-w * 0.4, h],
    [-w * 0.4, h * 0.84],
    [-w * 0.36, h * 0.82],
    [-w / 2, h * 0.72],
  ];
}
export function jarPaint(body: string, lid: string, dot: string) {
  return (P: PrintApi) => {
    const { x0, x1, y1 } = P.box;
    base(P, shade(body, -0.08), body, 0.4);
    P.layer(R(x0, y1 * 0.82, x1, y1 + 0.1), lid, { depth: 0.7 });
    P.layer((g) => fillRR(g, x0 + 0.08, y1 * 0.28, x1 - x0 - 0.16, y1 * 0.3, 0.05, C.cream), C.cream, { depth: 0.6 });
    P.draw((g) => flower(g, 0, y1 * 0.43, 0.1, dot, C.ochre, 5));
  };
}

export function cupShape(): Pt[] {
  return [
    [-0.24, 0],
    [0.24, 0],
    [0.3, 0.42],
    [0.44, 0.38],
    [0.48, 0.24],
    [0.36, 0.14],
    [0.32, 0.2],
    [0.4, 0.26],
    [0.36, 0.33],
    [0.31, 0.34],
    [0.32, 0.5],
    [-0.32, 0.5],
  ];
}
export function cupPaint(P: PrintApi) {
  base(P, "#c9d3c6", "#e3e8dc", 0.3);
  P.layer(R(-0.4, 0.38, 0.5, 0.44), C.teal, { depth: 0.4 });
}

/** The pill box front: a little painted folk box (red with cream dots and an ochre band). */
export function pillBoxFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.red, -0.1), C.red, 0.4);
    P.layer(R(-w / 2 - 0.1, h - 0.1, w / 2 + 0.1, h + 0.1), C.ochre, { depth: 0.5 });
    P.draw((g) => {
      for (let x = -w / 2 + 0.16; x < w / 2; x += 0.3) flower(g, x, h * 0.42, 0.08, C.cream, C.ochre, 5);
    });
  };
}
export function pillBoxSide(P: PrintApi) {
  base(P, shade(C.red, -0.2), shade(C.red, -0.1), 0.3);
}

/** A dose card: a cream card with a rounded top and one big pill on it; each slot has its own pill. */
export const PILLS: { a: string; b: string; kind: "capsule" | "round" | "oval" }[] = [
  { a: C.rust, b: C.cream, kind: "capsule" },
  { a: C.sage, b: C.sage, kind: "round" },
  { a: C.ochre, b: C.ochre, kind: "oval" },
  { a: C.teal, b: "#f0e2c2", kind: "capsule" },
  { a: C.red, b: C.red, kind: "round" },
  { a: "#8a6aa0", b: "#8a6aa0", kind: "oval" },
];
export function doseShape(w: number, h: number): Pt[] {
  return shapeRoundTop(w, h, w * 0.32);
}
function shapeRoundTop(w: number, h: number, r: number): Pt[] {
  const pts: Pt[] = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h - r],
  ];
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push([w / 2 - r + Math.cos(a) * r, h - r + Math.sin(a) * r]);
  }
  pts.push([w / 2 - r, h], [-w / 2 + r, h]);
  for (let i = 1; i < 6; i++) {
    const a = Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push([-w / 2 + r + Math.cos(a) * r, h - r + Math.sin(a) * r]);
  }
  pts.push([-w / 2, h - r]);
  return pts;
}
function pillPath(g: G, kind: string, cx: number, cy: number, s: number, half: 0 | 1 | 2) {
  g.beginPath();
  if (kind === "round") g.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
  else if (kind === "oval") g.ellipse(cx, cy, s * 0.5, s * 0.3, 0.5, 0, Math.PI * 2);
  else {
    // a capsule on a slant; half 1 / 2 = one end only (two colours)
    const a = 0.7,
      L = s * 0.48,
      r = s * 0.2,
      c = Math.cos(a),
      sn = Math.sin(a);
    const ax = cx - c * L * 0.55,
      ay = cy - sn * L * 0.55,
      bx = cx + c * L * 0.55,
      by = cy + sn * L * 0.55;
    if (half === 0 || half === 1) {
      g.arc(ax, ay, r, a + Math.PI / 2, a + (Math.PI * 3) / 2);
      g.lineTo(cx + sn * r, cy - c * r);
      g.lineTo(cx - sn * r, cy + c * r);
      g.closePath();
    }
    if (half === 0 || half === 2) {
      g.moveTo(cx - sn * r, cy + c * r);
      g.lineTo(cx + sn * r, cy - c * r);
      g.arc(bx, by, r, a - Math.PI / 2, a + Math.PI / 2);
      g.closePath();
    }
  }
}
export function dosePaint(i: number, blind: boolean) {
  const pill = PILLS[i % PILLS.length];
  return (P: PrintApi) => {
    const { y1 } = P.box;
    const cx = 0,
      cy = y1 * 0.55,
      s = Math.min(P.box.w, y1) * 0.9;
    if (blind) {
      // a blind print: the same cuts embossed into plain cream card, no ink (the slot still to come)
      base(P, "#e9dcc2", "#f3e9d4", 0.3);
      P.layer((g) => pillPath(g, pill.kind, cx, cy, s, 0), "#efe3cb", { depth: 0.9, shadow: 0.9, lip: 1.3, shade: 0.8 });
      P.layer((g) => fillRR(g, -P.box.w / 2 + 0.06, 0.06, P.box.w - 0.12, 0.12, 0.04), "#efe3cb", { depth: 0.6, shadow: 0.6, lip: 1 });
      return;
    }
    base(P, "#eadcbf", C.cream, 0.35);
    P.layer((g) => fillRR(g, -P.box.w / 2 + 0.06, 0.06, P.box.w - 0.12, 0.12, 0.04, C.ochre), C.ochre, { depth: 0.6 });
    P.layer(
      (g) => {
        g.fillStyle = pill.a;
        pillPath(g, pill.kind, cx, cy, s, pill.kind === "capsule" ? 1 : 0);
        g.fill();
        if (pill.kind === "capsule") {
          g.fillStyle = pill.b;
          pillPath(g, pill.kind, cx, cy, s, 2);
          g.fill();
        }
      },
      pill.a,
      { depth: 0.9, shadow: 1.1 },
    );
    if (pill.kind === "round") {
      P.draw((g) => {
        g.strokeStyle = rgba(C.ink, 0.35);
        g.lineWidth = 0.025;
        g.beginPath();
        g.moveTo(cx - s * 0.3, cy);
        g.lineTo(cx + s * 0.3, cy);
        g.stroke();
      });
    }
  };
}

/** The answering machine: bakelite body, a tape window with two reels and the spirit's two warm eyes. */
export function machineFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.bakelite, -0.06), C.bakelite, 0.35);
    P.layer(R(-w / 2 - 0.1, -0.1, w / 2 + 0.1, 0.12), "#a8946f", { depth: 0.5 });
    P.layer((g) => fillRR(g, -w * 0.36, h * 0.25, w * 0.5, h * 0.58, 0.07, "#2d1d12"), "#2d1d12", { depth: 0.8, shadow: 1 });
    P.layer(
      (g) => {
        for (const x of [-w * 0.24, w * 0.02]) disc(g, x, h * 0.54, h * 0.17, "#c9b48a");
      },
      "#c9b48a",
      { depth: 0.5 },
    );
    P.draw((g) => {
      g.strokeStyle = rgba("#5a4026", 0.8);
      g.lineWidth = 0.025;
      for (const x of [-w * 0.24, w * 0.02])
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + 0.3;
          g.beginPath();
          g.moveTo(x, h * 0.54);
          g.lineTo(x + Math.cos(a) * h * 0.14, h * 0.54 + Math.sin(a) * h * 0.14);
          g.stroke();
        }
      // speaker slots on the right
      g.fillStyle = rgba("#6a5638", 0.75);
      for (let i = 0; i < 4; i++) fillRR(g, w * 0.22, h * 0.14 + i * h * 0.1, w * 0.2, h * 0.05, 0.02);
    });
    // the eyes: two warm almonds between the reels, the same eyes as the spirit's
    P.layer(
      (g) => {
        ell(g, -w * 0.15, h * 0.62, w * 0.045, h * 0.07, 0, "#ffcf6a");
        ell(g, -w * 0.07, h * 0.62, w * 0.045, h * 0.07, 0, "#ffcf6a");
      },
      "#ffcf6a",
      { depth: 0.4, shadow: 0.3 },
    );
    P.glow((g) => {
      ell(g, -w * 0.15, h * 0.62, w * 0.05, h * 0.08, 0);
      ell(g, -w * 0.07, h * 0.62, w * 0.05, h * 0.08, 0);
    });
  };
}
export function machineTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, shade(C.bakelite, -0.1), shade(C.bakelite, -0.03), 0.35);
    P.layer((g) => disc(g, w * 0.22, d * 0.5, 0.22, "#c99a3c"), "#c99a3c", { depth: 0.9 });
    P.layer(
      (g) => {
        for (let i = 0; i < 3; i++) fillRR(g, -w * 0.38 + i * 0.36, d * 0.36, 0.26, 0.2, 0.05, "#7a6a50");
      },
      "#7a6a50",
      { depth: 0.6 },
    );
  };
}
export function machineSide(P: PrintApi) {
  base(P, C.woodD, C.wood, 0.35);
}
export function ledPaint(P: PrintApi) {
  P.fill("#7a1a12");
  P.layer((g) => disc(g, 0, P.box.h / 2, P.box.w * 0.36, "#d8382a"), "#d8382a", { depth: 0.4, shadow: 0.4 });
  P.glow((g) => disc(g, 0, P.box.h / 2, P.box.w * 0.4));
}

export function stoolFront(w: number, h: number): { pts: Pt[]; paint: (P: PrintApi) => void } {
  const leg = 0.22;
  const pts: Pt[] = [
    [-w / 2, 0],
    [-w / 2 + leg, 0],
    [-w / 2 + leg + 0.1, h - 0.35],
    [w / 2 - leg - 0.1, h - 0.35],
    [w / 2 - leg, 0],
    [w / 2, 0],
    [w / 2, h],
    [-w / 2, h],
  ];
  return {
    pts,
    paint: (P) => {
      base(P, C.woodD, C.woodLt, 0.4);
      P.layer(R(-w / 2 - 0.1, h - 0.3, w / 2 + 0.1, h + 0.1), C.rust, { depth: 0.6 });
      P.draw((g) => {
        g.fillStyle = rgba(C.cream, 0.85);
        for (let x = -w / 2 + 0.15; x < w / 2; x += 0.22) disc(g, x, h - 0.15, 0.04);
      });
    },
  };
}
export function stoolTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, C.wood, C.woodLt, 0.4);
    P.layer((g) => flower(g, 0, d / 2, Math.min(w, d) * 0.36, C.red, C.ochre, 6), C.red, { depth: 0.7 });
  };
}

// ------------------------------------------------------------------------------------------------------------------
// sitting room: wingback, side table, radio, chest of drawers, plants
// ------------------------------------------------------------------------------------------------------------------

export function wingbackShape(w: number, h: number): Pt[] {
  const pts: Pt[] = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h * 0.62],
  ];
  // the wings: a rounded shoulder each side, the back arching between them
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 0.5;
    pts.push([w / 2 - 0.35 + Math.cos(a) * 0.35, h * 0.62 + Math.sin(a) * h * 0.16]);
  }
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    pts.push([w / 2 - 0.35 - t * (w - 0.7), h * 0.78 + Math.sin(t * Math.PI) * h * 0.22]);
  }
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.5 + (i / 6) * Math.PI * 0.5;
    pts.push([-w / 2 + 0.35 + Math.cos(a) * 0.35, h * 0.62 + Math.sin(a) * h * 0.16]);
  }
  return pts;
}
export function wingbackPaint(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.rust, -0.12), C.rust, 0.5);
    P.layer((g) => {
      g.beginPath();
      rr(g, -w / 2 + 0.55, h * 0.25, w - 1.1, h * 0.62, 0.6);
      g.fillStyle = C.rustLt;
      g.fill();
    }, C.rustLt, { depth: 1, shadow: 1 });
    P.draw((g) => {
      // tufting buttons on a diamond grid
      for (let y = h * 0.38; y < h * 0.82; y += 0.42)
        for (let x = -w / 2 + 0.85 + ((y * 10) % 2 > 1 ? 0.21 : 0); x < w / 2 - 0.7; x += 0.42) disc(g, x, y, 0.05, shade(C.rust, -0.35));
    });
    P.innerShade("#4a1a08", { dx: 0.03, dy: -0.05, blurPx: 14, alpha: 0.35 });
  };
}
export function seatFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.rust, -0.18), shade(C.rust, -0.06), 0.5);
    P.layer(R(-w / 2 - 0.1, h - 0.22, w / 2 + 0.1, h + 0.1), C.rustLt, { depth: 0.6 });
    P.draw((g) => {
      // a short bullion fringe
      g.strokeStyle = rgba(C.ochre, 0.9);
      g.lineWidth = 0.05;
      for (let x = -w / 2 + 0.06; x < w / 2; x += 0.09) {
        g.beginPath();
        g.moveTo(x, 0.42);
        g.lineTo(x, 0.12);
        g.stroke();
      }
    });
    P.layer(R(-w / 2 - 0.1, 0.38, w / 2 + 0.1, 0.48), C.ochre, { depth: 0.5 });
  };
}
export function seatTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, C.rust, C.rustLt, 0.5);
    P.layer((g) => fillRR(g, -w / 2 + 0.12, 0.15, w - 0.24, d - 0.3, 0.3, shade(C.rustLt, 0.06)), C.rustLt, { depth: 1 });
    P.draw((g) => flower(g, 0, d / 2, 0.35, C.ochre, C.red, 6));
  };
}
export function rustSide(P: PrintApi) {
  base(P, shade(C.rust, -0.2), shade(C.rust, -0.1), 0.5);
}
export function armFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, shade(C.rust, -0.1), C.rust, 0.5);
    P.layer((g) => disc(g, 0, h - w / 2, w * 0.42, C.rustLt), C.rustLt, { depth: 0.8 });
    P.draw((g) => {
      g.strokeStyle = rgba(shade(C.rust, -0.4), 0.8);
      g.lineWidth = 0.05;
      g.beginPath();
      for (let a = 0; a < Math.PI * 3.4; a += 0.2) {
        const r = 0.04 + a * 0.025;
        const x = Math.cos(a) * r,
          y = h - w / 2 + Math.sin(a) * r;
        if (a === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    });
  };
}
export function armShape(w: number, h: number): Pt[] {
  const pts: Pt[] = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h - w / 2],
  ];
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    pts.push([(Math.cos(a) * w) / 2, h - w / 2 + (Math.sin(a) * w) / 2]);
  }
  pts.push([-w / 2, h - w / 2]);
  return pts;
}

export function tableLegs(w: number, h: number): Pt[] {
  const leg = 0.2,
    apron = 0.4;
  return [
    [-w / 2, 0],
    [-w / 2 + leg, 0],
    [-w / 2 + leg, h - apron],
    [w / 2 - leg, h - apron],
    [w / 2 - leg, 0],
    [w / 2, 0],
    [w / 2, h],
    [-w / 2, h],
  ];
}
export function tableFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    grain(P, -w / 2, 0, w / 2, h, C.ink, true, 5, 0.3);
    P.layer(R(-w / 2 - 0.1, h - 0.4, w / 2 + 0.1, h - 0.3), C.ochre, { depth: 0.4 });
  };
}
export function tableTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, C.wood, C.woodLt, 0.4);
    grain(P, -w / 2, 0, w / 2, d, C.ink, false, 3, 0.25);
    // a lace doily: a scalloped cream circle with a ring of holes printed
    P.layer(
      (g) => {
        g.beginPath();
        const r = Math.min(w, d) * 0.4;
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const rr2 = r * (1 + 0.08 * Math.abs(Math.sin(a * 6)));
          const x = Math.cos(a) * rr2,
            y = d / 2 + Math.sin(a) * rr2;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.fillStyle = "#f6eedb";
        g.fill();
      },
      "#f6eedb",
      { depth: 0.6 },
    );
    P.draw((g) => {
      const r = Math.min(w, d) * 0.3;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        disc(g, Math.cos(a) * r, d / 2 + Math.sin(a) * r, 0.04, rgba(C.wood, 0.6));
      }
    });
  };
}

export function radioFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    P.layer((g) => fillRR(g, -w / 2 + 0.1, 0.12, w * 0.55, h - 0.28, 0.12, C.ochre), C.ochre, { depth: 0.8 });
    P.draw((g) => {
      g.strokeStyle = rgba("#7a5420", 0.6);
      g.lineWidth = 0.025;
      for (let x = -w / 2 + 0.15; x < -w / 2 + 0.1 + w * 0.55; x += 0.07) {
        g.beginPath();
        g.moveTo(x, 0.16);
        g.lineTo(x, h - 0.2);
        g.stroke();
      }
    });
    P.layer((g) => fillRR(g, w * 0.12, h * 0.45, w * 0.32, h * 0.34, 0.06, C.cream), C.cream, { depth: 0.7 });
    P.draw((g) => {
      g.strokeStyle = C.red;
      g.lineWidth = 0.03;
      g.beginPath();
      g.moveTo(w * 0.26, h * 0.48);
      g.lineTo(w * 0.3, h * 0.76);
      g.stroke();
    });
    P.layer(
      (g) => {
        disc(g, w * 0.18, h * 0.26, 0.08, C.cream);
        disc(g, w * 0.38, h * 0.26, 0.08, C.cream);
      },
      C.cream,
      { depth: 0.8 },
    );
  };
}
export function radioTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, C.wood, C.woodLt, 0.4);
    P.layer((g) => fillRR(g, -w * 0.3, d * 0.4, w * 0.6, d * 0.2, 0.06, C.woodD), C.woodD, { depth: 0.8 });
  };
}
export function woodSide(P: PrintApi) {
  base(P, shade(C.wood, -0.15), C.wood, 0.4);
  grain(P, P.box.x0, P.box.y0, P.box.x1, P.box.y1, C.ink, true, 4, 0.25);
}

export function chestFront(w: number, h: number) {
  const cols = [C.teal, C.red, C.ochre, C.sage, C.teal, C.rust];
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    const n = cols.length,
      top = h - 0.35,
      bot = 0.35,
      dh = (top - bot) / n;
    P.layer(
      (g) => {
        for (let i = 0; i < n; i++) fillRR(g, -w / 2 + 0.14, bot + i * dh + 0.05, w - 0.28, dh - 0.1, 0.06, cols[i]);
      },
      C.teal,
      { depth: 1, shadow: 1 },
    );
    P.draw((g) => {
      for (let i = 0; i < n; i++) {
        const y = bot + i * dh + dh / 2;
        g.fillStyle = rgba(C.cream, 0.85);
        for (let x = -w / 2 + 0.3; x < w / 2 - 0.2; x += 0.22) disc(g, x, y + dh * 0.28, 0.035);
      }
    });
    P.layer(
      (g) => {
        for (let i = 0; i < n; i++) {
          const y = bot + i * dh + dh / 2;
          disc(g, -w * 0.22, y, 0.08, C.cream);
          disc(g, w * 0.22, y, 0.08, C.cream);
        }
      },
      C.cream,
      { depth: 0.9 },
    );
    P.layer(R(-w / 2 - 0.1, h - 0.3, w / 2 + 0.1, h + 0.1), C.woodLt, { depth: 0.6 });
  };
}
export function woodTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, C.wood, C.woodLt, 0.4);
    grain(P, -w / 2, 0, w / 2, d, C.ink, false, 3, 0.25);
  };
}

export function plantShape(h: number): Pt[] {
  // a pot with a fan of fat leaves as one cut: leaf tips and the valleys between them, right to left over the top
  const top: Pt[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = 0.2 + t * (Math.PI - 0.4);
    const r = h * (i % 2 ? 0.62 : 0.9 + 0.08 * Math.sin(i * 2.1));
    top.push([Math.cos(a) * r * 0.62, 0.62 + Math.sin(a) * r * 0.78]);
  }
  return [[-0.32, 0], [0.32, 0], [0.4, 0.55], [0.46, 0.62], ...top, [-0.46, 0.62], [-0.4, 0.55]] as Pt[];
}
export function plantPaint(pot: string, h: number) {
  return (P: PrintApi) => {
    base(P, C.sageD, C.sage, 0.4);
    P.layer(
      (g) => {
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (0.12 + (i / 8) * 0.76);
          leaf(g, 0, 0.55, h * (0.55 + 0.25 * ((i * 7) % 3) / 2), a, i % 3 === 0 ? C.sageLt : i % 3 === 1 ? C.sage : C.sageD, 0.3);
        }
      },
      C.sage,
      { depth: 0.8 },
    );
    P.layer(
      (g) => {
        g.fillStyle = pot;
        g.beginPath();
        g.moveTo(-0.32, 0);
        g.lineTo(0.32, 0);
        g.lineTo(0.4, 0.55);
        g.lineTo(0.46, 0.55);
        g.lineTo(0.46, 0.68);
        g.lineTo(-0.46, 0.68);
        g.lineTo(-0.46, 0.55);
        g.lineTo(-0.4, 0.55);
        g.closePath();
        g.fill();
      },
      pot,
      { depth: 0.9 },
    );
    P.draw((g) => {
      g.fillStyle = rgba(C.cream, 0.8);
      for (let x = -0.24; x <= 0.25; x += 0.16) disc(g, x, 0.3, 0.045);
    });
  };
}

export function vaseShape(): Pt[] {
  return [
    [-0.18, 0],
    [0.18, 0],
    [0.26, 0.3],
    [0.14, 0.52],
    [0.42, 0.95],
    [0.36, 1.12],
    [0.1, 1.02],
    [0.0, 1.22],
    [-0.12, 1.04],
    [-0.38, 1.1],
    [-0.42, 0.9],
    [-0.14, 0.52],
    [-0.26, 0.3],
  ];
}
export function vasePaint(P: PrintApi) {
  base(P, C.sageD, C.sage, 0.3);
  P.layer(
    (g) => {
      flower(g, 0.3, 0.98, 0.14, C.red, C.ochre, 5);
      flower(g, -0.28, 0.98, 0.13, C.ochre, C.red, 5);
      flower(g, 0, 1.08, 0.12, C.rust, C.cream, 5);
    },
    C.red,
    { depth: 0.6 },
  );
  P.layer(
    (g) => {
      g.fillStyle = C.teal;
      g.beginPath();
      g.moveTo(-0.18, 0);
      g.lineTo(0.18, 0);
      g.lineTo(0.26, 0.3);
      g.lineTo(0.14, 0.52);
      g.lineTo(-0.14, 0.52);
      g.lineTo(-0.26, 0.3);
      g.closePath();
      g.fill();
    },
    C.teal,
    { depth: 0.8 },
  );
}

// ------------------------------------------------------------------------------------------------------------------
// bedroom: bed, quilt, pillow, nightstand, slippers
// ------------------------------------------------------------------------------------------------------------------

function quiltPatches(P: PrintApi, x0: number, y0: number, x1: number, y1: number, s: number) {
  const cols = [C.sage, C.sageLt, C.cream, C.sageD, "#c9b98f"];
  P.layer(
    (g) => {
      let k = 0;
      for (let y = y0; y < y1 - 0.01; y += s)
        for (let x = x0; x < x1 - 0.01; x += s, k++) fillRR(g, x + 0.03, y + 0.03, Math.min(s, x1 - x) - 0.06, Math.min(s, y1 - y) - 0.06, 0.04, cols[(k * 3 + Math.floor(y / s)) % cols.length]);
    },
    C.sage,
    { depth: 0.6, shadow: 0.6, lip: 0.6 },
  );
  P.draw((g) => {
    let k = 0;
    for (let y = y0; y < y1 - 0.01; y += s)
      for (let x = x0; x < x1 - 0.01; x += s, k++) {
        if (k % 2) flower(g, x + s / 2, y + s / 2, s * 0.32, k % 4 === 1 ? C.red : C.rust, C.ochre, 5);
        else {
          leaf(g, x + s / 2, y + s / 2, s * 0.32, 0.8, C.sageD);
          leaf(g, x + s / 2, y + s / 2, s * 0.32, 0.8 + Math.PI, C.sageD);
        }
      }
    g.setLineDash([0.06, 0.06]);
    g.strokeStyle = rgba(C.cream, 0.7);
    g.lineWidth = 0.025;
    for (let y = y0; y < y1; y += s) {
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x1, y);
      g.stroke();
    }
    g.setLineDash([]);
  });
}
export function bedFront(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    // the quilt hangs over the front: patchwork with a red scalloped hem
    quiltPatches(P, -w / 2, 0.45, w / 2, h + 0.2, 0.62);
    P.layer(
      (g) => {
        g.fillStyle = C.red;
        g.beginPath();
        g.moveTo(-w / 2, 0.55);
        for (let x = -w / 2; x <= w / 2 + 0.01; x += 0.31) g.arc(x + 0.155, 0.55, 0.155, Math.PI, 0, true);
        g.lineTo(w / 2, 0.68);
        g.lineTo(-w / 2, 0.68);
        g.closePath();
        g.fill();
      },
      C.red,
      { depth: 0.8 },
    );
  };
}
export function bedTop(w: number, d: number) {
  return (P: PrintApi) => {
    base(P, C.sage, C.sageLt, 0.4);
    quiltPatches(P, -w / 2, 0, w / 2, d * 0.78, 0.62);
    // the folded sheet band at the head end
    P.layer(R(-w / 2 - 0.1, d * 0.74, w / 2 + 0.1, d * 0.86), C.cream, { depth: 1.1, rim: 0.4 });
    P.layer(R(-w / 2 - 0.1, d * 0.86, w / 2 + 0.1, d + 0.1), "#efe6d2", { depth: 0.6 });
  };
}
export function bedSide(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    quiltPatches(P, P.box.x0, 0.45, P.box.x1, h + 0.2, 0.62);
  };
}
export function headboardShape(w: number, h: number): Pt[] {
  const post = 0.3;
  const pts: Pt[] = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h],
    [w / 2 - post * 0.15, h + 0.12],
    [w / 2 - post * 0.5, h + 0.2],
    [w / 2 - post * 0.85, h + 0.12],
    [w / 2 - post, h],
    [w / 2 - post, h - 0.25],
  ];
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    pts.push([w / 2 - post - t * (w - 2 * post), h - 0.25 + Math.sin(t * Math.PI) * 0.55]);
  }
  pts.push([-w / 2 + post, h - 0.25], [-w / 2 + post, h], [-w / 2 + post * 0.85, h + 0.12], [-w / 2 + post * 0.5, h + 0.2], [-w / 2 + post * 0.15, h + 0.12], [-w / 2, h]);
  return pts;
}
export function headboardPaint(w: number, h: number) {
  return (P: PrintApi) => {
    base(P, C.woodD, C.wood, 0.4);
    grain(P, -w / 2, 0, w / 2, h, C.ink, true, 9, 0.28);
    P.layer(
      (g) => {
        g.fillStyle = C.woodLt;
        g.fillRect(-w / 2, 0, 0.3, h);
        g.fillRect(w / 2 - 0.3, 0, 0.3, h);
      },
      C.woodLt,
      { depth: 0.9 },
    );
    P.layer(
      (g) => {
        flower(g, 0, h * 0.72, 0.38, C.ochre, C.red, 6);
        leaf(g, -0.25, h * 0.7, 0.6, Math.PI * 1.05, C.sage);
        leaf(g, 0.25, h * 0.7, 0.6, -0.05, C.sage);
      },
      C.ochre,
      { depth: 0.8 },
    );
  };
}
export function pillowShape(w: number, h: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    pts.push([(Math.cos(a) * w) / 2 * (1 - 0.06 * Math.cos(a * 4)), h / 2 + (Math.sin(a) * h) / 2 * (1 - 0.1 * Math.cos(a * 2))]);
  }
  return pts.map(([x, y]) => [x, Math.max(0, y)] as Pt);
}
export function pillowPaint(P: PrintApi) {
  base(P, "#e6dcc6", "#f6efdf", 0.3);
  P.draw((g) => {
    g.strokeStyle = rgba(C.rust, 0.5);
    g.lineWidth = 0.03;
    g.setLineDash([0.07, 0.05]);
    g.beginPath();
    rr(g, P.box.x0 + 0.15, 0.15, P.box.w - 0.3, P.box.h - 0.3, 0.2);
    g.stroke();
    g.setLineDash([]);
  });
  P.innerShade("#7a5a30", { dx: 0.03, dy: -0.05, blurPx: 10, alpha: 0.3 });
}
export function slippersShape(): Pt[] {
  return [
    [-0.55, 0],
    [0.55, 0],
    [0.55, 0.22],
    [0.42, 0.36],
    [0.12, 0.36],
    [0.05, 0.22],
    [-0.05, 0.22],
    [-0.12, 0.36],
    [-0.42, 0.36],
    [-0.55, 0.22],
  ];
}
export function slippersPaint(P: PrintApi) {
  base(P, shade(C.red, -0.1), C.red, 0.5);
  P.draw((g) => {
    flower(g, -0.28, 0.2, 0.08, C.cream, C.ochre, 5);
    flower(g, 0.28, 0.2, 0.08, C.cream, C.ochre, 5);
  });
}

// ------------------------------------------------------------------------------------------------------------------
// the spirit: a small hooded figure in a plum cloak with two warm eyes, and its lantern
// ------------------------------------------------------------------------------------------------------------------

/** The cloak and hood seen from the front (with two little ear points on the hood), feet under the hem. */
export function cloakShape(): Pt[] {
  const right: Pt[] = [
    [0.0, 0.32],
    [0.26, 0.38],
    [0.5, 0.3],
    [0.74, 0.38],
    [0.92, 0.32],
    [0.88, 0.62],
    [0.74, 1.15],
    [0.62, 1.62],
    [0.58, 1.86],
    [0.6, 2.05],
    [0.58, 2.35],
    [0.5, 2.62],
    [0.44, 2.98],
    [0.3, 2.74],
    [0.16, 2.76],
    [0.0, 2.78],
  ];
  const left = right
    .slice(1, -1)
    .reverse()
    .map(([x, y]) => [-x, y] as Pt);
  return [...right, ...left];
}
export function cloakPaint(P: PrintApi) {
  base(P, shade(C.cloak, -0.12), C.cloakLt, 0.55);
  // the hood's inner shadow and the face: a dark opening the eyes sit in
  P.layer((g) => ell(g, 0, 2.28, 0.4, 0.34, 0, shade(C.cloak, -0.25)), C.cloak, { depth: 0.8, shadow: 0.8 });
  P.layer((g) => ell(g, 0, 2.24, 0.3, 0.25, 0, "#1d1215"), "#1d1215", { depth: 0.6, shadow: 0.6, lip: 0.4 });
  // an embroidered hem band: ochre zigzag with red dots, and a brass clasp at the neck
  P.layer(
    (g) => {
      g.fillStyle = C.ochre;
      g.beginPath();
      g.moveTo(-0.95, 0.5);
      for (let x = -0.95; x <= 0.95; x += 0.19) {
        g.lineTo(x + 0.095, 0.72);
        g.lineTo(x + 0.19, 0.5);
      }
      g.lineTo(0.95, 0.62);
      g.lineTo(-0.95, 0.62);
      g.closePath();
      g.fill();
    },
    C.ochre,
    { depth: 0.6 },
  );
  P.draw((g) => {
    for (let x = -0.76; x <= 0.8; x += 0.19) disc(g, x, 0.88, 0.045, C.red);
  });
  P.layer((g) => disc(g, 0, 1.86, 0.11, C.ochre), C.ochre, { depth: 1 });
  P.draw((g) => {
    g.strokeStyle = rgba(shade(C.cloak, -0.35), 0.6);
    g.lineWidth = 0.035;
    for (const x of [-0.38, 0.38]) {
      g.beginPath();
      g.moveTo(x * 0.6, 1.7);
      g.quadraticCurveTo(x * 1.1, 1.1, x * 1.3, 0.45);
      g.stroke();
    }
  });
  P.innerShade("#120608", { dx: 0.04, dy: -0.04, blurPx: 10, alpha: 0.35 });
}
/** The side view of the cloak (the profile card that stands behind the front). */
export function cloakProfileShape(): Pt[] {
  return [
    [-0.85, 0.32],
    [0.0, 0.32],
    [0.0, 2.6],
    [-0.2, 2.66],
    [-0.45, 2.52],
    [-0.62, 2.2],
    [-0.6, 1.85],
    [-0.66, 1.3],
    [-0.78, 0.7],
  ];
}
export function cloakProfilePaint(P: PrintApi) {
  base(P, shade(C.cloak, -0.18), shade(C.cloak, -0.02), 0.5);
  P.layer(R(P.box.x0 - 0.1, 0.5, 0.1, 0.62), C.ochre, { depth: 0.5 });
}
export function eyeShape(): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pts.push([Math.cos(a) * 0.085, 0.07 + Math.sin(a) * 0.07 * (1 - 0.2 * Math.cos(a))]);
  }
  return pts;
}
export function eyePaint(P: PrintApi) {
  P.fill("#ffcf6a");
  P.layer((g) => ell(g, -0.02, 0.085, 0.04, 0.035, 0, "#fff0c0"), "#fff0c0", { depth: 0.3, shadow: 0.2 });
  P.glow((g) => g.fillRect(P.box.x0, P.box.y0, P.box.w, P.box.h));
}
export function sleeveShape(): Pt[] {
  // hangs down from its shoulder pivot (y = 0 at the shoulder), a mitten at the end
  return [
    [-0.13, 0],
    [0.13, 0],
    [0.2, -0.62],
    [0.15, -0.66],
    [0.15, -0.86],
    [0.06, -0.94],
    [-0.08, -0.92],
    [-0.15, -0.82],
    [-0.15, -0.66],
    [-0.2, -0.62],
  ];
}
export function sleevePaint(P: PrintApi) {
  base(P, shade(C.cloak, -0.08), C.cloakLt, 0.5);
  P.layer(R(-0.3, -0.66, 0.3, -0.56), C.ochre, { depth: 0.6 });
  P.layer((g) => fillRR(g, -0.15, -0.94, 0.3, 0.3, 0.12, "#b5764a"), "#b5764a", { depth: 0.8 });
}
export function footShape(): Pt[] {
  return [
    [-0.16, 0],
    [0.16, 0],
    [0.2, 0.08],
    [0.18, 0.2],
    [0.08, 0.38],
    [-0.08, 0.38],
    [-0.18, 0.2],
    [-0.2, 0.08],
  ];
}
export function footPaint(P: PrintApi) {
  base(P, "#3a2418", "#5a3824", 0.4);
  P.layer(R(-0.3, 0.26, 0.3, 0.32), C.red, { depth: 0.4 });
}
export function lanternShape(): Pt[] {
  return [
    [-0.22, 0],
    [0.22, 0],
    [0.27, 0.12],
    [0.27, 0.5],
    [0.18, 0.62],
    [0.05, 0.68],
    [0.05, 0.78],
    [-0.05, 0.78],
    [-0.05, 0.68],
    [-0.18, 0.62],
    [-0.27, 0.5],
    [-0.27, 0.12],
  ];
}
export function lanternPaint(P: PrintApi) {
  P.fill(C.iron);
  P.layer((g) => fillRR(g, -0.19, 0.12, 0.38, 0.42, 0.04, "#ffd68a"), "#ffd68a", { depth: 0.5 });
  P.layer((g) => g.fillRect(-0.025, 0.12, 0.05, 0.42), C.iron, { depth: 0.3 });
  P.glow((g) => fillRR(g, -0.19, 0.12, 0.38, 0.42, 0.04));
}

/** A round basket of yarn: a woven ochre basket with three balls of wool poking out (one cut). */
export function basketShape(): Pt[] {
  return [[-0.55, 0], [0.55, 0], [0.68, 0.55], [0.6, 0.62], [0.52, 0.86], [0.3, 0.96], [0.08, 0.9], [-0.06, 1.0], [-0.3, 0.98], [-0.5, 0.84], [-0.6, 0.62], [-0.68, 0.55]] as Pt[];
}
export function basketPaint(P: PrintApi) {
  base(P, shade(C.ochre, -0.2), C.ochre, 0.4);
  P.layer(
    (g) => {
      disc(g, 0.3, 0.68, 0.24, C.red);
      disc(g, -0.32, 0.68, 0.22, C.teal);
      disc(g, -0.02, 0.76, 0.22, C.sage);
    },
    C.red,
    { depth: 0.8 },
  );
  P.draw((g) => {
    g.strokeStyle = rgba(C.cream, 0.55);
    g.lineWidth = 0.025;
    for (const [x, y, r] of [
      [0.3, 0.68, 0.24],
      [-0.32, 0.68, 0.22],
      [-0.02, 0.76, 0.22],
    ]) {
      for (let k = 1; k < 3; k++) {
        g.beginPath();
        g.arc(x, y, r * (k / 3), 0.3, 2.6);
        g.stroke();
      }
    }
  });
  P.layer(
    (g) => {
      g.beginPath();
      g.moveTo(-0.55, 0);
      g.lineTo(0.55, 0);
      g.lineTo(0.68, 0.58);
      g.lineTo(-0.68, 0.58);
      g.closePath();
      g.fillStyle = shade(C.ochre, -0.05);
      g.fill();
    },
    C.ochre,
    { depth: 0.9 },
  );
  P.draw((g) => {
    g.strokeStyle = rgba(C.woodD, 0.6);
    g.lineWidth = 0.035;
    for (let y = 0.1; y < 0.56; y += 0.12) {
      g.beginPath();
      g.moveTo(-0.68, y);
      g.lineTo(0.68, y);
      g.stroke();
    }
    for (let x = -0.6; x <= 0.6; x += 0.16) {
      g.beginPath();
      g.moveTo(x * 0.9, 0);
      g.lineTo(x, 0.56);
      g.stroke();
    }
  });
}

/** A colour a step lighter (for cards cut from the same sheet). */
export const lighter = (c: string, k = 0.1) => mix(c, "#fff6e4", k);
