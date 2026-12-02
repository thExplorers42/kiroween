import type { StyleSpecification } from 'maplibre-gl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Night palette for the OpenFreeMap dark style. Streets stay readable
 * (they are the game board) but sit well below your routes and Its trail.
 */
const P = {
  bg: '#09090a',
  water: '#0b1013',
  park: '#0c100d',
  residential: '#0b0b0c',
  building: '#121214',
  path: '#1e1e21',
  minor: '#1f1f23',
  major: '#2a2a2f',
  motorway: '#303036',
  rail: '#1a1a1d',
  label: '#6d685f',
  labelStrong: '#8f897d',
  halo: '#09090a',
};

let cached: Promise<StyleSpecification> | null = null;

export function loadStyle(): Promise<StyleSpecification> {
  cached ??= fetchStyle().catch((e) => {
    cached = null;
    throw e;
  });
  return cached.then((s) => structuredClone(s));
}

async function fetchStyle(): Promise<StyleSpecification> {
  const res = await fetch(STYLE_URL);
  if (!res.ok) throw new Error(`style ${res.status}`);
  const style = (await res.json()) as StyleSpecification;
  for (const l of style.layers) {
    const id = l.id;
    const paint = ((l as { paint?: Record<string, unknown> }).paint ??= {});
    if (l.type === 'background') paint['background-color'] = P.bg;
    else if (id === 'water') paint['fill-color'] = P.water;
    else if (id === 'waterway') paint['line-color'] = P.water;
    else if (id.startsWith('landcover') || id === 'landuse_park') paint['fill-color'] = P.park;
    else if (id === 'landuse_residential') paint['fill-color'] = P.residential;
    else if (id === 'building') {
      paint['fill-color'] = P.building;
      paint['fill-outline-color'] = '#17171a';
    } else if (l.type === 'line' && id.includes('railway')) paint['line-color'] = P.rail;
    else if (l.type === 'line' && id.includes('motorway')) paint['line-color'] = P.motorway;
    else if (l.type === 'line' && id.includes('major')) paint['line-color'] = P.major;
    else if (l.type === 'line' && (id.includes('minor') || id.includes('pier'))) paint['line-color'] = P.minor;
    else if (l.type === 'line' && id.includes('path')) paint['line-color'] = P.path;
    else if (l.type === 'symbol') {
      paint['text-color'] = id.startsWith('place_city') ? P.labelStrong : P.label;
      paint['text-halo-color'] = P.halo;
      paint['text-halo-width'] = 1.2;
      if (id.includes('oneway')) (l as { layout?: Record<string, unknown> }).layout = { ...(l as { layout?: Record<string, unknown> }).layout, visibility: 'none' };
    }
  }
  return style;
}

