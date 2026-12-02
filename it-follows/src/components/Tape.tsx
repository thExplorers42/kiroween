import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource } from 'maplibre-gl';
import { loadStyle } from '../lib/mapStyle';
import { pointAt, simulate, sliceTrail, userDistanceAt, type Trail } from '../lib/follower';
import type { Origin, Stall } from '../lib/types';
import { fmtDist } from '../lib/stats';
import { Noise } from './Noise';

interface Props {
  trail: Trail;
  stalls: Stall[];
  pace: number;
  origin?: Origin;
  now: number;
  calm: boolean;
  motionOff: boolean;
  onClose: () => void;
}

const DURATION = 22_000;
const N = 240;

interface Sample { t: number; you: number; it: number; lead: number; caught: boolean }

/** The week replayed: your walks appear, It walks them after you. */
export function Tape({ trail, stalls, pace, origin, now, calm, motionOff, onClose }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(true);
  const reduce = motionOff;

  const from = Math.max(now - 7 * 86_400_000, trail.walks[0]?.start ?? now);
  const samples: Sample[] = useMemo(() => {
    const out: Sample[] = [];
    for (let i = 0; i <= N; i++) {
      const t = from + ((now - from) * i) / N;
      const s = simulate(trail, stalls, pace, t, origin);
      out.push({ t, you: userDistanceAt(trail, t), it: s.itDist, lead: s.lead, caught: s.caught });
    }
    return out;
  }, [trail, stalls, pace, origin, now, from]);

  const summary = useMemo(() => {
    const first = samples[0];
    const last = samples[samples.length - 1];
    let closest = samples.find((s) => s.t > (trail.walks[0]?.end ?? 0)) ?? last;
    let catches = 0;
    for (let i = 1; i < samples.length; i++) {
      const s = samples[i];
      if (s.t > (trail.walks[0]?.end ?? 0) && s.lead < closest.lead) closest = s;
      if (s.caught && !samples[i - 1].caught) catches++;
    }
    return { walked: last.you - first.you, itWalked: last.it - first.it, closest, catches };
  }, [samples, trail]);

  useEffect(() => {
    let dead = false;
    loadStyle()
      .then((style) => {
        if (dead || !el.current) return;
        const m = new maplibregl.Map({ container: el.current, style, center: [-3.19, 55.95], zoom: 12, interactive: false, attributionControl: false, fadeDuration: 0 });
        map.current = m;
        m.on('error', () => {});
        m.on('load', () => {
          m.addSource('you', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addSource('it', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'you', type: 'line', source: 'you', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffad2e', 'line-width': 2.4, 'line-opacity': 0.95 } });
          m.addLayer({ id: 'it-glow', type: 'line', source: 'it', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#060402', 'line-width': 9 } });
          m.addLayer({ id: 'it', type: 'line', source: 'it', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c7cdd1', 'line-width': 1.2, 'line-opacity': 0.6, 'line-dasharray': [0.5, 2.5] } });
          const pts = trail.walks.flatMap((w) => w.points);
          if (pts.length) {
            const b = pts.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [180, 90, -180, -90]);
            m.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 40, duration: 0 });
          }
          const e = document.createElement('div');
          e.className = 'it-marker small';
          e.innerHTML = '<span class="it-dark"></span><span class="it-ring"></span><span class="it-core"></span>';
          marker.current = new maplibregl.Marker({ element: e });
          setK((x) => x); // trigger draw
        });
      })
      .catch(() => {});
    return () => {
      dead = true;
      map.current?.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Playback clock.
  useEffect(() => {
    if (reduce) {
      setK(N);
      return;
    }
    if (!playing) return;
    let raf = 0;
    const startK = k >= N ? 0 : k;
    const t0 = performance.now() - (startK / N) * DURATION;
    const loop = (t: number) => {
      const nk = Math.min(N, Math.floor(((t - t0) / DURATION) * N));
      setK(nk);
      if (nk >= N) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, motionOff]); // eslint-disable-line react-hooks/exhaustive-deps

  // Draw frame.
  const s = samples[Math.min(k, N)];
  useEffect(() => {
    const m = map.current;
    if (!m || !m.getSource('you')) return;
    const fc = (lines: [number, number][][]) => ({ type: 'FeatureCollection' as const, features: lines.map((c) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: c } })) });
    // Show walks as they are walked.
    const visible = buildTrailUpTo(trail, s.t);
    (m.getSource('you') as GeoJSONSource).setData(fc(visible));
    (m.getSource('it') as GeoJSONSource).setData(fc(sliceTrail(trail, 0, s.it)));
    const p = pointAt(trail, s.it);
    if (p && s.t >= (trail.walks[0]?.end ?? Infinity)) marker.current?.setLngLat(p.lonLat).addTo(m);
    else marker.current?.remove();
  }, [k, s]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const kd = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [onClose]);

  const maxLead = Math.max(1, ...samples.map((x) => x.lead));
  const path = samples.map((x, i) => `${i ? 'L' : 'M'}${((i / N) * 300).toFixed(1)} ${(58 - (x.lead / maxLead) * 52).toFixed(1)}`).join('');
  const d = new Date(s.t);
  const stamp = `${d.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const done = k >= N;
  const dayTicks = useMemo(() => {
    const out: { x: number; label: string }[] = [];
    const t = new Date(from);
    t.setHours(24, 0, 0, 0);
    for (; t.getTime() < now; t.setDate(t.getDate() + 1)) {
      out.push({ x: ((t.getTime() - from) / (now - from)) * 300, label: t.toLocaleDateString('en-GB', { weekday: 'narrow' }) });
    }
    return out;
  }, [from, now]);

  return (
    <div className="tape" role="dialog" aria-modal="true" aria-labelledby="tape-title">
      <div className="tape-top">
        <h2 id="tape-title">Tape · last 7 days</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close tape">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
        </button>
      </div>
      <div className="tape-screen">
        <div ref={el} className="tape-map" aria-hidden="true" />
        {!calm && <Noise opacity={0.08} still={motionOff} />}
        {!calm && <div className="scanlines" aria-hidden="true" />}
        <div className="glimpse-hud mono" aria-hidden="true">
          <div className="hud-tl">{done ? '■ STOP' : playing ? '▶ PLAY' : '❚❚ PAUSE'}</div>
          <div className="hud-br">{stamp}</div>
          <div className="hud-bl">LEAD {s.caught ? '0 m' : fmtDist(s.lead)}</div>
        </div>
      </div>
      <svg className="tape-chart" viewBox="0 0 300 66" role="img" aria-label="Your lead over the week">
        {dayTicks.map((t) => (
          <g key={t.x}>
            <line x1={t.x} x2={t.x} y1={4} y2={58} className="tick" />
            <text x={t.x + 3} y={64} className="tick-label">{t.label}</text>
          </g>
        ))}
        <path d={path} className="lead-line" />
        <line x1={(k / N) * 300} x2={(k / N) * 300} y1={2} y2={60} className="cursor" />
      </svg>
      <div className="tape-controls">
        <button className="chip" onClick={() => { if (done) setK(0); setPlaying((x) => !x || done); }}>
          {done ? 'Replay' : playing ? 'Pause' : 'Play'}
        </button>
      </div>
      <div className={`tape-summary ${done ? 'show' : ''}`}>
        <div><p className="tile-label">You walked</p><p className="tile-num">{fmtDist(summary.walked)}</p></div>
        <div><p className="tile-label">It walked</p><p className="tile-num accent-it">{fmtDist(summary.itWalked)}</p></div>
        <div><p className="tile-label">Closest call</p><p className="tile-num">{summary.closest.lead < 1 ? '0 m' : fmtDist(summary.closest.lead)}</p><p className="tile-sub">{summary.closest.lead < 1 ? 'Caught on ' : ''}{new Date(summary.closest.t).toLocaleDateString('en-GB', { weekday: 'long' })}</p></div>
        <div><p className="tile-label">Times caught</p><p className="tile-num">{summary.catches}</p></div>
      </div>
    </div>
  );
}

/** Your walks up to time t: finished walks whole, the walk in progress up to t. */
function buildTrailUpTo(trail: Trail, t: number): [number, number][][] {
  const out: [number, number][][] = [];
  for (const w of trail.walks) {
    if (w.start > t || w.points.length < 2) continue;
    const pts = w.end <= t ? w.points : w.points.filter((p) => p[2] <= t);
    if (pts.length > 1) out.push(pts.map((p) => [p[0], p[1]]));
  }
  return out;
}

