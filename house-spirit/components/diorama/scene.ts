/*
 * The House Spirit diorama: a pop-up papercraft model of the elder's home that carries the house's state.
 * Built on the papercraft kit (lib/papercraft, MIT) following its 3D diorama path. Loaded with dynamic import() only.
 *
 * ---- PAPER SPEC (papercraft SKILL.md section 3) ----------------------------------------------------------------------
 * BRIEF      An elder's small home (folk, lived-in, Central/Northern European cottage interior with Indian/Spanish/Polish
 *            notes kept neutral), evening, indoor. Mood words: cosy, watched-over, gentle; at worst "too quiet", never
 *            scary. Must-haves: kitchen / sitting room / bedroom, pill box with one card per dose, the answering machine
 *            with a red LED, a stove, armchair + radio + rug + window, bed with quilt + window, >= 4 windows that are
 *            hours of the day, fringed lamps, the hooded spirit (calm: by the stove, watch: mid-kitchen facing the hall,
 *            alert: at the door with a lantern, knock: by the machine). Must-nots: text in the art, horror, gloss.
 *            References: docs/look/target-a.jpg (papercraft; the look target: a folded strip of three open room-boxes
 *            on a printed floor, fringed paper lamps, folk rugs, warm amber light, matte card, dark cut lines, an umber
 *            table round it); docs/look/target-b.jpg (papercraft; mood only: dusk indigo, warm pools by the door, the
 *            spirit waiting with a lantern). Taken from them: the zig-zag strip of rooms, the lamps, rug motifs,
 *            umber surround, the low camera. Departures that are the point (target-a): the floor edge and table are
 *            in frame (the diorama is an object on the dashboard), camera pitch 30 deg instead of 40-55.
 * SUBJECT    The household's day as a paper house. Twist: the windows are the day's hours, the pill box is today's
 *            doses, the spirit's position is the alert state. The eye goes first to the spirit and the lit windows.
 * STOCK      Matte cardstock everywhere (walls, furniture, figure), fibre 1.0 (paperTextures fibres 1.4, mottle .07);
 *            the rugs and quilt are printed onto card, not felt. Card 0.08 u (spirit 0.06 = 2 % of its height),
 *            walls 0.1, floor 0.1.
 * PALETTE    (prints.ts C) ground: oak floor #d2ad80 / #c39b6c / #dfc196, umber table #4a3020 / #2c1b11;
 *            walls plaster #ecdcbd / #f6ecd6 with rust rail #8e4a2e; lead family terracotta-rust #b8582f / #d88a5a
 *            (armchair, kettle, braid rug); accents sage #7d9468 / #56704a (cupboards, curtains, quilt) and folk red
 *            #b5372c + ochre #d9a23e; teal #4f7d86 for one cool note; ink #3a2416; cloak plum #4d2f37; window and lamp
 *            glow #ffc46a; shadow leak #8a4626 (calm) / #5a4a6e (watch) / #232a6e (alert); haze = the umber table.
 * LIGHT      Calm: key #ffcf9a 2.5 from upper left and toward the camera (azimuth ~-40 deg, elevation ~45 deg), frontal
 *            fill #f0cfa8 at 0.3 of the key, warm sky; three lamp pools (point lights in the shades), a door sconce.
 *            Watch: cooler key #f3e2cc, lilac fill, lamps at 50 %. Alert: dusk key #8f9de0 1.25 at ~30 deg up, violet
 *            fill, navy leak; lamps at 6 %, only the door sconce and the spirit's lantern stay warm (target-b).
 * LENS       fov 24 deg, pitch 30 deg (target-a), focus on the room strip, sharp band 0.6 of the frame (the whole house
 *            is the subject), max blur 7 px@1080 on the near floor edge and the far table; nothing overlaps the bottom
 *            edge (the floor's front edge is the frame's lower third).
 * FORMAT     Dashboard hero, 16:10 on desktop (up to ~1000 x 625 CSS px), 4:3 on phones (390 px wide); DPR capped 1.5;
 *            static fallbacks 1600 x 1000 webp per mood. The view is fitted to each aspect (all three rooms in frame).
 * GROUND     Three floor panels of oak planks (gaps, grain, nails) folded as one strip, folk rugs printed into them
 *            (a red vine runner, a sage lattice, a braided rag rug, a coir mat with a heart), corner swirls; the
 *            whole strip stands on an umber card table.
 * LAYOUT     Leading line: the zig-zag of the wall strip, left to right = morning to evening. Kitchen (door + sconce,
 *            stove + kettle, cupboard counter with sink, tap, herb pot, answering machine, shelf with the pill tray,
 *            window, lamp, braid rug, stool); sitting room (chest of drawers + vase, wingback, side table + radio,
 *            window, lamp, potted plant, vine rug); bedroom (bed with patchwork quilt, headboard, pillow, nightstand +
 *            plant, slippers, two windows, lamp, lattice rug). ~24 kinds, ~150 cards. The spirit (3 u) is the scale
 *            figure, ~1/3 of the wall height, in the kitchen (the device lives there).
 * MOTION     Hinges only (kit FlapSpring): walls rise first (0.1 s + 0.05 s each), then wall fittings, furniture back to
 *            front (~0.35-0.8 s), things on furniture, the spirit, then the dose cards: overshoot ~10 %, quiver,
 *            each still ~1 s after it starts. Box folds open sides first, then the lid. A due dose stands half-up with
 *            a slow quiver (~1.5 deg). The spirit walks in ~1.2 s (hop 3 % of its height, boots and sleeves swing with
 *            the distance walked, the whole model yaws to its heading), sits on the stool, lifts the lantern. Light
 *            blends between moods over ~1.4 s. Camera: fixed; drag orbits +-10 deg yaw / +-5 deg pitch, rubber-banded,
 *            springs back slowly (critically damped with haunt=calm). No zoom.
 * LIFE       (haunt=full only) steam from the kettle (paper puffs, not in alert), one pale moth round the sitting-room
 *            lamp, the bedroom curtains breathing on their rods (<= 1.2 deg), the spirit breathing (0.6 deg), the LED's
 *            slow pulse (0.8 Hz, below the 3 Hz flash limit) and the due dose's quiver. Evening, indoors: no weather.
 * TYPES      Floor panels: printed page. Walls: score-line flaps on one strip. Windows, door, curtains, pictures:
 *            layered cards on the wall. Lamps: lean-out arm card + slotted-cross shade. Shelf: lean-out deck with its
 *            brackets. Stove, counter, chest, armchair parts, side table, radio, machine, stool, bed, nightstand:
 *            box folds (front, two returns, a lid that is also a deck for what stands on it). Kettle, plants, vase:
 *            slotted crosses. Doses, jars, tap, cup, pillow, slippers, headboard, wingback: facing cards. Spirit:
 *            figure (T of front + profile, layered parts). Steam, moth: paper-life.
 * SOUND      none (a dashboard; sound is the machine's job).
 * BANNED     look.md 12: gloss, grey/black shadows, colour fog over the frame, zero-thickness planes, sticker halos, flat
 *            vector fills, scale-pops or fades of pieces, busy idle loops, a one-card hero. Also: text or numbers in
 *            the art, a red/alarm palette in alert (dusk does it), anything that flashes faster than 3 Hz.
 * QA         calm / watch / alert / due dose / missed dose / unplayed / knock, mid-rise, 390 px (4:3) and 1280 px
 *            (16:10) in light and dark page themes, the static fallback; each next to target-a (and alert next to
 *            target-b); console clean; fps in the live loop.
 * ---------------------------------------------------------------------------------------------------------------------
 *
 * Windows are hours of the day, not rooms: the device lives in the kitchen and cannot tell which room a voice came from,
 * so each window is one block of today's waking hours (see state.ts).
 */
import * as THREE from "three";
import type { Paint, Pt } from "@/lib/papercraft/paperkit-2d.js";
import { rng } from "@/lib/papercraft/paperkit-2d.js";
import {
  paperTextures,
  paperMaterial,
  makeCard,
  crossCard,
  paperLights,
  enableSoftShadows,
  PaperPost,
  PAPER_LIGHT,
  setPrintScale,
  cloneMaterial,
  FlapSpring,
  Spring,
  windSway,
  type PaperTex,
} from "@/lib/papercraft/paperkit-3d.js";
import { createLife, type Life } from "@/lib/papercraft/paper-life.js";
import * as K from "./prints";
import { buildSpirit, type SpiritModel } from "./spirit";
import type { DioramaState, Mood, SpiritSpot, WindowState } from "./state";

export type Haunt = "full" | "calm";

export interface DioramaOptions {
  haunt: Haunt;
  state: DioramaState;
  /** Device pixel ratio cap (1.5 by default; captures pass 2). */
  maxPixelRatio?: number;
  /** Called once the first frame (the flat page) is on screen. */
  onReady?: () => void;
}

export interface DioramaHandle {
  canvas: HTMLCanvasElement;
  setState(s: DioramaState, immediate?: boolean): void;
  setHaunt(h: Haunt): void;
  /** Fold every piece up from the flat page (once, when the diorama first comes into view). */
  rise(): void;
  setVisible(v: boolean): void;
  dispose(): void;
  /** Deterministic stepping for captures and tests: restart() then step(seconds). */
  debug: { restart(): void; step(sec: number): void; settle(sec?: number): void; stats(): Record<string, number> };
}

// ---------------------------------------------------------------------------------------------------------------------
// shared across instances: the paper stock and every print (a print is canvas work on the main thread; the dashboard
// and the lab may hold several dioramas, so each print is made once per print scale and stamped on every instance)
// ---------------------------------------------------------------------------------------------------------------------

const printCache = new Map<string, THREE.Material[]>();
let paperShared: PaperTex | null = null;
let users = 0;
let buildChain: Promise<unknown> = Promise.resolve();

function releaseShared() {
  for (const mats of printCache.values()) for (const m of mats) disposeMaterial(m);
  printCache.clear();
  if (paperShared) {
    paperShared.map.dispose();
    paperShared.normalMap.dispose();
    paperShared = null;
  }
}
function disposeMaterial(m: THREE.Material) {
  const mm = m as THREE.MeshLambertMaterial;
  mm.map?.dispose();
  mm.emissiveMap?.dispose();
  m.dispose();
}
function hashKey(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % 100000;
}

// ---------------------------------------------------------------------------------------------------------------------
// the house plan (world units; 1 u ~ 1 cm of card; the spirit is 3 u tall)
// ---------------------------------------------------------------------------------------------------------------------

