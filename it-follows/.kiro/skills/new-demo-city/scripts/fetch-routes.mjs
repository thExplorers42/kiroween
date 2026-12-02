#!/usr/bin/env node
// Usage: node fetch-routes.mjs routes.txt out.json
// routes.txt lines: id|Name|lon,lat;lon,lat;...
import fs from 'node:fs';
const [inFile, outFile] = process.argv.slice(2);
if (!inFile || !outFile) {
  console.error('usage: fetch-routes.mjs routes.txt out.json');
  process.exit(1);
}
const out = [];
for (const line of fs.readFileSync(inFile, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'))) {
  const [id, name, wps] = line.split('|');
  const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${wps.trim()}?overview=full&geometries=geojson`;
  const r = await fetch(url, { headers: { 'User-Agent': 'it-follows-demo-seed' } });
  const j = await r.json();
  if (!j.routes?.length) throw new Error(`no route for ${id}`);
  const coords = j.routes[0].geometry.coordinates.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
  const dedup = coords.filter((p, i) => i === 0 || p[0] !== coords[i - 1][0] || p[1] !== coords[i - 1][1]);
  out.push({ id, name, coords: dedup });
  console.log(`${id}: ${Math.round(j.routes[0].distance)} m, ${dedup.length} points`);
  await new Promise((res) => setTimeout(res, 1000));
}
fs.writeFileSync(outFile, JSON.stringify(out));
