/**
 * A route drawn as a small SVG path, for the ribbon rows and the walk list.
 * Equirectangular projection around the route's mean latitude, fitted into a
 * square, then simplified (Douglas–Peucker) so a 30 px icon stays crisp.
 */
type XY = [number, number];

function simplify(pts: XY[], tol: number): XY[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let max = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (max > tol) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** SVG path data for `coords` ([lon, lat, ...]) fitted in a `size` box with `pad`. Empty string if under 2 points. */
export function glyphPath(coords: readonly (readonly number[])[], size = 32, pad = 3): string {
  if (coords.length < 2) return '';
  const step = Math.max(1, Math.floor(coords.length / 400));
  const src = coords.filter((_, i) => i % step === 0 || i === coords.length - 1);
  const meanLat = src.reduce((s, c) => s + c[1], 0) / src.length;
  const k = Math.cos((meanLat * Math.PI) / 180);
  const proj: XY[] = src.map((c) => [c[0] * k, -c[1]]);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of proj) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const inner = size - 2 * pad;
  const scale = Math.max(w, h) > 0 ? inner / Math.max(w, h) : 1;
  const ox = pad + (inner - w * scale) / 2;
  const oy = pad + (inner - h * scale) / 2;
  const scaled: XY[] = proj.map(([x, y]) => [(x - minX) * scale + ox, (y - minY) * scale + oy]);
  let tol = 0.6;
  let pts = simplify(scaled, tol);
  while (pts.length < Math.min(8, scaled.length) && tol > 0.001) pts = simplify(scaled, (tol /= 2));
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join('');
}