const WALL_H = 11;
const FLOOR_Y = 0.11;
const FLAT = -Math.PI / 2 + 0.012;
const SPIRIT_SCALE = 1.35;
const STOOL_TOP = 1.05;
type V2 = [number, number];
const WALLS: { id: K.WallId; a: V2; b: V2 }[] = [
  { id: "A", a: [-18.5, 2], b: [-13.5, -7] }, // kitchen side: the front door, the stove
  { id: "B", a: [-13.5, -7], b: [-5.5, -9.5] }, // kitchen back: counter, machine, the pill shelf
  { id: "C", a: [-5.5, -9.5], b: [5.5, -9.5] }, // sitting room
  { id: "D", a: [5.5, -9.5], b: [13.5, -7] }, // bedroom back
  { id: "E", a: [13.5, -7], b: [18.5, 2] }, // bedroom side
];
const FLOORS: { key: string; pts: V2[]; rugs: K.RugSpec[]; corners: [number, number, number, number][] }[] = [
  {
    key: "floor-k",
    pts: [
      [-19.0, 2.1],
      [-13.8, -7.42],
      [-5.56, -9.95],
      [-5.6, 7.4],
      [-16.4, 8.0],
    ],
    rugs: [
      { kind: "braid", x: -11.0, y: 2.6, w: 3.2, h: 2.4, rot: 0.3 },
      { kind: "mat", x: -16.0, y: 0.05, w: 2.4, h: 1.4, rot: 1.063 },
    ],
    corners: [[-13.2, 6.3, 1, 1]],
  },
  {
    key: "floor-s",
    pts: [
      [-5.44, -9.95],
      [5.44, -9.95],
      [5.54, 7.4],
      [-5.54, 7.4],
    ],
    rugs: [{ kind: "folk", x: 0.1, y: -1.6, w: 7.4, h: 3.8 }],
    corners: [
      [-4.8, -3.8, 1, -1],
      [4.8, -3.8, -1, -1],
    ],
  },
  {
    key: "floor-b",
    pts: [
      [5.56, -9.95],
      [13.8, -7.42],
      [19.0, 2.1],
      [16.4, 8.0],
      [5.6, 7.4],
    ],
    rugs: [{ kind: "lattice", x: 8.0, y: 0.6, w: 3.2, h: 4.6, rot: -0.3 }],
    corners: [[13.2, 6.3, -1, 1]],
  },
];

interface Wall {
  id: K.WallId;
  a: THREE.Vector2;
  t: THREE.Vector2;
  n: THREE.Vector2;
  len: number;
  yaw: number;
  group: THREE.Group;
  pivot: THREE.Group;
}

/** Mood light sets (the prints never change: light, shadow colour, practicals and grade only). */
interface MoodSet {
  key: string;
  ki: number;
  dir: [number, number, number];
  fill: string;
  fi: number;
  sky: string;
  skyG: string;
  si: number;
  leak: string;
  wrap: number;
  lamp: number;
  sconce: number;
  pane: number;
  oven: number;
  eyes: number;
  bg: string;
  post: { exposure: number; contrast: number; saturation: number; tint: [number, number, number]; vignette: number; vignetteColor: string; shadowTint: string; shadowLift: number; haze: string; aoTint: string };
}
const MOODS: Record<Mood, MoodSet> = {
  calm: {
    key: "#ffd9ae", ki: 1.05, dir: [-0.7, 1.0, 0.85], fill: "#f0cfa8", fi: 0.36, sky: "#ffe0b8", skyG: "#5a3822", si: 0.36,
    leak: "#8a4e2e", wrap: 0.32, lamp: 0.78, sconce: 0.55, pane: 1, oven: 0.6, eyes: 1.5, bg: "#4e4038",
    post: { exposure: 0.9, contrast: 1.08, saturation: 0.78, tint: [1.02, 0.99, 0.97], vignette: 0.14, vignetteColor: "#1e140e", shadowTint: "#3a2414", shadowLift: 0.03, haze: "#4e4038", aoTint: "#5a3214" },
  },
  watch: {
    key: "#dfe0ec", ki: 1.45, dir: [-0.7, 1.0, 0.85], fill: "#9fa6cf", fi: 0.7, sky: "#c9cbe0", skyG: "#34304a", si: 0.6,
    leak: "#4c4a78", wrap: 0.32, lamp: 0.42, sconce: 0.5, pane: 1.1, oven: 0.35, eyes: 1.6, bg: "#3c3436",
    post: { exposure: 0.94, contrast: 1.1, saturation: 0.84, tint: [0.98, 0.995, 1.035], vignette: 0.3, vignetteColor: "#120d14", shadowTint: "#22182c", shadowLift: 0.03, haze: "#3c3436", aoTint: "#3a2a3a" },
  },
  alert: {
    key: "#8a98d8", ki: 0.95, dir: [-0.8, 0.6, 0.6], fill: "#4e5296", fi: 0.6, sky: "#3c4688", skyG: "#141226", si: 0.6,
    leak: "#232a6e", wrap: 0.4, lamp: 0.02, sconce: 1, pane: 1.4, oven: 0.08, eyes: 2.0, bg: "#141830",
    post: { exposure: 0.92, contrast: 1.14, saturation: 1.0, tint: [0.97, 0.985, 1.04], vignette: 0.34, vignetteColor: "#080a1e", shadowTint: "#121a46", shadowLift: 0.04, haze: "#141a3a", aoTint: "#1a1e48" },
  },
};

const PANE: Record<WindowState, { color: string; emissive: number }> = {
  lit: { color: "#ffd98e", emissive: 1 },
  dark: { color: "#3e4466", emissive: 0 },
  future: { color: "#f3e8d0", emissive: 0 },
};

// ---------------------------------------------------------------------------------------------------------------------
// a hinge of our own: one FlapSpring per fold, applied by a callback (walls, lean-outs, box folds, the spirit)
// ---------------------------------------------------------------------------------------------------------------------

