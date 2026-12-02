import type { CSSProperties } from 'react';
import { useRef } from 'react';
import { approachText, sectorAnchor, type Sector } from '../lib/approach';

export interface Vignette {
  visible: boolean;
  /** 0..0.85 */
  opacity: number;
  sector: Sector | null;
}

/**
 * Lamps out: black gathers on the edge of the map facing It. Black only, no hue.
 * The same state is said in words for screen readers, and only changes when the
 * side changes.
 */
export function EdgeVignette({ visible, opacity, sector }: Vignette) {
  // Keep the last side while fading out so the dark does not jump across the map.
  const last = useRef<Sector>('N');
  if (sector) last.current = sector;
  const on = visible && sector !== null;
  const { x, y } = sectorAnchor(last.current);
  const style = { opacity: on ? opacity : 0, '--ex': `${x}%`, '--ey': `${y}%` } as CSSProperties;
  return (
    <>
      <div className="map-edge" aria-hidden="true" style={style} data-sector={on ? sector : undefined} />
      <div className="sr-only" role="status">{on && sector ? approachText(sector) : ''}</div>
    </>
  );
}
