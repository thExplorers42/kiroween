// Loose declarations for paper-life.js (written for this project; the kit itself is untyped JS).
/* eslint-disable @typescript-eslint/no-explicit-any */
import type * as THREE from "three";
export const cuts: Record<string, () => [number, number][]>;
export interface Life {
  group: THREE.Group;
  fallers(opts?: Record<string, any>): any;
  motes(opts?: Record<string, any>): any;
  flyers(opts?: Record<string, any>): any;
  flock(opts?: Record<string, any>): any;
  puffs(opts?: Record<string, any>): any;
  mist(opts?: Record<string, any>): any;
  cloudShadows(opts?: Record<string, any>): any;
  bursts(opts?: Record<string, any>): any;
  critter(node: THREE.Object3D, opts?: Record<string, any>): any;
  update(dt: number, at?: THREE.Vector3 | null): void;
  reset(at?: THREE.Vector3 | null): void;
  setNight(k: number): void;
  readonly time: number;
}
export function createLife(opts: Record<string, any>): Life;