class Flap {
  s: FlapSpring;
  wait = 0;
  pending = false;
  next = 0;
  constructor(
    public apply: (p: number) => void,
    size = 0.4,
  ) {
    this.s = new FlapSpring({ p: 0, size });
    apply(0);
  }
  set(t: number, delay = 0) {
    this.next = t;
    this.wait = delay;
    this.pending = true;
  }
  reset(p: number) {
    this.s.reset(p);
    this.pending = false;
    this.apply(p);
  }
  update(dt: number): boolean {
    if (this.pending) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.pending = false;
        this.s.set(this.next);
      }
    }
    if (!this.s.atRest) this.apply(this.s.step(dt));
    return this.pending || !this.s.atRest;
  }
  get p() {
    return this.s.p;
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const angleLerp = (a: number, b: number, k: number) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

// ---------------------------------------------------------------------------------------------------------------------
// createDiorama
// ---------------------------------------------------------------------------------------------------------------------

export async function createDiorama(host: HTMLElement, opts: DioramaOptions): Promise<DioramaHandle> {
  // builds run one at a time (each prints on the main thread in short slices)
  const turn = buildChain.then(() => build(host, opts));
  buildChain = turn.catch(() => undefined);
  return turn;
}

async function build(host: HTMLElement, opts: DioramaOptions): Promise<DioramaHandle> {
  users++;
  let disposed = false;
  const maxPR = opts.maxPixelRatio ?? 1.5;
  let haunt: Haunt = opts.haunt;

  // ---- renderer, camera ---------------------------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // the kit's PCSS patch reads raw depth
  renderer.shadowMap.autoUpdate = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "hd-canvas";
  const size = () => ({ w: Math.max(2, host.clientWidth), h: Math.max(2, host.clientHeight) });
  let { w: W, h: H } = size();
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS.calm.bg);
  const camera = new THREE.PerspectiveCamera(24, W / H, 5, 600);
  const target = new THREE.Vector3(0, 2.6, -1.2);
  const view = { yaw: 0, pitch: 28, dist: 80 };

  // print resolution follows the frame: ~40 px a unit at a 1080 px tall frame of this view, never below ~0.5 of it
  const PRINT = Math.max(0.5, Math.min(1.6, Math.round(((H * renderer.getPixelRatio()) / 34 / 40) * 8) / 8));
  setPrintScale(PRINT);
  if (!paperShared) paperShared = paperTextures(renderer, { color: "#f7efdf", seed: 4, unitsPerTile: 5, fibres: 1.4, mottle: 0.07, normalStrength: 2.6 });
  const paper = paperShared;

  // ---- builders -------------------------------------------------------------------------------------------------------
  const owned: THREE.Material[] = []; // per-instance materials (mood-driven glows, panes, the LED)
  const ownedTex: THREE.Texture[] = [];
  let lastYield = performance.now();
  const breathe = async () => {
    if (performance.now() - lastYield > 22) {
      await new Promise((r) => setTimeout(r, 0));
      lastYield = performance.now();
      setPrintScale(PRINT); // another instance may have printed in between (they are serialised, but be safe)
    }
    if (disposed) throw new Error("diorama disposed during build");
  };

  interface CardOpts {
    thickness?: number;
    edge?: number;
    ppu?: number;
    holes?: Pt[][];
    folds?: unknown;
    own?: boolean;
    rimLight?: [number, number];
    glow?: number;
  }
  /** One printed card (cached print, own geometry). */
  const card = (key: string, pts: Pt[], paint: Paint, o: CardOpts = {}): THREE.Mesh => {
    const k = `${key}|${PRINT}`;
    const thickness = o.thickness ?? 0.08;
    let mesh: THREE.Mesh;
    const cached = printCache.get(k);
    if (cached) mesh = makeCard(pts, { materials: cached, thickness, holes: o.holes ?? null });
    else {
      mesh = makeCard(pts, {
        paint,
        paper,
        seed: hashKey(key),
        thickness,
        edgeWidth: o.edge ?? 0.07,
        pxPerUnit: o.ppu ?? 40,
        back: false,
        folds: o.folds ?? ["bottom"],
        holes: o.holes ?? null,
        rimLight: o.rimLight ?? [-0.55, 0.83],
        glow: o.glow ?? 1,
        contact: { amount: 0.12, height: 0.35, color: "#3a1c0c" },
      });
      printCache.set(k, mesh.material as THREE.Material[]);
    }
    if (o.own) {
      mesh.material = (mesh.material as THREE.Material[]).map((m) => {
        const c = cloneMaterial(m);
        owned.push(c);
        return c;
      });
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  /** The print alone (for slotted crosses). */
  const printed = (key: string, pts: Pt[], paint: Paint, o: CardOpts = {}): THREE.Material[] => {
    const k = `${key}|${PRINT}`;
    if (!printCache.has(k)) {
      const m = card(key, pts, paint, { ...o, own: false });
      m.geometry.dispose();
    }
    return printCache.get(k)!;
  };
  const cross = (key: string, pts: Pt[], paint: Paint, o: CardOpts & { angle?: number } = {}): THREE.Group => {
    let mats = printed(key, pts, paint, o);
    if (o.own) {
      mats = mats.map((m) => {
        const c = cloneMaterial(m);
        owned.push(c);
        return c;
      });
    }
    const g = crossCard(pts, { materials: mats, thickness: o.thickness ?? 0.08, back: false, angle: o.angle ?? 90 });
    g.traverse((x) => {
      const mesh = x as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        const ms = mesh.material as THREE.Material[];
        for (const m of ms) if (!owned.includes(m) && !Array.from(printCache.values()).some((arr) => arr.includes(m))) owned.push(m);
      }
    });
    return g;
  };

  // rise choreography: every fold with the delay it rises at
  const flaps: Flap[] = [];
  const riseList: { flap: Flap; delay: number }[] = [];
  const lean = rng(17);
  /** A piece standing on a page hinge in `parent` (falls back, face up). */
  const stand = (parent: THREE.Object3D, node: THREE.Object3D, x: number, y: number, z: number, yaw: number, delay: number, o: { size?: number; rest?: number; follow?: (p: number) => void } = {}) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    const pivot = new THREE.Group();
    g.add(pivot);
    pivot.add(node);
    parent.add(g);
    const rest = o.rest ?? (lean() - 0.5) * 0.05;
    const f = new Flap((p) => {
      pivot.rotation.x = FLAT + (rest - FLAT) * p;
      o.follow?.(p);
    }, o.size ?? 0.4);
    flaps.push(f);
    riseList.push({ flap: f, delay: delay + lean() * 0.04 });
    return { group: g, pivot, flap: f };
  };
  /** A box fold: a front card, two returns and a lid that is also a deck (y up, z toward the front) for what stands on it. */
  const box = (o: {
    key: string;
    w: number;
    d: number;
    h: number;
    front: Paint;
    side: Paint;
    top: Paint;
    frontPts?: Pt[];
    sidePts?: Pt[];
    ppu?: number;
  }) => {
    const T = 0.08,
      g = new THREE.Group();
    const front = card(`${o.key}-front`, o.frontPts ?? K.R(-o.w / 2, 0, o.w / 2, o.h), o.front, { ppu: o.ppu, folds: ["bottom", "left", "right", "top"] });
    g.add(front);
    const sidePts = o.sidePts ?? K.R(0, 0, o.d, o.h);
    const mkSide = (s: number) => {
      const pv = new THREE.Group();
      pv.position.set((s * o.w) / 2, 0, -T);
      const pts = s > 0 ? sidePts : sidePts.map(([x, y]) => [-x, y] as Pt).reverse();
      const m = card(`${o.key}-side${s > 0 ? "R" : "L"}`, pts, o.side, { ppu: (o.ppu ?? 40) * 0.8, folds: ["bottom", s > 0 ? "left" : "right"] });
      pv.add(m);
      g.add(pv);
      return pv;
    };
    const right = mkSide(1),
      left = mkSide(-1);
    const lid = new THREE.Group();
    lid.position.set(0, o.h, 0);
    lid.add(card(`${o.key}-top`, K.R(-o.w / 2 - 0.04, 0, o.w / 2 + 0.04, o.d + T), o.top, { ppu: o.ppu, folds: ["bottom"] }));
    g.add(lid);
    const deck = new THREE.Group();
    deck.position.set(0, (o.d + T) / 2, T / 2);
    deck.rotation.x = Math.PI / 2;
    lid.add(deck);
    const follow = (p: number) => {
      const k1 = smooth(0.1, 0.6, p),
        k2 = smooth(0.45, 0.95, p);
      right.rotation.y = Math.PI - (Math.PI / 2) * k1;
      left.rotation.y = -Math.PI + (Math.PI / 2) * k1;
      lid.rotation.x = -(Math.PI / 2) * k2;
    };
    follow(0);
    return { group: g, deck, follow, d: o.d + T };
  };

  // ---- the table and the floor (the page: it never folds) ------------------------------------------------------------
  const farMap = paper.map.clone();
  farMap.repeat.set(70, 70);
  farMap.needsUpdate = true;
  ownedTex.push(farMap);
  const tableMat = paperMaterial({ color: "#a39283", map: farMap });
  owned.push(tableMat);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), tableMat);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  for (const f of FLOORS) {
    const pts = f.pts.map(([x, z]) => [x, -z] as Pt);
    const rugs = f.rugs.map((r) => ({ ...r }));
    const m = card(f.key, pts, K.floorPaint(rugs, f.corners), { thickness: 0.1, ppu: 30, folds: [], edge: 0.08 });
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.055;
    scene.add(m);
    await breathe();
  }

  // ---- walls -----------------------------------------------------------------------------------------------------------
  const walls: Record<string, Wall> = {};
  WALLS.forEach((spec, i) => {
    const a = new THREE.Vector2(...spec.a),
      b = new THREE.Vector2(...spec.b);
    const len = a.distanceTo(b);
    const t = b.clone().sub(a).normalize();
    const n = new THREE.Vector2(-t.y, t.x);
    const yaw = Math.atan2(-t.y, t.x);
    const folds = (x0: number, y0: number, x1: number, y1: number) =>
      (Math.abs(y0) < 1e-6 && Math.abs(y1) < 1e-6) || // the hinge on the floor
      (spec.id !== "A" && Math.abs(x0) < 1e-6 && Math.abs(x1) < 1e-6) || // the strip's folds between rooms
      (spec.id !== "E" && Math.abs(x0 - len) < 1e-6 && Math.abs(x1 - len) < 1e-6);
    const m = card(`wall-${spec.id}`, K.R(0, 0, len, WALL_H), K.wallPaint(spec.id, len, WALL_H), { thickness: 0.1, ppu: 34, folds, edge: 0.09 });
    const s = stand(scene, m, a.x, FLOOR_Y + i * 0.004, a.y, yaw, 0.1 + i * 0.05, { size: 0.9, rest: 0 });
    walls[spec.id] = { id: spec.id, a, t, n, len, yaw, group: s.group, pivot: s.pivot };
  });
  await breathe();
  const wp = (w: Wall, u: number, d: number) => new THREE.Vector3(w.a.x + w.t.x * u + w.n.x * d, 0, w.a.y + w.t.y * u + w.n.y * d);
  const wallDelay = (w: Wall) => 0.1 + WALLS.findIndex((s) => s.id === w.id) * 0.05;

  /** A card fixed flat on a wall (it rides the wall's fold). */
  const onWall = (w: Wall, m: THREE.Object3D, u: number, y: number, z: number) => {
    m.position.set(u, y, z);
    w.pivot.add(m);
    return m;
  };
  /** A lean-out: a card in the plane square to the wall, hinged on its wall edge, folding flat against the wall. */
  const leanOut = (w: Wall, node: THREE.Object3D, u: number, y: number, delay: number) => {
    const pv = new THREE.Group();
    pv.position.set(u, y, 0.06);
    pv.add(node);
    w.pivot.add(pv);
    const f = new Flap((p) => {
      pv.rotation.y = (-Math.PI / 2) * Math.min(1.08, p);
    }, 0.3);
    flaps.push(f);
    riseList.push({ flap: f, delay });
    return pv;
  };

  // ---- windows (the hours of the day) ------------------------------------------------------------------------------------
  const panes: { mats: THREE.MeshLambertMaterial[]; cur: THREE.Color; curE: number; to: THREE.Color; toE: number }[] = [];
  const curtains: { pivot: THREE.Group; x: number; z: number; ph: number }[] = [];
  const addWindow = (w: Wall, u: number, sill: number, ww: number, hh: number, curtain: [string, string, string] | null, sway: boolean) => {
    const glass = card("glass", K.R(-ww / 2 + 0.12, 0.3, ww / 2 - 0.12, hh - 0.1), K.glassPaint, { thickness: 0.04, ppu: 24, edge: 0, own: true, folds: [] });
    glass.castShadow = false;
    onWall(w, glass, u, sill, 0.075);
    const mat = (glass.material as THREE.MeshLambertMaterial[])[0];
    mat.emissive.set("#ffb347");
    mat.emissiveIntensity = 0;
    panes.push({ mats: [mat], cur: new THREE.Color("#f3e8d0"), curE: 0, to: new THREE.Color("#f3e8d0"), toE: 0 });
    const { pts, holes } = K.windowShape(ww, hh);
    onWall(w, card(`frame-${ww}-${hh}`, pts, K.windowFramePaint, { holes, ppu: 48, edge: 0.05 }), u, sill, 0.15);
    if (curtain) {
      const ch = hh + 0.55,
        cw = ww * 0.36;
      for (const side of [-1, 1]) {
        const pv = new THREE.Group();
        pv.position.set(u + side * (ww / 2 - 0.32), sill + hh + 0.38, 0.27 + (side > 0 ? 0.02 : 0));
        const m = card(`curtain-${curtain[0]}-${side}-${hh}`, K.curtainShape(ch, cw, side), K.curtainPaint(curtain[0], curtain[1], curtain[2]), { ppu: 44, edge: 0.05, folds: ["top"] });
        m.position.y = -ch;
        pv.add(m);
        w.pivot.add(pv);
        if (sway) curtains.push({ pivot: pv, x: wp(w, u, 0).x, z: wp(w, u, 0).z, ph: side });
      }
      onWall(w, card(`rod-${ww}`, K.R(-ww / 2 - 0.55, 0, ww / 2 + 0.55, 0.16), K.rodPaint, { ppu: 50, edge: 0.03, folds: [] }), u, sill + hh + 0.3, 0.36);
    }
  };

  // ---- lamps: a curled arm leaning out of the wall, a fringed shade, a bulb, a warm pool -------------------------------------
  const lamps: { shade: THREE.MeshLambertMaterial[]; bulb: THREE.MeshLambertMaterial; light: THREE.PointLight }[] = [];
  const lampLights: THREE.PointLight[] = [];
  const addLamp = (w: Wall, u: number, out: number, yArm: number, drop: number, band: string, delay: number) => {
    const arm = new THREE.Group();
    arm.add(card(`arm-${out}-${drop}`, K.lampArmShape(out, drop), K.lampArmPaint, { thickness: 0.06, ppu: 50, edge: 0.03, folds: [] }));
    const shadeH = 1.7;
    const shade = cross(`shade-${band}`, K.shadeShape(0.9, 2.9, shadeH), K.shadePaint(band), { own: true, ppu: 60, edge: 0.04, glow: 1 });
    shade.position.set(out, -drop - shadeH + 0.05, 0);
    shade.rotation.y = Math.PI / 2 - 0.4; // its main plane square to the arm, turned a little so neither plane is edge-on
    arm.add(shade);
    const bulb = card("bulb", disc(0.2), K.bulbPaint, { thickness: 0.05, ppu: 60, edge: 0, own: true, folds: [] });
    bulb.castShadow = false;
    bulb.position.set(out, -drop - shadeH - 0.12, 0);
    bulb.rotation.y = Math.PI / 2;
    arm.add(bulb);
    const light = new THREE.PointLight("#ffae5e", 0, 16, 1.25);
    light.position.set(out, -drop - shadeH + 0.25, 0);
    arm.add(light);
    lampLights.push(light);
    leanOut(w, arm, u, yArm, delay);
    const shadeMats: THREE.MeshLambertMaterial[] = [];
    shade.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) shadeMats.push((mesh.material as THREE.MeshLambertMaterial[])[0]);
    });
    for (const m of shadeMats) m.emissive.set("#ffae55");
    lamps.push({ shade: shadeMats, bulb: (bulb.material as THREE.MeshLambertMaterial[])[0], light });
  };
  const disc = (r: number): Pt[] => Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * Math.PI * 2) * r, r + Math.sin((i / 14) * Math.PI * 2) * r] as Pt);

  // furniture order: back to front by distance from the camera side
  const furnDelay = (x: number, z: number) => 0.38 + Math.max(0, Math.min(1, (z + 10) / 16)) * 0.4 + Math.abs(x) * 0.002;
  /** A box (or any node with a follow) standing on the floor in front of a wall, square to it. */
  const furniture = (w: Wall, node: THREE.Object3D, u: number, front: number, follow?: (p: number) => void, o: { size?: number; extraDelay?: number; yawOff?: number } = {}) => {
    const p = wp(w, u, front);
    return stand(scene, node, p.x, FLOOR_Y, p.z, w.yaw + (o.yawOff ?? 0), furnDelay(p.x, p.z) + (o.extraDelay ?? 0), { size: o.size ?? 0.5, follow, rest: 0 });
  };
  /** Something standing on a deck (a box lid, the shelf). */
  const onDeck = (deck: THREE.Object3D, node: THREE.Object3D, x: number, z: number, delay: number, o: { yaw?: number; rest?: number; size?: number } = {}) =>
    stand(deck, node, x, 0.045, z, o.yaw ?? 0, delay, { size: o.size ?? 0.2, rest: o.rest });

  // =====================================================================================================================
  // KITCHEN
  // =====================================================================================================================
  const A = walls.A,
    B = walls.B,
    Cw = walls.C,
    D = walls.D,
    E = walls.E;

  // the front door with its architrave, the sconce, and the lantern on its peg
  onWall(A, card("architrave", K.doorShape(3.1, 6.0), K.architravePaint, { ppu: 36, edge: 0.06 }), 3.0, 0, 0.07);
  onWall(A, card("door", K.doorShape(2.5, 5.6), K.doorPaint(2.5, 5.6), { ppu: 44, edge: 0.06, own: true }), 3.0, 0, 0.16);
  const doorMat = (A.pivot.children[A.pivot.children.length - 1] as THREE.Mesh).material as THREE.MeshLambertMaterial[];
  const sconce = card("sconce", K.sconceShape(), K.sconcePaint, { ppu: 80, edge: 0.03, own: true, folds: [] });
  onWall(A, sconce, 0.85, 4.9, 0.12);
  const sconceMat = (sconce.material as THREE.MeshLambertMaterial[])[0];
  const sconceLight = new THREE.PointLight("#ffb060", 0, 10, 1.1);
  sconceLight.position.set(0.85, 5.4, 0.9);
  A.pivot.add(sconceLight);
  const pegLantern = card("peg-lantern", K.lanternShape(), K.lanternPaint, { thickness: 0.06, ppu: 110, edge: 0.025 });
  onWall(A, pegLantern, 5.15, 2.6, 0.12);
  ((pegLantern.material as THREE.MeshLambertMaterial[])[0] as THREE.MeshLambertMaterial).emissiveIntensity = 0.15;
  await breathe();

  // stove + kettle
  const stove = box({ key: "stove", w: 3.0, d: 2.4, h: 3.4, front: K.stoveFront(3.0, 3.4), side: K.stoveSide, top: K.stoveTop(3.0, 2.48), ppu: 44 });
  const ovenMat = (stove.group.children[0] as THREE.Mesh).material as THREE.MeshLambertMaterial[];
  // the oven glow is mood-driven: give this instance its own copy of the stove front's face
  const ovenFace = cloneMaterial(ovenMat[0]);
  owned.push(ovenFace);
  (stove.group.children[0] as THREE.Mesh).material = [ovenFace, ovenMat[1]];
  furniture(A, stove.group, 7.9, 2.6, stove.follow);
  const kettle = cross("kettle", K.kettleShape(), K.kettlePaint, { ppu: 80, edge: 0.03 });
  const kettleHandle = card("kettle-handle", K.kettleHandleShape(), (P) => P.fill(K.C.iron), { thickness: 0.05, ppu: 80, edge: 0 });
  kettleHandle.position.set(0, 0.6, 0);
  kettle.add(kettleHandle);
  onDeck(stove.deck, kettle, 0.65, 0.1, furnDelay(-13, -4) + 0.35, { yaw: -0.2 });
  await breathe();

  // counter with a printed sink, the tap, a herb pot, the answering machine and its LED
  const counter = box({ key: "counter", w: 5.2, d: 2.3, h: 3.2, front: K.counterFront(5.2, 3.2), side: K.counterSide, top: K.counterTop(5.2, 2.38, { x: -1.6 }), ppu: 40 });
  furniture(B, counter.group, 5.0, 2.5, counter.follow);
  const cDelay = furnDelay(-11, -6) + 0.3;
  onDeck(counter.deck, card("tap", K.tapShape(), K.tapPaint, { ppu: 80, edge: 0.03 }), -1.6, -0.75, cDelay);
  onDeck(counter.deck, cross("herbs", K.plantShape(1.0), K.plantPaint(K.C.rust, 1.0), { ppu: 70, edge: 0.03 }), -0.3, -0.45, cDelay + 0.05);
  onDeck(counter.deck, card("cup", K.cupShape(), K.cupPaint, { ppu: 90, edge: 0.025 }), 0.55, 0.5, cDelay + 0.08);
  onDeck(counter.deck, card("jar-a", K.jarShape(0.6, 1.0), K.jarPaint(K.C.sage, K.C.woodD, K.C.red), { ppu: 80, edge: 0.03 }), 0.35, -0.72, cDelay + 0.1);
  onDeck(counter.deck, card("jar-b", K.jarShape(0.5, 0.8), K.jarPaint(K.C.ochre, K.C.red, K.C.teal), { ppu: 80, edge: 0.03 }), 0.85, -0.78, cDelay + 0.12);
  const machine = box({ key: "machine", w: 2.3, d: 1.4, h: 1.0, front: K.machineFront(2.3, 1.0), side: K.machineSide, top: K.machineTop(2.3, 1.48), ppu: 100 });
  const mFront = machine.group.children[0] as THREE.Mesh;
  const mFace = cloneMaterial((mFront.material as THREE.MeshLambertMaterial[])[0]);
  owned.push(mFace);
  mFront.material = [mFace, (mFront.material as THREE.Material[])[1]];
  const led = card("led", disc(0.17), K.ledPaint, { thickness: 0.04, ppu: 160, edge: 0.01, own: true, folds: [] });
  led.castShadow = false;
  led.position.set(0.73, 0.6, 0.05);
  machine.group.add(led);
  const ledMat = (led.material as THREE.MeshLambertMaterial[])[0];
  ledMat.emissive.set("#ff3b2f");
  onDeck(counter.deck, machine.group, 1.35, 0.1, cDelay + 0.05, { size: 0.25, rest: 0 });
  // the machine's lid and returns fold with its own page hinge: drive them from its flap
  const machineFlap = flaps[flaps.length - 1];
  const machineApply = machineFlap.apply;
  machineFlap.apply = (p) => {
    machineApply(p);
    machine.follow(p);
  };
  await breathe();

  // window over the sink, café curtains
  addWindow(A, 7.9, 5.3, 2.3, 3.0, [K.C.ochre, "#b8862e", K.C.red], false);
  // the lamp over the stove
  addLamp(B, 7.1, 2.7, 10.0, 0.55, K.C.red, wallDelay(B) + 0.45);

  // the shelf with the pill tray: a lean-out deck on two lean-out brackets
  const SHELF = { u: 4.75, y: 5.3, w: 5.3, d: 1.85 };
  const shelfPivot = new THREE.Group();
  shelfPivot.position.set(SHELF.u, SHELF.y, 0.06);
  const board = card("shelf", K.R(-SHELF.w / 2, -SHELF.d, SHELF.w / 2, 0), K.shelfPaint, { thickness: 0.1, ppu: 44, folds: ["top"], edge: 0.05 });
  shelfPivot.add(board);
  B.pivot.add(shelfPivot);
  const shelfDeck = new THREE.Group();
  shelfDeck.position.set(0, -SHELF.d / 2, 0.05);
  shelfDeck.rotation.x = Math.PI / 2;
  shelfPivot.add(shelfDeck);
  const shelfFlap = new Flap((p) => {
    shelfPivot.rotation.x = (-Math.PI / 2) * Math.min(1.06, p);
  }, 0.3);
  flaps.push(shelfFlap);
  riseList.push({ flap: shelfFlap, delay: wallDelay(B) + 0.42 });
  for (const s of [-1, 1]) {
    const br = new THREE.Group();
    br.add(card("bracket", K.bracketShape(SHELF.d - 0.1), K.shelfPaint, { thickness: 0.08, ppu: 50, folds: [], edge: 0.03 }));
    leanOut(B, br, SHELF.u + s * (SHELF.w / 2 - 0.45), SHELF.y - 0.05, wallDelay(B) + 0.4);
  }
  // the pill tray: a printed base, a low front lip, and one card per dose standing in it
  const doseW = 0.7,
    doseH = 1.2,
    doseStep = 0.8;
  const trayW = 6 * doseStep + 0.16;
  const trayBase = card("tray-base", K.R(-trayW / 2, 0, trayW / 2, 1.5), K.pillBoxSide, { thickness: 0.06, ppu: 60, folds: [] });
  trayBase.rotation.x = -Math.PI / 2;
  trayBase.position.set(0, 0.035, 0.72);
  shelfDeck.add(trayBase);
  const lip = card("tray-lip", K.R(-trayW / 2, 0, trayW / 2, 0.24), K.pillBoxFront(trayW, 0.24), { thickness: 0.06, ppu: 70, edge: 0.025 });
  onDeck(shelfDeck, lip, 0, 0.73, wallDelay(B) + 0.75, { rest: 0, size: 0.15 });
  interface Dose {
    mesh: THREE.Mesh;
    pivot: THREE.Group;
    fs: FlapSpring;
    due: Spring;
    state: string;
    p: number;
    mats: { ink: THREE.Material[]; blind: THREE.Material[] };
    /** seconds until this card's turn in the rise */
    wait?: number;
  }
  const doses: Dose[] = [];
  for (let i = 0; i < 6; i++) {
    const ink = printed(`dose-${i}`, K.doseShape(doseW, doseH), K.dosePaint(i, false), { ppu: 110, edge: 0.03 });
    const blind = printed(`dose-blind-${i}`, K.doseShape(doseW, doseH), K.dosePaint(i, true), { ppu: 110, edge: 0.03 });
    const mesh = makeCard(K.doseShape(doseW, doseH), { materials: blind, thickness: 0.05 });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `dose ${i}`;
    const g = new THREE.Group();
    g.position.set(-trayW / 2 + 0.08 + doseStep / 2 + i * doseStep, 0.07, 0.6);
    const pivot = new THREE.Group();
    g.add(pivot);
    pivot.add(mesh);
    shelfDeck.add(g);
    pivot.rotation.x = FLAT;
    doses.push({ mesh, pivot, fs: new FlapSpring({ p: 0, size: 0.12, jitter: (i % 3) - 1 }), due: new Spring({ value: 0, hz: 1.6, zeta: 0.32 }), state: "none", p: 0, mats: { ink, blind } });
  }
  await breathe();

  // the stool by the stove (the spirit sits here when all is well)
  const stoolFront = K.stoolFront(1.3, 1.05);
  const stool = box({ key: "stool", w: 1.3, d: 1.15, h: 1.05, front: stoolFront.paint, side: stoolFront.paint, top: K.stoolTop(1.3, 1.23), frontPts: stoolFront.pts, sidePts: K.stoolFront(1.15, 1.05).pts.map(([x, y]) => [x + 0.575, y] as Pt), ppu: 70 });
  const stoolPos = wp(A, 7.4, 4.5);
  stand(scene, stool.group, stoolPos.x, FLOOR_Y, stoolPos.z, A.yaw - 0.5, furnDelay(stoolPos.x, stoolPos.z), { size: 0.2, rest: 0, follow: stool.follow });
  await breathe();

  // =====================================================================================================================
  // SITTING ROOM
  // =====================================================================================================================
  const chest = box({ key: "chest", w: 2.0, d: 1.4, h: 5.0, front: K.chestFront(2.0, 5.0), side: K.woodSide, top: K.woodTop(2.0, 1.48), ppu: 44 });
  furniture(Cw, chest.group, 1.5, 1.55, chest.follow);
  onDeck(chest.deck, cross("vase", K.vaseShape(), K.vasePaint, { ppu: 80, edge: 0.03 }), 0.1, 0, furnDelay(-5, -8.5) + 0.35);
  // the wingback: a back card, a seat box and two arm boxes
  const chair = new THREE.Group();
  const chairPos = wp(Cw, 5.3, 0.9);
  chair.position.set(chairPos.x, FLOOR_Y, chairPos.z);
  chair.rotation.y = Cw.yaw;
  scene.add(chair);
  const back = card("wingback", K.wingbackShape(3.8, 4.3), K.wingbackPaint(3.8, 4.3), { ppu: 40 });
  stand(chair, back, 0, 0, 0, 0, furnDelay(0, -9), { size: 0.5, rest: -0.08 });
  const seat = box({ key: "seat", w: 2.6, d: 2.2, h: 1.45, front: K.seatFront(2.6, 1.45), side: K.rustSide, top: K.seatTop(2.6, 2.28), ppu: 46 });
  stand(chair, seat.group, 0, 0, 2.45, 0, furnDelay(0, -7.5), { size: 0.35, rest: 0, follow: seat.follow });
  for (const s of [-1, 1]) {
    const arm = box({ key: "chair-arm", w: 0.62, d: 2.45, h: 2.25, front: K.armFront(0.62, 2.25), side: K.rustSide, top: (P) => P.fill(K.C.rust), frontPts: K.armShape(0.62, 2.25), ppu: 50 });
    stand(chair, arm.group, s * 1.62, 0, 2.55, 0, furnDelay(0, -7.4) + 0.05, { size: 0.3, rest: 0, follow: arm.follow });
  }
  await breathe();
  // side table + the kitchen radio
  const sideTable = box({ key: "side-table", w: 1.9, d: 1.5, h: 2.1, front: K.tableFront(1.9, 2.1), side: K.tableFront(1.5, 2.1), top: K.tableTop(1.9, 1.58), frontPts: K.tableLegs(1.9, 2.1), sidePts: K.tableLegs(1.5, 2.1).map(([x, y]) => [x + 0.75, y] as Pt), ppu: 50 });
  furniture(Cw, sideTable.group, 8.7, 1.9, sideTable.follow);
  const radio = box({ key: "radio", w: 1.45, d: 0.8, h: 0.95, front: K.radioFront(1.45, 0.95), side: K.woodSide, top: K.radioTop(1.45, 0.88), ppu: 100 });
  onDeck(sideTable.deck, radio.group, 0, 0.05, furnDelay(3.4, -8) + 0.35, { size: 0.2, rest: 0 });
  {
    const f = flaps[flaps.length - 1];
    const ap = f.apply;
    f.apply = (p) => {
      ap(p);
      radio.follow(p);
    };
  }
  addWindow(Cw, 8.8, 4.6, 2.5, 3.2, [K.C.rust, "#8e4024", K.C.ochre], false);
  addLamp(Cw, 3.3, 2.6, 10.0, 0.7, K.C.teal, wallDelay(Cw) + 0.45);
  const plantS = wp(Cw, 10.2, 2.3);
  stand(scene, cross("plant-big", K.plantShape(2.2), K.plantPaint(K.C.teal, 2.2), { ppu: 44, edge: 0.04 }), plantS.x, FLOOR_Y, plantS.z, 0.5, furnDelay(plantS.x, plantS.z), { size: 0.35 });
  // a basket of wool by the chair (the elder knits in the evenings)
  stand(scene, card("basket", K.basketShape(), K.basketPaint, { ppu: 70, edge: 0.03 }), -2.9, FLOOR_Y, -4.0, 0.15, furnDelay(-2.9, -4), { size: 0.15 });
  await breathe();

  // =====================================================================================================================
  // BEDROOM
  // =====================================================================================================================
  const bed = box({ key: "bed", w: 5.0, d: 6.4, h: 1.55, front: K.bedFront(5.0, 1.55), side: K.bedSide(6.4, 1.55), top: K.bedTop(5.0, 6.48), ppu: 34 });
  furniture(D, bed.group, 5.1, 6.75, bed.follow, { size: 0.6 });
  const headboard = card("headboard", K.headboardShape(5.4, 3.3), K.headboardPaint(5.4, 3.3), { ppu: 40 });
  furniture(D, headboard, 5.1, 0.3, undefined, { size: 0.5 });
  const footboard = card("footboard", K.headboardShape(5.4, 2.0), K.headboardPaint(5.4, 2.0), { ppu: 40 });
  furniture(D, footboard, 5.1, 6.95, undefined, { size: 0.4, extraDelay: 0.05 });
  onDeck(bed.deck, card("pillow", K.pillowShape(2.6, 1.05), K.pillowPaint, { ppu: 60, edge: 0.04 }), -1.15, -2.6, furnDelay(14, -8) + 0.4, { rest: -0.35 });
  onDeck(bed.deck, card("pillow2", K.pillowShape(2.3, 1.0), K.pillowPaint, { ppu: 60, edge: 0.04 }), 1.25, -2.5, furnDelay(14, -8) + 0.45, { rest: -0.32 });
  const ns = box({ key: "nightstand", w: 1.5, d: 1.2, h: 1.8, front: K.chestFront(1.5, 1.8), side: K.woodSide, top: K.woodTop(1.5, 1.28), ppu: 60 });
  furniture(D, ns.group, 1.25, 1.35, ns.follow);
  onDeck(ns.deck, cross("plant-small", K.plantShape(1.2), K.plantPaint(K.C.ochre, 1.2), { ppu: 60, edge: 0.03 }), 0, 0, furnDelay(10, -9) + 0.35);
  const slip = wp(D, 1.8, 5.6);
  stand(scene, card("slippers", K.slippersShape(), K.slippersPaint, { ppu: 90, edge: 0.03 }), slip.x, FLOOR_Y, slip.z, D.yaw + 0.25, furnDelay(slip.x, slip.z), { size: 0.12 });
  addWindow(D, 1.6, 4.6, 2.4, 3.2, [K.C.sage, K.C.sageD, K.C.red], true);
  addWindow(E, 5.0, 4.6, 2.6, 3.2, [K.C.sage, K.C.sageD, K.C.ochre], true);
  addLamp(D, 7.6, 2.5, 10.0, 0.6, K.C.sage, wallDelay(D) + 0.45);
  await breathe();

  // =====================================================================================================================
  // THE SPIRIT
  // =====================================================================================================================
  const spirit: SpiritModel = buildSpirit((key, pts, paint, o = {}) => card(key, pts, paint, { ...o }));
  spirit.root.scale.setScalar(SPIRIT_SCALE); // larger than life against the furniture, so it reads at phone size
  scene.add(spirit.root);
  const spiritFlap = new Flap((p) => {
    spirit.rise.rotation.x = FLAT * (1 - p);
  }, 0.25);
  flaps.push(spiritFlap);
  riseList.push({ flap: spiritFlap, delay: 1.0 });
  for (const m of spirit.eyes) {
    m.emissive.set("#ffc35a");
  }
  spirit.lanternGlass.emissive.set("#ffb347");
  await breathe();

  /** Where the spirit stands for each state, and which way it faces. */
  const SPOTS: Record<SpiritSpot, { p: THREE.Vector3; yaw: number; sit: number }> = {
    stove: { p: stoolPos.clone(), yaw: 0.25, sit: 1 },
    kitchen: { p: new THREE.Vector3(-10.6, 0, -0.2), yaw: -0.85, sit: 0 },
    door: { p: wp(A, 3.0, 2.2), yaw: A.yaw - 0.45, sit: 0 },
    machine: { p: wp(B, 6.1, 3.7), yaw: B.yaw + 0.5, sit: 0 },
  };
  const KITCHEN_MID = new THREE.Vector3(-10.6, 0, 0.6);

  // ---- light, lens, life -----------------------------------------------------------------------------------------------
  const lights = paperLights(scene, {
    target: new THREE.Vector3(0, 0, -2),
    keyDir: MOODS.calm.dir,
    key: MOODS.calm.key,
    keyIntensity: MOODS.calm.ki,
    fill: MOODS.calm.fill,
    fillIntensity: MOODS.calm.fi,
    fillDir: [0.3, 0.55, 1.0],
    sky: MOODS.calm.sky,
    ground: MOODS.calm.skyG,
    skyIntensity: MOODS.calm.si,
    shadowExtent: 30,
    mapSize: 2048,
    distance: 90,
  });
  enableSoftShadows(lights.key, { softness: 0.22, maxPenumbra: 0.9, blockerSamples: 12, filterSamples: 18 });
  const post = new PaperPost(renderer, scene, camera, {
    focusBand: 0.62,
    ramp: 0.42,
    maxBlur: 7,
    nearGain: 1.3,
    depthWeight: 0.75,
    taps: W < 700 ? 24 : 32,
    hazeStart: 48,
    hazeEnd: 150,
    hazeAmount: 0.55,
    greenDesat: 0.12,
    edgeLine: 0.25,
    aoRadius: 1.4,
    grain: 0.01,
    sharpen: 0.25,
    falloff: 0.1,
    ...MOODS.calm.post,
  });
  const life: Life = createLife({ scene, camera, heroHeight: 3, seed: 11, wind: [0.9, 0.4], box: { w: 20, d: 12, h: 4 } });
  const steam = life.puffs({ at: [{ object: kettle, offset: [1.0, 0.62, 0] }], perEmitter: 3, life: 2.6, rise: 0.22, size: [0.035, 0.1], drift: 0.08, wobble: 0.04, colors: ["#f4ead8", "#ece0c8"], day: 1, night: 1 });
  const mothAt = wp(Cw, 3.3, 2.6);
  life.flyers({ count: 1, anchors: [[mothAt.x, mothAt.z]], height: [2.15, 2.3], roam: 0.28, size: 0.13, flap: 8, colors: ["#efe3c8"], day: 1, night: 1 });
  life.setNight(0);

  // ---- state: what the house shows ---------------------------------------------------------------------------------------
  let state: DioramaState = opts.state;
  let time = 0;
  let risen = false;
  let riseT = -1;
  const moodCur = cloneMood(MOODS[state.mood]);
  let moodTo = MOODS[state.mood];
  let moodMoving = false;
  let ledPulse = 0;

  // the spirit's walk
  const sp = {
    pos: SPOTS[state.spirit].p.clone(),
    yaw: SPOTS[state.spirit].yaw,
    sit: 0,
    sitTo: 0,
    lift: 0,
    liftTo: 0,
    holding: false,
    spot: state.spirit,
    walk: null as null | { from: THREE.Vector3; ctrl: THREE.Vector3 | null; to: THREE.Vector3; len: number; dur: number; t: number; walked: number; endYaw: number; startDelay: number },
    phase: 0,
    gait: 0,
    queue: null as SpiritSpot | null,
  };

  function applyMoodNow(m: MoodSet) {
    copyMood(moodCur, m);
    writeMood();
  }
  const _c = new THREE.Color();
  function writeMood() {
    const m = moodCur;
    lights.key.color.copy(m.keyC);
    lights.key.intensity = m.ki;
    lights.key.position.copy(lights.key.target.position).addScaledVector(m.dirV, 90);
    lights.fill.color.copy(m.fillC);
    lights.fill.intensity = m.fi;
    lights.sky.color.copy(m.skyC);
    lights.sky.groundColor.copy(m.skyGC);
    lights.sky.intensity = m.si;
    (scene.background as THREE.Color).copy(m.bgC);
    for (const L of lamps) {
      L.light.intensity = 44 * m.lamp;
      for (const s of L.shade) s.emissiveIntensity = 2.1 * m.lamp;
      L.bulb.emissiveIntensity = 3.2 * m.lamp;
    }
    sconceLight.intensity = 6 * m.sconce;
    sconceMat.emissiveIntensity = 0.2 + 1.6 * m.sconce;
    ovenFace.emissiveIntensity = m.oven;
    mFace.emissiveIntensity = 0.9;
    for (const e of spirit.eyes) e.emissiveIntensity = m.eyes;
    if (doorMat[0]) (doorMat[0] as THREE.MeshLambertMaterial).emissiveIntensity = 0.25 + 0.9 * m.sconce;
    const o = post.o;
    o.exposure = m.post.exposure;
    o.contrast = m.post.contrast;
    o.saturation = m.post.saturation;
    o.tint = [...m.post.tint];
    o.vignette = m.post.vignette;
    o.shadowLift = m.post.shadowLift;
    o.vignetteColor = "#" + _c.copy(m.vigC).getHexString();
    o.shadowTint = "#" + _c.copy(m.shTintC).getHexString();
    o.haze = "#" + _c.copy(m.hazeC).getHexString();
    o.aoTint = "#" + _c.copy(m.aoC).getHexString();
    post.apply();
  }
  /** PAPER_LIGHT is one set of uniforms for every paper material on the page: set ours just before we render. */
  function paperUniforms() {
    PAPER_LIGHT.leak.value.copy(moodCur.leakC);
    PAPER_LIGHT.wrap.value = moodCur.wrap;
  }

  function setPanes(immediate: boolean) {
    state.windows.forEach((ws, i) => {
      const pn = panes[i];
      if (!pn) return;
      pn.to.set(PANE[ws].color);
      pn.toE = PANE[ws].emissive;
      if (immediate) {
        pn.cur.copy(pn.to);
        pn.curE = pn.toE;
      }
    });
  }
  function writePanes() {
    for (const pn of panes)
      for (const m of pn.mats) {
        m.color.copy(pn.cur);
        m.emissiveIntensity = pn.curE * 0.85 * moodCur.pane;
      }
  }

  function setDoses(immediate: boolean) {
    doses.forEach((d, i) => {
      const s: string = state.doses[i] ?? "none";
      d.mesh.visible = s !== "none";
      if (s === d.state && !immediate) return;
      const was = d.state;
      d.state = s;
      d.mesh.material = s === "upcoming" ? d.mats.blind : d.mats.ink;
      const target = s === "taken" ? 1 : 0;
      if (!risen) {
        // before the rise they stay flat; the rise schedule lifts them
        d.fs.reset(0);
        d.due.reset(0);
        d.p = 0;
        return;
      }
      if (immediate) {
        d.fs.reset(target);
        d.due.reset(s === "due" ? 0.5 : 0);
        d.p = s === "due" ? 0.5 : target;
        return;
      }
      if (s === "due") {
        d.due.reset(d.p);
        d.due.set(0.5);
      } else {
        Object.assign(d.fs, { p: d.p, v: 0, atRest: false, locked: false, target: target ? 0 : 1 });
        d.fs.set(target);
        if (was === "due" && target === 1) d.fs.v = 0.8;
      }
    });
  }
  function riseDoses(delay0: number) {
    doses.forEach((d, i) => {
      d.fs.reset(0);
      d.due.reset(0);
      d.p = 0;
      d.wait = delay0 + i * 0.07;
    });
  }

  function planSpirit(spot: SpiritSpot, immediate: boolean) {
    const S = SPOTS[spot];
    if (immediate) {
      sp.pos.copy(S.p);
      sp.yaw = S.yaw;
      sp.sit = sp.sitTo = risen ? S.sit : 0;
      sp.liftTo = sp.lift = spot === "door" && state.mood === "alert" && risen ? 1 : 0;
      sp.holding = sp.lift > 0;
      sp.spot = spot;
      sp.walk = null;
      return;
    }
    if (spot === sp.spot && !sp.walk) {
      sp.liftTo = spot === "door" && state.mood === "alert" ? 1 : 0;
      return;
    }
    sp.spot = spot;
    const from = sp.pos.clone();
    const to = S.p.clone();
    const direct = from.distanceTo(to);
    const viaMid = direct > 2.5 && from.distanceTo(KITCHEN_MID) > 1.2 && to.distanceTo(KITCHEN_MID) > 1.2;
    const ctrl = viaMid ? KITCHEN_MID.clone() : null;
    const len = viaMid ? bezierLen(from, ctrl!, to) : direct;
    // stand up and put the lantern down first; ~1.2 s on the move, a little longer for the long way round
    sp.sitTo = 0;
    sp.liftTo = 0;
    const startDelay = (sp.sit > 0.05 ? 0.28 : 0) + (sp.lift > 0.05 ? 0.35 : 0);
    sp.walk = { from, ctrl, to, len, dur: Math.min(1.6, Math.max(0.9, 0.55 + len * 0.075)), t: 0, walked: 0, endYaw: S.yaw, startDelay };
  }

  // ---- camera framing and orbit ------------------------------------------------------------------------------------------
  const orbit = { yaw: 0, pitch: 0, dragging: false, sy: new Spring({ value: 0, hz: 0.55, zeta: 0.72 }), sp: new Spring({ value: 0, hz: 0.55, zeta: 0.72 }), rawYaw: 0, rawPitch: 0 };
  const FIT_PTS = [
    ...WALLS.flatMap((w) => [new THREE.Vector3(w.a[0], WALL_H + 0.3, w.a[1]), new THREE.Vector3(w.b[0], WALL_H + 0.3, w.b[1])]),
    ...FLOORS.flatMap((f) => f.pts.map(([x, z]) => new THREE.Vector3(x, 0, z))),
  ];
  const _v = new THREE.Vector3();
  function placeCamera() {
    const yaw = THREE.MathUtils.degToRad(view.yaw + orbit.yaw),
      pit = THREE.MathUtils.degToRad(view.pitch + orbit.pitch);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pit) * view.dist, target.y + Math.sin(pit) * view.dist, target.z + Math.cos(yaw) * Math.cos(pit) * view.dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  function fit() {
    camera.aspect = W / H;
    // a narrow frame opens the lens a little so the house keeps its size before the camera backs off
    const narrow = W / H < 1.45;
    camera.fov = narrow ? 26 : 24;
    // a phone's 4:3 frame: look a little more from above and let the outer wall ends run off the sides,
    // so the three rooms fill the box instead of floating in a letterbox
    view.pitch = narrow ? 33 : 28;
    const xLim = narrow ? 1.09 : 0.95;
    camera.updateProjectionMatrix();
    let lo = 30,
      hi = 220;
    for (let i = 0; i < 22; i++) {
      view.dist = (lo + hi) / 2;
      orbit.yaw = 0;
      orbit.pitch = 0;
      placeCamera();
      let ok = true;
      for (const p of FIT_PTS) {
        _v.copy(p).project(camera);
        if (Math.abs(_v.x) > xLim || Math.abs(_v.y) > 0.9) {
          ok = false;
          break;
        }
      }
      if (ok) hi = view.dist;
      else lo = view.dist;
    }
    view.dist = hi;
    placeCamera();
  }
  /** Fit the distance, then slide the target so the house sits in the middle of the frame (twice: they interact). */
  function fitCentred() {
    target.set(0, 2.6, -1.2);
    for (let k = 0; k < 3; k++) {
      fit();
      let y0 = Infinity,
        y1 = -Infinity;
      for (const p of FIT_PTS) {
        _v.copy(p).project(camera);
        y0 = Math.min(y0, _v.y);
        y1 = Math.max(y1, _v.y);
      }
      const off = (y0 + y1) / 2; // NDC; move the aim along the camera's up so this goes to 0
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * view.dist;
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      target.addScaledVector(up, off * halfH);
    }
    fit();
    post.focus.copy(target);
  }
  // (fitted once the lens exists, below)

  // ---- the loop: render on demand ------------------------------------------------------------------------------------------
  let visible = false;
  let raf = 0;
  let last = 0;
  let lastRender = 0;
  let frames = 0;
  let manual = false; // debug stepping holds the loop
  let fpsWindow: number[] = [];

  function render() {
    paperUniforms();
    post.render(time);
    frames++;
  }

  /** One step of everything, rise-aware; 2 while something moves for a reason, 1 for idle life only, 0 when still. */
  function tick(dt: number): number {
    const k = tickCore(dt);
    if (riseT >= 1.65 && !risen) riseDone();
    return riseT >= 0 && riseT < 2.6 ? 2 : k;
  }
  function tickCore(dt: number): number {
    time += dt;
    let busy = false;
    const full = haunt === "full";

    if (riseT >= 0) {
      riseT += dt;
    }
    for (const f of flaps) if (f.update(dt)) busy = true;

    // doses: flat until their turn in the rise, then a flap (taken / missed / upcoming) or a half-raised spring (due)
    for (let i = 0; i < doses.length; i++) {
      const d = doses[i];
      if (d.wait !== undefined) {
        d.wait -= dt;
        if (d.wait <= 0) {
          d.wait = undefined;
          const s = d.state;
          if (s === "due") d.due.set(0.5);
          else if (s === "taken") d.fs.set(1);
        } else busy = true;
      }
      let p: number;
      if (d.state === "due") {
        p = d.due.step(dt);
        if (!d.due.settled) busy = true;
        if (full && risen) p += 0.018 * Math.sin(time * 2 * Math.PI * 1.1 + i) * (0.6 + 0.4 * Math.sin(time * 0.53 + i * 1.7));
      } else {
        p = d.fs.step(dt);
        if (!d.fs.atRest) busy = true;
      }
      d.p = p;
      d.pivot.rotation.x = FLAT + (0.02 - FLAT) * p;
    }

    // mood light blend
    if (moodMoving) {
      const k = 1 - Math.exp(-dt / 0.45);
      moodMoving = lerpMood(moodCur, moodTo, k);
      writeMood();
      busy = true;
    }
    // panes fade between states
    let paneMoving = false;
    for (const pn of panes) {
      const k = 1 - Math.exp(-dt / 0.3);
      pn.cur.lerp(pn.to, k);
      pn.curE += (pn.toE - pn.curE) * k;
      if (Math.abs(pn.curE - pn.toE) > 0.004 || colorDist(pn.cur, pn.to) > 0.004) paneMoving = true;
    }
    writePanes();
    if (paneMoving) busy = true;

    // the LED: a slow pulse (0.8 Hz) when a message waits; steady with haunt=calm
    const ledOn = state.led ? 1 : 0;
    ledPulse += (ledOn - ledPulse) * (1 - Math.exp(-dt / 0.25));
    if (Math.abs(ledOn - ledPulse) > 0.003) busy = true;
    const pulse = full && state.led ? 0.55 + 0.45 * Math.sin(time * Math.PI * 2 * 0.8) : 1;
    ledMat.emissiveIntensity = ledPulse * (1.0 + 2.4 * pulse);
    ledMat.color.setScalar(0.45 + 0.55 * ledPulse);

    // the spirit
    if (stepSpirit(dt)) busy = true;

    // camera orbit spring
    if (!orbit.dragging) {
      orbit.sy.zeta = full ? 0.72 : 1;
      orbit.sp.zeta = full ? 0.72 : 1;
      orbit.yaw = orbit.sy.step(dt);
      orbit.pitch = orbit.sp.step(dt);
      if (!orbit.sy.settled || !orbit.sp.settled) busy = true;
    } else busy = true;
    placeCamera();

    // idle life (haunt=full): steam, the moth, curtains breathing, the spirit breathing, the due quiver, the LED pulse
    let idle = false;
    if (full && risen) {
      steam.mesh.visible = state.mood !== "alert";
      life.update(dt, target);
      for (const c of curtains) c.pivot.rotation.x = -Math.abs(windSway(time, c.x + c.ph, c.z, { amp: 1.2, hz: 0.35, heroHeight: 3 })) - 0.004;
      idle = true;
    }
    life.group.visible = full && risen;
    return busy ? 2 : idle || (full && state.led) ? 1 : 0;
  }

  const _p = new THREE.Vector3();
  function stepSpirit(dt: number): boolean {
    let moving = false;
    const full = haunt === "full";
    const w = sp.walk;
    if (w) {
      moving = true;
      if (w.startDelay > 0) w.startDelay -= dt;
      else {
        w.t += dt;
        const u = Math.min(1, w.t / w.dur);
        // ease in and out with a steady middle: a small creature that sets off, trots and stops
        const e = u < 0.2 ? (u * u) / 0.4 : u > 0.8 ? 1 - ((1 - u) * (1 - u)) / 0.4 : 0.1 + (u - 0.2) * (0.8 / 0.6);
        const prev = sp.pos.clone();
        if (w.ctrl) bezier(w.from, w.ctrl, w.to, e, sp.pos);
        else sp.pos.lerpVectors(w.from, w.to, e);
        const moved = prev.distanceTo(sp.pos);
        w.walked += moved;
        if (moved > 1e-5) {
          const head = Math.atan2(sp.pos.x - prev.x, sp.pos.z - prev.z);
          sp.yaw = angleLerp(sp.yaw, head, 1 - Math.exp(-dt * 12));
        }
        sp.gait += ((u < 1 ? 1 : 0) - sp.gait) * (1 - Math.exp(-dt * 14));
        sp.phase += (moved / 0.5) * Math.PI;
        if (u >= 1) {
          sp.walk = null;
          const S = SPOTS[sp.spot];
          sp.sitTo = S.sit;
          sp.liftTo = sp.spot === "door" && state.mood === "alert" ? 1 : 0;
        }
      }
    } else {
      const S = SPOTS[sp.spot];
      const dy = Math.abs(((S.yaw - sp.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (dy > 0.003) {
        sp.yaw = angleLerp(sp.yaw, S.yaw, 1 - Math.exp(-dt * 7));
        moving = true;
      }
      if (sp.gait > 0.002) {
        sp.gait *= Math.exp(-dt * 14);
        // feet together under the body
        sp.phase += ((Math.round(sp.phase / Math.PI) * Math.PI - sp.phase) * Math.min(1, dt * 14));
        moving = true;
      }
    }
    // sitting and the lantern ease on their own (sit 0.28 s, lantern ~0.5 s)
    const sitK = 1 - Math.exp(-dt / 0.09);
    if (Math.abs(sp.sitTo - sp.sit) > 0.002) {
      sp.sit += (sp.sitTo - sp.sit) * sitK;
      moving = true;
    } else sp.sit = sp.sitTo;
    if (sp.liftTo > 0 && !sp.holding && !sp.walk) sp.holding = true;
    const liftK = 1 - Math.exp(-dt / 0.16);
    if (Math.abs(sp.liftTo - sp.lift) > 0.002) {
      sp.lift += (sp.liftTo - sp.lift) * liftK;
      moving = true;
    } else sp.lift = sp.liftTo;
    if (sp.liftTo === 0 && sp.lift < 0.05) sp.holding = false;

    // pose
    const r = spirit.root;
    r.position.set(sp.pos.x, FLOOR_Y, sp.pos.z);
    r.rotation.y = sp.yaw;
    const s = smooth(0, 1, sp.sit);
    const hop = 0.09 * sp.gait * Math.abs(Math.sin(sp.phase));
    spirit.rig.position.set(0, (STOOL_TOP / SPIRIT_SCALE - 0.28) * s + hop, -0.15 * s);
    const breath = full && risen && !sp.walk ? Math.sin(time * 2 * Math.PI * 0.3) * 0.006 + Math.sin(time * 1.31) * 0.004 : 0;
    spirit.rig.rotation.x = 0.06 * sp.gait - 0.05 * s + breath;
    spirit.rig.rotation.z = 0.025 * sp.gait * Math.sin(sp.phase);
    const swing = 0.42 * sp.gait * Math.sin(sp.phase);
    spirit.footL.rotation.x = swing - 1.25 * s;
    spirit.footR.rotation.x = -swing - 1.25 * s;
    spirit.footL.position.y = 0.4 + 0.06 * sp.gait * Math.max(0, Math.sin(sp.phase));
    spirit.footR.position.y = 0.4 + 0.06 * sp.gait * Math.max(0, -Math.sin(sp.phase));
    spirit.footL.position.z = spirit.footR.position.z = 0.13 + 0.25 * s;
    const lift = smooth(0, 1, sp.lift);
    spirit.sleeveL.rotation.x = -0.3 * sp.gait * Math.sin(sp.phase) - 0.25 * s;
    spirit.sleeveR.rotation.x = 0.3 * sp.gait * Math.sin(sp.phase) * (1 - lift) - 1.95 * lift - 0.25 * s;
    spirit.lantern.visible = sp.holding;
    spirit.lantern.rotation.x = -spirit.sleeveR.rotation.x; // hangs plumb
    pegLantern.visible = !sp.holding;
    spirit.lanternLight.intensity = sp.holding ? 5.5 * lift : 0;
    spirit.lanternGlass.emissiveIntensity = sp.holding ? 0.3 + 1.6 * lift : 0;
    return moving;
  }

  function frame(now: number) {
    raf = 0;
    if (manual || disposed) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const k = tick(dt);
    // idle life alone runs at ~30 fps; anything that moves for a reason gets every frame
    if (k === 2 || now - lastRender > 30) {
      render();
      fpsWindow.push(now);
      if (fpsWindow.length > 90) fpsWindow = fpsWindow.slice(-90);
      lastRender = now;
    }
    if (k > 0 && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (raf || manual || disposed || !visible || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const onVis = () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else kick();
  };
  document.addEventListener("visibilitychange", onVis);

  // ---- input: drag to orbit a little ------------------------------------------------------------------------------------------
  let drag: { x: number; y: number; id: number } | null = null;
  const band = (v: number, lim: number) => {
    const a = Math.abs(v);
    return a <= lim ? v : Math.sign(v) * (lim + (1 - Math.exp(-(a - lim) / 8)) * 4);
  };
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    orbit.dragging = true;
    orbit.rawYaw = orbit.yaw;
    orbit.rawPitch = orbit.pitch;
    canvas.setPointerCapture?.(e.pointerId);
    kick();
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    orbit.rawYaw -= (e.clientX - drag.x) * (24 / Math.max(300, W));
    orbit.rawPitch += e.pointerType === "touch" ? 0 : (e.clientY - drag.y) * (12 / Math.max(240, H));
    drag.x = e.clientX;
    drag.y = e.clientY;
    orbit.yaw = band(orbit.rawYaw, 10);
    orbit.pitch = band(orbit.rawPitch, 5);
    kick();
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    orbit.dragging = false;
    orbit.sy.x = orbit.yaw;
    orbit.sy.v = 0;
    orbit.sy.set(0);
    orbit.sp.x = orbit.pitch;
    orbit.sp.v = 0;
    orbit.sp.set(0);
    kick();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  const ro = new ResizeObserver(() => {
    const s = size();
    if (s.w === W && s.h === H) return;
    W = s.w;
    H = s.h;
    renderer.setSize(W, H, false);
    post.setSize(W, H);
    fitCentred();
    if (!raf) {
      paperUniforms();
      render();
    }
    kick();
  });
  ro.observe(host);

  fitCentred();

  // ---- first state, first frame ---------------------------------------------------------------------------------------------
  applyMoodNow(MOODS[state.mood]);
  setPanes(true);
  setDoses(true);
  planSpirit(state.spirit, true);
  for (const f of flaps) f.reset(0);
  tick(0);
  host.appendChild(canvas);
  renderer.compile(scene, camera);
  render();
  opts.onReady?.();

  function startRise() {
    risen = false;
    riseT = 0;
    for (const { flap, delay } of riseList) flap.set(1, delay);
    riseDoses(1.15);
  }
  /** Once everything stands, the spirit takes its pose (sits on the stool, lifts the lantern). */
  function riseDone() {
    if (risen) return;
    risen = true;
    const S = SPOTS[sp.spot];
    sp.sitTo = S.sit;
    sp.liftTo = sp.spot === "door" && state.mood === "alert" ? 1 : 0;
  }

  const handle: DioramaHandle = {
    canvas,
    setState(next, immediate = false) {
      const prev = state;
      state = next;
      if (immediate) {
        applyMoodNow(MOODS[next.mood]);
        moodTo = MOODS[next.mood];
        moodMoving = false;
      } else if (prev.mood !== next.mood) {
        moodTo = MOODS[next.mood];
        moodMoving = true;
      }
      setPanes(immediate);
      setDoses(immediate);
      if (immediate) planSpirit(next.spirit, true);
      else planSpirit(next.spirit, false);
      if (immediate && !raf) {
        tick(0);
        render();
      }
      kick();
    },
    setHaunt(h) {
      haunt = h;
      kick();
    },
    rise() {
      if (riseT >= 0) return;
      startRise();
      kick();
    },
    setVisible(v) {
      visible = v;
      if (v) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry?.dispose();
      });
      for (const m of owned) m.dispose();
      for (const t of ownedTex) t.dispose();
      life.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      lights.key.shadow.map?.dispose();
      post.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      users--;
      if (users <= 0) {
        users = 0;
        releaseShared();
      }
    },
    debug: {
      restart() {
        manual = true;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        time = 0;
        risen = false;
        riseT = -1;
        for (const f of flaps) f.reset(0);
        setDoses(true);
        planSpirit(state.spirit, true);
        applyMoodNow(MOODS[state.mood]);
        moodMoving = false;
        setPanes(true);
        life.reset(target);
        orbit.yaw = orbit.pitch = 0;
        orbit.sy.reset(0);
        orbit.sp.reset(0);
        startRise();
        tick(0);
        render();
      },
      step(sec) {
        manual = true;
        const n = Math.round(sec * 60);
        for (let i = 0; i < n; i++) tick(1 / 60);
        render();
      },
      settle(sec = 3.5) {
        handle.debug.restart();
        handle.debug.step(sec);
      },
      stats() {
        let cards = 0,
          tris = 0;
        scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.userData.card) {
            cards++;
            tris += (m.geometry.index?.count ?? 0) / 3;
          }
        });
        const fps = fpsWindow.length > 10 ? (1000 * (fpsWindow.length - 1)) / (fpsWindow[fpsWindow.length - 1] - fpsWindow[0]) : 0;
        return { cards, tris: Math.round(tris), prints: printCache.size, printScale: PRINT, frames, fps: Math.round(fps), calls: renderer.info.render.calls, dist: Math.round(view.dist) };
      },
    },
  };
  return handle;
}

