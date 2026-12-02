import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { routeGlyph, routeLength, unrollTrail, positionAt } from "./trail.js";

const routes = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../src/data/edinburgh-routes.json", import.meta.url)), "utf8"),
);
const known = { oldtown: 3742, meadows: 3048, dean: 3734, arthur: 5700, leith: 4550, newtown: 2641, blackford: 4167, canal: 2630 };
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error("FAIL", msg); } };

for (const r of routes) {
  const svg = routeGlyph(r.coords, { label: r.name });
  check(/viewBox="0 0 48 48"/.test(svg), `${r.id} viewBox`);
  check(svg.includes(`aria-label="${r.name}"`) && svg.includes('role="img"'), `${r.id} a11y`);
  const d = /<path d="([^"]+)"/.exec(svg)?.[1] ?? "";
  const n = (d.match(/[ML]/g) || []).length;
  check(n >= 8, `${r.id} glyph points ${n} < 8`);
  const len = routeLength(r.coords);
  const exp = known[r.id];
  check(Math.abs(len - exp) / exp <= 0.15, `${r.id} length ${Math.round(len)} vs ${exp}`);
  console.log(r.id, "points", n, "length", Math.round(len));
}

const walks = routes.map((r, i) => ({ id: r.id, name: r.name, day: i, metres: routeLength(r.coords) }));
for (const [width, gap] of [[390, 6], [1000, 10], [320, 0]]) {
  const segs = unrollTrail(walks, { width, gap });
  const last = segs[segs.length - 1];
  const sum = segs.reduce((s, x) => s + x.w, 0) + gap * (segs.length - 1);
  check(Math.abs(sum - width) <= 0.5, `widths+gaps ${sum} != ${width}`);
  check(Math.abs(last.x + last.w - width) <= 0.5, `last end ${last.x + last.w} != ${width}`);
  const total = walks.reduce((s, w) => s + w.metres, 0);
  check(positionAt(segs, 0).x === 0, "positionAt(0)");
  const end = positionAt(segs, total);
  check(Math.abs(end.x - (last.x + last.w)) < 1e-6 && end.segmentIndex === segs.length - 1 && end.t === 1, "positionAt(total)");
  const mid = positionAt(segs, walks[0].metres + walks[1].metres / 2);
  check(mid.segmentIndex === 1 && Math.abs(mid.t - 0.5) < 1e-9, "positionAt mid");
}

if (fail) { console.error(`${fail} failure(s)`); process.exit(1); }
console.log("ok");
