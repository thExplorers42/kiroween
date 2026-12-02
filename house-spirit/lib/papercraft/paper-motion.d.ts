// Loose declarations for paper-motion.js (written for this project; the kit itself is untyped JS).
/* eslint-disable @typescript-eslint/no-explicit-any */
export function smootherstep(e0: number, e1: number, x: number): number;
export class Spring {
  constructor(opts?: { value?: number; hz?: number; zeta?: number });
  x: number; v: number; target: number; hz: number; zeta: number;
  step(dt: number): number;
  set(target: number): void;
  reset(x?: number): this;
  readonly p: number;
  readonly settled: boolean;
}
export class FlapSpring {
  constructor(opts?: { p?: number; size?: number; jitter?: number; quiverJitter?: number });
  p: number; v: number; target: number; atRest: boolean;
  reset(p?: number): this;
  set(target: number): void;
  step(dt: number): number;
}
export function windSway(t: number, x: number, z: number, opts?: Record<string, any>): number;
export class FixedClock { constructor(h?: number, maxSteps?: number); time: number; advance(dt: number, update: (h: number, t: number) => void): number }
export class WalkField { constructor(opts?: Record<string, any>); [k: string]: any }
export function glideSchedule(opts?: Record<string, any>): any;
export function polarCameraPos(opts?: Record<string, any>): any;
export function checkContinuity(fn: any, opts?: Record<string, any>): any;
