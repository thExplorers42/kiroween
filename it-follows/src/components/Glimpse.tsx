import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { loadStyle } from '../lib/mapStyle';
import { Noise } from './Noise';

interface Props {
  lonLat: [number, number];
  heading: number;
  street: string | null;
  now: number;
  motionOff: boolean;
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
 * sodium-lit view of the map at Its position. The street is empty. The
 * camera logged motion a few seconds ago. You never see what moved.
 */
export function Glimpse({ lonLat, heading, street, now, motionOff, onClose }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(now);
  // The street fades in only once it has rendered; until then the tape is just signal.
  const [live, setLive] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let m: maplibregl.Map | null = null;
    let dead = false;
    loadStyle()
      .then((style) => {
        if (dead || !el.current) return;
        // A camera does not see street names, and it sees buildings as walls.
        style.layers = style.layers.filter((l) => l.type !== 'symbol' && l.id !== 'building');
        for (const l of style.layers) {
          const paint = ((l as { paint?: Record<string, unknown> }).paint ??= {});
          if (l.type === 'background') paint['background-color'] = '#2b2f2b';
          else if (l.type === 'fill') paint['fill-color'] = l.id === 'water' ? '#171a18' : '#262a26';
          else if (l.type === 'line') paint['line-color'] = l.id.includes('rail') ? '#3a3e3a' : '#7c827b';
        }
        style.layers.push({
          id: 'walls',
          type: 'fill-extrusion',
          source: 'openmaptiles',
          'source-layer': 'building',
          paint: {
            'fill-extrusion-color': '#4d524c',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 1,
          },
        } as never);
        m = new maplibregl.Map({
          container: el.current,
          style,
          center: lonLat,
          zoom: 18.2,
          pitch: 72,
          bearing: (heading + 180) % 360,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
        });
        m.on('error', () => {});
        m.once('idle', () => setLive(true));
        if (!motionOff) m.on('load', () => m?.easeTo({ zoom: 19.1, bearing: (heading + 172) % 360, duration: 7000, easing: (x) => x }));
      })
      .catch(() => {});
    const iv = window.setInterval(() => setT((x) => x + 1000), 1000);
    // Give up after 12 s even if tiles never arrive.
    const close = window.setTimeout(() => setClosing(true), 12000);
    return () => {
      dead = true;
      m?.remove();
      window.clearInterval(iv);
      window.clearTimeout(close);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!live) return;
    const id = window.setTimeout(() => setClosing(true), 6500);
    return () => window.clearTimeout(id);
  }, [live]);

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
        <div ref={el} className={`glimpse-map ${live ? "live" : ""}`} aria-hidden="true" />
        <Noise opacity={0.16} still={motionOff} />
        <div className="scanlines" aria-hidden="true" />
        <div className="glimpse-hud mono" aria-hidden="true">
          <div className="hud-tl"><span className="rec-dot" /> REC</div>
          {!live && <div className="hud-acquire">Acquiring signal</div>}
          <div className="hud-motion">MOTION · 00:00:0{Math.min(9, Math.floor((t - now) / 1000) + 3)} AGO</div>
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
        Motion logged {street ? `on ${street}` : 'on your route'}, seconds ago. Nothing in frame. Tap to close.
      </p>
    </div>
  );
}
