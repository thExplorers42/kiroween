// Which side of the map It is coming from. Pure: no React, no map.

export type Sector = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

const SECTORS: readonly Sector[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const NAMES: Record<Sector, string> = {
  N: 'north',
  NE: 'north-east',
  E: 'east',
  SE: 'south-east',
  S: 'south',
  SW: 'south-west',
  W: 'west',
  NW: 'north-west',
};

/** Compass sector of a bearing in degrees. Any finite value works. Ties at 22.5 degrees round clockwise. NaN gives null. */
export function approachSector(bearingDeg: number): Sector | null {
  if (!Number.isFinite(bearingDeg)) return null;
  const b = ((bearingDeg % 360) + 360) % 360;
  return SECTORS[Math.floor((b + 22.5) / 45) % 8];
}

export function approachText(sector: Sector): string {
  return `It is coming from the ${NAMES[sector]}.`;
}

const ANCHORS: Record<Sector, { x: number; y: number }> = {
  N: { x: 50, y: 0 },
  NE: { x: 100, y: 0 },
  E: { x: 100, y: 50 },
  SE: { x: 100, y: 100 },
  S: { x: 50, y: 100 },
  SW: { x: 0, y: 100 },
  W: { x: 0, y: 50 },
  NW: { x: 0, y: 0 },
};

/** Where on the map box (percent, north at y 0) the dark gradient is centred. */
export function sectorAnchor(sector: Sector): { x: number; y: number } {
  return ANCHORS[sector];
}
