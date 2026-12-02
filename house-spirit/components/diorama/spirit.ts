/**
 * The house spirit as a small 3D paper model (papercraft mechanisms.md section 12): ~11 cards, every part a card in
 * its own layer so nothing cuts through anything while it walks.
 *
 *   front cloak + hood (two ear points)   z 0        the silhouette, the dark face opening
 *   capelet over the shoulders            z +0.07    a scalloped layer with the brass clasp
 *   two eyes                              z +0.05    warm emissive almonds in the face opening (the machine's eyes)
 *   profile card                          behind     the cloak's side view, wholly behind the front card
 *   two sleeves with mittens              z +0.2     on shoulder pivots, swinging opposite the feet
 *   two boots                             z +0.12    under the hem on ankle pivots, stepping with the distance walked
 *   a lantern                             in the right mitten, lifted in the alert pose (its own warm light)
 *
 * The model faces +z. The scene moves `root` (position, heading), lifts `rig` (hop, sitting height, lean), and turns
 * the limb pivots; nothing is ever scaled.
 */
import * as THREE from "three";
import type { Paint, Pt } from "@/lib/papercraft/paperkit-2d.js";
import * as K from "./prints";

export type CardFn = (key: string, pts: Pt[], paint: Paint, opts?: { thickness?: number; own?: boolean; edge?: number; ppu?: number }) => THREE.Mesh;

export interface SpiritModel {
  root: THREE.Group;
  rise: THREE.Group;
  rig: THREE.Group;
  sleeveL: THREE.Group;
  sleeveR: THREE.Group;
  footL: THREE.Group;
  footR: THREE.Group;
  lantern: THREE.Group;
  lanternLight: THREE.PointLight;
  eyes: THREE.MeshLambertMaterial[];
  lanternGlass: THREE.MeshLambertMaterial;
  height: number;
}

export function buildSpirit(card: CardFn): SpiritModel {
  const T = 0.06;
  const root = new THREE.Group();
  root.name = "spirit";
  const rise = new THREE.Group(); // the page hinge: lies back flat, rises with the paper spring
  root.add(rise);
  const rig = new THREE.Group(); // hop, sitting height and lean
  rise.add(rig);

  const front = card("sp-cloak", K.cloakShape(), K.cloakPaint, { thickness: T, ppu: 90, edge: 0.04 });
  front.name = "spirit cloak";
  rig.add(front);

  const capelet = card("sp-capelet", capeletShape(), capeletPaint, { thickness: T, ppu: 90, edge: 0.035 });
  capelet.position.set(0, 0, 0.075);
  capelet.name = "spirit capelet";
  rig.add(capelet);

  const profile = card("sp-profile", K.cloakProfileShape(), K.cloakProfilePaint, { thickness: T, ppu: 70, edge: 0.04 });
  profile.rotation.y = -Math.PI / 2; // its outline's x runs back along -z, wholly behind the front card
  profile.position.set(0, 0, -0.075);
  profile.name = "spirit profile";
  rig.add(profile);

  const eyes: THREE.MeshLambertMaterial[] = [];
  for (const x of [-0.13, 0.13]) {
    const e = card("sp-eye", K.eyeShape(), K.eyePaint, { thickness: 0.03, ppu: 160, edge: 0.012, own: true });
    e.position.set(x, 2.18, 0.045);
    e.castShadow = false;
    e.name = "spirit eye";
    rig.add(e);
    eyes.push((e.material as THREE.MeshLambertMaterial[])[0]);
  }

  const sleeve = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.64, 1.8, 0.2);
    const m = card("sp-sleeve", K.sleeveShape(), K.sleevePaint, { thickness: T, ppu: 110, edge: 0.03 });
    m.name = "spirit sleeve";
    pivot.add(m);
    rig.add(pivot);
    return pivot;
  };
  const sleeveL = sleeve(-1),
    sleeveR = sleeve(1);

  const foot = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.27, 0.4, 0.13);
    const m = card("sp-foot", K.footShape(), K.footPaint, { thickness: T, ppu: 120, edge: 0.025 });
    m.position.y = -0.4;
    m.name = "spirit boot";
    pivot.add(m);
    rig.add(pivot);
    return pivot;
  };
  const footL = foot(-1),
    footR = foot(1);

  // the lantern hangs from the right mitten; the scene counter-turns it so it always hangs plumb
  const lantern = new THREE.Group();
  lantern.position.set(0.02, -0.92, 0.04);
  const bail = card("sp-bail", bailShape(), (P) => P.fill(K.C.iron), { thickness: 0.03, ppu: 120, edge: 0.0 });
  bail.position.y = -0.22;
  lantern.add(bail);
  const body = card("sp-lantern", K.lanternShape(), K.lanternPaint, { thickness: T, ppu: 120, edge: 0.025, own: true });
  body.position.y = -1.0;
  body.name = "spirit lantern";
  lantern.add(body);
  const lanternGlass = (body.material as THREE.MeshLambertMaterial[])[0];
  const lanternLight = new THREE.PointLight("#ffb060", 0, 9, 1.2);
  lanternLight.position.set(0, -0.68, 0.25);
  lantern.add(lanternLight);
  lantern.visible = false;
  sleeveR.add(lantern);

  return { root, rise, rig, sleeveL, sleeveR, footL, footR, lantern, lanternLight, eyes, lanternGlass, height: 3 };
}

function capeletShape(): Pt[] {
  // a short cape over the shoulders, its hem cut in five scallops
  const pts: Pt[] = [];
  const n = 5,
    w = 0.74,
    yb = 1.42;
  for (let i = 0; i <= n * 6; i++) {
    const t = i / (n * 6);
    pts.push([-w + 2 * w * t, yb + 0.09 * (1 - Math.abs(Math.sin(t * n * Math.PI)))]);
  }
  pts.push([w, yb + 0.12], [0.6, 1.86], [0.4, 2.02], [0.2, 2.06], [-0.2, 2.06], [-0.4, 2.02], [-0.6, 1.86], [-w, yb + 0.12]);
  return pts;
}
const capeletPaint: Paint = (P) => {
  P.gradient(K.C.cloak, K.C.cloakLt);
  P.felt(0.5);
  P.layer(
    (g) => {
      g.fillStyle = K.C.ochre;
      for (let i = 0; i < 5; i++) {
        const x = -0.6 + i * 0.3;
        g.beginPath();
        g.arc(x, 1.58, 0.06, 0, Math.PI * 2);
        g.fill();
      }
    },
    K.C.ochre,
    { depth: 0.5 },
  );
  P.layer(
    (g) => {
      g.fillStyle = K.C.ochre;
      g.beginPath();
      g.arc(0, 1.9, 0.11, 0, Math.PI * 2);
      g.fill();
    },
    K.C.ochre,
    { depth: 1 },
  );
  P.draw((g) => {
    g.fillStyle = K.C.red;
    g.beginPath();
    g.arc(0, 1.9, 0.045, 0, Math.PI * 2);
    g.fill();
  });
};
function bailShape(): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (i / 10);
    pts.push([Math.cos(a) * 0.16, Math.sin(a) * 0.2]);
  }
  for (let i = 10; i >= 0; i--) {
    const a = Math.PI * (i / 10);
    pts.push([Math.cos(a) * 0.12, Math.sin(a) * 0.16]);
  }
  return pts;
}
