import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

/**
 * Street names from the same vector tiles the map draws. One zoom-14 tile
 * covers about 2.4 km, so a lookup costs at most one tile request, often
 * already in the browser or service-worker cache. No geocoding service is
 * called and no coordinates are sent anywhere except as a tile address.
 */
const TILEJSON = 'https://tiles.openfreemap.org/backup_planet';
const Z = 14;

let template: Promise<string> | null = null;
const tiles = new Map<string, Promise<VectorTile | null>>();

function getTemplate() {
  template ??= fetch(TILEJSON)
    .then((r) => r.json())
    .then((j: { tiles: string[] }) => j.tiles[0])
    .catch((e) => {
      template = null;
      throw e;
    });
  return template;
}

function tileFor(lon: number, lat: number) {
  const n = 2 ** Z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  return { x, y };
}

async function loadTile(x: number, y: number): Promise<VectorTile | null> {
  const key = `${x}/${y}`;
  let t = tiles.get(key);
  if (!t) {
    t = getTemplate()
      .then((tpl) => fetch(tpl.replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y))))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((buf) => new VectorTile(new PbfReader(buf)))
      .catch(() => {
        tiles.delete(key);
        return null;
      });
    tiles.set(key, t);
  }
  return t;
}

const ROAD_CLASSES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'path', 'track', 'pedestrian', 'footway', 'living_street']);

/** Nearest named street or path within `maxM` metres, or null. */
export async function streetAt(lonLat: [number, number], maxM = 40): Promise<string | null> {
  const { x, y } = tileFor(lonLat[0], lonLat[1]);
  const tile = await loadTile(x, y);
  const layer = tile?.layers['transportation_name'];
  if (!layer) return null;
  const cos = Math.cos((lonLat[1] * Math.PI) / 180);
  const toXY = (p: number[]) => [(p[0] - lonLat[0]) * 111320 * cos, (p[1] - lonLat[1]) * 110540];
  let best: string | null = null;
  let bestD = maxM;
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i);
    const name = (f.properties['name:latin'] ?? f.properties['name_en'] ?? f.properties.name) as string | undefined;
    if (!name || (f.properties.class && !ROAD_CLASSES.has(String(f.properties.class)))) continue;
    const g = f.toGeoJSON(x, y, Z).geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const line of lines) {
      for (let k = 1; k < line.length; k++) {
        const a = toXY(line[k - 1]);
        const b = toXY(line[k]);
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len = dx * dx + dy * dy;
        const t = len ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / len)) : 0;
        const d = Math.hypot(a[0] + t * dx, a[1] + t * dy);
        if (d < bestD) {
          bestD = d;
          best = name;
        }
      }
    }
  }
  return best;
}
