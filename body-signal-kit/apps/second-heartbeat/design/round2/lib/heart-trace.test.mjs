import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
// The app's package.json says "type": "module", so require() would treat the classic
// script as ESM and `module` would be undefined. Run it as a classic script instead.
const require = createRequire(import.meta.url);
const file = require.resolve('./heart-trace.js');
const sandbox = { module: { exports: {} }, Math };
vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: file });
const HT = sandbox.module.exports;

test('heartPoint: height 2, bbox centre (0,0), tip at bottom', () => {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, argMaxY = 0;
  for (let i = 0; i < 4000; i++) {
    const th = (i / 4000) * 2 * Math.PI, p = HT.heartPoint(th);
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y);
    if (p.y > y1) { y1 = p.y; argMaxY = th; }
  }
  assert.ok(Math.abs(y1 - y0 - 2) < 1e-3);
  assert.ok(Math.abs((x0 + x1) / 2) < 1e-3 && Math.abs((y0 + y1) / 2) < 1e-3);
  assert.ok(Math.abs(argMaxY - Math.PI) < 0.01);
  assert.ok(HT.heartPoint(Math.PI).y > 0.9);
});

test('outline: closed, even spacing, unit outward normals', () => {
  const n = 720, o = HT.outline(n);
  assert.equal(o.length, n);
  assert.equal(HT.outline(n), o);
  const d = o.map((p, i) => Math.hypot(o[(i + 1) % n].x - p.x, o[(i + 1) % n].y - p.y));
  const mean = d.reduce((a, b) => a + b) / n;
  assert.ok((Math.max(...d) - Math.min(...d)) / mean < 0.02);
  const cx = o.reduce((a, p) => a + p.x, 0) / n, cy = o.reduce((a, p) => a + p.y, 0) / n;
  let out = 0;
  for (const p of o) {
    assert.ok(Math.abs(Math.hypot(p.nx, p.ny) - 1) < 1e-6);
    if (p.nx * (p.x - cx) + p.ny * (p.y - cy) > 0) out++;
  }
  assert.ok(out / n >= 0.98, 'outward ' + out / n);
  assert.ok(o[0].ny < -0.9);
  assert.ok(o[n / 2].ny > 0.9);
  assert.ok(o[10].x > 0, 'clockwise: right lobe first');
});

function fakeCtx() {
  const c = { calls: [], lineWidth: 1, globalAlpha: 1 };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke'])
    c[m] = (...a) => c.calls.push({ m, a, w: c.lineWidth });
  return c;
}

test('drawHeart: pen lift splits runs, null newest returns null', () => {
  const s = Array.from({ length: 100 }, (_, i) => Math.sin(i / 5));
  s[50] = null;
  const ctx = fakeCtx();
  const pen = HT.drawHeart(ctx, { cx: 100, cy: 100, size: 80, samples: s, head: 0.5, color: '#000', width: 2 });
  assert.ok(pen && 'nx' in pen);
  // bleed pass (width 6.4): one path per run -> two moveTo starts
  const bleed = ctx.calls.filter((c) => c.m === 'moveTo' && Math.abs(c.w - 2 * 3.2) < 1e-9);
  assert.equal(bleed.length, 2);
  // no lineTo spans the gap: every lineTo is near its predecessor point
  let prev = null, maxJump = 0;
  for (const c of ctx.calls) {
    if (c.m === 'moveTo') prev = c.a;
    if (c.m === 'lineTo') { if (prev) maxJump = Math.max(maxJump, Math.hypot(c.a[0] - prev[0], c.a[1] - prev[1])); prev = c.a; }
  }
  assert.ok(maxJump < 80 * 0.2, 'jump ' + maxJump);
  s[99] = null;
  assert.equal(HT.drawHeart(fakeCtx(), { cx: 0, cy: 0, size: 50, samples: s, head: 0.5, color: '#000' }), null);
});
