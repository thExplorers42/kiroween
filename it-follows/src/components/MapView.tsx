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
        center: [-3.19, 55.95],
        zoom: 12.5,
        attributionControl: { compact: true },
        // Sodium light: one wavelength.
        dragRotate: false,
        pitchWithRotate: false,
        fadeDuration: 0,
      });
      m.touchZoomRotate.disableRotation();
      map.current = m;
      if (import.meta.env.DEV) (window as unknown as { __map: unknown }).__map = m;
      m.on('error', () => {});
      m.on('load', () => {
        m.addSource('routes', { type: 'geojson', data: EMPTY });
        m.addSource('covered', { type: 'geojson', data: EMPTY });
        m.addSource('live', { type: 'geojson', data: EMPTY });
        m.addSource('lead', { type: 'geojson', data: EMPTY });
        const before = m.getLayer('highway_name_other') ? 'highway_name_other' : undefined;
        const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
        const w = (a: number, b: number) => ['interpolate', ['linear'], ['zoom'], 11, a, 16, b] as never;
        // Your walks: lit streets.
        m.addLayer({ id: 'routes-glow', type: 'line', source: 'routes', layout: round, paint: { 'line-color': '#ffad2e', 'line-width': w(6, 12), 'line-opacity': 0.12, 'line-blur': 6 } }, before);
        m.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: round, paint: { 'line-color': '#ffad2e', 'line-width': w(1.6, 3.2), 'line-opacity': 0.9 } }, before);
        // Where It has walked the lamps are out: a dark line with a faint cold trace.
        m.addLayer({ id: 'covered', type: 'line', source: 'covered', layout: round, paint: { 'line-color': '#060402', 'line-width': w(5, 11) } }, before);
        m.addLayer({ id: 'covered-trace', type: 'line', source: 'covered', layout: round, paint: { 'line-color': '#c7cdd1', 'line-width': w(0.8, 1.4), 'line-opacity': 0.55, 'line-dasharray': [0.5, 2.5] } }, before);
        // Your lead: the brightest light on the map.
        m.addLayer({ id: 'lead-glow', type: 'line', source: 'lead', layout: round, paint: { 'line-color': '#ffd27a', 'line-width': w(8, 16), 'line-opacity': 0.22, 'line-blur': 7 } }, before);
        m.addLayer({ id: 'lead', type: 'line', source: 'lead', layout: round, paint: { 'line-color': '#ffd27a', 'line-width': w(2.4, 4.5) } }, before);
        m.addLayer({ id: 'live', type: 'line', source: 'live', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffd27a', 'line-width': 4.5 } });

        const itEl = document.createElement('div');
        itEl.className = 'it-marker';
        itEl.innerHTML = '<span class="it-dark"></span><span class="it-ring"></span><span class="it-core"></span>';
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

  // Routes change only when walks change.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('routes') as GeoJSONSource).setData(
      lines(p.trail.walks.filter((w) => w.points.length > 1).map((w) => w.points.map((q) => [q[0], q[1]] as [number, number]))),
    );
  }, [ready, p.trail]);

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
    if (p.youPoint) youMarker.current!.setLngLat(p.youPoint).addTo(m);
    else youMarker.current!.remove();
  }, [ready, p.itPoint?.lonLat[0], p.itPoint?.lonLat[1], p.youPoint?.[0], p.youPoint?.[1], p.caught, p.calm]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('live') as GeoJSONSource).setData(
      p.livePoints && p.livePoints.length > 1 ? lines([p.livePoints.map((q) => [q[0], q[1]])]) : EMPTY,
    );
  }, [ready, p.livePoints, p.livePoints?.length]);

  // Camera.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const pad = padding();
    const dur = props.current.motionOff ? 0 : 1200;
    const f = p.focus;
    if (f.kind === 'it' && p.itPoint) m.flyTo({ center: p.itPoint.lonLat, zoom: 16, padding: pad, duration: dur });
    else if (f.kind === 'you' && p.youPoint) m.flyTo({ center: p.youPoint, zoom: 16, padding: pad, duration: dur });
    else {
      const ws = f.kind === 'walk' && f.walkIndex != null ? [p.trail.walks[f.walkIndex]] : p.trail.walks;
      const pts = ws.flatMap((w) => w?.points ?? []);
      if (p.livePoints) pts.push(...p.livePoints);
      if (!pts.length) return;
      const b = pts.reduce(
        (acc, q) => [Math.min(acc[0], q[0]), Math.min(acc[1], q[1]), Math.max(acc[2], q[0]), Math.max(acc[3], q[1])],
        [Infinity, Infinity, -Infinity, -Infinity],
      );
      m.fitBounds([[b[0], b[1]], [b[2], b[3]]] as LngLatBoundsLike, { padding: pad, duration: dur, maxZoom: 16 });
    }
  }, [ready, p.focus.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the live walk.
  const liveLast = p.livePoints?.[p.livePoints.length - 1];
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !liveLast) return;
    m.easeTo({ center: [liveLast[0], liveLast[1]], zoom: Math.max(m.getZoom(), 15), duration: props.current.motionOff ? 0 : 600, padding: padding() });
  }, [ready, liveLast?.[0], liveLast?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="map-wrap">
      <div ref={el} className="map" role="region" aria-label="Map of your walks and where It is" />
      {!ready && !failed && (
        <div className="map-loading" aria-hidden="true">
          <p>Lighting your streets</p>
        </div>
      )}
      {failed && <div className="map-fallback">Map tiles did not load. Your lead and walks still work offline.</div>}
      <div className="map-shade" aria-hidden="true" />
      {ready && p.trail.walks.length > 0 && (
        <ul className="map-key" aria-label="Map key">
          <li><span className="k-you" aria-hidden="true" />You</li>
          <li><span className="k-it" aria-hidden="true" />It</li>
          <li><span className="k-lead" aria-hidden="true" />Your lead</li>
          <li><span className="k-dark" aria-hidden="true" />Lamps out</li>
        </ul>
      )}
      <EdgeVignette {...p.vignette} />
    </div>
  );
}

function padding() {
  const desk = window.innerWidth >= 900;
  return desk ? { top: 80, bottom: 60, left: 500, right: 60 } : { top: 104, bottom: 28, left: 24, right: 24 };
}
