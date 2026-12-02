// Loose declarations for paperkit-3d.js (written for this project; the kit itself is untyped JS).
/* eslint-disable @typescript-eslint/no-explicit-any */
import type * as THREE from "three";
import type { Pt } from "./paperkit-2d.js";
export { Spring, FlapSpring, windSway, WalkField } from "./paper-motion.js";
export interface PaperTex { sheet: HTMLCanvasElement; map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; unitsPerTile: number }
export function paperTextures(renderer: THREE.WebGLRenderer, opts?: Record<string, any>): PaperTex;
export const PAPER_LIGHT: { wrap: { value: number }; leak: { value: THREE.Color }; trans: { value: number }; transTint: { value: THREE.Color } };
export function paperMaterial(opts?: Record<string, any>): THREE.MeshLambertMaterial;
export function cloneMaterial<T extends THREE.Material>(m: T): T;
export function edgeColorFor(printColor: string, core?: string): string;
export function setPrintScale(k?: number): void;
export function printScale(): number;
export function makeCard(pts: Pt[], opts?: Record<string, any>): THREE.Mesh;
export function foldSkip(folds: any, box: any): any;
export function cardClips(root: THREE.Object3D, opts?: Record<string, any>): { a: string; b: string; kind: string; depth: number }[];
export interface Hinge {
  group: THREE.Group;
  pivot: THREE.Group;
  spring: any;
  delay: number;
  open: number;
  sway: number;
  onStart: ((h: Hinge) => void) | null;
  set(open: number, delay?: number): void;
  reset(p?: number): void;
  update(dt: number): number;
  readonly p: number;
  [k: string]: any;
}
export function hinge(child: THREE.Object3D, opts?: Record<string, any>): Hinge;
export function crossCard(pts: Pt[], opts?: Record<string, any>): THREE.Group;
export function boxFold(opts?: Record<string, any>): THREE.Group;
export function layeredCard(layers: any[], opts?: Record<string, any>): THREE.Group;
export function fanCard(pts: Pt[], opts?: Record<string, any>): THREE.Group;
export function prismFold(footprint: Pt[], opts?: Record<string, any>): THREE.Group;
export function platform(opts?: Record<string, any>): THREE.Group;
export function enableSoftShadows(light: THREE.DirectionalLight, opts?: Record<string, any>): boolean;
export function paperLights(scene: THREE.Scene, opts?: Record<string, any>): { key: THREE.DirectionalLight; fill: THREE.DirectionalLight; sky: THREE.HemisphereLight };
export function fitShadow(lights: any, center: THREE.Vector3): void;
export const LENS_DEFAULTS: Record<string, any>;
export class PaperPost {
  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts?: Record<string, any>);
  o: Record<string, any>;
  focus: THREE.Vector3;
  view: number;
  bandScale?: number;
  magnify?: number;
  apply(): void;
  setSize(w: number, h: number): void;
  render(time?: number): void;
  dispose(): void;
}
export { rng } from "./paperkit-2d.js";