// ---------------------------------------------------------------------------------------------------------------------
// mood maths
// ---------------------------------------------------------------------------------------------------------------------

interface MoodCur {
  keyC: THREE.Color;
  ki: number;
  dirV: THREE.Vector3;
  fillC: THREE.Color;
  fi: number;
  skyC: THREE.Color;
  skyGC: THREE.Color;
  si: number;
  leakC: THREE.Color;
  wrap: number;
  lamp: number;
  sconce: number;
  pane: number;
  oven: number;
  eyes: number;
  bgC: THREE.Color;
  vigC: THREE.Color;
  shTintC: THREE.Color;
  hazeC: THREE.Color;
  aoC: THREE.Color;
  post: { exposure: number; contrast: number; saturation: number; tint: [number, number, number]; vignette: number; shadowLift: number };
}
function cloneMood(m: MoodSet): MoodCur {
  const c: MoodCur = {
    keyC: new THREE.Color(),
    ki: 0,
    dirV: new THREE.Vector3(),
    fillC: new THREE.Color(),
    fi: 0,
    skyC: new THREE.Color(),
    skyGC: new THREE.Color(),
    si: 0,
    leakC: new THREE.Color(),
    wrap: 0,
    lamp: 0,
    sconce: 0,
    pane: 0,
    oven: 0,
    eyes: 0,
    bgC: new THREE.Color(),
    vigC: new THREE.Color(),
    shTintC: new THREE.Color(),
    hazeC: new THREE.Color(),
    aoC: new THREE.Color(),
    post: { exposure: 0, contrast: 0, saturation: 0, tint: [1, 1, 1], vignette: 0, shadowLift: 0 },
  };
  copyMood(c, m);
  return c;
}
function copyMood(c: MoodCur, m: MoodSet) {
  c.keyC.set(m.key);
  c.ki = m.ki;
  c.dirV.set(...m.dir).normalize();
  c.fillC.set(m.fill);
  c.fi = m.fi;
  c.skyC.set(m.sky);
  c.skyGC.set(m.skyG);
  c.si = m.si;
  c.leakC.set(m.leak);
  c.wrap = m.wrap;
  c.lamp = m.lamp;
  c.sconce = m.sconce;
  c.pane = m.pane;
  c.oven = m.oven;
  c.eyes = m.eyes;
  c.bgC.set(m.bg);
  c.vigC.set(m.post.vignetteColor);
  c.shTintC.set(m.post.shadowTint);
  c.hazeC.set(m.post.haze);
  c.aoC.set(m.post.aoTint);
  c.post = { exposure: m.post.exposure, contrast: m.post.contrast, saturation: m.post.saturation, tint: [...m.post.tint], vignette: m.post.vignette, shadowLift: m.post.shadowLift };
}
const _t = new THREE.Color();
const _dv = new THREE.Vector3();
/** Move c toward m by k; returns whether it is still moving. */
function lerpMood(c: MoodCur, m: MoodSet, k: number): boolean {
  let d = 0;
  const col = (a: THREE.Color, hex: string) => {
    _t.set(hex);
    d = Math.max(d, colorDist(a, _t));
    a.lerp(_t, k);
  };
  const num = <T extends keyof MoodCur>(key: T, v: number) => {
    const cur = c[key] as unknown as number;
    d = Math.max(d, Math.abs(cur - v) / Math.max(1, Math.abs(v)));
    (c as unknown as Record<string, number>)[key as string] = cur + (v - cur) * k;
  };
  col(c.keyC, m.key);
  num("ki", m.ki);
  _dv.set(...m.dir).normalize();
  d = Math.max(d, c.dirV.distanceTo(_dv));
  c.dirV.lerp(_dv, k).normalize();
  col(c.fillC, m.fill);
  num("fi", m.fi);
  col(c.skyC, m.sky);
  col(c.skyGC, m.skyG);
  num("si", m.si);
  col(c.leakC, m.leak);
  num("wrap", m.wrap);
  num("lamp", m.lamp);
  num("sconce", m.sconce);
  num("pane", m.pane);
  num("oven", m.oven);
  num("eyes", m.eyes);
  col(c.bgC, m.bg);
  col(c.vigC, m.post.vignetteColor);
  col(c.shTintC, m.post.shadowTint);
  col(c.hazeC, m.post.haze);
  col(c.aoC, m.post.aoTint);
  const p = c.post;
  for (const key of ["exposure", "contrast", "saturation", "vignette", "shadowLift"] as const) {
    d = Math.max(d, Math.abs(p[key] - m.post[key]));
    p[key] += (m.post[key] - p[key]) * k;
  }
  for (let i = 0; i < 3; i++) {
    d = Math.max(d, Math.abs(p.tint[i] - m.post.tint[i]));
    p.tint[i] += (m.post.tint[i] - p.tint[i]) * k;
  }
  if (d < 0.002) {
    copyMood(c, m);
    return false;
  }
  return true;
}
function colorDist(a: THREE.Color, b: THREE.Color) {
  return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
}
function bezier(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) {
  const mt = 1 - t;
  return out.set(mt * mt * a.x + 2 * mt * t * c.x + t * t * b.x, 0, mt * mt * a.z + 2 * mt * t * c.z + t * t * b.z);
}
function bezierLen(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3) {
  let L = 0;
  const p = a.clone(),
    q = new THREE.Vector3();
  for (let i = 1; i <= 20; i++) {
    bezier(a, c, b, i / 20, q);
    L += p.distanceTo(q);
    p.copy(q);
  }
  return L;
}
