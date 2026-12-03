import type { StyleSpecification } from 'maplibre-gl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Warm dark for the OpenFreeMap dark style (Trail ribbon look). The streets
 * are quiet board lines; your routes (near white) and you (lime) sit on top.
 */
const P = {
  bg: '#1b1814',
  water: '#121412',
  park: '#1d1c16',
  residential: '#1b1814',
  building: '#221e19',
  path: '#2b2620',
  minor: '#2b2620',
  major: '#3a342b',
  motorway: '#433c31',
  rail: '#2b2620',
  label: '#8d8474',
  labelStrong: '#b6ad9d',
  halo: '#1b1814',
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
    // Patterns (wood, etc.) do not fit the flat look, and the sprite may lack them.
    if (paint['fill-pattern']) {
      delete paint['fill-pattern'];
      paint['fill-color'] = P.park;
    }
    if (l.type === 'background') paint['background-color'] = P.bg;
    else if (id === 'water') paint['fill-color'] = P.water;
    else if (id === 'waterway') paint['line-color'] = P.water;
    else if (id.startsWith('landcover') || id === 'landuse_park') paint['fill-color'] = P.park;
    else if (id === 'landuse_residential') paint['fill-color'] = P.residential;
    else if (id === 'building') {
      paint['fill-color'] = P.building;
      delete paint['fill-outline-color'];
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
      layout['text-letter-spacing'] = 0.06;
      if (layout['icon-image']) layout['icon-image'] = '';
      if (id.includes('oneway')) (l as { layout?: Record<string, unknown> }).layout = { ...(l as { layout?: Record<string, unknown> }).layout, visibility: 'none' };
    }
  }
  return style;
}

