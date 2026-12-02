import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { loadStyle } from '../lib/mapStyle';
import { Noise } from './Noise';

interface Props {
  lonLat: [number, number];
  heading: number;
  street: string | null;
  now: number;
  onClose: () => void;
}

function tapeTime(t: number) {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  const mon = d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  return { date: `${mon} ${p(d.getDate())} ${d.getFullYear()}`, time: `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` };
}

/**
 * A found-footage frame from the street It is on: an oblique, low,
 * night-vision view of the map at Its position, with tape noise and a
 * figure that is never quite in focus.
 */
export function Glimpse({ lonLat, heading, street, now, onClose }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(now);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let m: maplibregl.Map | null = null;
    let dead = false;
    loadStyle()
      .then((style) => {
        if (dead || !el.current) return;
        // Hide labels: a camera does not see street names.
        style.layers = style.layers.filter((l) => l.type !== 'symbol');
        m = new maplibregl.Map({
          container: el.current,
          style,
          center: lonLat,
          zoom: 18.6,
          pitch: 70,
          bearing: (heading + 180) % 360,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
        });
        m.on('error', () => {});
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduce) m.on('load', () => m?.easeTo({ zoom: 19.1, bearing: (heading + 172) % 360, duration: 7000, easing: (x) => x }));
      })
      .catch(() => {});
    const iv = window.setInterval(() => setT((x) => x + 1000), 1000);
    const close = window.setTimeout(() => setClosing(true), 6500);
    return () => {
      dead = true;
      m?.remove();
      window.clearInterval(iv);
      window.clearTimeout(close);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!closing) return;
    const id = window.setTimeout(onClose, 380);
    return () => window.clearTimeout(id);
  }, [closing, onClose]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setClosing(true);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const tt = tapeTime(t);
  const cam = `CAM ${String(Math.abs(Math.round(lonLat[0] * 1000 + lonLat[1] * 1000)) % 97).padStart(2, '0')}`;
  return (
    <div
      className={`glimpse ${closing ? 'out' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Footage from ${street ?? 'the street It is on'}`}
      onClick={() => setClosing(true)}
    >
      <div className="glimpse-frame">
        <div ref={el} className="glimpse-map" aria-hidden="true" />
        <div className="glimpse-figure" aria-hidden="true">
          <svg viewBox="0 0 40 120" preserveAspectRatio="xMidYMax meet">
            <defs>
              <filter id="gfblur"><feGaussianBlur stdDeviation="2.6" /></filter>
            </defs>
            <g filter="url(#gfblur)" fill="#020302">
              <ellipse cx="20" cy="13" rx="5.5" ry="7" />
              <path d="M13 22 Q20 18 27 22 L29 70 Q28 74 26 74 L25 118 L22 118 L20 78 L18 118 L15 118 L14 74 Q12 74 11 70 Z" />
              <path d="M12 25 L8 66 L10 67 L15 30 Z" />
              <path d="M28 25 L32 66 L30 67 L25 30 Z" />
            </g>
          </svg>
        </div>
        <Noise opacity={0.16} />
        <div className="scanlines" aria-hidden="true" />
        <div className="glimpse-hud mono" aria-hidden="true">
          <div className="hud-tl"><span className="rec-dot" /> REC</div>
          <div className="hud-tr">{cam}</div>
          <div className="hud-bl">
            {street ? street.toUpperCase() : 'UNKNOWN STREET'}
            <br />
            {lonLat[1].toFixed(4)} N {Math.abs(lonLat[0]).toFixed(4)} {lonLat[0] < 0 ? 'W' : 'E'}
          </div>
          <div className="hud-br">
            {tt.date}
            <br />
            {tt.time}
          </div>
        </div>
      </div>
      <p className="glimpse-caption">
        Seen {street ? `on ${street}` : 'on your route'}, just now. Tap to close.
      </p>
    </div>
  );
}
