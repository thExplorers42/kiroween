import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
// package.json is "type": "module": run the classic script in a vm sandbox.
const require = createRequire(import.meta.url);
const file = require.resolve('./paper-ridge.js');
const sandbox = { module: { exports: {} }, Math };
vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: file });
const PR = sandbox.module.exports;

const O = { x0: 10, x1: 310, baseY: 200, amp: 50 };

test('spans x0..x1 exactly', () => {
  const p = PR.ridgePoints(new Array(300).fill(0.5), O);
  assert.equal(p[0].x, 10);
  assert.equal(p[p.length - 1].x, 310);
});

test('constant at baseline stays on baseY', () => {
  const p = PR.ridgePoints(new Array(300).fill(0.4), { ...O, baseline: 0.4 });
  for (const q of p) assert.ok(Math.abs(q.y - 200) < 1e-9);
});

test('single peak: highest point near it, height within 0.3..1.0 amp', () => {
  const s = new Array(300).fill(0); s[150] = 1;
  const p = PR.ridgePoints(s, O);
  let top = p[0];
  for (const q of p) if (q.y < top.y) top = q;
  assert.ok(Math.abs(top.x - (10 + 150)) <= 3, 'peak x ' + top.x);
  const h = 200 - top.y;
  assert.ok(h >= 0.3 * 50 && h <= 50, 'height ' + h);
});

test('nulls give nullY (default baseY)', () => {
  const p = PR.ridgePoints(new Array(100).fill(null), O);
  for (const q of p) assert.equal(q.y, 200);
  const r = PR.ridgePoints(new Array(100).fill(null), { ...O, nullY: 180 });
  for (const q of r) assert.equal(r[0].y, 180), assert.equal(q.y, 180);
});

test('decimates long windows', () => {
  const p = PR.ridgePoints(Array.from({ length: 900 }, (_, i) => Math.sin(i / 9)), O);
  assert.ok(p.length <= 300 / 1.5 + 2, 'points ' + p.length);
});

test('yAt interpolates and clamps', () => {
  const pts = [{ x: 0, y: 10 }, { x: 10, y: 30 }];
  assert.equal(PR.yAt(pts, 5), 20);
  assert.equal(PR.yAt(pts, -4), 10);
  assert.equal(PR.yAt(pts, 99), 30);
});

test('drawRidge: 3 shadows + layer fills, one edge stroke, no blur or gradients', () => {
  const calls = [], bad = [];
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') bad.push(k);
      return (...a) => { calls.push(k); };
    },
    set(t, k, v) { if (k === 'shadowBlur' && v) bad.push('shadowBlur'); return true; },
  });
  const points = PR.ridgePoints(new Array(100).fill(0.5), O);
  PR.drawRidge(ctx, { points, bottom: 300, fill: '#2a3a5c', edge: '#8fa0c8', shadow: '#0b1230', grain: {} });
  assert.ok(calls.filter(c => c === 'fill').length >= 4);
  assert.equal(calls.filter(c => c === 'stroke').length, 1);
  assert.deepEqual(bad, []);
});

test('makeGrain without a document returns null', () => {
  assert.equal(PR.makeGrain(undefined), null);
  assert.equal(PR.makeGrain({}), null);
});
