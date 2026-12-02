// Trail visuals for the It Follows design mockup. Dependency-free ES module.

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let max = -1, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let d;
      if (len2 === 0) d = Math.hypot(px - ax, py - ay);
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      }
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

export function routeGlyph(coords, { size = 48, stroke = 2, color = "currentColor", pad = 4, label = "" } = {}) {
  const meanLat = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  const k = Math.cos(rad(meanLat));
  const proj = coords.map(([lon, lat]) => [lon * k, -lat]);
  const xs = proj.map((p) => p[0]), ys = proj.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = maxX - minX, h = maxY - minY;
  const inner = size - 2 * pad;
  const scale = Math.max(w, h) > 0 ? inner / Math.max(w, h) : 1;
  const ox = pad + (inner - w * scale) / 2;
  const oy = pad + (inner - h * scale) / 2;
  const scaled = proj.map(([x, y]) => [(x - minX) * scale + ox, (y - minY) * scale + oy]);
  // Tolerance 0.6px; very straight routes get it halved until the shape keeps 8 points.
  let tol = 0.6;
  let pts = simplify(scaled, tol);
  while (pts.length < Math.min(8, scaled.length) && tol > 0.001) pts = simplify(scaled, (tol /= 2));
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}">` +
    `<path d="${d}" fill="none" stroke="${esc(color)}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );
}

export function routeLength(coords) {
  let m = 0;
  for (let i = 1; i < coords.length; i++) {
    const [lo1, la1] = coords[i - 1], [lo2, la2] = coords[i];
    const dLa = rad(la2 - la1), dLo = rad(lo2 - lo1);
    const a = Math.sin(dLa / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dLo / 2) ** 2;
    m += 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  return m;
}

export function unrollTrail(walks, { width, gap = 6 } = {}) {
  const n = walks.length;
  const total = walks.reduce((s, w) => s + w.metres, 0);
  const avail = width - gap * Math.max(0, n - 1);
  let x = 0;
  return walks.map((w) => {
    const sw = total > 0 ? (w.metres / total) * avail : avail / n;
    const seg = { ...w, x, w: sw };
    x += sw + gap;
    return seg;
  });
}

export function positionAt(segments, metresFromStart) {
  if (!segments.length) return { x: 0, segmentIndex: -1, t: 0 };
  let left = Math.max(0, metresFromStart);
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (left <= s.metres || i === segments.length - 1) {
      const t = s.metres > 0 ? Math.min(1, left / s.metres) : 0;
      return { x: s.x + t * s.w, segmentIndex: i, t };
    }
    left -= s.metres;
  }
}
