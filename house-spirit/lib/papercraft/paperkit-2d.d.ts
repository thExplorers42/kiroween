// Loose declarations for paperkit-2d.js (written for this project; the kit itself is untyped JS).
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Pt = [number, number];
export type Rng = () => number;
export interface Box { x0: number; y0: number; x1: number; y1: number; w: number; h: number }
export interface PrintApi {
  g: CanvasRenderingContext2D;
  r: Rng;
  box: Box;
  px: number;
  pts: Pt[];
  U: number;
  clip(): void;
  unclip(): void;
  fill(color: string): void;
  gradient(c0: string, c1: string, angle?: number): void;
  innerShade(color: string, opts?: { dx?: number; dy?: number; blurPx?: number; alpha?: number }): void;
  marks(kind: string, opts?: Record<string, any>): void;
  draw(fn: (g: CanvasRenderingContext2D, P: PrintApi) => void): void;
  layer(shape: Path2D | Pt[] | ((g: CanvasRenderingContext2D, P: PrintApi) => void), color?: string, opts?: Record<string, any>): void;
  parts(fn: (g: CanvasRenderingContext2D, ink: (c: string, how?: string) => string) => void, opts?: Record<string, any>): void;
  felt(amount?: number): void;
  glow(fn: (g: CanvasRenderingContext2D, P: PrintApi) => void): void;
  rim(opts?: Record<string, any>): void;
  outline(color: string, opts?: Record<string, any>): void;
  paper(sheet?: any, strength?: number): void;
}
export type Paint = (P: PrintApi) => void;
export function rng(seed?: number): Rng;
export function toRGB(hex: string): [number, number, number];
export function toHex(rgb: number[] | number, g?: number, b?: number): string;
export function mix(a: string, b: string, t: number): string;
export function shade(c: string, k: number): string;
export function rgba(c: string, a: number): string;
export function bbox(pts: Pt[]): Box;
export const shape: {
  rect(w: number, h: number): Pt[];
  mound(r: Rng, opts?: Record<string, any>): Pt[];
  radial(r: Rng, opts?: Record<string, any>): Pt[];
  hill(r: Rng, opts?: Record<string, any>): Pt[];
  waves(r: Rng, opts?: Record<string, any>): Pt[];
  ngon(n?: number, r?: number, opts?: Record<string, any>): Pt[];
  roundedRect(w: number, h: number, r?: number, segs?: number): Pt[];
  cloud(r: any, opts?: Record<string, any>): Pt[];
  fromDrawing(...a: any[]): Pt[];
};
export function validateOutline(pts: Pt[]): { ok: boolean; area: number; selfIntersections: number; issues: string[] };
export function roughen(pts: Pt[], r: Rng, opts?: Record<string, any>): Pt[];
export function tracePath(g: CanvasRenderingContext2D, pts: Pt[]): void;
export function onPrint(fn: ((ms: number, w: number, h: number) => void) | null): void;
export function printCard(pts: Pt[], opts?: Record<string, any>): { canvas: HTMLCanvasElement; box: Box; pxPerUnit: number; mean: string; glow: HTMLCanvasElement | null };
export function fillLeaf(g: CanvasRenderingContext2D, x: number, y: number, L: number, a: number, wf?: number): void;
export function accentsFor(base: string): [string, string];
export function paperSheet(opts?: Record<string, any>): HTMLCanvasElement;
