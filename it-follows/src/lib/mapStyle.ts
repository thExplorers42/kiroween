import type { StyleSpecification } from 'maplibre-gl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Sodium monochrome for the OpenFreeMap dark style: one wavelength, so
 * every street is a shade of amber on black. Streets stay readable (they
 * are the game board) but sit well below your lit routes.
 */
const P = {
  bg: '#0b0803',
  water: '#070502',
  park: '#0d0904',
  residential: '#0c0803',
  building: '#130d05',
  path: '#24180a',
  minor: '#2a1c0a',
  major: '#3a260c',
  motorway: '#442d0e',
  rail: '#1c1307',
  label: '#8a6020',
  labelStrong: '#b07a26',
  halo: '#0b0803',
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
      paint['fill-outline-color'] = '#1c1408';
    } else if (l.type === 'line' && id.includes('railway')) paint['line-color'] = P.rail;
    else if (l.type === 'line' && id.includes('motorway')) paint['line-color'] = P.motorway;
    else if (l.type === 'line' && id.includes('major')) paint['line-color'] = P.major;
    else if (l.type === 'line' && (id.includes('minor') || id.includes('pier'))) paint['line-color'] = P.minor;
    else if (l.type === 'line' && id.includes('path')) paint['line-color'] = P.path;
    else if (l.type === 'symbol') {
      paint['text-color'] = id.startsWith('place_city') ? P.labelStrong : P.label;
      paint['text-halo-color'] = P.halo;
      paint['text-halo-width'] = 1.2;
      const layout = ((l as { layout?: Record<string, unknown> }).layout ??= {});
      layout['text-transform'] = 'uppercase';
      layout['text-letter-spacing'] = 0.12;
      if (id.includes('oneway')) (l as { layout?: Record<string, unknown> }).layout = { ...(l as { layout?: Record<string, unknown> }).layout, visibility: 'none' };
    }
  }
  return style;
}

