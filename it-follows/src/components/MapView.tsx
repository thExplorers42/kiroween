/// <reference types="geojson" />
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, LngLatBoundsLike } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { loadStyle } from '../lib/mapStyle';
import { sliceTrail, type Trail, type TrailPoint } from '../lib/follower';
import type { Pt } from '../lib/types';
import { EdgeVignette, type Vignette } from './EdgeVignette';

export type Focus = { kind: 'all' | 'it' | 'you' | 'walk'; walkIndex?: number; n: number };

interface Props {
  trail: Trail;
  itDist: number;
  itPoint: TrailPoint | null;
  youPoint: [number, number] | null;
  livePoints: Pt[] | null;
  caught: boolean;
  calm: boolean;
  motionOff: boolean;
  vignette: Vignette;
  focus: Focus;
  /** Where to look before there are any walks: your position if allowed, else a guess from the time zone. */
  fallback: { center: [number, number]; exact: boolean } | null;
  /** Extra room at the top of the map for an overlaid card (desktop alert). */
  topInset?: number;
  onReady?: () => void;
}

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

function lines(coords: [number, number][][]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: coords.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } })),
  };
}

export function MapView(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const itMarker = useRef<maplibregl.Marker | null>(null);
  const youMarker = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumped when the map's box changes size a lot (rotation, window resize), so the camera refits.
  const [boxN, setBoxN] = useState(0);
  const props = useRef(p);
  props.current = p;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let style;
      try {
        style = await loadStyle();
      } catch {
        if (!cancelled) setFailed(true);
        return;
      }
      if (cancelled || !el.current) return;
      const m = new maplibregl.Map({
        container: el.current,
        style,
        center: props.current.fallback?.center ?? [0, 30],
        zoom: props.current.fallback ? (props.current.fallback.exact ? 14.5 : 12) : 1.4,
        interactive: window.matchMedia('(pointer: fine)').matches,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        fadeDuration: 0,
      });
      m.touchZoomRotate?.disableRotation();
      map.current = m;
      if (import.meta.env.DEV) (window as unknown as { __map: unknown }).__map = m;
      m.on('error', () => {});
      // The dark style drops the sprite's patterns: fill any it still asks for with nothing.
      m.on('styleimagemissing', (e: { id: string }) => {
        if (!m.hasImage(e.id)) m.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
      });
      m.on('load', () => {
        m.addSource('covered', { type: 'geojson', data: EMPTY });
        m.addSource('live', { type: 'geojson', data: EMPTY });
        m.addSource('lead', { type: 'geojson', data: EMPTY });
        const before = m.getLayer('highway_name_other') ? 'highway_name_other' : undefined;
        const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
        const w = (a: number, b: number) => ['interpolate', ['linear'], ['zoom'], 11, a, 16, b] as never;
        // Where It has already walked: a quiet dashed line.
        m.addLayer({ id: 'covered', type: 'line', source: 'covered', layout: round, paint: { 'line-color': '#6b6255', 'line-width': w(1.6, 3), 'line-dasharray': [1.2, 1.6] } }, before);
        // Still ahead of It: your lead, the brightest line on the map.
        m.addLayer({ id: 'lead', type: 'line', source: 'lead', layout: round, paint: { 'line-color': '#f6f1e7', 'line-width': w(2.6, 5) } }, before);
        // The walk you are on now.
        m.addLayer({ id: 'live', type: 'line', source: 'live', layout: round, paint: { 'line-color': '#c8ff4d', 'line-width': w(3, 5.5) } });
        const itEl = document.createElement('div');
        itEl.className = 'it-marker';
        itEl.innerHTML = '<span class="it-blob"></span><span class="it-ring"></span>';
        itEl.setAttribute('aria-label', 'It');
        itMarker.current = new maplibregl.Marker({ element: itEl });
        const youEl = document.createElement('div');
        youEl.className = 'you-marker';
        youEl.setAttribute('aria-label', 'You');
        youMarker.current = new maplibregl.Marker({ element: youEl });
        setReady(true);
        props.current.onReady?.();
      });
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Its covered trail and markers, every tick.
  const coveredKey = Math.round(p.itDist / 3);
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('covered') as GeoJSONSource).setData(lines(sliceTrail(p.trail, 0, p.itDist)));
    (m.getSource('lead') as GeoJSONSource).setData(lines(sliceTrail(p.trail, p.itDist, p.trail.total)));
  }, [ready, p.trail, coveredKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    if (p.itPoint) itMarker.current!.setLngLat(p.itPoint.lonLat).addTo(m);
    else itMarker.current!.remove();
    const el = itMarker.current!.getElement();
    el.classList.toggle('caught', p.caught);
    el.classList.toggle('calm', p.calm);
    el.classList.toggle('offmap', !!p.itPoint?.offMap);
    const you = p.youPoint ?? (p.fallback?.exact ? p.fallback.center : null);
    if (you) youMarker.current!.setLngLat(you).addTo(m);
    else youMarker.current!.remove();
  }, [ready, p.itPoint?.lonLat[0], p.itPoint?.lonLat[1], p.youPoint?.[0], p.youPoint?.[1], p.caught, p.calm, p.fallback?.exact]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('live') as GeoJSONSource).setData(
      p.livePoints && p.livePoints.length > 1 ? lines([p.livePoints.map((q) => [q[0], q[1]])]) : EMPTY,
    );
  }, [ready, p.livePoints, p.livePoints?.length]);

  useEffect(() => {
    const host = el.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    let last = [host.clientWidth, host.clientHeight];
    let t = 0;
    const ro = new ResizeObserver(() => {
      const now = [host.clientWidth, host.clientHeight];
      if (Math.abs(now[0] - last[0]) < 60 && Math.abs(now[1] - last[1]) < 60) return;
      last = now;
      window.clearTimeout(t);
      t = window.setTimeout(() => setBoxN((n) => n + 1), 200);
    });
    ro.observe(host);
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, []);

  // Camera.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const pad = padding(el.current, props.current.topInset);
    const dur = props.current.motionOff ? 0 : 1200;
    const f = p.focus;
    if (f.kind === 'it' && p.itPoint) m.flyTo({ center: p.itPoint.lonLat, zoom: 16, padding: pad, duration: dur });
    else if (f.kind === 'you' && p.youPoint) m.flyTo({ center: p.youPoint, zoom: 16, padding: pad, duration: dur });
    else {
      const ws = f.kind === 'walk' && f.walkIndex != null ? [p.trail.walks[f.walkIndex]] : p.trail.walks;
      const pts = ws.flatMap((w) => w?.points ?? []);
      if (p.livePoints) pts.push(...p.livePoints);
      if (!pts.length) {
        const fb = props.current.fallback;
        if (fb) m.jumpTo({ center: fb.center, zoom: fb.exact ? 14.5 : 12 });
        return;
      }
      const b = pts.reduce(
        (acc, q) => [Math.min(acc[0], q[0]), Math.min(acc[1], q[1]), Math.max(acc[2], q[0]), Math.max(acc[3], q[1])],
        [Infinity, Infinity, -Infinity, -Infinity],
      );
      m.fitBounds([[b[0], b[1]], [b[2], b[3]]] as LngLatBoundsLike, { padding: pad, duration: dur, maxZoom: 16 });
    }
  }, [ready, p.focus.n, p.fallback?.center[0], p.fallback?.center[1], p.topInset, boxN]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the live walk.
  const liveLast = p.livePoints?.[p.livePoints.length - 1];
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !liveLast) return;
    m.easeTo({ center: [liveLast[0], liveLast[1]], zoom: Math.max(m.getZoom(), 15), duration: props.current.motionOff ? 0 : 600, padding: padding(el.current, props.current.topInset) });
  }, [ready, liveLast?.[0], liveLast?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="map-wrap">
      <div ref={el} className="map" role="img" aria-label="Map of your walks and where It is" />
      {!ready && !failed && <div className="map-loading" aria-hidden="true" />}
      {failed && <div className="map-fallback">The map did not load. Your lead and walks still work.</div>}
      <EdgeVignette {...p.vignette} />
    </div>
  );
}

function padding(host: HTMLElement | null, topInset = 0) {
  const w = host?.clientWidth ?? 390;
  const h = host?.clientHeight ?? 220;
  const base = Math.round(Math.max(20, Math.min(70, Math.min(w, h) * 0.12)));
  return { top: base + topInset, bottom: base, left: base, right: base };
}
