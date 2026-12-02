// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { candidatesToWalks, dedupeAcrossFiles, formatGpx, parseGpxFile, readTracks, GPX_MESSAGES } from '../gpx';
import { pathLength } from '../geo';
import { DEFAULT_SETTINGS } from '../types';
import type { Walk } from '../types';

const NOW = Date.UTC(2026, 9, 31, 12, 0, 0);
const T0 = Date.UTC(2026, 9, 20, 9, 0, 0);
const opts = { now: NOW, existingWalks: [] as Walk[], settings: DEFAULT_SETTINGS };

/** n points heading north from (lon, lat), `stepM` metres apart, `dtS` seconds apart. */
function trkpts(n: number, stepM: number, dtS: number, t0 = T0, lon = -3.19, lat = 55.95, withTime = true) {
  const dLat = stepM / 111_195;
  return Array.from({ length: n }, (_, i) => {
    const time = withTime ? `<time>${new Date(t0 + i * dtS * 1000).toISOString()}</time>` : '';
    return `<trkpt lat="${lat + i * dLat}" lon="${lon}">${time}</trkpt>`;
  }).join('');
}
const trk = (pts: string, name?: string) => `<trk>${name ? `<name>${name}</name>` : ''}<trkseg>${pts}</trkseg></trk>`;
const gpx = (...body: string[]) => `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">${body.join('')}</gpx>`;

// 41 points, 50 m apart, 40 s apart: 2 km at 1.25 m/s.
const WALK = trkpts(41, 50, 40);

describe('parseGpxFile', () => {
  it('reads a single track as a ready candidate', () => {
    const r = parseGpxFile(gpx(trk(WALK, 'Park loop')), 'a.gpx', opts);
    expect(r.error).toBeUndefined();
    expect(r.candidates).toHaveLength(1);
    const c = r.candidates![0];
    expect(c.status).toBe('ready');
    expect(c.name).toBe('Park loop');
    expect(c.start).toBe(T0);
    expect(c.end).toBe(T0 + 40 * 40_000);
    expect(c.distance).toBeCloseTo(2000, -1);
    expect(c.distance).toBeCloseTo(pathLength(c.points), 6);
    expect(c.points[0][2]).toBe(T0);
  });

  it('simplifies a straight line to its endpoints', () => {
    const c = parseGpxFile(gpx(trk(WALK)), 'a.gpx', opts).candidates![0];
    expect(c.points).toHaveLength(2);
  });

  it('names an unnamed track from its start', () => {
    const c = parseGpxFile(gpx(trk(WALK)), 'a.gpx', opts).candidates![0];
    expect(c.name).toMatch(/ walk$/);
  });

  it('returns candidates in track order for multiple tracks', () => {
    const later = trkpts(41, 50, 40, T0 + 86_400_000);
    const r = parseGpxFile(gpx(trk(later, 'B'), trk(WALK, 'A')), 'a.gpx', opts);
    expect(r.candidates!.map((c) => c.name)).toEqual(['B', 'A']);
    expect(r.candidates!.every((c) => c.status === 'ready')).toBe(true);
  });

  it('joins several segments of one track', () => {
    const a = trkpts(21, 50, 40, T0);
    const b = trkpts(21, 50, 40, T0 + 21 * 40_000, -3.19, 55.96);
    const xml = gpx(`<trk><trkseg>${a}</trkseg><trkseg>${b}</trkseg></trk>`);
    const r = parseGpxFile(xml, 'a.gpx', opts);
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates![0].end).toBe(T0 + (21 + 20) * 40_000);
  });

  it('rejects a track with no timestamps', () => {
    const c = parseGpxFile(gpx(trk(trkpts(41, 50, 40, T0, -3.19, 55.95, false))), 'a.gpx', opts).candidates![0];
    expect(c.status).toBe('no-time');
    expect(c.reason).toBe(GPX_MESSAGES.noTime);
  });

  it('reads times without a zone as UTC', () => {
    const xml = gpx(trk(`<trkpt lat="55.95" lon="-3.19"><time>2026-10-20T09:00:00</time></trkpt><trkpt lat="55.96" lon="-3.19"><time>2026-10-20T09:20:00Z</time></trkpt>`));
    const c = parseGpxFile(xml, 'a.gpx', opts).candidates![0];
    expect(c.start).toBe(Date.UTC(2026, 9, 20, 9, 0, 0));
    expect(c.status).toBe('ready');
  });

  it('skips a run with the speed in the reason', () => {
    // 50 m every 10 s is 5 m/s, 18 km/h.
    const c = parseGpxFile(gpx(trk(trkpts(41, 50, 10))), 'a.gpx', opts).candidates![0];
    expect(c.status).toBe('too-fast');
    expect(c.reason).toBe('Skipped: this looks like a run or a ride (average 18.0 km/h).');
    expect(c.points).toEqual([]);
  });

  it('skips a ride', () => {
    const c = parseGpxFile(gpx(trk(trkpts(41, 200, 10))), 'a.gpx', opts).candidates![0];
    expect(c.status).toBe('too-fast');
  });

  it('skips a track under 100 m', () => {
    const c = parseGpxFile(gpx(trk(trkpts(5, 10, 20))), 'a.gpx', opts).candidates![0];
    expect(c.status).toBe('too-short');
    expect(c.reason).toBe(GPX_MESSAGES.tooShort);
  });

  it('skips a track that ends in the future', () => {
    const c = parseGpxFile(gpx(trk(trkpts(41, 50, 40, NOW - 60_000))), 'a.gpx', opts).candidates![0];
    expect(c.status).toBe('future');
  });

  it('flags a track with one point and a track with no duration', () => {
    expect(parseGpxFile(gpx(trk(trkpts(1, 0, 0))), 'a.gpx', opts).candidates![0].reason).toBe(GPX_MESSAGES.fewPoints);
    const same = `<trkpt lat="55.95" lon="-3.19"><time>2026-10-20T09:00:00Z</time></trkpt><trkpt lat="55.96" lon="-3.19"><time>2026-10-20T09:00:00Z</time></trkpt>`;
    expect(parseGpxFile(gpx(trk(same)), 'a.gpx', opts).candidates![0].reason).toBe(GPX_MESSAGES.noDuration);
  });

  it('drops out of range points and sorts by time', () => {
    const xml = gpx(trk(
      `<trkpt lat="95" lon="0"><time>2026-10-20T09:00:00Z</time></trkpt>` +
      trkpts(41, 50, 40).split('</trkpt>').filter(Boolean).reverse().map((s) => `${s}</trkpt>`).join(''),
    ));
    const c = parseGpxFile(xml, 'a.gpx', opts).candidates![0];
    expect(c.status).toBe('ready');
    expect(c.start).toBe(T0);
  });

  it('marks a walk that overlaps an existing GPS walk as a duplicate', () => {
    const existing: Walk = { id: 'w1', start: T0 + 60_000, end: T0 + 120_000, points: [[-3.19, 55.95, T0 + 60_000], [-3.19, 55.951, T0 + 120_000]], distance: 111, steps: 150, stepSource: 'motion' };
    const c = parseGpxFile(gpx(trk(WALK)), 'a.gpx', { ...opts, existingWalks: [existing] }).candidates![0];
    expect(c.status).toBe('duplicate');
    expect(c.reason).toBe(GPX_MESSAGES.duplicate);
  });

  it('does not treat a manual walk as a duplicate', () => {
    const manual: Walk = { id: 'm1', start: T0 + 60_000, end: T0 + 60_000, points: [], distance: 500, steps: 700, stepSource: 'manual' };
    const c = parseGpxFile(gpx(trk(WALK)), 'a.gpx', { ...opts, existingWalks: [manual] }).candidates![0];
    expect(c.status).toBe('ready');
  });

  it('keeps the earlier of two overlapping tracks', () => {
    const r = parseGpxFile(gpx(trk(trkpts(41, 50, 40, T0 + 600_000), 'late'), trk(WALK, 'early')), 'a.gpx', opts);
    expect(r.candidates!.map((c) => c.status)).toEqual(['duplicate', 'ready']);
  });

  it('dedupes across files', () => {
    const a = parseGpxFile(gpx(trk(WALK, 'a')), 'a.gpx', { ...opts, keyPrefix: '0:' }).candidates!;
    const b = parseGpxFile(gpx(trk(WALK, 'b')), 'b.gpx', { ...opts, keyPrefix: '1:' }).candidates!;
    const out = dedupeAcrossFiles([...a, ...b]);
    expect(out.map((c) => c.status)).toEqual(['ready', 'duplicate']);
    expect(a[0].status).toBe('ready');
  });

  it('reports malformed XML', () => {
    expect(parseGpxFile('<gpx><trk>', 'a.gpx', opts).error).toBe(GPX_MESSAGES.invalidFile);
    expect(parseGpxFile('not xml at all', 'a.gpx', opts).error).toBe(GPX_MESSAGES.invalidFile);
  });

  it('reports a file that is not gpx', () => {
    expect(parseGpxFile('<kml></kml>', 'a.gpx', opts).error).toBe(GPX_MESSAGES.invalidFile);
  });

  it('reports a file with waypoints and routes only', () => {
    const xml = gpx('<wpt lat="55.9" lon="-3.1"><name>Cafe</name></wpt><rte><rtept lat="55.9" lon="-3.1"/></rte>');
    expect(parseGpxFile(xml, 'a.gpx', opts).error).toBe(GPX_MESSAGES.noTracks);
  });
});

describe('candidatesToWalks', () => {
  it('builds walks with unique g- ids', () => {
    const cs = parseGpxFile(gpx(trk(WALK, 'A')), 'a.gpx', opts).candidates!;
    const first = candidatesToWalks(cs, new Set(), DEFAULT_SETTINGS)[0];
    expect(first.id.startsWith('g-')).toBe(true);
    expect(first.stepSource).toBe('estimate');
    expect(first.steps).toBe(Math.round(first.distance / DEFAULT_SETTINGS.strideM));
    const again = candidatesToWalks([...cs, ...cs], new Set([first.id]), DEFAULT_SETTINGS);
    expect(new Set([first.id, ...again.map((w) => w.id)]).size).toBe(3);
  });

  it('ignores candidates that are not ready', () => {
    const cs = parseGpxFile(gpx(trk(trkpts(41, 50, 10))), 'a.gpx', opts).candidates!;
    expect(candidatesToWalks(cs, new Set(), DEFAULT_SETTINGS)).toEqual([]);
  });
});

describe('formatGpx', () => {
  it('escapes ampersands and angle brackets in names', () => {
    const w: Walk = { id: 'x', name: 'A & B <c>', start: T0, end: T0 + 1000, points: [[-3.19, 55.95, T0], [-3.19, 55.96, T0 + 1000]], distance: 1000, steps: 1, stepSource: 'estimate' };
    const xml = formatGpx([w]);
    expect(xml).toContain('A &amp; B &lt;c&gt;');
    const read = readTracks(xml);
    expect('tracks' in read && read.tracks[0].name).toBe('A & B <c>');
  });
});
